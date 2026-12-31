// 🪄 Corriger automatiquement : ne touche jamais aux paroles ni au décalage d'une chanson déjà corrigée (demande de LiLoo, 31/12/2026).
// Sans serveur PeerJS ; YouTube et paroles simulés. Prérequis : python3 -m http.server 8080 à la racine.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
// LRCLIB simulé : trouve toujours des paroles « neuf » de 200 s pour le titre demandé
await ctx.route(/lrclib\.net\/api\//, r => { const u = new URL(r.request().url()), h = { trackName: u.searchParams.get('track_name') || u.searchParams.get('q') || '', artistName: 'Zorg', duration: 200, syncedLyrics: '[00:10.00]neuf\n[03:00.00]fin' };
  r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(/\/search/.test(u.pathname) ? [h] : h) }); });
await ctx.addInitScript(() => {
  window.YT = { Player: function (el, o) {
    this.loadVideoById = a => setTimeout(() => /^mort/.test(a.videoId) ? o.events.onError({ data: 150 }) : o.events.onStateChange({ data: 1 }), 30);
    this.getDuration = () => 200; this.stopVideo = () => {}; this.mute = () => {};
    setTimeout(() => o.events.onReady(), 30);
  } };
  if (localStorage.getItem('tclp-data-v1')) return;
  // Paroles de 4:30 pour une vidéo de 200 s : écart de durée partout
  const s = (id, yt, title, plus) => Object.assign({ id, yt, title, artist: 'Zorg', ytDuree: 200, check: 'ok', lrc: '[length: 4:30]\n[00:10.00]garde', start: 0, singer: '', duration: 0 }, plus);
  localStorage.setItem('tclp-data-v1', JSON.stringify({
    karaoke: [s('dec', 'aaaaaaaaaaa', 'Decalee', { offset: 2.5 }), s('ver', 'bbbbbbbbbbb', 'Validee', { verif: 5 }), s('bloq', 'mort0000000', 'Bloquee', { check: 'ko', verif: 5, offset: -1.5 }),
      s('bloq0', 'mort1111111', 'Bloquee sans decalage', { check: 'ko', verif: 5 }), s('jam', 'ccccccccccc', 'Jamais vue'), s('vide', 'ddddddddddd', 'Vide', { lrc: '' }), s('main', 'eeeeeeeeeee', 'Collee')],
    blind: [], lyrics: [s('dec2', 'aaaaaaaaaaa', 'Decalee', { offset: 2.5 })], teams: [], players: {}, settings: {}, cur: { karaoke: null, blind: null, lyrics: null } }));
});
const jsErr = [], dits = [];
const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(e.message)); p.on('dialog', d => { dits.push(d.message()); d.accept(); });
const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
const voir = async id => { const d = await data(), s = [...d.karaoke, ...d.lyrics].find(x => x.id === id); return { t: /garde/.test(s.lrc) ? 'garde' : /neuf/.test(s.lrc) ? 'neuf' : /colle/.test(s.lrc) ? 'colle' : '', o: s.offset || 0, yt: s.yt, aRegler: !!s.aRegler }; };
const auto = async (sel, re) => { await p.evaluate(() => { document.getElementById('b-auto-status').textContent = ''; }); await p.click(sel); await until(async () => re.test(await p.textContent('#b-auto-status'))); return p.textContent('#b-auto-status'); };
const ouvrir = async () => { await p.goto('http://localhost:8080/remote.html'); await p.click('header [data-tab=data]'); await p.$eval('#r-base', e => { e.open = true; }); };
await ouvrir();
// Un lien trouvé pour les vidéos bloquées
const lien = () => p.evaluate(() => { TCLP_YT.chercher = async t => ({ yt: /sans/.test(t) ? 'fffffffffff' : 'ggggggggggg', duree: 200 }); });
await lien();
// Paroles collées dans la fenêtre « paroles seules », décalage non touché
await p.evaluate(() => { const i = data.karaoke.findIndex(s => s.id === 'main'); openSong('karaoke', i, true); });
await p.fill('#dlg [name=lrc]', '[length: 4:30]\n[00:12.00]colle'); await p.click('#dlg-ok');
await until(async () => (await voir('main')).t === 'colle');

const st = await auto('#b-auto', /✓|Rien/);
ok(/Lien à trouver : 2 .*Paroles à trouver : 1 /.test(dits.at(-1)), 'seulement ce qui manque', dits.at(-1));
const intact = async quand => {
  for (const [id, t, o] of [['dec', 'garde', 2.5], ['dec2', 'garde', 2.5], ['ver', 'garde', 0], ['bloq', 'garde', -1.5], ['bloq0', 'garde', 0], ['main', 'colle', 0]]) {
    const v = await voir(id); ok(v.t === t && v.o === o, quand + ' : ' + id + ' garde paroles et décalage', v);
  }
};
await intact('1er passage');
ok((await voir('vide')).t === 'neuf', 'paroles manquantes ajoutées', st);
ok((await voir('jam')).t === 'garde', 'paroles existantes jamais remplacées par 🪄');
let v = await voir('bloq'); ok(v.yt === 'ggggggggggg' && v.aRegler, 'vidéo bloquée remplacée, chanson à réécouter', v);
await auto('#b-auto', /✓|Rien/); await intact('2e passage');
await auto('#b-auto-duree', /✓|Aucune/); await intact('⏱ mauvaise durée');
ok((await voir('jam')).t === 'neuf', '⏱ remplace seulement la chanson jamais corrigée');
await ouvrir(); await intact('après rechargement');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

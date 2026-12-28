// Réglages › Base de chansons : vérification des liens, durées, corrections (auto, ✓ Garder, ✎ lien et décalage).
// Sans serveur PeerJS ; YouTube et paroles simulés. Prérequis : python3 -m http.server 8080 à la racine.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
const hit = { trackName: 'Morte', artistName: 'Zorg', duration: 200, syncedLyrics: '[00:10.00]un deux trois\n[03:00.00]fin' };
await ctx.route(/lrclib\.net\/api\//, r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(/\/search/.test(r.request().url()) ? [hit] : hit) }));
await ctx.addInitScript(() => {
  // Faux lecteur YouTube : les identifiants « mort… » sont bloqués, les autres durent 200 s
  window.YT = { Player: function (el, o) {
    this.loadVideoById = a => setTimeout(() => /^mort/.test(a.videoId) ? o.events.onError({ data: 150 }) : o.events.onStateChange({ data: 1 }), 30);
    this.getDuration = () => 200; this.stopVideo = () => {}; this.mute = () => {};
    setTimeout(() => o.events.onReady(), 30);
  } };
  if (localStorage.getItem('tclp-data-v1')) return;
  const s = (id, yt, title, plus) => Object.assign({ id, yt, title, artist: 'Zorg', lrc: '[length: 3:20]\n[00:10.00]un', start: 0, singer: '', duration: 0 }, plus);
  localStorage.setItem('tclp-data-v1', JSON.stringify({
    karaoke: [s('bon', 'aaaaaaaaaaa', 'Bonne'), s('mort', 'mort0000000', 'Morte', { lrc: '' }), s('long', 'bbbbbbbbbbb', 'Trop longue', { lrc: '[length: 4:30]\n[00:10.00]autre' })],
    blind: [s('mort2', 'mort0000000', 'Morte', { lrc: '' })], lyrics: [], teams: [], players: {}, settings: {}, cur: { karaoke: null, blind: null, lyrics: null } }));
});
const jsErr = [];
const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(e.message)); p.on('dialog', d => d.accept());
await p.goto('http://localhost:8080/remote.html');
const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
await p.click('header [data-tab=data]'); await p.click('#r-base > summary');
await p.click('#b-verif');
ok(await until(async () => /✓ 3\/3/.test(await p.textContent('#b-verif-status'))), 'tous les liens vérifiés', await p.textContent('#b-verif-status'));
let d = await data();
ok(d.karaoke[0].check === 'ok' && d.karaoke[1].check === 'ko' && d.blind[0].check === 'ko', 'lien bloqué repéré dans les deux jeux');
ok(d.karaoke[0].ytDuree === 200, 'durée de la vidéo relevée');
await p.selectOption('#b-filtre', 'lien');
ok(await p.locator('#b-list li.base').count() === 1, 'filtre des liens : une seule ligne pour les deux jeux');
await p.selectOption('#b-filtre', 'duree');
ok(/4:30/.test(await p.textContent('#b-list')), 'écart de durée affiché');
await p.screenshot({ path: process.env.CAPTURE || '/dev/null', type: 'png' }).catch(() => {});
await p.click('#b-list [data-id=long] [data-ok]');
ok(await p.locator('#b-list li.base').count() === 0, '✓ C\'est bon : écart validé');
// ✎ : nouveau lien et décalage, recopiés dans l'autre jeu
await p.selectOption('#b-filtre', 'lien'); await p.selectOption('#b-game', 'karaoke');
await p.click('#b-list [data-id=mort] [data-fix]');
await p.fill('#dlg input[name=yt]', 'https://youtu.be/ccccccccccc'); await p.fill('#dlg input[name=offset]', '-1,5'); await p.click('#dlg-ok');
await until(async () => (await data()).blind[0].yt === 'ccccccccccc');
d = await data();
ok(d.karaoke[1].yt === 'ccccccccccc' && d.karaoke[1].offset === -1.5 && d.blind[0].yt === 'ccccccccccc' && !d.blind[0].check, '✎ : lien et décalage corrigés partout');
// une chanson corrigée sort de la liste des problèmes
await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1'));
  d.karaoke[0].aRegler = true; d.karaoke[2].lrc = '[length: 5:00]\n[00:10.00]autre'; delete d.karaoke[2].dureeOk; delete d.karaoke[2].verif; localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await p.reload(); await p.click('header [data-tab=data]'); await p.$eval('#r-base', e => { e.open = true; });
await p.selectOption('#b-game', 'karaoke'); await p.selectOption('#b-filtre', 'regler');
await p.click('#b-list [data-id=bon] [data-fix]'); await p.click('#dlg-ok');
ok(await until(async () => await p.locator('#b-list [data-id=bon]').count() === 0), '✎ Enregistrer sans rien changer : « à vérifier » disparaît');
await p.selectOption('#b-filtre', 'duree');
await p.click('#b-list [data-id=long] [data-fix]'); await p.fill('#dlg input[name=offset]', '2'); await p.click('#dlg-ok');
ok(await until(async () => await p.locator('#b-list [data-id=long]').count() === 0), 'décalage réglé : sort des durées incohérentes');
// ✎ Enregistrer accepte l'écart même sans toucher au décalage, et la synchro le garde
await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')); delete d.karaoke[2].verif; d.karaoke[2].lrc = '[length: 6:00]\n[00:10.00]encore'; localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await p.reload(); await p.click('header [data-tab=data]'); await p.$eval('#r-base', e => { e.open = true; });
await p.selectOption('#b-game', 'karaoke'); await p.selectOption('#b-filtre', 'duree');
await p.click('#b-list [data-id=long] [data-fix]'); await p.click('#dlg-ok');
ok(await until(async () => await p.locator('#b-list [data-id=long]').count() === 0), '✎ Enregistrer : sort des durées incohérentes');
await p.reload();
ok(/^vu:/.test((await data()).karaoke[2].dureeOk), 'validation gardée après rechargement');
await p.click('header [data-tab=data]'); await p.$eval('#r-base', e => { e.open = true; });
await p.selectOption('#b-game', '');
// automatique : paroles manquantes
await p.selectOption('#b-filtre', ''); await p.click('#b-auto');
ok(await until(async () => /un deux/.test((await data()).karaoke[1].lrc)), '🪄 ajoute les paroles manquantes', await p.textContent('#b-auto-status'));
await p.selectOption('#b-filtre', ''); await p.click('#b-verif');
ok(await until(async () => /✓ 1\/1.*2 déjà vérifié/.test(await p.textContent('#b-verif-status'))), 'seul le lien jamais testé est vérifié', await p.textContent('#b-verif-status'));
await p.click('#b-verif');
ok(await until(async () => /Rien de nouveau/.test(await p.textContent('#b-verif-status'))), 'liens déjà vérifiés : pas retestés', await p.textContent('#b-verif-status'));
await p.click('#b-verif-tout');
ok(await until(async () => /✓ 2\/2|✓ 3\/3/.test(await p.textContent('#b-verif-status'))), '↻ retester tous les liens', await p.textContent('#b-verif-status'));
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

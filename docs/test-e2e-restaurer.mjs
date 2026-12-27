// « ♻ Restaurer les listes » : doublons fusionnés, chansons hors liste remises dans leur jeu.
// Sans serveur PeerJS. Prérequis : python3 -m http.server 8080 à la racine.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.addInitScript(() => {
  if (localStorage.getItem('tclp-data-v1')) return;
  const s = (id, yt, title, artist, plus) => Object.assign({ id, yt, title, artist, lrc: '', start: 0, singer: '', duration: 0, session: 'Spécial' }, plus);
  const r = x => ({ maj: 1, s: x });
  localStorage.setItem('tclp-data-v1', JSON.stringify({
    karaoke: [s('k1', 'aaaaaaaaaaa', 'Zorglub', 'Goldman')], lyrics: [], blind: [], teams: [], players: {}, settings: {}, cur: { karaoke: null, blind: null, lyrics: null },
    reserve: { karaoke: { k2: r(s('k2', 'aaaaaaaaaaa', 'Zorglub', 'Jean-Jacques Goldman', { lrc: '[00:01.00]un' })), k3: r(s('k3', 'ccccccccccc', 'Autre', 'Zorg')),
        k4: r(s('k4', 'ddddddddddd', 'Zorglub', 'Goldman et Zorg')) },
      blind: { b1: r(s('b1', 'aaaaaaaaaaa', 'Zorglub (Remaster)', 'Jean-Jacques Goldman', { start: 30 })) }, lyrics: {} } }));
});
const jsErr = [];
const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(e.message)); p.on('dialog', d => d.accept());
await p.goto('http://localhost:8080/remote.html');
const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
await p.click('header [data-tab=data]'); await p.click('#r-base > summary'); await p.click('#b-restaurer');
let d = await data();
ok(d.karaoke.length === 3 && d.blind.length === 1, 'listes restaurées, doublon retiré', d.karaoke.map(x => x.title + '/' + x.artist));
const z = d.karaoke.filter(x => x.artist === 'Jean-Jacques Goldman');
ok(z.length === 1 && /un/.test(z[0].lrc) && d.blind[0].start === 30, 'copie gardée avec paroles, début du blind test conservé');
ok(d.karaoke.some(x => x.artist === 'Goldman et Zorg'), 'duo non fondu avec le solo');
ok(/, dont 0 hors liste/.test(await p.textContent('#b-count')) && /^3 /.test(await p.textContent('#b-count')), 'compteur', await p.textContent('#b-count'));
await p.reload();
d = await data();
ok(d.karaoke.length === 3 && d.blind.length === 1, 'gardé après rechargement');
// grosse base : chaque texte n'est enregistré qu'une fois et se relit à l'identique
await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1'));
  d.karaoke = Array.from({ length: 300 }, (_, i) => ({ id: 'g' + i, yt: '', title: 'Grosse ' + i, artist: 'Zorg', lrc: '[00:01.00]' + String(i).repeat(2500), start: 0, singer: '', duration: 0 }));
  d.lyrics = d.karaoke.map(s => Object.assign({}, s, { id: 'l' + s.id }));
  localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await p.reload(); await p.click('header [data-tab=data]'); await p.$eval('#r-base', e => { e.open = true; }); await p.click('#b-restaurer');
d = await data();
ok(d.textes && d.karaoke[7].lrc[0] === '\u0001' && d.karaoke[7].lrc === d.lyrics.find(x => x.id === 'lg7').lrc, 'paroles enregistrées une seule fois');
await p.reload(); await p.click('header [data-tab=data]');
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#d-export')]);
const exp = JSON.parse((await import('node:fs')).readFileSync(await dl.path(), 'utf8'));
ok(!exp.textes && exp.karaoke.find(x => x.id === 'g7').lrc === '[00:01.00]' + '7'.repeat(2500), 'export : paroles complètes');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

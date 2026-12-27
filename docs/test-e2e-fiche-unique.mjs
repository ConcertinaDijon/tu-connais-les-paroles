// Fiche unique par chanson : copies alignées sur la version vérifiée, une ligne dans la base, choix entre deux versions, revue une par une.
// Sans serveur PeerJS ; YouTube bloqué. Prérequis : python3 -m http.server 8080 à la racine.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.addInitScript(() => {
  if (localStorage.getItem('tclp-data-v1')) return;
  const s = (id, yt, title, plus) => Object.assign({ id, yt, title, artist: 'Zorg', lrc: '[length: 3:20]\n[00:10.00]bon', ytDuree: 200, start: 0, singer: '', duration: 0 }, plus);
  localStorage.setItem('tclp-data-v1', JSON.stringify({
    karaoke: [s('k1', 'aaaaaaaaaaa', 'Validee', { verif: 5 }), s('k2', 'vvvvvvvvvvv', 'Video karaoke', { lrc: '' })],
    lyrics: [s('l1', 'bbbbbbbbbbb', 'Validee', { lrc: '[length: 5:00]\n[00:10.00]faux', aRegler: true }), s('l2', 'ccccccccccc', 'Video karaoke'),
      s('l3', 'ddddddddddd', 'Deux versions'), s('l4', 'fffffffffff', 'A ecouter', { aRegler: true })],
    blind: [s('b1', 'bbbbbbbbbbb', 'Validee', { lrc: '', start: 30 }), s('b3', 'eeeeeeeeeee', 'Deux versions', { lrc: '' })],
    teams: [], players: {}, settings: {}, cur: { karaoke: null, blind: null, lyrics: null } }));
});
const jsErr = [];
const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(e.message)); p.on('dialog', d => d.accept());
await p.goto('http://localhost:8080/remote.html');
const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
let d = await data();
ok(d.lyrics[0].yt === 'aaaaaaaaaaa' && /bon/.test(d.lyrics[0].lrc) && !d.lyrics[0].aRegler, 'la copie reprend la version vérifiée');
ok(d.blind[0].yt === 'aaaaaaaaaaa' && d.blind[0].start === 30 && d.blind[0].aRegler, 'blind test : même vidéo, début gardé et à vérifier');
ok(d.karaoke[1].yt === 'vvvvvvvvvvv' && !d.karaoke[1].lrc && d.lyrics[1].yt === 'ccccccccccc', 'vidéo karaoké à part');
ok(d.lyrics[2].yt === 'ddddddddddd' && d.blind[1].yt === 'eeeeeeeeeee', 'deux versions non vérifiées : rien d\'écrasé');
await p.click('header [data-tab=data]'); await p.click('#r-base > summary'); await p.selectOption('#b-groupe', 'artiste'); await p.click('#b-list [data-bgrp]');
ok(await p.locator('#b-list li.base').count() === 4, 'une ligne par chanson');
await p.selectOption('#b-filtre', 'conflit');
ok(await p.locator('#b-list li.base').count() === 1, 'filtre des versions à départager');
await p.selectOption('#b-filtre', '');
await p.click('#b-revoir');
const reste = async () => Number(((await p.textContent('#b-revue')).match(/Reste (\d+)/) || [0, 0])[1]);
ok(await reste() === 4, 'revue : 4 chansons', await reste());
ok(/A ecouter/.test(await p.textContent('#b-revue')), 'revue : première chanson');
await p.click('#v-ok');
ok(await reste() === 3 && !(await data()).lyrics[3].aRegler, '✓ C\'est bon passe à la suivante');
await p.click('#b-revue [data-garder="0"]');
d = await data();
ok(d.lyrics[2].yt === d.blind[1].yt, '« Garder » : une seule version', [d.lyrics[2].yt, d.blind[1].yt]);
ok(await reste() === 3 && d.lyrics[2].aRegler, 'version gardée d\'une autre vidéo : les paroles restent à écouter');
await p.click('#v-ok');                 // paroles sur la vidéo gardée
ok(await p.locator('#b-revue a[href="https://youtu.be/aaaaaaaaaaa?t=30"]').count() === 1, '▶ Extrait ouvre la vidéo au début du blind test');
await p.click('#v-ok');                 // début du blind test
await p.click('#v-passer');             // la vidéo karaoké n'a pas de paroles : normal, on passe
ok(/remise/.test(await p.textContent('#b-revue')), 'revue terminée', await p.textContent('#b-revue'));
await p.screenshot({ path: process.env.CAPTURE || '/dev/null', type: 'png' }).catch(() => {});
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

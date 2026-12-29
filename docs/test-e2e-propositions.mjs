// Propositions dans les 3 jeux + réglages repliables. Sans serveur PeerJS (faux-peer.js) ; YouTube et paroles simulés.
// Prérequis : python3 -m http.server 8080 à la racine.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const jsErr = [];
const json = x => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) });
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
const video = (id, titre, chaine) => ({ id, snippet: { title: titre, channelTitle: chaine }, contentDetails: { duration: 'PT3M20S' }, status: { embeddable: true } });
await ctx.route(/googleapis\.com\/youtube\/v3\/search/, r => r.fulfill(json({ items: ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'].map(id => ({ id: { videoId: id } })) })));
await ctx.route(/googleapis\.com\/youtube\/v3\/videos/, r => r.fulfill(json({ items: [
  video('aaaaaaaaaaa', 'Chanson Zorglub (clip officiel)', 'Zorg'), video('bbbbbbbbbbb', 'Chanson Zorglub (Paroles)', 'Fan'), video('ccccccccccc', 'Chanson Zorglub', 'Zorg - Topic')] })));
const hit = { trackName: 'Chanson Zorglub', artistName: 'Zorg', duration: 200, syncedLyrics: '[00:10.00]un deux trois\n[00:20.00]quatre cinq six\n[03:00.00]fin' };
await ctx.route(/lrclib\.net\/api\//, r => r.fulfill(json(/\/search/.test(r.request().url()) ? [hit] : hit)));
async function mk(name, url) { const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.goto(BASE + url); return p; }
const tv = await mk('TV', 'tv.html'); await tv.click('#start-btn');
await until(async () => (await tv.textContent('#code')).trim().length === 4);
const code = (await tv.textContent('#code')).trim();
const host = await mk('HOST', 'remote.html?room=' + code);
ok(await until(() => host.$('#dot.on')), 'animateur connecté');
const p1 = await mk('P1', 'player.html?room=' + code);
await p1.fill('#pseudo', 'Lulu'); await p1.$eval('.av-btn[data-id=mj]', e => e.click()); await p1.click('#join-btn');
ok(await until(() => p1.$('#s-game:not(.hidden)')), 'joueur connecté');
await host.evaluate(() => TCLP_YT.setCle('cle-de-test'));
await p1.click('nav [data-tab=kara]');
const data = () => host.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
for (const game of ['karaoke', 'blind', 'lyrics']) {
  await p1.selectOption('#sg-game', game); await p1.fill('#sg-title', 'Chanson Zorglub'); await p1.fill('#sg-artist', 'Zorg'); await p1.click('#sg-send');
  const bon = await until(async () => { const s = (await data())[game].find(x => x.title === 'Chanson Zorglub'); return s && s.yt === 'ccccccccccc' && (game === 'blind' || /un deux/.test(s.lrc)); });
  ok(bon, game + ' : audio officiel (Topic)' + (game === 'blind' ? '' : ' et paroles'), bon ? undefined : (await data())[game].slice(-1));
  ok(await until(async () => /prête/.test(await p1.textContent('#sg-status'))), game + ' : joueur prévenu', await p1.textContent('#sg-status'));
}
await p1.fill('#sg-title', 'Quatrième'); await p1.click('#sg-send');
ok(await until(async () => /3 chansons en attente/.test(await p1.textContent('#sg-status'))), 'limite de 3 sur les trois jeux');
const n = await host.evaluate(() => [TCLP_YT.note({ snippet: { title: 'Titre (Live)', channelTitle: 'X - Topic' }, contentDetails: { duration: 'PT3M' } }, 'Titre', 'X'),
  TCLP_YT.note({ snippet: { title: 'X - Titre (Audio officiel)', channelTitle: 'X' }, contentDetails: { duration: 'PT3M' } }, 'Titre', 'X'),
  TCLP_YT.note({ snippet: { title: 'Titre', channelTitle: 'Autre - Topic' }, contentDetails: { duration: 'PT3M' } }, 'Titre', 'X')]);
ok(n.join() === '0,2,0', 'live et autre artiste refusés, audio de l\'artiste accepté', n);
// Réglages
await host.click('header [data-tab=data]');
const titres = await host.$$eval('#tab-data > .card h2, #tab-data > .card > summary', l => l.map(e => e.textContent.trim()));
ok(/Écran TV.*Pauses.*Barème/.test(titres.join(' | ')) && titres[0] === 'Écran TV', 'ordre des cartes', titres);
ok(!(await host.isVisible('#b-list')) && !(await host.isVisible('#j-list')), 'base et journal repliés au départ');
// chanson incohérente, retirée des listes : correction depuis la base
await host.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1'));
  d.reserve.lyrics.vx = { maj: 1, s: { id: 'vx', title: 'Chanson Zorglub', artist: 'Zorg', yt: 'ddddddddddd', ytDuree: 200, lrc: '[length: 4:30]\n[00:01.00]vieux', session: 'Ancienne' } };
  localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await host.reload(); await until(() => host.$('#dot.on'));
await host.click('header [data-tab=data]'); await host.click('#r-base > summary');
await host.selectOption('#b-game', 'lyrics'); await host.selectOption('#b-filtre', 'duree');
ok(await until(async () => /Zorglub — Zorg/.test(await host.textContent('#b-list'))), 'filtre des durées incohérentes');
await host.click('#b-list [data-id=vx] [data-fix]');
ok(await host.isVisible('#dlg'), '✎ ouvre une chanson retirée des listes');
await host.fill('#dlg input[name=start]', '0:05'); await host.click('#dlg-ok'); await until(async () => (await data()).reserve.lyrics.vx.s.start === 5);
let d = await data();
ok(d.reserve.lyrics.vx.s.start === 5 && !d.lyrics.some(x => x.id === 'vx'), 'modification gardée dans la base, sans la remettre dans la liste');
ok(!/Zorglub — Zorg/.test(await host.textContent('#b-list')), '✎ Enregistrer : sort des durées incohérentes');
// on retire la validation pour tester la correction automatique
await host.evaluate(() => { const x = JSON.parse(localStorage.getItem('tclp-data-v1')); [...x.karaoke, ...x.blind, ...x.lyrics, x.reserve.lyrics.vx.s].forEach(c => { delete c.dureeOk; delete c.verif; }); localStorage.setItem('tclp-data-v1', JSON.stringify(x)); });
await host.reload(); await host.click('header [data-tab=data]'); await host.$eval('#r-base', e => { e.open = true; });
await host.selectOption('#b-game', 'lyrics'); await host.selectOption('#b-filtre', 'duree');
await host.click('#b-auto');
ok(await until(async () => /un deux/.test((await data()).reserve.lyrics.vx.s.lrc)), 'correction automatique', await host.textContent('#b-auto-status'));
await host.selectOption('#b-filtre', '');
ok(await host.$$eval('#b-list li.grp', l => l.length) >= 1, 'regroupements');
await host.screenshot({ path: process.env.CAPTURE || '/dev/null', type: 'png' }).catch(() => {});
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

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
await host.click('#b-auto-duree');
ok(await until(async () => /un deux/.test((await data()).reserve.lyrics.vx.s.lrc)), 'correction automatique', await host.textContent('#b-auto-status'));
await host.selectOption('#b-filtre', '');
ok(await host.$$eval('#b-list li.grp', l => l.length) >= 1, 'regroupements');
await host.screenshot({ path: process.env.CAPTURE || '/dev/null', type: 'png' }).catch(() => {});
/* ---------- P39 : proposer pendant une session dès qu'on a fini de jouer ---------- */
const p2 = await mk('P2', 'player.html?room=' + code); await p2.evaluate(() => localStorage.removeItem('tclp-player')); await p2.reload();
await p2.fill('#pseudo', 'Momo'); await p2.$eval('.av-btn[data-id=elvis]', e => e.click()); await p2.click('#join-btn'); await until(() => p2.$('#s-game:not(.hidden)'));
const LRC39 = Array.from({ length: 12 }, (_, i) => `[00:${String(i * 4).padStart(2, '0')}.00]petite ligne inventée ${i}`).join('\n');
await host.evaluate(lrc => { data.blind = [['Zorg un', 'Aa'], ['Zorg deux', 'Bb'], ['Zorg trois', 'Cc'], ['Zorg quatre', 'Dd']].map(([title, artist], i) => ({ id: 'z' + i, yt: 'zzzzzzzzzz' + i, title, artist, start: 0, session: 'Liste collée' }));
  data.blind[2].suggestedBy = playersArr().find(p => p.pseudo === 'Momo').id; data.karaoke = []; data.lyrics = [{ id: 'l1', yt: 'yyyyyyyyyyy', title: 'Parolette', artist: 'Ee', lrc, hideIndex: 4, hideManual: true }];
  TCLP_YT.setCle(''); save(); render(); }, LRC39);
const go = (p, s) => p.$eval(s, e => e.click()), ferme = p => p.$eval('#sg-closed', e => !e.classList.contains('hidden')), onglet = p => p.$eval('.player nav .act', e => e.dataset.tab);
const propose = async (p, game, t, a = '') => { await p.evaluate(([game, t, a]) => { const $ = i => document.getElementById(i); $('sg-game').value = game; $('sg-title').value = t; $('sg-artist').value = a; $('sg-status').textContent = ''; $('sg-send').click(); }, [game, t, a]); await until(async () => /^[✓⚠]/.test(await p.textContent('#sg-status'))); return p.textContent('#sg-status'); };
await host.evaluate(() => document.querySelector('nav [data-tab=blind]').click()); await go(host, '#b-play');
ok(await until(async () => await ferme(p1) && await ferme(p2)), 'extrait lancé : fermé pour ceux qui cherchent');
const rep = (p, t, a) => p.evaluate(([t, a]) => { document.getElementById('a-title').value = t; document.getElementById('a-artist').value = a; document.getElementById('a-send').click(); }, [t, a]);
await rep(p1, 'Zorg un', 'Aa');
ok(await until(async () => await onglet(p1) === 'kara' && !(await ferme(p1)) && await p1.$eval('#sg-fini', e => !!e.offsetWidth)), 'Lulu a trouvé : l\'onglet Proposer s\'ouvre tout seul, avec un message');
if (process.env.CAPTURES) { await p1.bringToFront(); await p1.waitForTimeout(500); await p1.screenshot({ path: process.env.CAPTURES + '/proposer-fini.png' }); }
ok(await ferme(p2) && await onglet(p2) === 'jeu', 'Momo cherche encore : toujours fermé pour Momo');
const m1 = await propose(p1, 'blind', 'Zorg deux', 'Bb'), m2 = await propose(p1, 'blind', 'Zorg un', 'Aa'), m3 = await propose(p1, 'blind', 'Zorg trois', 'Cc');
ok(m1 === m2 && m2 === m3 && /^✓ Proposition envoyée/.test(m1), 'suivante, en cours, déjà proposée par un autre : même réponse', [m1, m2, m3]);
ok(/déjà proposé cette chanson\.$/.test(await propose(p1, 'blind', 'Zorg un', 'Aa')) && /3 chansons en attente/.test(await propose(p1, 'blind', 'Zorg cinq', 'Ff')), 'doublon et limite de 3 : mêmes règles, que la chanson soit dans la liste ou non');
const etat39 = await host.evaluate(() => ({ un: data.blind[0].suggestedBy || '', deux: data.players[data.blind[1].suggestedBy].pseudo, n: data.blind.length })); ok(!etat39.un && etat39.deux === 'Lulu' && etat39.n === 4, 'chanson en cours non rattachée, suivante rattachée, pas de doublon', etat39);
const cata = await host.evaluate(() => [catFamilles('blind', true), catFamilles('blind')].map(l => JSON.stringify(l).includes('Liste collée'))); ok(!cata[0] && cata[1], 'catalogue pendant l\'extrait : pas les listes de l\'animateur', cata);
await go(host, '#b-reveal'); ok(await until(async () => !(await ferme(p2))), 'révélation : ouvert pour tous'); ok(await onglet(p1) === 'kara', 'Lulu est en train de proposer : on ne change pas d\'onglet');
await go(host, '#b-next'); ok(await until(async () => await onglet(p1) === 'jeu' && await ferme(p2)), 'extrait suivant : retour au jeu'); ok(!(await ferme(p1)), 'sa propre chanson : rien à répondre, proposition possible');
await rep(p2, 'Zorg deux', 'Bb'); await until(async () => await onglet(p2) === 'kara'); await go(host, '#b-reveal'); ok(await until(async () => await onglet(p2) === 'jeu'), 'rien touché : la révélation ramène au résultat');
await host.evaluate(() => { document.querySelector('nav [data-tab=lyrics]').click(); data.lmode = 'solo'; data.lcand = playersArr().find(p => p.pseudo === 'Lulu').id; save(); render(); document.querySelector('#list-lyrics [data-play="0"]').click(); });
ok(await until(async () => await ferme(p1) && !(await ferme(p2))), 'TCLP : fermé pour la candidate, ouvert pour Momo', [await p1.textContent('#sg-closed'), await p2.textContent('#sg-closed')]);
const envoieLc = p => p.evaluate(() => { document.getElementById('lc-text').value = 'je ne sais pas'; document.getElementById('lc-send').click(); });
await envoieLc(p1); ok(await until(async () => !(await ferme(p1)) && await onglet(p1) === 'kara'), 'réponse envoyée : la candidate peut proposer');
await host.evaluate(() => { document.querySelector('[data-lm=tous]').click(); document.querySelector('#list-lyrics [data-play="0"]').click(); });
ok(await until(async () => await ferme(p1) && await ferme(p2)), 'chacun pour soi : fermé pour tous au départ'); await envoieLc(p2); ok(await until(async () => !(await ferme(p2))) && await ferme(p1), '… ouvert à celui qui a répondu');
await go(host, '#k-suggest'); ok(await until(async () => await ferme(p2) && /fermées pour le moment/.test(await p2.textContent('#sg-closed'))), 'interrupteur de l\'animateur prioritaire'); await go(host, '#k-suggest');
await host.evaluate(() => { data.karaoke = [{ id: 'k9', yt: 'kkkkkkkkkkk', title: 'Chantée', artist: '', singers: [playersArr().find(p => p.pseudo === 'Momo').id], singer: 'Momo' }]; save(); render(); playKaraoke(0); });
ok(await until(async () => await ferme(p2) && !(await ferme(p1))), 'karaoké : celui qui chante attend, les autres proposent');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

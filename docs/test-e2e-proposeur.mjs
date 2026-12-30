// P10 (2) : le joueur qui a proposé la chanson (song.suggestedBy) connaît la réponse.
// Blind test : aucun point, pas compté pour la révélation automatique, pas de bouton « + » pour lui, message sur son téléphone.
// TCLP : moitié des points (candidat et quiz), pas de bonus du plus rapide (il va au plus rapide des autres), virgule à l'affichage.
// La règle tient après rechargement de l'animateur et du joueur.
// Sans serveur PeerJS (faux-peer.js). Prérequis : python3 -m http.server 8080 à la racine.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };
const jsErr = [];
async function newCtx() {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await c.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
  return c;
}
const ctx = await newCtx();
async function mk(name, url, c = ctx) { const p = await c.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.goto(BASE + url); return p; }
const tv = await mk('TV', 'tv.html'); await tv.click('#start-btn');
await until(async () => (await tv.textContent('#code')).trim().length === 4);
const code = (await tv.textContent('#code')).trim();
const host = await mk('HOST', 'remote.html?room=' + code);
ok(await until(() => host.$('#dot.on')), 'animateur connecté');
const P = {};
for (const [nom, av] of [['Proposeur', 'mj'], ['Bea', 'elvis'], ['Cali', 'piaf']]) {
  // même contexte (faux-peer) donc même localStorage : chaque onglet garde « son » joueur dans sessionStorage
  const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(nom + ': ' + e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { const m = sessionStorage.getItem('moi'); if (m) localStorage.setItem('tclp-player', m); else localStorage.removeItem('tclp-player'); });
  await p.goto(BASE + 'player.html?room=' + code);
  await p.fill('#pseudo', nom); await p.$eval('.av-btn[data-id=' + av + ']', e => e.click()); await p.click('#join-btn');
  ok(await until(() => p.$('#s-game:not(.hidden)')), nom + ' connecté');
  await p.evaluate(() => sessionStorage.setItem('moi', localStorage.getItem('tclp-player')));
  P[nom] = p;
}
const data = () => host.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
const idOf = async nom => Object.values((await data()).players).find(p => p.pseudo === nom).id;
const own = await idOf('Proposeur'), bea = await idOf('Bea'), cali = await idOf('Cali');
const score = async id => (await data()).players[id].score;
const LRC = '[00:05.00]premiere ligne du couplet\n[00:10.00]voici la ligne cachee ici\n[00:15.00]et puis la suite encore\n[00:20.00]derniere ligne pour finir';
await host.evaluate(({ own, LRC }) => {
  const d = JSON.parse(localStorage.getItem('tclp-data-v1'));
  d.blind.unshift({ id: 'bt-own', yt: 'aaaaaaaaaaa', title: 'Zorglub Express', artist: 'Les Zorgs', start: 0, suggestedBy: own, proposePar: 'Proposeur' });
  d.lyrics.unshift({ id: 'ly-own', yt: 'bbbbbbbbbbb', title: 'Chanson du proposeur', artist: 'Zorg', lrc: LRC, hideIndex: 1, hideManual: true, suggestedBy: own, proposePar: 'Proposeur' });
  d.settings.levels = true; d.lv = { i: 2, played: [] };            // difficile : 10 points (5 pour le proposeur)
  localStorage.setItem('tclp-data-v1', JSON.stringify(d));
}, { own, LRC });
await host.reload(); ok(await until(() => host.$('#dot.on')), 'animateur reconnecté après ajout des chansons');

console.log('Blind test');
await host.evaluate(() => { document.querySelector('button[data-tab=blind]').click(); document.querySelector('#list-blind [data-play="0"]').click(); });
const p1 = P.Proposeur;
ok(await until(async () => /C'est ta chanson : pas de points pour toi/.test(await p1.textContent('#blind-closed')) && await p1.isHidden('#blind-form')), 'téléphone du proposeur : « C\'est ta chanson », pas de formulaire');
ok(!/Zorglub|Zorgs/.test(await p1.textContent('body')), 'ni titre ni artiste sur son téléphone avant la révélation');
ok(await until(async () => /proposée par/.test(await host.textContent('#b-answers'))), 'animateur prévenu');
ok(!(await host.$('#b-teams [data-pp="' + own + '"]')), 'pas de bouton « + » pour le proposeur (correction à la main)');
for (const nom of ['Bea', 'Cali']) {
  const p = P[nom];
  await until(() => p.isVisible('#blind-form'));
  await p.evaluate(() => { document.getElementById('a-manual').open = true; });
  await p.fill('#a-title', 'Zorglub Express'); await p.fill('#a-artist', 'Les Zorgs'); await p.click('#a-send');
  await until(async () => (await data()).players[nom === 'Bea' ? bea : cali].score > 0);
}
ok(await until(async () => /Zorglub Express/.test(await p1.textContent('#blind-closed')), 8000), 'révélation automatique quand les 2 autres ont trouvé (le proposeur n\'est pas attendu)');
ok(/C'était ta chanson/.test(await p1.textContent('#blind-closed')), 'après la révélation : « C\'était ta chanson »');
ok(await score(own) === 0 && await score(bea) === 5 && await score(cali) === 4, 'points : proposeur 0, bonus aux autres (1er 2+3, 2e 2+2)', [await score(own), await score(bea), await score(cali)]);

console.log('TCLP');
await host.evaluate(() => { document.querySelector('button[data-tab=lyrics]').click(); document.querySelector('#list-lyrics [data-play="0"]').click(); });
ok(/proposée par Proposeur/.test(await host.textContent('#global-alert')), 'animateur prévenu au choix de la chanson');
ok(await until(async () => /proposée par/.test(await host.textContent('#l-own')) && !(await host.$eval('#l-own', e => e.classList.contains('hidden')))), 'animateur prévenu (points réduits)');
ok(await until(() => p1.isVisible('#own-lyrics')), 'proposeur prévenu sur son téléphone');
ok(await P.Bea.isHidden('#own-lyrics'), 'les autres ne voient pas ce message');
await host.evaluate(own => { const c = document.getElementById('l-cand'); c.value = own; c.dispatchEvent(new Event('change')); document.getElementById('l-prop').value = 'voici la ligne cachee ici'; }, own);
await host.evaluate(() => document.getElementById('l-check').click());
ok(await until(async () => await score(own) === 5, 12000), 'candidat proposeur juste : 5 points au lieu de 10', await score(own));
ok(/\+5 points/.test(await host.textContent('#l-award')), 'affiché chez l\'animateur', await host.textContent('#l-award'));
ok(await until(async () => (await p1.textContent('#me-score')).trim() === '5'), 'score « 5 » sur son téléphone', await p1.textContent('#me-score'));

// Quiz (facile : 2 points, quiz permis ; depuis P11 la réponse est le dernier mot, « ici ») : le proposeur répond juste en premier, Bea juste ensuite, Cali faux
await host.evaluate(() => { document.querySelector('[data-lv="0"]').click(); document.getElementById('q-go').click(); });
ok(await until(() => p1.isVisible('#quiz-box')), 'quiz ouvert');
ok(/moitié des points/.test(await p1.textContent('#qz-status')), 'quiz : le proposeur sait que ses points sont réduits', await p1.textContent('#qz-status'));
const pick = async (p, good) => { const btns = await p.$$('#qz-choices [data-c]'); for (const bt of btns) { const t = await bt.textContent(); if (/^[A-D]?ici\s*$/.test(t.trim()) === good) { await bt.click(); return; } } };
await pick(p1, true); await new Promise(r => setTimeout(r, 300));
await pick(P.Bea, true); await new Promise(r => setTimeout(r, 300));
await pick(P.Cali, false);
ok(await until(async () => await score(own) === 6), 'quiz : proposeur +1 sans bonus alors qu\'il est le plus rapide', await score(own));
ok(await score(bea) === 5 + 3, 'quiz : le bonus va au plus rapide des autres (2 + 1)', await score(bea));
ok(await score(cali) === 4, 'quiz : mauvaise réponse, 0', await score(cali));
ok(await until(async () => /\+1 point\b/.test(await p1.textContent('#qz-status'))), 'résultat « +1 point » sur son téléphone', await p1.textContent('#qz-status'));

console.log('Rechargement et reconnexion');
await host.reload(); ok(await until(() => host.$('#dot.on')), 'animateur rechargé');
await host.evaluate(() => document.querySelector('button[data-tab=lyrics]').click());
ok(await until(() => host.$eval('#l-own', e => !e.classList.contains('hidden') && /Proposeur/.test(e.textContent))), 'après rechargement : animateur toujours prévenu');
await p1.reload(); ok(await until(() => p1.$('#s-game:not(.hidden)')), 'proposeur reconnecté');
ok(await until(() => p1.isVisible('#own-lyrics')), 'après reconnexion : proposeur toujours prévenu');
const n = await host.$$eval('#l-teams [data-pp]', l => l.map(x => x.textContent));
ok(n.some(t => /\+1 Proposeur \(6\)/.test(t)) && n.some(t => /\+2 Bea/.test(t)), 'boutons verts : +1 pour le proposeur, +2 pour les autres', n);
// export JSON inchangé dans son format : suggestedBy conservé
ok((await data()).lyrics[0].suggestedBy === own, 'chanson toujours marquée comme proposée');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

// Test P4 : TCLP, le candidat dicte/écrit sur son téléphone, les mots remplissent les blancs, points automatiques annulables.
// Prérequis : voir test-e2e-connexion.mjs (serveur PeerJS local lancé par le test, http.server 8080, Chrome).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };
const jsErr = [];
async function mk(opts, name, init) { const c = await b.newContext(opts); await c.addInitScript(peerCfg); if (init) await c.addInitScript(init); const p = await c.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); return p; }
const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV');
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
// Sons joués, avec le nombre de mots déjà verts à cet instant (P24 : un « ding » par mot juste)
await tv.evaluate(() => { window.__sons = []; const p = TCLP.sons.play; TCLP.sons.play = (k, c) => { window.__sons.push({ k, at: performance.now(), verts: document.querySelectorAll('#lyrics .w.good').length }); return p(k, c); }; });
const dings = () => tv.evaluate(() => window.__sons.filter(x => x.k === 'ding'));
const mob = { viewport: { width: 400, height: 860 }, isMobile: true };
const TRUTH = "je n'ai pas oublié ta voix";
const preset = () => { if (localStorage.getItem('tclp-data-v1')) return; localStorage.setItem('tclp-data-v1', JSON.stringify({ karaoke: [], blind: [], teams: [], players: {},
  lyrics: [{ id: 'l1', title: 'Chanson test', artist: 'Moi', lrc: "[00:00.30]Première ligne ici\n[00:01.50]je n'ai pas oublié ta voix\n[00:05.00]fin de la chanson", hideIndex: 1, hideManual: true }],
  settings: { levels: false }, cur: { karaoke: null, blind: null, lyrics: null } })); };
const rm = await mk(mob, 'HOST', preset); await rm.goto(BASE + 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const P = {};
for (const n of ['Alice', 'Bob']) { const p = await mk(mob, n); await p.goto(BASE + 'player.html?room=' + code); await p.fill('#pseudo', n); await p.$eval('.av-btn[data-id=mj]', e => e.click()); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 }); P[n] = p; }
await rm.$eval('nav [data-tab=lyrics]', e => e.click());
await rm.evaluate(() => { const l = [...document.querySelectorAll('#list-lyrics [data-play]')]; l[l.length - 1].click(); });
await rm.waitForTimeout(500);
const bobId = await P.Bob.evaluate(() => JSON.parse(localStorage.getItem('tclp-player')).id);
await rm.selectOption('#l-cand', bobId);
ok(await until(() => P.Bob.$eval('#lc-box', e => !e.classList.contains('hidden')), 5000), 'Bob (candidat) voit « C\'est à toi »');
ok(await P.Alice.$eval('#lc-box', e => e.classList.contains('hidden')), 'Alice ne le voit pas');
await rm.$eval('#l-start', e => e.click());
ok(await until(() => tv.evaluate(() => document.querySelectorAll('#lyrics .w.blank').length === 7), 8000), 'TV : 7 blancs (n\' et ai séparés comme à la correction)');
ok(!/oublié/.test(await P.Bob.evaluate(() => document.body.innerText + JSON.stringify(localStorage))), 'le téléphone du candidat n\'a jamais la solution');
const bobWrite = async t => { await P.Bob.fill('#lc-text', t); await P.Bob.click('#lc-send'); };
await bobWrite("je n'ai");
ok(await until(async () => (await rm.inputValue('#l-prop')) === "je n'ai", 4000), 'les mots arrivent chez l\'animateur');
ok(await tv.evaluate(() => document.querySelectorAll('#lyrics .w.prop').length) === 0, 'pas encore sur la TV (bouton Afficher)');
await rm.$eval('#l-showprop', e => e.click());
const cells = () => tv.evaluate(() => [...document.querySelector('#lyrics .l.cur').querySelectorAll('.w')].map(e => e.className.replace('w ', '') + ':' + e.textContent));
ok(await until(async () => JSON.stringify(await cells()) === JSON.stringify(['prop:je', 'prop:n\'', 'prop cont:ai', 'blank:', 'blank:', 'blank:', 'blank:']), 4000), 'TV : 3 mots en place, 4 blancs restants', await cells());
await rm.check('#l-direct');
await bobWrite("je n'ai pas oublié ta voix chérie");
ok(await until(async () => (await cells()).some(c => c === 'extra:chérie'), 4000), 'envoi direct + mot en trop signalé', await cells());
await rm.fill('#l-prop', "je n'ai pas oublié ta voix"); await rm.$eval('#l-prop', e => e.dispatchEvent(new Event('input')));
await rm.waitForTimeout(700);
const score = () => rm.evaluate(id => (JSON.parse(localStorage.getItem('tclp-data-v1')).players[id].sc || {}).lyrics || 0, bobId);
await rm.$eval('#l-check', e => e.click());
ok(await until(async () => (await score()) === 1, 12000), 'ligne juste : +1 automatique au candidat', await score());
const d1 = await dings(), ec = d1.slice(1).map((x, i) => x.at - d1[i].at);
ok(d1.length === 7 && d1.every((x, i) => x.verts === i + 1), '7 mots justes : 7 « ding », chacun avec son mot vert', d1.map(x => x.verts));
ok(ec.every(e => e > 600 && e < 1500), 'au rythme des couleurs (environ 0,9 s)', ec.map(Math.round));
ok(await rm.$eval('#l-award', e => !e.classList.contains('hidden') && /Bob/.test(e.textContent)), 'message avec Annuler');
await rm.$eval('#l-award-undo', e => e.click());
ok(await until(async () => (await score()) === 0, 3000), 'Annuler retire les points');
await tv.evaluate(() => { window.__sons = []; });
await rm.fill('#l-prop', "je n'ai pas mangé ta voix"); await rm.waitForTimeout(700); await rm.$eval('#l-check', e => e.click());
ok(await until(() => tv.evaluate(() => window.__sons.some(x => x.k === 'bad')), 12000) && (await dings()).length === 6, 'un mot faux : pas de « ding » pour lui', (await dings()).length);
ok(await P.Bob.$eval('#lc-box', e => e.classList.contains('hidden')), 'après Vérifier, le candidat ne peut plus envoyer');
await P.Bob.$eval('nav [data-tab=board]', e => e.click());
ok(/Qui donne les points/.test(await P.Bob.evaluate(() => document.body.innerText)), 'règle affichée chez le joueur');
await rm.$eval('nav [data-tab=scores]', e => e.click());
ok(/Qui donne les points/.test(await rm.evaluate(() => document.body.innerText)), 'règle affichée chez l\'animateur');
await tv.screenshot({ path: '/tmp/p4-tv.png' });
ok(!jsErr.length, 'aucune erreur JS', jsErr);
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

// Test P14 : minuteur du candidat TCLP (TV, animateur, téléphone du candidat), pause, +15 s, zéro, rechargement, arrêt.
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
const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV', () => { window.__sons = []; const t = setInterval(() => { if (typeof TCLP !== 'undefined' && TCLP.sons && !TCLP.sons.__espion) { const p = TCLP.sons.play; TCLP.sons.play = (k, c) => { window.__sons.push(k); return p(k, c); }; TCLP.sons.__espion = true; clearInterval(t); } }, 50); });
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const mob = { viewport: { width: 400, height: 860 }, isMobile: true };
const TRUTH = "je n'ai pas oublié ta voix";
const preset = () => { if (localStorage.getItem('tclp-data-v1')) return; localStorage.setItem('tclp-data-v1', JSON.stringify({ karaoke: [], blind: [], teams: [], players: {},
  lyrics: [{ id: 'l1', title: 'Chanson test', artist: 'Moi', lrc: "[00:00.30]Première ligne ici\n[00:01.50]je n'ai pas oublié ta voix\n[00:05.00]fin de la chanson", hideIndex: 1, hideManual: true }],
  settings: { levels: false, lChrono: 4 }, cur: { karaoke: null, blind: null, lyrics: null } })); };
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

const tvChrono = () => tv.$eval('#chrono', e => e.classList.contains('hidden') ? '' : e.textContent);
const secondes = t => Number((t.match(/(\d+) s/) || [])[1]);
const blancs = () => tv.evaluate(() => document.querySelectorAll('#lyrics .w.blank').length);
const score = () => rm.evaluate(id => (JSON.parse(localStorage.getItem('tclp-data-v1')).players[id].sc || {}).lyrics || 0, bobId);
await rm.$eval('#l-start', e => e.click());
ok(await until(async () => /^⏱ \d+ s$/.test(await tvChrono()), 10000), 'TV : le minuteur se lance à l\'arrêt', await tvChrono());
ok(await until(() => P.Bob.$eval('#lc-chrono', e => !e.classList.contains('hidden') && /Il te reste \d+ s/.test(e.textContent)), 4000), 'candidat : temps restant sur son téléphone');
ok(await P.Alice.$eval('#lc-chrono', e => e.checkVisibility()) === false, 'les autres joueurs ne le voient pas');
ok(await rm.$eval('#l-chrono-box', e => !e.classList.contains('hidden')), 'animateur : minuteur et boutons visibles');
ok(await until(async () => /Temps écoulé/.test(await tvChrono()), 8000), 'TV : « Temps écoulé ! » à zéro', await tvChrono());
ok(await until(() => tv.evaluate(() => window.__sons.includes('temps')), 3000), 'TV : un son à zéro');
ok(await tv.evaluate(() => { const s = window.__sons, t = s.slice(0, s.indexOf('temps')); return t.filter(x => x === 'tic').length >= 4 && t.filter(x => x === 'tac').length >= 4 && !s.slice(s.indexOf('temps')).some(x => x === 'tic'); }), 'TV : « tic, tac » pendant les 5 dernières secondes, avant la fin', await tv.evaluate(() => window.__sons.join(' ')));
ok(await until(async () => /Temps écoulé/.test(await P.Bob.textContent('#lc-chrono')), 3000), 'candidat : « Temps écoulé ! »');
ok((await blancs()) === 7 && (await score()) === 0, 'rien révélé, aucun point retiré', [await blancs(), await score()]);
await rm.$eval('#l-chrono-plus', e => e.click());
ok(await until(async () => { const s = secondes(await tvChrono()); return s >= 13 && s <= 15; }, 3000), '+15 s après zéro : repart', await tvChrono());
await rm.$eval('#l-chrono-pause', e => e.click());
ok(await until(async () => /^⏸/.test(await tvChrono()), 3000), 'pause : affichée sur la TV', await tvChrono());
const fige = secondes(await tvChrono()); await rm.waitForTimeout(1500);
ok(secondes(await tvChrono()) === fige, 'pause : le temps ne bouge plus', [fige, await tvChrono()]);
ok(/⏸/.test(await P.Bob.textContent('#lc-chrono')), 'pause : aussi chez le candidat');
await rm.$eval('#l-chrono-plus', e => e.click());
ok(await until(async () => secondes(await tvChrono()) === fige + 15, 3000), '+15 s en pause', [fige, await tvChrono()]);
// rechargement de l'animateur : le minuteur (en pause) reste juste
await rm.reload(); await rm.waitForSelector('#dot.on', { timeout: 15000 }); await rm.$eval('nav [data-tab=lyrics]', e => e.click()); await rm.waitForTimeout(800);
ok(secondes(await tvChrono()) === fige + 15 && /^⏸/.test(await tvChrono()), 'rechargement : minuteur en pause intact sur la TV', await tvChrono());
ok((await rm.textContent('#l-chrono')).includes(String(fige + 15)), 'rechargement : minuteur retrouvé chez l\'animateur', await rm.textContent('#l-chrono'));
await rm.$eval('#l-chrono-pause', e => e.click());
ok(await until(async () => /^⏱/.test(await tvChrono()) && secondes(await tvChrono()) < fige + 15, 3000), 'relancer : le décompte reprend', await tvChrono());
await rm.reload(); await rm.waitForSelector('#dot.on', { timeout: 15000 }); await rm.$eval('nav [data-tab=lyrics]', e => e.click()); await rm.waitForTimeout(800);
const s2 = secondes(await tvChrono());
ok(/^⏱/.test(await tvChrono()) && s2 >= fige + 7 && s2 <= fige + 14, 'rechargement en marche : le temps continue juste', await tvChrono());
await tv.screenshot({ path: '/tmp/p14-tv.png' });
await P.Bob.screenshot({ path: '/tmp/p14-candidat.png' });
await rm.screenshot({ path: '/tmp/p14-animateur.png' });
// Vérifier arrête le minuteur
await rm.fill('#l-prop', 'pas du tout ça'); await rm.$eval('#l-check', e => e.click());
ok(await until(async () => (await tvChrono()) === '', 3000), 'Vérifier : minuteur arrêté sur la TV');
ok(await until(() => P.Bob.$eval('#lc-chrono', e => !e.checkVisibility()), 3000), 'Vérifier : plus de minuteur chez le candidat');
// 0 = pas de minuteur
await rm.$eval('[data-tab=data]', e => e.click()); await rm.fill('#d-chrono', '0'); await rm.$eval('#d-chrono', e => e.dispatchEvent(new Event('change')));
await rm.$eval('nav [data-tab=lyrics]', e => e.click()); await rm.waitForTimeout(300);
await rm.$eval('#l-start', e => e.click());
ok(await until(() => rm.$eval('#l-stop-alert', e => !e.classList.contains('hidden')), 10000), 'nouvel arrêt sur la ligne');
await rm.waitForTimeout(800);
ok((await tvChrono()) === '', 'réglage 0 : pas de minuteur');
ok(!jsErr.length, 'aucune erreur JS', jsErr);
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

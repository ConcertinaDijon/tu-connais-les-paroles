// Test P6 : sons d'ambiance (animateur) et réactions des joueurs (anti-abus : 10 s, pas de cascade, interrupteur, blind test).
// Prérequis : voir test-e2e-connexion.mjs (serveur PeerJS local lancé par le test, http.server 8080, Chrome).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
// Espion audio sur la TV : compte les oscillateurs et sources créés
const audioSpy = () => { window.__osc = 0; const P = (window.AudioContext || window.webkitAudioContext).prototype; const o = P.createOscillator, s = P.createBufferSource;
  P.createOscillator = function () { window.__osc++; return o.call(this); }; P.createBufferSource = function () { window.__osc++; return s.call(this); }; };
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };
const jsErr = [];
async function mk(opts, name, init) { const c = await b.newContext(opts); await c.addInitScript(peerCfg); if (init) await c.addInitScript(init); const p = await c.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); return p; }
const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV', audioSpy);
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const mob = { viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2 };
const rm = await mk(mob, 'HOST'); await rm.goto(BASE + 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const P = {};
for (const n of ['Alice', 'Bob']) { const p = await mk(mob, n); await p.goto(BASE + 'player.html?room=' + code); await p.fill('#pseudo', n); await p.click('.av-btn[data-id=mj]'); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 }); P[n] = p; }
ok(await rm.$eval('#sfx-bar', e => e.offsetParent !== null) && await rm.$eval('#tr-more', e => !e.contains(document.getElementById('cue-good'))), 'boutons d\'effets visibles sans déplier « Plus »');
const osc = () => tv.evaluate(() => window.__osc);
for (const k of ['applause', 'rires', 'huees', 'tambour', 'suspense', 'fanfare', 'ohnon']) {
  const n0 = await osc(); await rm.evaluate(k => document.querySelector(`[data-sfx="${k}"]`).click(), k);
  ok(await until(async () => (await osc()) > n0, 3000), 'effet « ' + k + ' » joué par la TV');
}
await rm.waitForTimeout(3800);
await P.Alice.click('[data-react=coeur]');
ok(await until(() => tv.evaluate(() => /Alice/.test(document.getElementById('reacts').textContent) && /❤️/.test(document.getElementById('reacts').textContent)), 3000), 'réaction d\'Alice : avatar + ❤️ sur la TV');
await P.Bob.click('[data-react=rire]');
ok(await until(async () => /autre son/.test(await P.Bob.textContent('#react-status')), 3000), 'pas de cascade : Bob doit attendre la fin du son', await P.Bob.textContent('#react-status'));
await P.Alice.waitForTimeout(2500);
ok(await P.Alice.$eval('[data-react=bravo]', e => e.disabled), 'Alice : boutons grisés 10 s');
await P.Alice.evaluate(() => { const b = document.querySelector('[data-react=bravo]'); b.disabled = false; b.click(); });
ok(await until(async () => /Encore \d+ s/.test(await P.Alice.textContent('#react-status')), 3000), 'Alice : refusé par l\'animateur avant 10 s', await P.Alice.textContent('#react-status'));
await rm.$eval('#sfx-players', e => e.click());
ok(await until(() => P.Bob.$eval('[data-react=rire]', e => e.disabled), 3000) && /coupés/.test(await P.Bob.textContent('#react-status')), 'interrupteur : sons des joueurs coupés');
await rm.$eval('#sfx-players', e => e.click());
// blind test en cours : chut
await rm.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')); });
await rm.$eval('nav [data-tab=blind]', e => e.click()); await rm.evaluate(() => document.querySelector('[data-mode=prep]').click());
await rm.$eval('[data-add=blind]', e => e.click()); await rm.fill('#dlg-form [name=yt]', 'https://youtu.be/abcdefghijk'); await rm.fill('#dlg-form [name=title]', 'Thriller'); await rm.$eval('#dlg-ok', e => e.click()); await rm.waitForTimeout(400);
await rm.evaluate(() => document.querySelector('[data-mode=anim]').click()); await rm.$eval('#list-blind [data-play="0"]', e => e.click());
ok(await until(async () => /Chut/.test(await P.Bob.textContent('#react-status')), 4000), 'pendant un extrait de blind test : sons des joueurs coupés', await P.Bob.textContent('#react-status'));
await rm.$eval('#b-reveal', e => e.click());
ok(await until(() => P.Bob.$eval('[data-react=rire]', e => !e.disabled), 4000), 'après la révélation : de nouveau permis');
await rm.evaluate(() => scrollTo(0, 0)); await rm.screenshot({ path: '/tmp/p6-host.png' });
await P.Bob.evaluate(() => document.getElementById('react-box').scrollIntoView()); await P.Bob.screenshot({ path: '/tmp/p6-player.png' });
ok(!jsErr.length, 'aucune erreur JS', jsErr);
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

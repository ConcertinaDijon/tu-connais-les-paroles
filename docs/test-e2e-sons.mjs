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
for (const n of ['Alice', 'Bob']) { const p = await mk(mob, n); await p.goto(BASE + 'player.html?room=' + code); await p.fill('#pseudo', n); await p.$eval('.av-btn[data-id=mj]', e => e.click()); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 }); P[n] = p; }
ok(await rm.$eval('#sfx-bar', e => e.offsetParent !== null) && await rm.$eval('#tr-more', e => !e.contains(document.getElementById('cue-good'))), 'boutons d\'effets visibles sans déplier « Plus »');
const osc = () => tv.evaluate(() => window.__osc);
for (const k of ['applause', 'rires', 'huees', 'tambour', 'suspense', 'fanfare', 'ohnon']) {
  const n0 = await osc(); await rm.evaluate(k => document.querySelector(`[data-sfx="${k}"]`).click(), k);
  ok(await until(async () => (await osc()) > n0, 3000), 'effet « ' + k + ' » joué par la TV');
}
// P24 : aucun son de plus de 3 s (fichiers et synthèse de secours), tous les fichiers servis
const durees = await tv.evaluate(async () => {
  const out = {};
  for (const sec of [false, true]) for (const k of [...TCLP.sons.kinds(), 'jingle']) {
    const f0 = window.fetch; if (sec) window.fetch = () => Promise.reject(new Error('hors ligne'));
    const c = new OfflineAudioContext(1, 44100 * 6, 44100); await TCLP.sons.preload(c); TCLP.sons.play(k, c); window.fetch = f0;
    const x = (await c.startRendering()).getChannelData(0); let n = x.length; while (n && Math.abs(x[n - 1]) < 1e-3) n--;
    out[k + (sec ? ' (secours)' : '')] = Math.round(n / 441) / 100;
  }
  return out;
});
ok(Object.entries(durees).every(([k, d]) => d > (/^t[ai]c/.test(k) ? .02 : .1) && d <= 3.06), 'tous les sons s\'entendent et durent 3 s au plus', durees);
ok(await tv.evaluate(async () => { const c = new OfflineAudioContext(1, 44100, 44100); await TCLP.sons.preload(c); return Object.keys(TCLP.sons.fichiers()).every(k => TCLP.sons.loaded(k)); }), 'tous les fichiers de sons/ se chargent');
ok(/Flop/.test(await P.Alice.textContent('[data-react=moque]')) && /Bisou/.test(await P.Alice.textContent('[data-react=coeur]')), 'téléphone : « Flop » et « Bisou »');
await tv.evaluate(() => { window.__sons = []; const p = TCLP.sons.play; TCLP.sons.play = (k, c) => { window.__sons.push(k); return p(k, c); }; });
await rm.waitForTimeout(3200);
await P.Alice.click('[data-react=coeur]');
ok(await until(() => tv.evaluate(() => /Alice/.test(document.getElementById('reacts').textContent) && /😘/.test(document.getElementById('reacts').textContent) && window.__sons.includes('bisou')), 3000), 'réaction d\'Alice : bisou, avatar + 😘 sur la TV');
await rm.$eval('[data-sfx=tambour]', e => e.click()); await rm.waitForTimeout(100);
await P.Bob.click('[data-react=rire]');
ok(await until(async () => /N'abusez pas des Wizz ! .*autre son/.test(await P.Bob.textContent('#react-status')), 3000), 'pas de cascade : Bob doit attendre la fin du son', await P.Bob.textContent('#react-status'));
await P.Alice.waitForTimeout(2500);
ok(await P.Alice.$eval('[data-react=bravo]', e => e.disabled) && /N'abusez pas des Wizz ! .* \d+ s/.test(await P.Alice.textContent('#react-status')), 'Alice : boutons grisés 10 s, « N\'abusez pas des Wizz ! »', await P.Alice.textContent('#react-status'));
await P.Alice.evaluate(() => { const b = document.querySelector('[data-react=bravo]'); b.disabled = false; b.click(); });
ok(await until(async () => /N'abusez pas des Wizz ! (Encore|.* dans) \d+ s/.test(await P.Alice.textContent('#react-status')), 3000), 'Alice : refusé par l\'animateur avant 10 s', await P.Alice.textContent('#react-status'));
await rm.$eval('#sfx-players', e => e.click());
ok(await until(() => P.Bob.$eval('[data-react=rire]', e => e.disabled), 3000) && /coupés/.test(await P.Bob.textContent('#react-status')), 'interrupteur : sons des joueurs coupés');
await rm.$eval('#sfx-players', e => e.click());
ok(!/Wizz/.test(await P.Bob.textContent('#react-status')), 'sons coupés par l\'animateur : pas de message Wizz');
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

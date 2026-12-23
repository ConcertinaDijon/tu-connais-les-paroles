// Test P5 : boutons de décalage (−5 / −0,25 / 0 / +0,25 / +5), sens du décalage et arrêt automatique qui le suit.
// Prérequis : voir test-e2e-connexion.mjs (serveur PeerJS local lancé par le test, http.server 8080, Chrome).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const jsErr = [];
async function mk(opts, name, init) { const c = await b.newContext(opts); await c.addInitScript(peerCfg); if (init) await c.addInitScript(init); const p = await c.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); return p; }
const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV');
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const preset = () => { if (localStorage.getItem('tclp-data-v1')) return; localStorage.setItem('tclp-data-v1', JSON.stringify({ karaoke: [], blind: [], teams: [], players: {},
  lyrics: [{ id: 'l1', title: 'Chanson test', artist: 'Moi', lrc: "[00:00.50]ligne un\n[00:01.50]ligne deux\n[00:02.50]ligne cachée ici\n[00:09.00]fin", hideIndex: 2, hideManual: true }],
  settings: { levels: false }, cur: { karaoke: null, blind: null, lyrics: null } })); };
const rm = await mk({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2 }, 'HOST', preset);
await rm.goto(BASE + 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
await rm.$eval('nav [data-tab=lyrics]', e => e.click());
await rm.evaluate(() => { const l = [...document.querySelectorAll('#list-lyrics [data-play]')]; l[l.length - 1].click(); });
await rm.waitForTimeout(400);
const off = v => rm.evaluate(v => document.querySelector(`#l-panel [data-off="${v}"]`).click(), v);
await off('5'); await off('0.25'); ok(await rm.textContent('#l-offset') === '+5,25 s', '+5 puis +0,25', await rm.textContent('#l-offset'));
await off('0'); ok(await rm.textContent('#l-offset') === '0 s', 'bouton 0');
await off('-5'); ok(await rm.textContent('#l-offset') === '-5 s', '−5');
await off('0'); await off('5');                                   // +5 s : paroles affichées 5 s plus tard
ok(/en avance.*\+.*en retard.*−/.test(await rm.$eval('#l-panel .off-help', e => e.textContent)), 'aide claire affichée');
await rm.$eval('#l-start', e => e.click()); const t0 = Date.now();
await tv.waitForTimeout(3200);
const cur = () => tv.evaluate(() => (document.querySelector('#lyrics .l.cur') || {}).textContent || '');
ok(!/ligne deux/.test(await cur()), 'à 3 s avec +5 s : « ligne deux » pas encore affichée (paroles retardées)', await cur());
ok(await tv.evaluate(() => document.getElementById('stopflash').classList.contains('hidden')), 'pas d\'arrêt à 2,5 s : l\'arrêt suit le décalage');
await tv.waitForFunction(() => !document.getElementById('stopflash').classList.contains('hidden'), null, { timeout: 10000 });
const t = (Date.now() - t0) / 1000;
ok(t > 6.8 && t < 9, 'arrêt automatique vers 7,5 s (2,5 + 5)', t);
await rm.evaluate(() => document.querySelector('#l-panel .off-box').scrollIntoView({ block: 'center' }));
await rm.screenshot({ path: '/tmp/p5-phone.png' });
ok(!jsErr.length, 'aucune erreur JS', jsErr);
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

// Test « joueur sur Chrome » (journal du 24/12) : Chrome cache son adresse locale (xxxx.local, mDNS) tant que le micro
// n'est pas autorisé, et Chrome Android ne sait pas lire ces noms → pas de liaison directe avec une TV Firefox.
// Attendu : en rejoignant, le joueur Chrome autorise le micro, puis sa liaison annonce une vraie adresse locale.
// Prérequis : voir test-e2e-connexion.mjs. Le bac à sable ne peut pas reproduire la panne d'Android, seulement le correctif.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
const hostCands = p => p.evaluate(() => { const c = window.__conn && window.__conn.peerConnection; return c && c.localDescription ? c.localDescription.sdp.split('\n').filter(l => / typ host/.test(l) && / udp /i.test(l)).map(l => l.split(' ')[4]) : []; });
const spy = () => { let P; Object.defineProperty(window, 'Peer', { configurable: true, get: () => P, set: v => { P = v; const cn = v.prototype.connect; v.prototype.connect = function (...a) { return window.__conn = cn.apply(this, a); }; } }); };
async function run(args, label, expectMic) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', ...args] });
  const mk = async o => { const c = await b.newContext(o); await c.addInitScript(peerCfg); await c.addInitScript(spy); return c.newPage(); };
  const tv = await mk({ viewport: { width: 1280, height: 720 } }); await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
  await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
  const code = await tv.textContent('#code');
  const p = await mk({ viewport: { width: 390, height: 844 }, isMobile: true }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'player.html?room=' + code);
  await p.fill('#pseudo', 'Chromé'); await p.$eval('.av-btn[data-id=mj]', e => e.click()); await p.click('#join-btn');
  console.log(label);
  ok(await p.waitForSelector('#s-game:not(.hidden)', { timeout: 30000 }).then(() => true, () => false), 'le joueur rejoint la partie');
  const mic = await p.evaluate(() => TCLP.journal.list().find(e => /Micro (autorisé|refusé)/.test(e.m))?.m || '');
  const cands = await hostCands(p);
  if (expectMic) { ok(!/refusé/.test(mic), 'micro autorisé (déjà accordé ici, donc pas redemandé)', mic); ok(cands.length && cands.every(a => !/\.local$/.test(a)), 'adresse locale réelle annoncée (plus de .local)', cands); }
  else { ok(/refusé/.test(mic), 'micro refusé : noté au journal, sans bloquer', mic); ok(cands.some(a => /\.local$/.test(a)), 'adresse cachée (.local), comme avant', cands); }
  if (!expectMic) {   // joueur déjà inscrit qui revient (rechargement) : connexion automatique, le micro doit être redemandé aussi
    await p.reload(); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 30000 }).catch(() => {});
    await new Promise(r => setTimeout(r, 2000));
    ok((await p.evaluate(() => TCLP.journal.list().filter(e => /Micro refusé/.test(e.m)).length)) >= 2, 'retour automatique (sans toucher « Rejoindre ») : micro redemandé');
    ok(/^WebRTC \w+, ici .+, en face .+/.test(await p.evaluate(() => TCLP.journal.connState(window.__conn))), 'journal : adresses annoncées résumées', await p.evaluate(() => TCLP.journal.connState(window.__conn)));
  }
  ok(!errs.length, 'aucune erreur JS', errs);
  await b.close();
}
await run(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'], 'A. le joueur accepte le micro', true);
await run([], 'B. le joueur refuse le micro', false);
console.log(fails ? `ÉCHECS : ${fails}` : 'TOUT OK');
srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

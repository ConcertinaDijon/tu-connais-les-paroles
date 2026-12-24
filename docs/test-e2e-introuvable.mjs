// Test « TV introuvable » (journal du 24/12) : l'animateur ouvert sans TV ne doit ni remplir le journal ni réessayer
// toutes les 6 s toute la nuit ; pause quand la page est cachée, reprise au retour. Durée ≈ 2 min.
// Prérequis : voir test-e2e-connexion.mjs (`npm i peer playwright-core`, `python3 -m http.server 8080`, Chrome).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
await c.addInitScript(() => {
  localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
  window.__tries = 0; let P;
  Object.defineProperty(window, 'Peer', { configurable: true, get: () => P, set: v => { P = v; const cn = v.prototype.connect; v.prototype.connect = function (...a) { window.__tries++; return cn.apply(this, a); }; } });
  let vis = 'visible'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => vis });
  window.__setVis = v => { vis = v; document.dispatchEvent(new Event('visibilitychange')); };
});
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + 'remote.html?room=ZZZZ');
await wait(65000);
const t1 = await p.evaluate(() => window.__tries), j1 = await p.evaluate(() => TCLP.journal.list().filter(e => /introuvable|peer-unavailable/.test(e.m)).length);
ok(t1 >= 4 && t1 <= 6, 'attente croissante : 4 à 6 essais en 65 s (7 avant, puis 1 toutes les 9 s toute la nuit)', t1);
ok(j1 <= 8, 'journal : au plus 8 lignes « introuvable » (12 avant)', j1);
ok(/page TV est-elle ouverte/.test(await p.textContent('#global-alert')), 'message clair sur l\'écran animateur');
await p.evaluate(() => window.__setVis('hidden'));
await wait(35000);
const t2 = await p.evaluate(() => window.__tries);
ok(t2 - t1 <= 1, 'page cachée : plus d\'essais', t2 - t1);
await p.evaluate(() => window.__setVis('visible'));
await wait(3000);
ok(await p.evaluate(() => window.__tries) > t2, 'retour sur la page : nouvel essai tout de suite');
await p.reload(); await wait(1500);
ok(!(await p.evaluate(() => TCLP.journal.list().slice(-3).some(e => /Lost connection/.test(e.m)))), 'rechargement : pas de fausse « coupure » notée (Chrome ne la produisait pas ; vue avec Firefox Android)');
ok(!errs.length, 'aucune erreur JS', errs);
console.log(fails ? `ÉCHECS : ${fails}` : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

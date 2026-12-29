// Test de connexion (P1) : 1 TV, 1 animateur, 8 joueurs, avec coupures (signalisation, réseau d'un joueur, animateur).
// Prérequis : `npm i peer playwright-core` (dossier parent ou ici), `python3 -m http.server 8080` à la racine, Chrome.
// Lancer : node docs/test-e2e-connexion.mjs   (le serveur PeerJS local est lancé et coupé par le test lui-même)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
let srv = null;
const startSrv = () => new Promise(r => { srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] }); srv.stdout.once('data', () => r()); });
const stopSrv = () => new Promise(r => { if (!srv) return r(); srv.once('exit', () => r()); srv.kill('SIGKILL'); srv = null; });
await startSrv();
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
const logs = []; const ctxs = {};
// Espion : garde le Peer (window.__peer) et les connexions (window.__conns) pour simuler des pannes muettes
const spy = () => { let P; Object.defineProperty(window, 'Peer', { configurable: true, get: () => P, set: v => { P = v; window.__conns = [];
  const ec = v.prototype.emit; v.prototype.emit = function (ev, ...a) { window.__peer = this; if (ev === 'connection') window.__conns.push(a[0]); return ec.call(this, ev, ...a); };
  const cn = v.prototype.connect; v.prototype.connect = function (...a) { if (window.__blockConnect) { const f = { on() {}, send() {}, close() {}, open: false, fake: true }; return f; } const c = cn.apply(this, a); window.__conns.push(c); return c; }; } }); };
async function mk(opts, name) { const c = await b.newContext(opts); ctxs[name] = c; await c.addInitScript(peerCfg); await c.addInitScript(spy); const p = await c.newPage();
  p.on('pageerror', e => logs.push(name + ' ERR: ' + e.message)); return p; }
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms, step = 250) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await wait(step); } return false; };

const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV');
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const mob = { viewport: { width: 390, height: 844 }, isMobile: true };
const online = () => tv.evaluate(() => document.querySelectorAll('#roster .pl').length);

console.log('A. 8 joueurs rejoignent');
const ps = [];
const avs = ['mj', 'napoleon', 'elvis', 'piaf', 'robot', 'alien', 'licorne', 'patate'];
for (let i = 0; i < 8; i++) {
  const p = await mk(mob, 'P' + i); await p.goto(BASE + 'player.html?room=' + code);
  await p.fill('#pseudo', 'Joueur' + i); await p.$eval('.av-btn[data-id=' + avs[i] + ']', e => e.click()); await p.click('#join-btn'); ps.push(p);
}
ok(await until(async () => (await Promise.all(ps.map(p => p.$eval('#s-game', e => !e.classList.contains('hidden'))))).every(Boolean), 40000), '8 joueurs sur l\'écran de jeu');
ok(await until(async () => (await online()) === 8, 10000), 'la TV en compte 8');

console.log('B. animateur');
const host = await mk(mob, 'HOST'); await host.goto(BASE + 'remote.html?room=' + code); await host.waitForSelector('#dot.on', { timeout: 15000 });
ok(await until(() => host.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('tclp-data-v1')||'{}').players||{}).length === 8), 8000), 'l\'animateur voit 8 joueurs');
// donne des points pour vérifier la conservation
await host.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')); const k = Object.keys(d.players)[0]; d.players[k].score = 7; localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await host.reload(); await host.waitForSelector('#dot.on', { timeout: 15000 });
ok(await until(async () => (await online()) === 8, 8000), 'rechargement animateur : TV garde 8 joueurs');

console.log('C. coupure du service de signalisation (5 s)');
await stopSrv(); await wait(5000); await startSrv();
ok(await until(async () => (await online()) === 8, 30000), 'après coupure : les 8 joueurs restent connectés');
ok(await until(() => host.$eval('#dot', e => e.classList.contains('on')), 20000), 'après coupure : animateur connecté');
const p9 = await mk(mob, 'P8'); await p9.goto(BASE + 'player.html?room=' + code);
await p9.fill('#pseudo', 'Retardataire'); await p9.$eval('.av-btn[data-id=mj]', e => e.click()); await p9.click('#join-btn');
ok(await until(() => p9.$eval('#s-game', e => !e.classList.contains('hidden')), 30000), 'après coupure : un nouveau joueur peut rejoindre (signalisation rétablie)');
ps.push(p9);

console.log('D. un joueur perd le réseau 25 s (veille)');
await ctxs.P3.setOffline(true); await wait(25000); await ctxs.P3.setOffline(false);
ok(await until(async () => (await online()) === 9, 40000), 'le joueur revient sans ressaisir son pseudo');
ok(await ps[3].$eval('#s-game', e => !e.classList.contains('hidden')), 'il est resté sur l\'écran de jeu');

console.log('E. l\'animateur perd le réseau 25 s pendant une chanson');
await host.evaluate(() => document.querySelector('[data-add=karaoke]') && 0);
await ctxs.HOST.setOffline(true); await wait(25000); await ctxs.HOST.setOffline(false);
ok(await until(() => host.$eval('#dot', e => e.classList.contains('on')), 40000), 'l\'animateur se reconnecte seul');
ok(await until(async () => (await online()) === 9, 10000), 'les joueurs sont toujours là');
const sc = await host.evaluate(() => Object.values(JSON.parse(localStorage.getItem('tclp-data-v1')).players).map(p => p.score));
ok(sc.includes(7), 'score conservé');

console.log('G. longue coupure de la signalisation (25 s) : la TV garde son code et ses connexions');
const code0 = await tv.textContent('#code');
await stopSrv(); await wait(25000); await startSrv();
ok(await until(async () => (await online()) === 9, 40000), 'les 9 joueurs sont toujours connectés');
ok(await tv.textContent('#code') === code0, 'le code de salle n\'a pas changé');
ok(await until(() => host.$eval('#dot', e => e.classList.contains('on')), 30000), 'animateur connecté');
const p10 = await mk(mob, 'P9'); await p10.goto(BASE + 'player.html?room=' + code0);
await p10.fill('#pseudo', 'Dixieme'); await p10.$eval('.av-btn[data-id=mj]', e => e.click()); await p10.click('#join-btn');
ok(await until(() => p10.$eval('#s-game', e => !e.classList.contains('hidden')), 40000), 'un nouveau joueur peut encore rejoindre');
ps.push(p10);

console.log('H. erreur réseau de signalisation côté TV (simulée) : pas de destruction des connexions');
await tv.evaluate(() => window.__peer.emit('error', Object.assign(new Error('x'), { type: 'network' })));
await wait(8000);
ok((await online()) === 10 && await tv.textContent('#code') === code0, 'les 10 joueurs et le code sont intacts');

console.log('I. liaison morte sans fermeture (veille) : détectée et reprise');
await ps[1].evaluate(() => window.__conns.forEach(c => { c._handleDataMessage = () => {}; c.send = () => {}; }));
ok(await until(async () => (await online()) === 9, 40000), 'la TV détecte le silence du joueur');
ok(await until(async () => (await online()) === 10, 40000), 'le joueur se reconnecte seul');
await host.evaluate(() => { window.__old = window.__conns.slice(); window.__conns.forEach(c => { c._handleDataMessage = () => {}; c.send = () => {}; }); });
ok(await until(() => host.evaluate(() => { const c = window.__conns[window.__conns.length - 1]; return !window.__old.includes(c) && c.open; }), 60000), 'l\'animateur reprend une liaison neuve');

console.log('J. le canal ne s\'ouvre jamais : délai limite puis reprise automatique');
const pj = await mk(mob, 'PJ'); await pj.goto(BASE + 'player.html?room=' + code0);
await pj.evaluate(() => { window.__blockConnect = true; });
await pj.fill('#pseudo', 'Bloque'); await pj.$eval('.av-btn[data-id=mj]', e => e.click()); await pj.click('#join-btn');
// (sur Chrome, « Autorise le micro… » s'affiche d'abord : on attend le message de panne, pas n'importe quel message)
ok(await until(() => pj.$eval('#join-msg', e => !e.classList.contains('hidden') && e.textContent.length > 10 && !/^Autorise le micro/.test(e.textContent)), 70000), 'message clair affiché (plus de « Connexion… » éternel)');
ok(await until(() => pj.evaluate(() => TCLP.journal.list().some(e => /lente \(service joint, WebRTC/.test(e.m))), 20000), 'journal : la panne dit où ça bloque (service joint, WebRTC pas commencé)');
await pj.evaluate(() => { window.__blockConnect = false; });
ok(await until(() => pj.$eval('#s-game', e => !e.classList.contains('hidden')), 40000), 'dès que le réseau revient, la connexion se fait seule');

console.log('F. TV introuvable : message clair et bouton Réessayer');
const px = await mk(mob, 'PX'); await px.goto(BASE + 'player.html?room=ZZZZ');
await px.fill('#pseudo', 'Perdu'); await px.$eval('.av-btn[data-id=mj]', e => e.click()); await px.click('#join-btn');
ok(await until(() => px.$eval('#join-msg', e => !e.classList.contains('hidden') && e.textContent.length > 10 && !/^Autorise le micro/.test(e.textContent)), 30000), 'message affiché');
ok(await px.$eval('#join-btn', e => !e.disabled), 'bouton réactivé (Réessayer)');

console.log(logs.slice(0, 10).join('\n'));
console.log(fails ? `ÉCHECS : ${fails}` : 'TOUT OK');
await b.close(); await stopSrv(); process.exit(fails ? 1 : 0);

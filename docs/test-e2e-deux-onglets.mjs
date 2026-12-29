// Test « même joueur ouvert deux fois » (journal du 25/12, 23h29) : deux onglets (ou deux téléphones) avec le même
// joueur s'éjectaient l'un l'autre toutes les 1 à 3 s (« Joueur reconnecté » en boucle).
// Attendu : le dernier ouvert garde la partie, l'autre s'arrête et propose « Touche ici pour la reprendre ici ».
// Prérequis : voir test-e2e-connexion.mjs.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
const wait = ms => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const tvc = await b.newContext({ viewport: { width: 1280, height: 720 } }); await tvc.addInitScript(peerCfg);
const tv = await tvc.newPage(); await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const pc = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true }); await pc.addInitScript(peerCfg);
const errs = []; const p1 = await pc.newPage(); p1.on('pageerror', e => errs.push(e.message));
await p1.goto(BASE + 'player.html?room=' + code);
await p1.fill('#pseudo', 'Double'); await p1.$eval('.av-btn[data-id=mj]', e => e.click()); await p1.click('#join-btn');
ok(await p1.waitForSelector('#s-game:not(.hidden)', { timeout: 30000 }).then(() => true, () => false), 'onglet 1 : rejoint la partie');
const p2 = await pc.newPage(); p2.on('pageerror', e => errs.push(e.message));   // même navigateur : même joueur enregistré
await p2.goto(BASE + 'player.html?room=' + code);
ok(await p2.waitForSelector('#s-game:not(.hidden)', { timeout: 30000 }).then(() => true, () => false), 'onglet 2 : reprend la partie seul');
await wait(2000);
const n0 = await tv.evaluate(() => TCLP.journal.list().filter(e => /Joueur (re)?connecté : Double/.test(e.m)).length);
await wait(15000);
const n1 = await tv.evaluate(() => TCLP.journal.list().filter(e => /Joueur (re)?connecté : Double/.test(e.m)).length);
ok(n1 === n0, 'pas de boucle : aucune nouvelle reconnexion en 15 s', { avant: n0, apres: n1 });
ok(/ouverte ailleurs/.test(await p1.textContent('#offline')) && await p1.isVisible('#offline'), 'onglet 1 : « Ta partie est ouverte ailleurs » affiché');
ok(!(await p2.isVisible('#offline')), 'onglet 2 : connecté');
await p1.click('#offline');   // le joueur reprend la partie sur le 1er onglet
await p1.waitForFunction(() => document.getElementById('offline').classList.contains('hidden'), null, { timeout: 20000 }).catch(() => {});
await wait(3000);
ok(!(await p1.isVisible('#offline')), 'onglet 1 : repris en touchant le bandeau');
ok(/ouverte ailleurs/.test(await p2.textContent('#offline')) && await p2.isVisible('#offline'), 'onglet 2 : s’arrête à son tour');
ok((await tv.evaluate(() => [...document.querySelectorAll('#roster *')].filter(e => /Double/.test(e.textContent)).length)) >= 1, 'TV : le joueur est toujours dans la liste');
ok(!errs.length, 'aucune erreur JS', errs);
await b.close();
console.log(fails ? `ÉCHECS : ${fails}` : 'TOUT OK');
srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

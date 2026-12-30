// Test du journal des problèmes (P2) : TV + animateur + 2 joueurs. Prérequis : voir test-e2e-connexion.mjs (le serveur PeerJS local est lancé par le test).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 250)); } return false; };
const jsErr = [];
async function mk(opts, name) { const c = await b.newContext(Object.assign({ permissions: ['clipboard-read', 'clipboard-write'] }, opts)); await c.addInitScript(peerCfg); const p = await c.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); return p; }
const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV');
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
await tv.evaluate(() => setTimeout(() => { throw new Error('erreur TV de test'); }));
const mob = { viewport: { width: 390, height: 844 }, isMobile: true };
const host = await mk(mob, 'HOST'); await host.goto(BASE + 'remote.html?room=' + code); await host.waitForSelector('#dot.on', { timeout: 15000 });
const p1 = await mk(mob, 'P1'); await p1.goto(BASE + 'player.html?room=' + code);
await p1.evaluate(() => Promise.reject(new Error('promesse de test')).catch ? setTimeout(() => Promise.reject(new Error('promesse de test'))) : 0);
await p1.fill('#pseudo', 'Lulu'); await p1.$eval('.av-btn[data-id=mj]', e => e.click()); await p1.click('#join-btn'); await p1.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 });
await p1.evaluate(() => TCLP.journal.log('info', 'clé github_pat_ABCDEF123456 et image data:image/jpeg;base64,AAAA'));
const J = () => host.evaluate(() => TCLP.journal.list());
ok(await until(async () => (await J()).some(e => e.r === 'tv' && /erreur TV de test/.test(e.m)), 10000), 'erreur JS de la TV reçue par l\'animateur');
ok(await until(async () => (await J()).some(e => e.r === 'player' && e.p === 'Lulu' && /promesse de test/.test(e.m)), 10000), 'promesse rejetée du joueur reçue, avec son pseudo');
ok(await until(async () => (await J()).some(e => e.r === 'tv' && /Joueur connecté : Lulu/.test(e.m)), 10000), 'connexion du joueur notée par la TV');
const all = JSON.stringify(await J());
ok(!/github_pat_ABC|base64,AAAA/.test(all) && /clé masquée/.test(all), 'clé et image masquées');
const e0 = (await J()).find(e => e.r === 'player');
ok(e0 && e0.b && e0.room === code && e0.at > 0, 'date, navigateur, salle présents', e0 && e0.b);
await host.evaluate(() => { document.querySelector('button[data-tab=data]').click(); document.getElementById('r-journal').open = true; });   // journal repliable (session 35)
await host.waitForTimeout(300);
ok(await host.$$eval('#j-list .j', l => l.length) > 3, 'carte Réglages : journal affiché');
await host.selectOption('#j-filter', 'pb'); await host.waitForTimeout(200);
ok(await host.$$eval('#j-list .j', l => l.every(x => x.classList.contains('pb'))), 'filtre « problèmes seulement »');
await host.evaluate(() => document.getElementById('j-copy').click());
ok(await until(async () => /copié/.test(await host.textContent('#j-count')), 5000), 'copier', await host.textContent('#j-count'));
const n1 = (await J()).length; await host.reload(); await host.waitForSelector('#dot.on', { timeout: 15000 });
ok((await J()).length >= n1, 'survit au rechargement');
await host.evaluate(() => { for (let i = 0; i < 600; i++) TCLP.journal.log('info', 'remplissage ' + i); });
ok((await J()).length === 500, 'limité à 500 entrées');
host.on('dialog', d => d.accept());
await host.evaluate(() => { document.querySelector('button[data-tab=data]').click(); document.getElementById('j-clear').click(); });
{ const jj = await J(); ok(jj.length <= 2, 'vider', jj.length + ' ' + jj.slice(0,5).map(e=>e.r+':'+e.k+':'+e.m).join(' / ')); }
// joueur bloqué : bouton « Copier le diagnostic »
const px = await mk(mob, 'PX'); await px.goto(BASE + 'player.html?room=ZZZZ');
await px.fill('#pseudo', 'Perdu'); await px.$eval('.av-btn[data-id=mj]', e => e.click()); await px.click('#join-btn');
ok(await until(() => px.$eval('#diag-join', e => !e.classList.contains('hidden')), 30000), 'joueur bloqué : bouton visible');
await px.click('#diag-join'); await px.waitForTimeout(300);
const diag = await px.evaluate(() => navigator.clipboard.readText());
ok(/Diagnostic/.test(diag) && /Salle : ZZZZ/.test(diag) && /introuvable/.test(diag), 'diagnostic copié', diag.split('\n').slice(0, 3));
ok(!jsErr.filter(x => !/de test/.test(x)).length, 'aucune autre erreur JS', jsErr);
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

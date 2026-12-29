// Test « joueur iPhone en 5G » (25/12) : la TV répond mais n'annonce aucune adresse joignable hors de son Wi-Fi.
// Attendu : liste de serveurs courte (relais Metered regroupé, relais gratuits écartés), la TV teste et signale son relais
// (journal + Réglages › Relais de l'animateur), et le joueur dont la liaison n'aboutit pas reçoit le bon conseil
// (« connecte-toi au Wi-Fi ») avec un journal qui compte les adresses reçues de la TV.
// Simulation de la panne : le joueur et la TV refusent toutes les adresses reçues (comme un .local illisible).
// Prérequis : voir test-e2e-connexion.mjs (npm i --no-save peer playwright-core ; python3 -m http.server 8080).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
const errs = [];
const mk = async (o, n, extra) => { const c = await b.newContext(o); await c.addInitScript(peerCfg); if (extra) await c.addInitScript(extra); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };

// 1. Liste des serveurs (sans page réseau : calcul pur)
const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV'); await tv.goto(BASE + 'tv.html');
const metered = [{ urls: 'stun:stun.relay.metered.ca:80' }, { urls: 'turn:global.relay.metered.ca:80', username: 'u1', credential: 'p1' },
  { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: 'u1', credential: 'p1' }, { urls: 'turn:global.relay.metered.ca:443', username: 'u1', credential: 'p1' },
  { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: 'u1', credential: 'p1' }, { urls: 'turn:sans-identifiants.example:3478' }];
const sans = await tv.evaluate(() => TCLP.iceServers());
ok(sans.length === 3 && sans.some(x => /openrelay/.test(x.urls.join())) && sans.some(x => /peerjs/.test(x.urls.join())), 'sans relais personnel : STUN + relais gratuits (3 entrées)', sans.length);
const avec = await tv.evaluate(l => { localStorage.setItem('tclp-turn', JSON.stringify(l)); const r = TCLP.iceServers(); localStorage.removeItem('tclp-turn'); return r; }, metered);
ok(avec.length === 2, 'avec le relais Metered : 2 entrées (STUN regroupés, TURN regroupés)', avec.map(x => x.urls.length));
ok(!avec.some(x => /openrelay|peerjs|sans-identifiants/.test(x.urls.join())), 'relais gratuits et TURN sans identifiants écartés');
ok(avec.find(x => x.username === 'u1').urls.length === 4, 'les 4 adresses du relais Metered gardées');
ok(await tv.evaluate(() => { try { new RTCPeerConnection({ iceServers: TCLP.iceServers() }).close(); return true; } catch (e) { return e.message; } }) === true, 'liste acceptée par le navigateur');

// 2. La TV signale son relais (journal + Réglages de l'animateur)
await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
await tv.waitForFunction(() => TCLP.journal.list().some(e => /Relais de la TV/.test(e.m)), null, { timeout: 10000 }).catch(() => {});
ok(await tv.evaluate(() => TCLP.journal.list().some(e => /Relais de la TV : aucun relais personnel/.test(e.m))), 'TV : « aucun relais personnel » au journal');
const host = await mk({ viewport: { width: 390, height: 844 }, isMobile: true }, 'HOST'); await host.goto(BASE + 'remote.html?room=' + code); await host.waitForSelector('#dot.on', { timeout: 15000 });
await host.waitForFunction(() => /TV : aucun relais/.test(document.getElementById('t-tv').textContent), null, { timeout: 8000 }).catch(() => {});
ok(/TV : aucun relais/.test(await host.textContent('#t-tv')), 'animateur : état du relais de la TV affiché', await host.textContent('#t-tv'));
await host.evaluate(() => { document.querySelector('button[data-tab=data]').click(); document.getElementById('r-relais').open = true; });
await host.fill('#t-turn', JSON.stringify(metered.slice(0, 3)));
await host.evaluate(() => document.getElementById('t-save').click());
await host.waitForFunction(() => /injoignable depuis la TV/.test(document.getElementById('t-tv').textContent), null, { timeout: 15000 }).catch(() => {});
ok(/injoignable depuis la TV/.test(await host.textContent('#t-tv')), 'relais reçu : la TV le teste (injoignable depuis le bac à sable)', await host.textContent('#t-tv'));
await host.fill('#t-turn', ''); await host.evaluate(() => document.getElementById('t-save').click());
await tv.waitForFunction(() => !localStorage.getItem('tclp-turn'), null, { timeout: 5000 }).catch(() => {});

// 3. Joueur dont la liaison n'aboutit pas alors que la TV a répondu
const refuse = () => { RTCPeerConnection.prototype.addIceCandidate = function () { return Promise.reject(new DOMException('adresse illisible', 'OperationError')); }; };
await tv.evaluate(refuse);                 // des deux côtés, sinon l'un découvre l'autre en direct (adresse « prflx »)
const p = await mk({ viewport: { width: 390, height: 844 }, isMobile: true }, 'JOUEUR', refuse);
await p.goto(BASE + 'player.html?room=' + code);
await p.fill('#pseudo', 'Yo man'); await p.$eval('.av-btn[data-id=mj]', e => e.click()); await p.click('#join-btn');
await p.waitForFunction(() => /lente/.test(document.getElementById('join-msg').textContent), null, { timeout: 30000 }).catch(() => {});
const msg = await p.textContent('#join-msg');
ok(/Wi-Fi de la maison/.test(msg), 'conseil : se connecter au Wi-Fi de la télé', msg);
const j = await p.evaluate(() => TCLP.journal.list().find(e => /lente/.test(e.m))?.m || '');
ok(/en face \d+ \w+.*refusée/.test(j) && !/pas de réponse/.test(j), 'journal : adresses de la TV comptées, refus notés', j);
ok(!errs.length, 'aucune erreur JS', errs);
console.log(fails ? `ÉCHECS : ${fails}` : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

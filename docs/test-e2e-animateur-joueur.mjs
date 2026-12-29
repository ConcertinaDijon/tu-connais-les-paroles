// Test : animateur joueur au blind test (session 60). Titres et réponses cachés sur la télécommande jusqu'à la révélation,
// réponse de l'animateur comptée comme celle d'un joueur (points, bulle TV), extrait suivant enchaîné tout seul.
// Prérequis : voir test-e2e-connexion.mjs (serveur PeerJS local lancé par le test, http.server 8080, Chrome).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const wav = (() => { const sr = 8000, n = sr * 60, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(6000 * Math.sin(i / 9)), 44 + i * 2); return b; })();
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };
const jsErr = [];
async function mk(opts, name) { const c = await b.newContext(opts); await c.addInitScript(peerCfg); const p = await c.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); return p; }
const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV');
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const mob = { viewport: { width: 400, height: 860 }, isMobile: true, deviceScaleFactor: 2 };
const rm = await mk(mob, 'HOST'); await rm.goto(BASE + 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const names = ['Alice'], P = {};
for (const n of names) { const p = await mk(mob, n); await p.goto(BASE + 'player.html?room=' + code); await p.fill('#pseudo', n); await p.$eval('.av-btn[data-id=mj]', e => e.click()); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 }); P[n] = p; }
const addSong = async (title, artist) => {
  await rm.$eval('[data-add=blind]', e => e.click());
  await rm.setInputFiles('#media-file', { name: title + '.wav', mimeType: 'audio/wav', buffer: wav });
  await rm.fill('#dlg-form [name=title]', title); await rm.fill('#dlg-form [name=artist]', artist); await rm.$eval('#dlg-ok', e => e.click()); await rm.waitForTimeout(400);
};
await rm.$eval('nav [data-tab=blind]', e => e.click());
await rm.evaluate(() => document.querySelector('[data-mode=prep]').click());
await addSong('Words', 'Indochine'); await addSong('Thriller', 'Michael Jackson');
await rm.waitForFunction(() => (document.querySelector('#list-blind').textContent.match(/sur la TV/g) || []).length >= 2, null, { timeout: 30000 });
await rm.evaluate(() => document.querySelector('[data-mode=anim]').click());
await rm.evaluate(() => document.querySelector('#tab-blind [data-mode=anim]').click());
// Mode animateur joueur : pseudo « Lili », extrait suivant 5 s après la révélation
await rm.$eval('#b-hostplay', e => e.click()); await rm.$eval('#b-host-cfg', d => d.open = true);
await rm.fill('#b-host-pseudo', 'Lili'); await rm.$eval('#b-host-pseudo', e => e.dispatchEvent(new Event('change')));
await rm.fill('#b-autonext', '5'); await rm.$eval('#b-autonext', e => e.dispatchEvent(new Event('change')));
await rm.waitForTimeout(300);
const vu = () => rm.evaluate(() => { const t = s => (document.querySelector(s) || {}).textContent || ''; return t('#list-blind') + ' | ' + t('#b-now') + ' | ' + t('#b-answers') + ' | ' + t('#now-label'); });
ok(!/Words|Indochine|Thriller|Michael/.test(await vu()), 'télécommande : titres cachés dans la liste', await vu());
await rm.$eval('#list-blind [data-play="0"]', e => e.click()); await rm.waitForTimeout(500);
ok(await rm.$eval('#b-host-play', e => !e.classList.contains('hidden')), 'carte 🙋 : champs de réponse de l\'animateur visibles');
const answer = async (n, t, a) => { const p = P[n]; await p.waitForSelector('#blind-form:not(.hidden)', { timeout: 8000 }); await p.evaluate(() => { const d = document.getElementById('a-manual'); if (d) d.open = true; });
  await p.fill('#a-title', t); await p.fill('#a-artist', a); await p.click('#a-send'); await p.waitForTimeout(500); };
const D = () => rm.evaluate(() => Object.fromEntries(Object.values(JSON.parse(localStorage.getItem('tclp-data-v1')).players).map(p => [p.pseudo, (p.sc || {}).blind || 0])));
await answer('Alice', 'Words', 'Indochine');
ok(!/Words|Indochine/.test(await vu()), 'réponse d\'Alice reçue mais son texte reste caché', await vu());
ok(/Alice/.test(await rm.textContent('#b-answers')), 'l\'animateur voit qu\'Alice a répondu');
await rm.fill('#b-host-t', 'words'); await rm.fill('#b-host-a', 'indochine'); await rm.$eval('#b-host-go', e => e.click()); await rm.waitForTimeout(600);
await rm.$eval('#b-host-cfg', d => d.open = false); await rm.$eval('#b-host', e => e.scrollIntoView()); await rm.screenshot({ path: '/tmp/animateur-joueur.png' });
ok(/titre et artiste trouvés/.test(await rm.textContent('#b-host-etat')), 'réponse de l\'animateur corrigée', await rm.textContent('#b-host-etat'));
ok(await until(async () => JSON.stringify(await D()) === JSON.stringify({ Alice: 5, Lili: 4 }), 5000), 'points : Alice 1+1+3 (1re), Lili 1+1+2 (2e)', await D());
const bub = await tv.evaluate(() => [...document.querySelectorAll('#found .fd')].map(e => e.innerText.replace(/\s+/g, ' ')));
ok(bub.length === 2 && bub.some(x => /Lili/.test(x)), 'TV : bulle de l\'animateur', bub);
// tout le monde a répondu : révélation automatique (2,5 s), puis extrait suivant 5 s plus tard
ok(await until(async () => /Words/.test(await rm.textContent('#b-now')), 5000), 'révélation automatique : la réponse réapparaît', await rm.textContent('#b-now'));
ok(/Words — Indochine/.test(await rm.textContent('#b-answers')) || /Words/.test(await rm.textContent('#b-answers')), 'après la révélation : textes des réponses visibles');
ok(/Extrait suivant dans/.test(await rm.textContent('#b-host-etat')), 'compte à rebours de l\'extrait suivant', await rm.textContent('#b-host-etat'));
ok(await until(async () => /Extrait 2\//.test(await rm.textContent('#b-now')), 8000), 'extrait suivant lancé tout seul', await rm.textContent('#b-now'));
ok(!/Thriller|Michael/.test(await vu()), '2e titre caché aussi', await vu());
// « Rester sur ce titre » annule l'enchaînement
await rm.$eval('#b-reveal', e => e.click()); await rm.waitForTimeout(400);
await rm.$eval('#b-host-stop', e => e.click()); await rm.waitForTimeout(6000);
ok(/2\/2 révélé/.test(await rm.textContent('#b-now')) && !(await rm.textContent('#b-host-etat')).includes('dans'), 'enchaînement annulé : on reste sur le titre révélé', await rm.textContent('#b-now'));
// mode coupé : titres de nouveau visibles, Lili hors ligne
await rm.$eval('#b-hostplay', e => e.click()); await rm.waitForTimeout(300);
ok(/Words/.test(await rm.textContent('#list-blind')) && /Thriller/.test(await rm.textContent('#list-blind')), 'mode coupé : titres visibles');
ok(await rm.evaluate(() => !JSON.parse(localStorage.getItem('tclp-data-v1')).players.animateur.online), 'mode coupé : animateur joueur hors ligne');
ok(!jsErr.length, 'aucune erreur JS', jsErr);
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

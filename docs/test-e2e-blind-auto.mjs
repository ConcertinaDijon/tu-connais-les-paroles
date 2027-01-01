// Test P3 : blind test à points automatiques (ordre d'arrivée, bonus de rapidité, corrections, bulles TV, révélation auto).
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
const mob = { viewport: { width: 400, height: 860 }, isMobile: true };
const rm = await mk(mob, 'HOST'); await rm.goto(BASE + 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const names = ['Alice', 'Bob', 'Chloe', 'Dede'], P = {};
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
await rm.$eval('#list-blind [data-play="0"]', e => e.click());
const answer = async (n, t, a) => { const p = P[n]; await p.waitForSelector('#blind-form:not(.hidden)', { timeout: 8000 }); await p.evaluate(() => { const d = document.getElementById('a-manual'); if (d) d.open = true; });
  await p.fill('#a-title', t); await p.fill('#a-artist', a); await p.click('#a-send'); await p.waitForTimeout(500); };
const D = () => rm.evaluate(() => Object.fromEntries(Object.values(JSON.parse(localStorage.getItem('tclp-data-v1')).players).map(p => [p.pseudo, (p.sc || {}).blind || 0])));
await answer('Alice', 'Words', 'Indochine');
await answer('Bob', 'nimporte quoi', 'personne');
ok(/retenter/.test(await P.Bob.textContent('#a-status')), 'Bob (faux) peut retenter', await P.Bob.textContent('#a-status'));
await answer('Chloe', 'je sais pas', 'Indochine');
await answer('Bob', 'Words', '');
ok(await until(async () => JSON.stringify(await D()) === JSON.stringify({ Alice: 5, Bob: 2, Chloe: 3, Dede: 0 }), 5000), 'points auto : Alice 1+1+3, Chloé 1+2, Bob 1+1', await D());
ok(await P.Alice.$eval('#blind-form', e => e.classList.contains('hidden')) && /validée/.test(await P.Alice.textContent('#blind-closed')), 'Alice : réponse validée, plus de nouvel essai');
const bub = await tv.evaluate(() => [...document.querySelectorAll('#found .fd')].map(e => e.className + ':' + e.innerText.replace(/\s+/g, ' ')));
ok(bub.length === 3 && bub.every(x => /ok/.test(x)), 'TV : 3 bulles vertes dans l\'ordre', bub);
const tvTxt = await tv.evaluate(() => document.body.innerText);
ok(!/nimporte|Indochine|Words/.test(tvTxt), 'TV : ni texte de réponse ni solution avant la révélation');
ok(!/Words|Indochine/.test(await P.Dede.evaluate(() => document.body.innerText)), 'téléphone de Dédé : pas de solution');
ok(await rm.$eval('#b-teams details', d => !d.open).catch(() => false), 'boutons +1 repliés');
// correction : Chloé n'a pas l'artiste
await rm.evaluate(() => [...document.querySelectorAll('#b-answers .chk[data-k=a]')].find(b => b.closest('.ans').textContent.includes('Chloe')).click());
ok(await until(async () => JSON.stringify(await D()) === JSON.stringify({ Alice: 5, Bob: 3, Chloe: 0, Dede: 0 }), 4000), 'correction : rangs et bonus recalculés', await D());
await rm.$eval('#b-reveal', e => e.click()); await rm.waitForTimeout(600);
const bub2 = await tv.evaluate(() => [...document.querySelectorAll('#found .fd')].map(e => e.innerText.replace(/\s+/g, ' ')));
ok(bub2.some(x => /Alice.*s · \+5/.test(x)), 'TV après révélation : temps et points', bub2);
await rm.evaluate(() => [...document.querySelectorAll('#b-answers .chk[data-k=t]')].find(b => b.closest('.ans').textContent.includes('Bob')).click());
ok(await until(async () => (await D()).Bob === 0, 4000), 'correction après la révélation', await D());
await rm.evaluate(() => document.querySelector('button[data-tab=data]').click());
await rm.fill('#bs-1', '5'); await rm.dispatchEvent('#bs-1', 'change');
ok(await until(async () => (await D()).Alice === 7, 4000), 'barème réglable (bonus 1er = 5)', await D());
ok(await until(async () => /\+7/.test(await P.Alice.textContent('#blind-closed')), 3000), 'Alice voit +7', await P.Alice.textContent('#blind-closed'));
// manche 2 : 3 joueurs trouvent tout → révélation automatique
await rm.$eval('nav [data-tab=blind]', e => e.click());
await rm.$eval('#list-blind [data-play="1"]', e => e.click());
await P.Alice.waitForTimeout(800);
for (const n of ['Dede', 'Chloe', 'Alice']) await answer(n, 'Thriller', 'Michael Jackson');
ok(await until(() => rm.evaluate(() => JSON.parse(localStorage.getItem('tclp-session-v1')).scene.blind.revealed), 6000), '3 joueurs ont tout trouvé : révélation automatique');
// P21 : fin de l'extrait = la musique continue, sans révélation ; la limite de ⚙️ Réglages révèle (sans puis avec le buzzer)
await rm.$eval('#b-duration', e => { e.value = 5; e.dispatchEvent(new Event('change')); });
await rm.$eval('#d-blindmax', e => { e.value = 10; e.dispatchEvent(new Event('change')); });
const masque = () => tv.$eval('#mask', e => !e.classList.contains('gone')), joue = () => tv.$eval('#mv', v => !v.paused);
for (const buzz of [false, true]) {
  const nom = buzz ? 'avec buzzer : ' : 'sans buzzer : ';
  await rm.$eval('#b-buzzer', (e, v) => { e.checked = v; e.dispatchEvent(new Event('change')); }, buzz);
  await rm.$eval('#list-blind [data-play="1"]', e => e.click());
  // le téléphone reçoit la nouvelle manche avec un léger retard, et elle vide et referme le formulaire
  if (!buzz) { await P.Bob.waitForFunction(() => document.getElementById('a-title').value === '', null, { timeout: 5000 }); await P.Bob.waitForTimeout(800); await answer('Bob', 'nimporte quoi', ''); }
  ok(await until(async () => /la musique continue/.test(await rm.textContent('#b-now')), 9000), nom + 'fin de l\'extrait annoncée');
  ok(await masque() && await joue(), nom + 'la musique continue, rien n\'est révélé');
  ok(/⏳/.test(await tv.textContent('#countdown')), nom + 'TV : décompte jusqu\'à la révélation', await tv.textContent('#countdown'));
  ok(await until(async () => !(await masque()), 9000) && await joue(), nom + 'limite atteinte : révélation');
}
// Session 102 : un joueur écrit encore à la limite → 15 s au plus, texte envoyé tout seul à zéro ; plus personne n'écrit → révélation tout de suite
await rm.$eval('#b-buzzer', e => { e.checked = false; e.dispatchEvent(new Event('change')); });
const ecrire = (n, t) => P[n].evaluate(t => { document.getElementById('a-manual').open = true; const i = document.getElementById('a-title'); i.value = t; i.dispatchEvent(new Event('input')); }, t);
for (const envoie of [true, false]) {
  const nom = envoie ? 'il envoie : ' : 'il n\'envoie pas : ';
  await rm.$eval('#list-blind [data-play="1"]', e => e.click()); await P.Bob.waitForFunction(() => document.getElementById('a-title').value === '', null, { timeout: 5000 }); await P.Bob.waitForTimeout(900);
  const avant = (await D()).Bob; await ecrire('Bob', 'Thriller');
  ok(await until(async () => /✍️/.test(await tv.textContent('#countdown')), 13000) && await masque(), nom + 'limite atteinte pendant qu\'il écrit : la TV attend', await tv.textContent('#countdown'));
  ok(await until(() => P.Bob.evaluate(() => /Plus que 1[0-5] s/.test(document.getElementById('a-sursis').textContent)), 3000), nom + 'son téléphone affiche le temps restant'); if (envoie) await P.Bob.screenshot({ path: '/tmp/s102-tel.png' });
  const t0 = Date.now(); if (envoie) await P.Bob.$eval('#a-send', e => e.click());
  ok(await until(async () => !(await masque()), 19000), nom + 'révélation'); const dt = Date.now() - t0;
  ok(envoie ? dt < 4000 : dt > 11000 && dt < 17500, nom + (envoie ? 'sans attendre les 15 s' : 'après 15 s'), dt); ok((await D()).Bob > avant, nom + 'réponse comptée', [avant, await D()]);
}
ok(!jsErr.length, 'aucune erreur JS', jsErr);
await tv.waitForTimeout(1500); await tv.screenshot({ path: '/tmp/p3-tv.png' }); await rm.evaluate(() => document.querySelector('nav [data-tab=blind]').click()); await rm.screenshot({ path: '/tmp/p3-host.png', fullPage: true });
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

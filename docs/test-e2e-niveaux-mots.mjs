// Test P11 : TCLP, mots cachés selon le niveau (dernier mot, 3 derniers, ligne, 2 lignes), indice plafonné, quiz, candidat, reprise.
// Prérequis : voir test-e2e-connexion.mjs (serveur PeerJS local lancé par le test, http.server 8080, Chrome).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };
const jsErr = [];
async function mk(opts, name, init) { const c = await b.newContext(opts); await c.addInitScript(peerCfg); if (init) await c.addInitScript(init); const p = await c.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); return p; }

// TCLP.cut seul (sans réseau)
const u = await mk({}, 'unit'); await u.goto(BASE + 'tv.html');
const cuts = await u.evaluate(() => { const L = TCLP.parseLrc("[00:01]je n'ai pas oublié ta voix !\n[00:02]deux mots\n[00:03]et la suite").lines;
  const f = (i, c, l) => { const r = TCLP.cut(L, i, c, l); return [r.pre, r.truth, r.n, r.lines]; };
  return { n1: f(0, 1, 1), n2: f(0, 3, 1), n3: f(0, null, 1), fin: f(0, null, 2), court: f(1, 3, 1), dern: f(2, null, 2) }; });
ok(JSON.stringify(cuts.n1) === JSON.stringify(["je n'ai pas oublié ta", 'voix !', 1, 1]), 'niveau 1 : le dernier mot (ponctuation non comptée)', cuts.n1);
ok(JSON.stringify(cuts.n2) === JSON.stringify(["je n'ai pas", 'oublié ta voix !', 3, 1]), 'niveau 2 : les 3 derniers mots', cuts.n2);
ok(cuts.n3[0] === '' && cuts.n3[2] === 7, 'niveau 3 : la ligne entière (7 cases, n\' et ai séparés)', cuts.n3);
ok(cuts.fin[3] === 2 && cuts.fin[1] === "je n'ai pas oublié ta voix ! deux mots", 'Finale : la ligne et la suivante', cuts.fin);
ok(cuts.court[0] === '' && cuts.court[1] === 'deux mots', 'ligne plus courte que prévu : cachée entière', cuts.court);
ok(cuts.dern[3] === 1, 'Finale sur la dernière ligne : une seule ligne', cuts.dern);

const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV');
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const mob = { viewport: { width: 400, height: 860 }, isMobile: true };
const preset = () => { if (localStorage.getItem('tclp-data-v1')) return; localStorage.setItem('tclp-data-v1', JSON.stringify({ karaoke: [], blind: [], teams: [], players: {},
  lyrics: [{ id: 'l1', title: 'Chanson test', artist: 'Moi', lrc: "[00:00.30]Première ligne ici\n[00:01.50]je n'ai pas oublié ta voix\n[00:05.00]et la suite vient ici\n[00:07.00]le soleil brille encore\n[00:08.00]la nuit tombe doucement\n[00:09.00]fin de la chanson", hideIndex: 1, hideManual: true }],
  settings: { levels: true, perLevel: 2 }, lv: { i: 0, played: [] }, cur: { karaoke: null, blind: null, lyrics: null } })); };
const rm = await mk(mob, 'HOST', preset); await rm.goto(BASE + 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const bob = await mk(mob, 'Bob'); await bob.goto(BASE + 'player.html?room=' + code); await bob.fill('#pseudo', 'Bob'); await bob.$eval('.av-btn[data-id=mj]', e => e.click()); await bob.click('#join-btn'); await bob.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 });
const bobId = await bob.evaluate(() => JSON.parse(localStorage.getItem('tclp-player')).id);
await rm.$eval('nav [data-tab=lyrics]', e => e.click());
await rm.evaluate(() => document.querySelector('#list-lyrics [data-play]').click());
await rm.waitForTimeout(500);
await rm.selectOption('#l-cand', bobId);
const row = sel => tv.evaluate(s => { const r = document.querySelector(s); return r ? [...r.querySelectorAll('.w')].map(e => e.className.replace('w ', '') + ':' + e.textContent) : null; }, sel);
const cur = () => row('#lyrics .l.cur'), next = () => row('#lyrics .l.cur + .l');
const start = async () => { await rm.$eval('#l-start', e => e.click()); await until(() => tv.evaluate(() => document.querySelectorAll('#lyrics .l.cur .w.blank').length > 0), 8000); };
const secret = /voix|oublié|suite vient/;
const bobClean = async () => !secret.test(await bob.evaluate(() => document.body.innerText + JSON.stringify(localStorage) + JSON.stringify(sessionStorage)));

// Niveau 1
await start();
ok(JSON.stringify(await cur()) === JSON.stringify(["vis:je n'ai pas oublié ta", 'blank:']), 'TV niveau 1 : mots visibles puis 1 blanc', await cur());
ok(await rm.$eval('#l-hint', e => e.disabled), 'niveau 1 : indice interdit (un seul mot caché)');
ok(await until(() => bob.$eval('#lc-size', e => /le dernier mot/.test(e.textContent)), 4000), 'candidat : « le dernier mot de la ligne »');
ok(await bobClean(), 'le téléphone du candidat n\'a jamais la solution');
await rm.$eval('#q-go', e => e.click());
await rm.waitForTimeout(400);
const q = await rm.evaluate(() => JSON.parse(localStorage.getItem('tclp-session-v1')).Q);
ok(q && q.choices.length === 4 && q.choices.includes('voix') && q.choices.every(c => !/\s/.test(c.trim())), 'quiz niveau 1 : 4 choix d\'un mot (dont « voix »)', q && q.choices);
ok(await until(() => bob.$eval('#quiz-box', e => !e.classList.contains('hidden')), 4000), 'quiz visible chez le joueur');
await bob.click('#qz-hint');
ok(await until(() => bob.$eval('#qz-status', e => /« v… »/.test(e.textContent)), 4000), 'aide « 1er mot » avec un seul mot caché : seulement la 1re lettre', await bob.$eval('#qz-status', e => e.textContent));
await rm.$eval('#q-go', e => e.click());

// Niveau 2
await rm.$eval('[data-lv="1"]', e => e.click()); await start();
ok(JSON.stringify(await cur()) === JSON.stringify(["vis:je n'ai pas", 'blank:', 'blank:', 'blank:']), 'TV niveau 2 : 3 derniers mots cachés', await cur());
for (let i = 0; i < 4; i++) await rm.$eval('#l-hint', e => e.click());
await rm.waitForTimeout(500);
ok(JSON.stringify(await cur()) === JSON.stringify(["vis:je n'ai pas", 'good:oublié', 'good:ta', 'blank:']), 'indice plafonné : jamais toute la réponse', await cur());
ok(await rm.$eval('#l-hint', e => e.disabled), 'bouton indice grisé au maximum');
await tv.screenshot({ path: '/tmp/p11-n2.png' });
ok(await until(() => bob.$eval('#lc-size', e => /les 3 derniers mots/.test(e.textContent)), 4000), 'candidat : « les 3 derniers mots »');

// Niveau 3
await rm.$eval('[data-lv="2"]', e => e.click()); await start();
ok((await cur()).length === 7 && (await cur()).every(c => c === 'blank:'), 'TV niveau 3 : la ligne entière (7 blancs)', await cur());

// Finale + reprise après rechargement de l'animateur
await rm.$eval('[data-lv="3"]', e => e.click()); await start();
ok((await cur()).length === 7 && JSON.stringify(await next()) === JSON.stringify(['blank:', 'blank:', 'blank:', 'blank:', 'blank:']), 'TV Finale : 2 lignes de blancs', [await cur(), await next()]);
ok(await until(() => bob.$eval('#lc-size', e => /2 lignes/.test(e.textContent)), 4000), 'candidat : « 2 lignes entières »');
ok(await bobClean(), 'toujours aucune solution chez le joueur');
await rm.reload(); await rm.waitForSelector('#dot.on', { timeout: 15000 }); await rm.$eval('nav [data-tab=lyrics]', e => e.click());
await rm.waitForTimeout(800);
ok(/la suite vient ici/.test(await rm.textContent('#l-truth')), 'après rechargement : la Finale garde ses 2 lignes (paroles attendues)', await rm.textContent('#l-truth'));
await rm.fill('#l-prop', "je n'ai pas oublié ta voix et la suite"); await rm.$eval('#l-showprop', e => e.click());
ok(await until(async () => JSON.stringify(await next()) === JSON.stringify(['prop:et', 'prop:la', 'prop:suite', 'blank:', 'blank:']), 4000), 'Finale : les mots débordent sur la 2e ligne', await next());
const score = () => rm.evaluate(id => (JSON.parse(localStorage.getItem('tclp-data-v1')).players[id].sc || {}).lyrics || 0, bobId);
await rm.fill('#l-prop', "je n'ai pas oublié ta voix et la suite vient ici"); await rm.$eval('#l-check', e => e.click());
ok(await until(async () => (await score()) === 20, 20000), 'Maîtrise juste : +20 au candidat', await score());
await tv.screenshot({ path: '/tmp/p11-finale.png' });

// Sans niveaux : ligne entière, comme avant
await rm.$eval('[data-lv="-1"]', e => e.click()); await start();
ok((await cur()).length === 7 && JSON.stringify(await next()) === JSON.stringify([]), 'Sans niveaux : la ligne entière seulement', [await cur(), await next()]);
ok(!jsErr.length, 'aucune erreur JS', jsErr);
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

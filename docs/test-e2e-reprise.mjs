// Test : 24 joueurs à l'écran TV + rechargement de la page animateur en pleine manche.
// Prérequis : npm i playwright-core peer ; node peer-local.mjs ; python3 -m http.server 8080 (racine du dépôt). Captures dans /tmp.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const cfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
const errors = [];
const mk = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h } }); await c.addInitScript(cfg); await c.route(/youtube|google/, r => r.abort());
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const ok = (cond, label) => { console.log((cond ? 'OK   ' : 'ÉCHEC ') + label); if (!cond) process.exitCode = 1; };
const tv = await mk(1280, 720); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const players = [];
const names = ['Maman', 'Papa', 'Liloo', 'Mamie Jo', 'Bertrand', 'Chloé', 'Maximilien', 'Zoé', 'Tonton Marc', 'Inès', 'Le Grand Paul', 'Sophie', 'Nicolas', 'Camille', 'Théo', 'Anne-Charlotte', 'Jules', 'Emma', 'Victor', 'Léa', 'Hugo', 'Manon', 'Papi Roger', 'Juliette'];
for (const n of names) {
  const p = await mk(390, 760); players.push(p); await p.goto('http://localhost:8080/player.html?room=' + code);
  await p.fill('#pseudo', n); await p.$eval('.av-btn[data-id=mj]', e => e.click()); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 8000 });
}
await tv.waitForTimeout(800); await tv.screenshot({ path: '/tmp/p1-salon.png' });
const inside = sel => tv.$$eval(sel, els => els.length && els.every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }));
ok(await inside('#lobby > *:not(#remote-url), #roster .pl'), 'salon : tout tient à l\'écran avec 24 joueurs');
ok(await tv.evaluate(() => { const bas = Math.max(...[...document.querySelectorAll('#roster .pl')].map(e => e.getBoundingClientRect().bottom)); return bas <= document.getElementById('addfile').getBoundingClientRect().top; }), 'salon : la liste des joueurs ne chevauche rien');
const rm = await mk(400, 860); await rm.goto('http://localhost:8080/remote.html?room=' + code); await rm.waitForSelector('#dot.on');
await rm.click('nav [data-tab=scores]'); await rm.click('#t-show'); await tv.waitForTimeout(800); await tv.screenshot({ path: '/tmp/p2-scores.png' });
ok(await tv.locator('#scores .row').count() === 24 && await inside('#scores h2, #scores .row'), 'classement : 24 joueurs visibles');
await rm.click('#t-show');

// Blind test : une réponse, rechargement, puis révélation et points
await rm.click('nav [data-tab=blind]'); await rm.click('[data-add=blind]');
await rm.fill('#dlg-form [name=yt]', 'https://youtu.be/abcdefghijk'); await rm.fill('#dlg-form [name=title]', 'Thriller'); await rm.fill('#dlg-form [name=artist]', 'Michael Jackson'); await rm.click('#dlg-ok');
await rm.locator('#list-blind [data-play="0"]').dispatchEvent('click'); await players[0].waitForSelector('#blind-box:not(.hidden)');
const ecrire = p => p.evaluate(() => { document.getElementById('a-manual').open = true; });
await ecrire(players[0]); await players[0].fill('#a-title', 'Thriller'); await players[0].click('#a-send'); await rm.waitForTimeout(600);
await rm.reload(); await rm.waitForSelector('#dot.on'); await rm.click('nav [data-tab=blind]'); await rm.waitForTimeout(800);
await tv.screenshot({ path: '/tmp/p3-blind-apres-rechargement.png' });
ok(!(await tv.$eval('#mask', e => e.classList.contains('gone'))), 'blind : la TV garde le masque après rechargement');
ok((await rm.textContent('#b-answers')).includes('1 réponse(s)'), 'blind : la réponse reçue est conservée');
await ecrire(players[1]); await players[1].fill('#a-artist', 'Jackson'); await players[1].click('#a-send'); await rm.waitForTimeout(600);
ok((await rm.textContent('#b-answers')).includes('2 réponse(s)'), 'blind : la manche accepte encore des réponses');
await rm.$eval('#b-reveal', e => e.click()); await tv.waitForTimeout(1000); await tv.screenshot({ path: '/tmp/p4-blind-revele.png' });
// Depuis P3 : 1 point par élément juste + bonus de rapidité (+3 au 1er, +2 au 2e)
ok(/Maman4\+4/.test(await tv.textContent('#scorebar')) && /Papa3\+3/.test(await tv.textContent('#scorebar')), 'blind : points attribués après rechargement');

// Paroles : rechargement pendant la vérification
await rm.click('nav [data-tab=lyrics]'); await rm.locator('#list-lyrics [data-play="0"]').dispatchEvent('click'); await rm.waitForTimeout(500);
await rm.fill('#l-prop', 'je n ai plus de feu'); await rm.click('#l-check'); await rm.waitForTimeout(500);
await rm.reload(); await rm.waitForSelector('#dot.on'); await rm.click('nav [data-tab=lyrics]'); await rm.waitForTimeout(1200);
ok(await rm.inputValue('#l-prop') === 'je n ai plus de feu', 'paroles : proposition conservée');
ok(!(await tv.$eval('#verdict', e => e.classList.contains('hidden'))), 'paroles : le verdict s\'affiche malgré le rechargement');
await tv.waitForTimeout(5000); await tv.screenshot({ path: '/tmp/p5-paroles.png' });
const clear = await tv.evaluate(() => { const top = document.getElementById('scorebar').getBoundingClientRect().top; return [...document.querySelectorAll('#lyrics .l')].every(e => e.getBoundingClientRect().bottom <= top + 1); });
ok(clear, 'paroles : la barre des scores ne recouvre aucune ligne');
ok(await players[0].evaluate(() => 'wakeLock' in navigator) && !errors.length, 'aucune erreur JS ' + errors.join(' | '));
await b.close();

// Test du quiz à 4 choix : TV + animateur + 3 joueurs (mêmes prérequis que test-e2e.mjs). Captures dans /tmp.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const cfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
const errs = [];
async function mk(opts) { const c = await b.newContext(opts); await c.addInitScript(cfg); const p = await c.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('dialog: ' + d.message()); d.accept(); }); return p; }
const tv = await mk({ viewport: { width: 1280, height: 720 } });
await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const mob = { viewport: { width: 390, height: 844 }, isMobile: true };
const ps = [];
for (const [nom, av] of [['Lili', 'mj'], ['Bob', 'napoleon'], ['Zoé', 'patate']]) {
  const p = await mk(mob); await p.goto('http://localhost:8080/player.html?room=' + code);
  await p.fill('#pseudo', nom); await p.$eval(`.av-btn[data-id=${av}]`, e => e.click()); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)'); ps.push(p);
}
const host = await mk(mob); await host.goto('http://localhost:8080/remote.html?room=' + code); await host.waitForSelector('#dot.on');
await host.click('nav [data-tab=lyrics]'); await host.click('#q-auto'); await host.click('#list-lyrics [data-play="0"]');
const cur = () => host.evaluate(() => JSON.parse(localStorage.getItem('tclp-session-v1')));
// arrêt automatique sur la ligne cachée -> le quiz s'ouvre tout seul
await host.$eval('#l-start', e => e.click());
await ps[0].waitForSelector('#quiz-box:not(.hidden)', { timeout: 40000 });
const q = (await cur()).Q;
assert.ok(q.choices.length >= 2 && q.open);
const state = await ps[0].evaluate(() => document.getElementById('quiz-box').innerHTML);
assert.ok(!/class="qz[^"]*good/.test(state), 'la solution ne doit pas être marquée');
const wrong = q.choices.findIndex((_, i) => i !== q.answer);
await ps[2].click('#qz-fifty'); await ps[2].waitForSelector('.qz.gone', { state: 'attached' });
assert.equal(await ps[2].locator('.qz.gone').count(), q.choices.length - 2);
assert.equal(await ps[2].locator(`.qz.gone[data-c="${q.answer}"]`).count(), 0);
await ps[2].click('#qz-hint'); await ps[2].waitForFunction(() => document.getElementById('qz-status').textContent.includes('commence'));
await ps[0].click(`.qz[data-c="${q.answer}"]`); await ps[0].waitForTimeout(400);
await tv.screenshot({ path: '/tmp/quiz-tv-ouvert.png' }); await ps[2].screenshot({ path: '/tmp/quiz-joueur.png' });
await ps[1].click(`.qz[data-c="${q.answer}"]`); await ps[1].waitForTimeout(400);
await ps[2].click(`.qz:not(.gone):not([data-c="${q.answer}"])`);
await ps[0].waitForFunction(() => document.getElementById('qz-status').textContent.includes('+2'), null, { timeout: 5000 });
const d = await host.evaluate(() => Object.values(JSON.parse(localStorage.getItem('tclp-data-v1')).players).map(p => [p.pseudo, p.score]));
assert.deepEqual(Object.fromEntries(d), { Lili: 2, Bob: 1, 'Zoé': 0 });
await tv.waitForTimeout(600); await tv.screenshot({ path: '/tmp/quiz-tv-revele.png' });
// clôture par le temps + aides déjà utilisées
await host.fill('#q-time', '5'); await host.dispatchEvent('#q-time', 'change'); await host.click('#q-go');
await ps[2].waitForFunction(() => !document.querySelector('.qz[disabled]'), null, { timeout: 4000 });
assert.ok(await ps[2].isDisabled('#qz-fifty'));
await ps[2].waitForFunction(() => document.getElementById('qz-status').textContent.includes('pas répondu'), null, { timeout: 9000 });
// retour à l'accueil : le quiz disparaît partout
await host.click('#btn-home'); await ps[0].waitForSelector('#quiz-box.hidden', { state: 'attached' }); await tv.waitForSelector('#quiz.hidden', { state: 'attached' });
assert.deepEqual(errs, []);
console.log('OK quiz', q.choices.length, 'choix');
await b.close();

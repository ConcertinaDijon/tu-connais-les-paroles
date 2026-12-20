// Test de bout en bout avec 3 joueurs (voir test-e2e.mjs pour les prérequis). Captures dans /tmp.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
const logs = [];
async function mk(opts, name) { const c = await b.newContext(opts); await c.addInitScript(peerCfg); const p = await c.newPage();
  p.on('console', m => { if (!/youtube|Failed to load|ERR_TUNNEL/.test(m.text())) logs.push(name + ': ' + m.text()); }); p.on('pageerror', e => logs.push(name + ' ERR: ' + e.message));
  p.on('dialog', d => { logs.push(name + ' DIALOG: ' + d.message()); d.accept(); }); return p; }
const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV');
await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const mob = { viewport: { width: 390, height: 844 }, isMobile: true };
const host = await mk(mob, 'HOST'); await host.goto('http://localhost:8080/remote.html?room=' + code); await host.waitForSelector('#dot.on');
const p1 = await mk(mob, 'P1'); await p1.goto('http://localhost:8080/player.html?room=' + code);
await p1.screenshot({ path: '/tmp/p1-join.png', fullPage: false });
await p1.fill('#pseudo', 'Lili'); await p1.click('.av-btn[data-id=diva]'); await p1.click('#join-btn');
await p1.waitForSelector('#s-game:not(.hidden)', { timeout: 10000 });
const p2 = await mk(mob, 'P2'); await p2.goto('http://localhost:8080/player.html?room=' + code);
await p2.fill('#pseudo', 'lili'); await p2.click('.av-btn[data-id=robot]'); await p2.click('#join-btn');
await p2.waitForSelector('#join-msg:not(.hidden)'); console.log('clash msg:', await p2.textContent('#join-msg'));
await p2.fill('#pseudo', 'Bob le Robot'); await p2.click('#join-btn'); await p2.waitForSelector('#s-game:not(.hidden)', { timeout: 10000 });
const p3 = await mk(mob, 'P3'); await p3.goto('http://localhost:8080/player.html?room=' + code);
await p3.fill('#pseudo', 'Napo'); await p3.click('.av-btn[data-id=empereur]'); await p3.click('#join-btn'); await p3.waitForSelector('#s-game:not(.hidden)');
await tv.waitForTimeout(800); await tv.screenshot({ path: '/tmp/t1-lobby.png' });
console.log('host players:', await host.evaluate(() => Object.values(JSON.parse(localStorage.getItem('tclp-data-v1')).players).map(p => p.pseudo + ':' + p.online)));
// blind test: ajout d'une chanson
await host.click('nav [data-tab=blind]'); await host.click('[data-add=blind]');
await host.fill('#dlg-form [name=yt]', 'https://www.youtube.com/watch?v=abcdefghijk'); await host.fill('#dlg-form [name=title]', 'Billie Jean'); await host.fill('#dlg-form [name=artist]', 'Michael Jackson');
await host.click('#dlg-ok'); await host.waitForTimeout(300);
await host.click('#list-blind [data-play="0"]'); await p1.waitForSelector('#blind-box:not(.hidden)'); await p1.waitForTimeout(300);
await p1.screenshot({ path: '/tmp/p1-blind.png' });
await p1.fill('#a-title', 'billie jean'); await p1.fill('#a-artist', 'Jackson'); await p1.click('#a-send'); await p1.waitForFunction(() => document.getElementById('a-status').textContent.includes('envoyée'));
await p2.fill('#a-title', 'Thriller'); await p2.fill('#a-artist', 'Michael Jackson'); await p2.click('#a-send'); await p2.waitForFunction(() => document.getElementById('a-status').textContent.includes('envoyée'));
await host.waitForTimeout(500); await tv.screenshot({ path: '/tmp/t2-blind-answered.png' });
await host.screenshot({ path: '/tmp/h1-answers.png', fullPage: true });
await host.click('#b-reveal'); await host.waitForTimeout(500);
await host.screenshot({ path: '/tmp/h2-grading.png', fullPage: true });
console.log('grades preticked:', await host.$$eval('.chk.on', e => e.map(x => x.textContent.trim())));
await host.click('#b-award'); await host.waitForTimeout(800);
await tv.screenshot({ path: '/tmp/t3-blind-points.png' });
await p1.waitForTimeout(300); await p1.screenshot({ path: '/tmp/p1-result.png' });
await p2.screenshot({ path: '/tmp/p2-result.png' });
// karaoké
await p1.click('nav [data-tab=kara]');
await p1.fill('#sg-title', 'Dancing Queen'); await p1.fill('#sg-artist', 'ABBA'); await p1.click('#sg-send'); await p1.waitForFunction(() => document.getElementById('sg-status').textContent.includes('Ajoutée'));
await p2.click('nav [data-tab=kara]'); await p2.fill('#sg-title', 'Dancing queen'); await p2.fill('#sg-artist', 'abba'); await p2.click('#sg-send'); await p2.waitForFunction(() => document.getElementById('sg-status').textContent.includes('⚠'));
console.log('dup msg:', await p2.textContent('#sg-status'));
await p2.fill('#sg-title', 'La Bamba'); await p2.fill('#sg-artist', 'Ritchie Valens'); await p2.fill('#sg-yt', 'https://youtu.be/dQw4w9WgXcQ'); await p2.click('#sg-send'); await p2.waitForFunction(() => document.getElementById('sg-status').textContent.includes('Ajoutée'));
await p1.waitForTimeout(500); await p1.screenshot({ path: '/tmp/p1-kara.png', fullPage: true });
await host.click('nav [data-tab=karaoke]'); await host.waitForTimeout(300); await host.screenshot({ path: '/tmp/h3-kara.png', fullPage: true });
await host.click('#k-next'); await host.waitForTimeout(600); // saute Dancing Queen (sans vidéo) -> La Bamba
await tv.screenshot({ path: '/tmp/t4-kara.png' });
await host.click('nav [data-tab=scores]'); await host.waitForTimeout(200); await host.screenshot({ path: '/tmp/h4-scores.png', fullPage: true });
await host.click('#t-show'); await host.waitForTimeout(500);
await p1.click('nav [data-tab=board]'); await p1.screenshot({ path: '/tmp/p1-board.png' });
console.log(logs.filter(l => !/peer|Peer/.test(l)).slice(0, 30).join('\n'));
await b.close();

// Test : blind test avec réponse au micro (SpeechRecognition simulé), saut au refrain, avatar + temps sur la TV.
// Prérequis : voir test-e2e-media.mjs (peer-local.mjs + http.server 8080).
import { chromium } from 'playwright-core';
const wav = (() => { const sr = 8000, n = sr * 60, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(6000 * Math.sin(i / 9)), 44 + i * 2); return b; })();
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
const fakeSR = () => { window.SpeechRecognition = class { start() { setTimeout(() => this.onresult && this.onresult({ results: [[{ transcript: window.__said || 'euh' }]] }), 300); } stop() { this.onend && this.onend(); } }; };
const logs = [];
const mk = async (vp, mobile, extra) => { const c = await b.newContext({ viewport: vp, isMobile: mobile }); await c.addInitScript(peerCfg); if (extra) await c.addInitScript(extra); const p = await c.newPage(); p.on('pageerror', e => logs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await mk({ width: 1280, height: 720 }); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const rm = await mk({ width: 400, height: 860 }, true); await rm.goto('http://localhost:8080/remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const pl = await mk({ width: 400, height: 860 }, true, fakeSR); await pl.goto('http://localhost:8080/player.html?room=' + code);
await pl.fill('#pseudo', 'Michael'); await pl.$eval('.av-btn[data-id=mj]', e => e.click()); await pl.click('#join-btn'); await pl.waitForSelector('#s-game:not(.hidden)', { timeout: 10000 });
await rm.$eval('nav [data-tab=blind]', e => e.click()); await rm.$eval('[data-add=blind]', e => e.click());
await rm.setInputFiles('#media-file', { name: 'words.wav', mimeType: 'audio/wav', buffer: wav });
await rm.fill('#dlg-form [name=title]', 'Words'); await rm.fill('#dlg-form [name=artist]', 'Indochine'); await rm.fill('#dlg-form [name=chorus]', '0:40');
await rm.$eval('#dlg-ok', e => e.click());
await rm.waitForFunction(() => document.querySelector('#list-blind').textContent.includes('sur la TV'), null, { timeout: 20000 });
await rm.$eval('#list-blind [data-play="0"]', e => e.click()); await pl.waitForSelector('#a-mic', { state: 'visible', timeout: 8000 });
await pl.evaluate(() => { window.__said = 'je crois que c est words'; }); await pl.dispatchEvent('#a-mic', 'pointerdown'); await pl.waitForTimeout(800); await pl.dispatchEvent('#a-mic', 'pointerup');
console.log('après titre seul :', await pl.textContent('#a-heard'));
await pl.evaluate(() => { window.__said = 'words par indochine'; }); await pl.dispatchEvent('#a-mic', 'pointerdown');
await pl.waitForFunction(() => document.getElementById('c-a').classList.contains('ok'), null, { timeout: 8000 });
await tv.waitForSelector('#found:not(.hidden)', { timeout: 10000 });
// P3 : la bulle apparaît tout de suite ; temps et points après la révélation automatique (2,5 s)
await tv.waitForFunction(() => /\d\.\d s/.test(document.getElementById('found').innerText), null, { timeout: 8000 }); await tv.waitForTimeout(800);
const r = await tv.evaluate(() => ({ found: document.getElementById('found').innerText, t: document.getElementById('mv').currentTime }));
console.log('TV :', JSON.stringify(r)); await tv.screenshot({ path: '/tmp/voix-tv.png' });
console.log(logs.length ? logs.join('\n') : 'aucune erreur JS');
const ok = /Michael/.test(r.found) && /\d\.\d s/.test(r.found) && r.t >= 39; console.log(ok ? 'OK' : 'ECHEC'); await b.close(); process.exit(ok ? 0 : 1);

// Test : ⏪ / ⏩ 10 s sur la TV (reprise de la lecture, arrêt sur la ligne, fin d'extrait). YouTube est remplacé par un faux lecteur.
// Prérequis : npm i playwright-core peer ; node peer-local.mjs ; python3 -m http.server 8080 (racine du dépôt).
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });
const c = await b.newContext();
await c.addInitScript(() => {
  localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
  // faux lecteur : comme YouTube, il passe en mémoire tampon après un saut et ne repart que si on le lui redemande
  let st = -1, base = 0, since = 0;
  const get = () => base + (st === 1 ? (performance.now() - since) / 1000 : 0);
  const to = s => { base = get(); st = s; since = performance.now(); };
  window.YT = { Player: function (id, o) {
    Object.assign(this, { playVideo: () => to(1), pauseVideo: () => to(2), stopVideo: () => to(-1), unMute() {}, setVolume() {},
      loadVideoById: v => { base = v.startSeconds; st = 1; since = performance.now(); }, cueVideoById: v => { base = v.startSeconds; st = 5; },
      seekTo: s => { const was = st; base = s; since = performance.now(); if (was === 1) st = 3; },
      getCurrentTime: get, getPlayerState: () => st, getDuration: () => 300 });
    setTimeout(o.events.onReady, 0);
  } };
});
await c.route(/youtube|google/, r => r.abort());
const errors = [];
const tv = await c.newPage(); tv.on('pageerror', e => errors.push(e.message));
await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const rm = await c.newPage(); await rm.goto('http://localhost:8080/tv.html'); await rm.addScriptTag({ url: 'vendor/peerjs.min.js' }).catch(() => {});
await rm.evaluate(code => new Promise(res => {
  const p = new Peer(TCLP.peerOptions());
  p.on('open', () => { const k = p.connect(TCLP.PREFIX + code); window.log = []; k.on('data', m => { if (m.t === 'status') window.st = m.status; else window.log.push(m.t); }); k.on('open', () => { k.send({ t: 'hi', role: 'host' }); window.send = m => k.send(m); res(); }); });
}), code);
const send = async (m, ms = 800) => { await rm.evaluate(m => window.send(m), m); await rm.waitForTimeout(ms); };
// état frais : la TV l'envoie deux fois par seconde, celui déjà reçu peut dater d'avant le dernier ordre
const st = async () => { for (let i = 0; i < 2; i++) { await rm.evaluate(() => { window.st = null; }); await rm.waitForFunction(() => window.st, null, { timeout: 5000 }); } return rm.evaluate(() => window.st); };
const ok = (cond, label) => { console.log((cond ? 'OK   ' : 'ÉCHEC ') + label); if (!cond) process.exitCode = 1; };

await send({ t: 'load', video: { id: 'abcdefghijk', start: 30, autoplay: true } });
await send({ t: 'rel', d: -10 }); let s = await st(); ok(s.playing && s.time > 20 && s.time < 23, 'reculer en lecture : reprend (' + s.time.toFixed(1) + ' s)');
await rm.evaluate(() => { window.send({ t: 'rel', d: 10 }); window.send({ t: 'rel', d: 10 }); }); await rm.waitForTimeout(800);
s = await st(); ok(s.playing && s.time > 40, 'deux appuis rapprochés = +20 s (' + s.time.toFixed(1) + ' s)');
await send({ t: 'pause' }, 1200); await send({ t: 'rel', d: -10 }); ok(!(await st()).playing, 'en pause : reste en pause');

const lrc = '[00:10.00]un\n[00:20.00]deux\n[00:40.00]la ligne cachée\n[00:50.00]suite';
await send({ t: 'scene', scene: { mode: 'lyrics', lyrics: { key: 'k', lrc, hideIndex: 2, offset: 0 } } });
await send({ t: 'load', video: { id: 'abcdefghijk', start: 31, autoplay: true } });
await send({ t: 'rel', d: 10 }); s = await st(); ok(s.playing && s.time < 40, 'avancer ne saute pas la ligne à trouver (' + s.time.toFixed(1) + ' s)');
await rm.waitForTimeout(3500); s = await st(); ok(!s.playing && s.stopped === 2, 'arrêt sur la ligne');
await send({ t: 'rel', d: -10 }); s = await st(); ok(s.playing && s.stopped == null, 'reculer après l\'arrêt : la chanson repart');

await send({ t: 'scene', scene: { mode: 'blind', blind: { key: 'b', duration: 3, start: 60 } } });
await send({ t: 'load', video: { id: 'abcdefghijk', start: 60, autoplay: true } }, 4000);
ok((await st()).playing, 'fin de l\'extrait : la musique continue (P21)');
await send({ t: 'rel', d: -10 }); ok((await st()).playing, 'reculer après la fin de l\'extrait : la lecture continue');
ok((await rm.evaluate(() => window.log)).includes('blindEnd'), 'TV : fin de l\'extrait annoncée à l\'animateur');
await rm.evaluate(() => { window.log = []; });
await send({ t: 'scene', scene: { mode: 'blind', blind: { key: 'c', duration: 2, start: 60, limit: 6 } } });
await send({ t: 'load', video: { id: 'abcdefghijk', start: 60, autoplay: true } }, 7500);
ok((await rm.evaluate(() => window.log)).includes('blindLimit'), 'TV : limite de révélation atteinte (6 s) → blindLimit');
ok(!errors.length, 'aucune erreur JS ' + errors.join(' | '));
await b.close();

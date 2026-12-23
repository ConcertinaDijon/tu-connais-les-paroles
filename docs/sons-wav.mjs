// Fabrique un .wav de chaque son de la TV (même code : js/sons.js) pour les écouter hors de la télé.
// Prérequis : `python3 -m http.server 8080` à la racine, playwright-core, Chrome. Usage : node docs/sons-wav.mjs [dossier de sortie]
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2] || '/tmp/sons'; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.goto('http://localhost:8080/index.html');
await p.addScriptTag({ url: 'js/common.js' }); await p.addScriptTag({ url: 'js/sons.js' });
const kinds = await p.evaluate(() => TCLP.sons.kinds());
for (const k of kinds) {
  const b64 = await p.evaluate(async k => {
    const sr = 44100, dur = 7.5, ctx = new OfflineAudioContext(1, sr * dur, sr);
    await TCLP.sons.preload(ctx);
    TCLP.sons.play(k, ctx);
    const x = (await ctx.startRendering()).getChannelData(0);
    let n = x.length; while (n > sr && Math.abs(x[n - 1]) < 1e-4) n--;            // on coupe le silence de la fin
    n = Math.min(x.length, n + Math.round(sr * .15));
    const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    let peak = 0; for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, x[i])); peak = Math.max(peak, Math.abs(x[i])); v.setInt16(44 + i * 2, s * 32767, true); }
    let bin = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode(...u.subarray(i, i + 8192));
    return { b64: btoa(bin), peak, sec: n / sr };
  }, k);
  writeFileSync(`${out}/${k}.wav`, Buffer.from(b64.b64, 'base64'));
  console.log(k, 'pic', b64.peak.toFixed(2), 'durée', b64.sec.toFixed(1) + ' s');
}
await b.close();

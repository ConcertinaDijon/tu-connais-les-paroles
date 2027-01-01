// P38 : après la révélation d'un titre de blind test, « Chanter la suite » : la chanson continue, la TV affiche les paroles synchronisées.
// Sans serveur PeerJS (faux-peer.js) ; YouTube et LRCLIB simulés (paroles inventées). Prérequis : python3 -m http.server 8080. CAPTURES=dossier : écrans.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/', DIR = process.env.CAPTURES;
const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
const ctx = await b.newContext({ deviceScaleFactor: DIR ? 2 : 1 }); ctx.setDefaultTimeout(6000);
const jsErr = [], cors = { 'Access-Control-Allow-Origin': '*' };
const LRC = Array.from({ length: 40 }, (_, i) => `[0${Math.floor(i * 5 / 60)}:${String(i * 5 % 60).padStart(2, '0')}.00]Ligne inventée numéro ${i}`).join('\n');
let panne = false, appels = 0;
await ctx.route(/^https?:\/\/(?!localhost)/, r => { const u = decodeURIComponent(r.request().url()).replace(/\+/g, ' ');
  if (!/lrclib|lrcmux/.test(u) || panne) return r.abort(); appels++; if (/lrcmux/.test(u)) return r.fulfill({ status: 404, headers: cors, json: {} });
  if (!/Alouette/.test(u)) return r.fulfill(/api\/get/.test(u) ? { status: 404, headers: cors, json: {} } : { headers: cors, json: [] });
  const h = { trackName: 'Alouette', artistName: 'Zorg', duration: 200, syncedLyrics: LRC }; return r.fulfill({ headers: cors, json: /api\/get/.test(u) ? h : [h] }); });
await ctx.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
// Faux lecteur YouTube avec une vraie horloge
const fakeYT = () => { window.__yt = []; window.YT = { Player: function (el, o) {
  let st = -1, base = 0, t0 = 0; const nu = () => st === 1 ? base + (performance.now() - t0) / 1000 : base, a = (s, t) => { base = t; t0 = performance.now(); st = s; };
  Object.assign(this, { loadVideoById: v => { __yt.push('load ' + v.videoId); a(1, v.startSeconds || 0); }, cueVideoById: v => a(5, v.startSeconds || 0), playVideo: () => { __yt.push('play'); if (st !== 1) a(1, base); }, pauseVideo: () => { if (st === 1) a(2, nu()); },
    stopVideo: () => a(-1, 0), mute() {}, unMute() {}, isMuted: () => false, setVolume() {}, seekTo: s => { __yt.push('seek ' + s); a(st, s); }, getCurrentTime: nu, getPlayerState: () => st, getDuration: () => 200, getVideoData: () => ({}), getIframe: () => document.createElement('i') });
  setTimeout(() => o.events.onReady(), 50); } }; };
async function mk(name, url, width, height, init) { const p = await ctx.newPage(); await p.setViewportSize({ width, height }); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); if (init) await p.addInitScript(init); await p.goto(BASE + url); return p; }
const tv = await mk('TV', 'tv.html', 1280, 720, fakeYT); await tv.click('#start-btn'); await until(async () => (await tv.textContent('#code')).trim().length === 4);
const code = (await tv.textContent('#code')).trim(), host = await mk('HOST', 'remote.html?room=' + code, 390, 844);
await until(() => host.$('#dot.on'));
await host.evaluate(lrc => { data.blind = [['Alouette', 'Zorg', 60], ['Introuvable', 'Personne', 0], ['Frère Jacques', 'Mirliton', 0], ['Panne', 'Réseau', 0]].map(([title, artist, chorus], i) => ({ id: 'bl' + i, yt: 'aaaaaaaaaa' + i, title, artist, start: 20, chorus }));
  data.karaoke = [{ id: 'k', yt: 'aaaaaaaaaa2', title: 'Frère Jacques', artist: 'Mirliton', lrc, offset: 1 }]; data.lyrics = []; data.settings.kLyrics = true; save(); render(); }, LRC);
const p1 = await mk('P1', 'player.html?room=' + code, 360, 640, () => { window.__recu = ''; const f = JSON.parse; JSON.parse = function (x) { window.__recu += typeof x === 'string' ? x : ''; return f.apply(this, arguments); }; });
await p1.fill('#pseudo', 'Lulu'); await p1.$eval('.av-btn[data-id=mj]', e => e.click()); await p1.click('#join-btn'); await until(() => p1.$('#s-game:not(.hidden)'));
const go = s => host.$eval(s, e => e.click()), cur = () => tv.evaluate(() => (document.querySelector('#lyrics .cur') || {}).textContent || '');
await go('nav [data-tab=blind]'); await go('#b-play');
ok(await until(() => host.evaluate(() => chant && chant.etat === 'ok')), 'paroles cherchées dès le lancement du titre'); ok(await host.evaluate(() => document.getElementById('b-chant').classList.contains('hidden')), 'pas de bouton avant la révélation');
ok(!(await tv.evaluate(() => document.getElementById('lyrics').textContent.trim())), 'TV : aucune parole avant la révélation');
await tv.waitForTimeout(1500); await go('#b-reveal'); ok(await until(() => host.$eval('#b-chanter', e => !e.disabled && !!e.offsetWidth)), 'révélé : « Chanter la suite »'); const n0 = await tv.evaluate(() => __yt.length), pts = await host.evaluate(() => JSON.stringify(Object.values(data.players).map(p => p.score)));
await go('#b-chanter'); ok(await until(async () => /numéro 4/.test(await cur())), 'TV : les paroles de l\'endroit en cours (21 s : ligne 4)', await cur());
ok(!(await tv.evaluate(n => __yt.slice(n).some(x => /seek|load/.test(x)), n0)), 'la chanson continue, sans saut'); if (DIR) { await tv.bringToFront(); await tv.waitForTimeout(600); await tv.screenshot({ path: DIR + '/chanter-tv.png' }); await host.bringToFront(); await host.screenshot({ path: DIR + '/chanter-animateur.png' }); }
await go('[data-boff="-5"]'); ok(await until(async () => /numéro [56]/.test(await cur())), 'décalage −5 s : une ligne plus loin', await cur());
await go('#b-chanter-refrain'); ok(await until(async () => await tv.evaluate(() => __yt.includes('seek 60')) && /numéro 13/.test(await cur())), 'depuis le refrain (60 s)', await cur());
ok(await host.evaluate(() => scene.mode === 'blind' && !kvVue()) && pts === await host.evaluate(() => JSON.stringify(Object.values(data.players).map(p => p.score))), 'pas de points de blind test en plus');
ok(!/Ligne inventée/.test(await p1.evaluate(() => document.body.innerText + __recu)), 'aucune parole sur le téléphone du joueur');
ok(!(await host.evaluate(() => JSON.stringify(data.blind))).includes('Ligne inventée'), 'pas dans la liste du blind test');
// Session 100 : noter le chanteur comme au karaoké
ok(await host.$eval('#b-chant-note #k-note', e => !!e.offsetWidth), 'carte « Noter le chanteur » dans le blind test');
await host.evaluate(() => { data.players.z = { id: 'z', pseudo: 'Zoé', avatar: 'mj', score: 0, sc: { blind: 0, lyrics: 0, karaoke: 0 }, online: true }; render(); });
await host.evaluate(() => { kChoix = { song: 'bl0', pids: ['z'] }; render(); }); await go('#k-note-go');
ok(await until(() => tv.evaluate(() => /Notez Zoé/.test(document.getElementById('knote').textContent))), 'TV : « Notez Zoé » pendant le blind test');
ok(await until(() => p1.$eval('#kv-box', e => !!e.offsetWidth)), 'téléphone : on peut noter'); if (DIR) { await tv.bringToFront(); await tv.waitForTimeout(500); await tv.screenshot({ path: DIR + '/note-tv.png' }); await p1.bringToFront(); await p1.screenshot({ path: DIR + '/note-joueur.png' }); await host.bringToFront(); await host.screenshot({ path: DIR + '/note-animateur.png' }); }
await p1.evaluate(() => [...document.querySelectorAll('#kv-notes button')].find(x => x.textContent.trim() === '16').click()); await until(() => host.evaluate(() => Object.keys(KV.votes).length === 1)); await go('#k-note-end');
ok(await host.evaluate(() => KV.result.par.z.avg === 16 && data.players.z.sc.karaoke === 80), 'note 16 / 20 comptée au karaoké (80 / 100)');
await go('#b-next'); ok(await host.evaluate(() => !kvVue() && !document.querySelector('#b-chant-note #k-note')), 'titre suivant : carte rendue au karaoké'); ok(await until(() => tv.evaluate(() => !document.getElementById('lyrics').textContent.trim() && !document.getElementById('mask').classList.contains('gone'))), '« Suivant » : blind test normal, paroles retirées');
ok(await until(() => host.evaluate(() => chant.id === 'bl1' && chant.etat === 'rien'), 15000), 'aucune source'); await go('#b-reveal'); ok(await host.$eval('#b-chanter', e => e.disabled) && /introuvables/.test(await host.textContent('#b-chant-etat')), 'bouton grisé avec l\'explication');
if (DIR) await host.screenshot({ path: DIR + '/chanter-introuvable.png' });
await go('#b-next'); ok(await until(() => host.evaluate(() => chant.id === 'bl2' && chant.etat === 'ok' && chant.offset === 1)), 'paroles et décalage repris du karaoké'); await go('#b-reveal'); await go('#b-chanter'); await until(async () => /numéro/.test(await cur())); await go('[data-boff="0.25"]');
ok(await host.evaluate(() => data.karaoke[0].offset === 1.25), 'décalage partagé avec le karaoké'); await go('#b-hide'); ok(await until(() => tv.evaluate(() => !document.getElementById('lyrics').textContent.trim())), '« Masquer la réponse » retire aussi les paroles');
await go('#b-reveal'); panne = true; await go('#b-next'); await until(() => host.evaluate(() => chant.id === 'bl3' && chant.etat !== 'cherche'), 20000); await go('#b-reveal'); ok(await host.$eval('#b-chanter', e => e.disabled) && await host.$eval('#b-chant-re', e => !!e.offsetWidth), 'panne d\'Internet : « Chercher encore »', await host.textContent('#b-chant-etat'));
const n1 = appels; panne = false; await host.evaluate(() => playBlind(0)); ok(await until(() => host.evaluate(() => chant.id === 'bl0' && chant.etat === 'ok' && chant.offset === -5)) && appels === n1, 'déjà chantée : paroles et décalage gardés, sans nouvelle recherche');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

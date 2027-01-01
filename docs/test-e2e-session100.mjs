// Session 100 : vider la liste sans perdre les propositions, supprimer un thème, proposition retirée par son joueur, initiales au TCLP, points retirés,
// statistiques des réactions et sanction sur la TV, flèches du bilan provisoire, volume des réactions.
// Sans serveur PeerJS (faux-peer.js). Prérequis : python3 -m http.server 8080 à la racine. CAPTURES=dossier : enregistre les écrans.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/', DIR = process.env.CAPTURES;
const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
const jsErr = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DIR ? 2 : 1 }); ctx.setDefaultTimeout(6000);
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
async function mk(name, url, init) { const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); if (init) await p.addInitScript(init); await p.goto(BASE + url); return p; }
const photo = async (p, n) => { if (DIR) { await p.bringToFront(); await p.waitForTimeout(500); await p.screenshot({ path: DIR + '/' + n + '.png' }); } };
const tv = await mk('TV', 'tv.html'); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.click('#start-btn');
await until(async () => (await tv.textContent('#code')).trim().length === 4);
const host = await mk('HOST', 'remote.html?room=' + (await tv.textContent('#code')).trim()); ok(await until(() => host.$('#dot.on')), 'animateur connecté');
const code = (await tv.textContent('#code')).trim(), P = {}, id = {};
for (const [nom, av] of [['Alice', 'mj'], ['Bob', 'elvis'], ['Chloe', 'piaf']]) {
  const p = P[nom] = await mk(nom, 'player.html?room=' + code, () => { const m = sessionStorage.getItem('moi'); if (m) localStorage.setItem('tclp-player', m); else localStorage.removeItem('tclp-player'); });
  await p.fill('#pseudo', nom); await p.$eval('.av-btn[data-id=' + av + ']', e => e.click()); await p.click('#join-btn');
  await until(() => p.$('#s-game:not(.hidden)')); await p.evaluate(() => sessionStorage.setItem('moi', localStorage.getItem('tclp-player'))); id[nom] = await host.evaluate(n => playersArr().find(p => p.pseudo === n).id, nom);
}
await host.evaluate(() => localStorage.removeItem('tclp-player'));
const clic = (p, s) => p.$eval(s, e => e.click()), H = (f, a) => host.evaluate(f, a);

/* ---------- Listes et propositions ---------- */
await H(ids => { const lrc = Array.from({ length: 30 }, (_, i) => `[00:${String(i * 2).padStart(2, '0')}.00]Le petit robot compte ligne ${i}`).join('\n');
  data.karaoke = [['A1', 'Thème un'], ['A2', 'Thème un'], ['B1', 'Thème deux']].map(([t, th], i) => ({ id: 'k' + i, yt: 'aaaaaaaaaa' + i, title: t, artist: 'Zorg', session: th }))
    .concat([['P1', ids.Alice], ['P2', ids.Bob]].map(([t, pid], i) => ({ id: 'p' + i, yt: 'bbbbbbbbbb' + i, title: t, artist: 'Zorg', suggestedBy: pid, session: PROPOSITIONS })));
  data.lyrics = [{ id: 'l0', title: 'Robot', artist: 'Personne', lrc }]; save(); render(); setMode('karaoke', 'prep'); }, id);
await clic(host, 'nav [data-tab=karaoke]');
ok(await until(() => P.Alice.evaluate(() => /P1/.test(document.getElementById('mp-liste').textContent) && !/P2/.test(document.getElementById('mp-liste').textContent))), 'Alice voit sa proposition, pas celle de Bob', await P.Alice.textContent('#mp-box'));
await photo(host, 's100-themes');
const grp = await H(() => [...document.querySelectorAll('#list-karaoke [data-grpdel]')].map(b => [b.dataset.grpdel, b.closest('li').textContent]));
ok(grp.length === 2 && !grp.some(x => /Propositions/.test(x[1])), 'une corbeille par thème, sauf les propositions', grp);
await clic(host, `#list-karaoke [data-grpdel="${grp.find(x => /Thème un/.test(x[1]))[0]}"]`);
ok(await H(() => data.karaoke.map(s => s.title).join()) === 'B1,P1,P2', 'un thème supprimé, le reste intact', await H(() => data.karaoke.map(s => s.title)));
await clic(host, '[data-clear=karaoke]'); ok(await H(() => data.karaoke.map(s => s.title).join()) === 'P1,P2', '« Vider la liste » garde les propositions', await H(() => data.karaoke));
await photo(P.Alice, 's100-mes-propositions'); await clic(P.Alice, '#mp-liste button');
ok(await until(() => H(() => data.karaoke.map(s => s.title).join() === 'P2')), 'Alice retire sa propre proposition');

/* ---------- Initiales ---------- */
await H(() => { data.lmode = 'solo'; selectLyrics(0, true); }); await clic(host, 'nav [data-tab=lyrics]'); await H(() => { L.hideIndex = 1; L.stopped = true; pushLyrics(); render(); });
await until(() => host.$eval('#l-ini', e => !e.disabled)); await clic(host, '#l-ini');
ok(await until(() => tv.evaluate(() => document.querySelectorAll('.blank.ini').length > 0)), 'TV : initiales dans les cases', await tv.evaluate(() => (document.getElementById('lyrics') || {}).innerHTML)); await photo(tv, 's100-initiales');

/* ---------- Points ---------- */
await clic(host, 'nav [data-tab=scores]'); await H(ids => { [['Alice', 10], ['Bob', 8], ['Chloe', 2]].forEach(([n, x]) => { data.players[ids[n]].score = x; }); save(); render(); }, id);
await clic(host, '[data-pas="2"]'); await clic(host, `[data-ps="${id.Alice}"][data-v="-1"]`);
ok(await H(i => data.players[i].score, id.Alice) === 8, 'onglet Scores : 2 points retirés'); await clic(host, `[data-ps="${id.Alice}"][data-v="1"]`); await photo(host, 's100-scores');

/* ---------- Bilan provisoire ---------- */
await H(() => { data.karaoke = [0, 1, 2].map(i => ({ id: 'z' + i, yt: 'cccccccccc' + i, title: 'Z' + i, artist: '' })); save(); startSession('karaoke'); });
await until(() => H(() => !!sess('karaoke') || !!sessions().karaoke)); await H(() => playKaraoke(0));
await H(ids => { data.players[ids.Chloe].score = 9; save(); showPause('karaoke'); }, id);
const lignes = () => tv.evaluate(() => [...document.querySelectorAll('#scores .row')].map(r => r.textContent.replace(/\s+/g, ' ').trim() + '|' + ((r.querySelector('.mv') || {}).className || '')));
ok(await until(async () => { const l = await lignes(); return l.length === 3 && /Alice/.test(l[0]) && /▲ 1/.test(l[1]) && /up/.test(l[1]) && /Chloe/.test(l[1]) && /▼ 1/.test(l[2]) && /dn/.test(l[2]); }), 'bilan : Chloe ▲ 1 en vert, Bob ▼ 1 en rouge', await lignes()); await photo(tv, 's100-bilan');

/* ---------- Réactions ---------- */
await H(() => playKaraoke(1)); await tv.evaluate(() => { window.__v = []; const p = TCLP.sons.play; TCLP.sons.play = (k, c, v) => { window.__v.push([k, v]); return p(k, c, v); }; });
for (const [n, k] of [['Bob', 'prout'], ['Bob', 'prout'], ['Alice', 'rire']]) { await H(() => { sfxBusy = 0; for (const k in reactAt) delete reactAt[k]; }); await P[n].evaluate(k => { const b = document.querySelector(`[data-react=${k}]`); b.disabled = false; b.click(); }, k); await P[n].waitForTimeout(400); }
ok(await until(() => tv.evaluate(() => window.__v.some(x => x[0] === 'prout' && x[1] > 0 && x[1] <= .36))), 'réactions à 35 % du volume', await tv.evaluate(() => window.__v));
await clic(host, '#btn-rx'); ok(await H(() => /Bob/.test(document.querySelector('#rx-l button').textContent) && /2/.test(document.querySelector('#rx-l strong').textContent)), 'statistiques : Bob en tête avec 2', await host.textContent('#rx-l'));
await clic(host, '#rx-tv'); ok(await until(() => tv.evaluate(() => document.querySelectorAll('#over .ov-r').length === 2)), 'statistiques sur la TV'); await photo(tv, 's100-stats-tv');
await clic(host, `[data-rx="${id.Bob}"]`); await clic(host, '[data-rxm="3"]'); await host.selectOption('#rx-pts', '2'); await photo(host, 's100-reactions-animateur'); const av = await H(i => data.players[i].score, id.Bob); await clic(host, '#rx-envoi');
ok(await until(() => tv.evaluate(() => /Carton rouge/.test(document.getElementById('over').textContent) && /Bob/.test(document.getElementById('over').textContent))), 'sanction sur la TV'); await photo(tv, 's100-sanction-tv');
ok(await H(i => data.players[i].score, id.Bob) === av - 2 && await until(() => P.Bob.evaluate(() => /verrouillé/.test(document.getElementById('react-status').textContent))), '2 points en moins et réactions coupées');
await clic(host, '#rx-off'); ok(await until(() => tv.evaluate(() => document.getElementById('over').className === 'hidden')), 'retiré de la TV');
await clic(host, '#rx-fermer'); await clic(host, 'nav [data-tab=karaoke]'); await photo(host, 's100-animateur');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

// P35 + P36 : douze réactions, paillettes, « Mes sons » (voix de LiLoo), réaction envoyée à un joueur, verrou de 5 minutes.
// Sans serveur PeerJS (faux-peer.js). Prérequis : python3 -m http.server 8080 à la racine. CAPTURES=dossier : enregistre les écrans.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/', DIR = process.env.CAPTURES;
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
const jsErr = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'], deviceScaleFactor: DIR ? 2 : 1 }); ctx.setDefaultTimeout(6000);
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
// espion : sons joués, et nombre de paillettes
const espion = () => { window.__sons = []; const t = setInterval(() => { if (typeof TCLP !== 'undefined' && TCLP.sons && !TCLP.sons.__e) { const p = TCLP.sons.play, s = TCLP.sons.jouerSeul; TCLP.sons.play = (k, c) => { window.__sons.push(k); return p(k, c); }; TCLP.sons.jouerSeul = (k, c, x) => { window.__sons.push(k + (x ? '+voix' : '')); return s(k, c, x); }; TCLP.sons.__e = 1; clearInterval(t); } }, 20); };
async function mk(name, url, init) { const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.addInitScript(espion); if (init) await p.addInitScript(init); await p.goto(BASE + url); return p; }
const photo = async (p, n) => { if (DIR) { await p.bringToFront(); await p.screenshot({ path: DIR + '/' + n + '.png' }); } };
const tv = await mk('TV', 'tv.html'); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.click('#start-btn');
await until(async () => (await tv.textContent('#code')).trim().length === 4);
const code = (await tv.textContent('#code')).trim();
const host = await mk('HOST', 'remote.html?room=' + code);
ok(await until(() => host.$('#dot.on')), 'animateur connecté');
const P = {};
for (const [nom, av] of [['Alice', 'mj'], ['Bob', 'elvis'], ['Chloe', 'piaf']]) {
  const p = await mk(nom, 'player.html?room=' + code, () => { const m = sessionStorage.getItem('moi'); if (m) localStorage.setItem('tclp-player', m); else localStorage.removeItem('tclp-player'); });
  await p.setViewportSize({ width: 360, height: 640 });
  await p.fill('#pseudo', nom); await p.$eval('.av-btn[data-id=' + av + ']', e => e.click()); await p.click('#join-btn');
  await until(() => p.$('#s-game:not(.hidden)')); await p.evaluate(() => sessionStorage.setItem('moi', localStorage.getItem('tclp-player'))); P[nom] = p;
}
const id = nom => host.evaluate(n => playersArr().find(p => p.pseudo === n).id, nom);
const [alice, bob] = [await id('Alice'), await id('Bob')];
const clic = (p, s) => p.$eval(s, e => e.click());            // sans attendre : la page n'est pas toujours au premier plan
const libre = () => host.evaluate(() => { sfxBusy = 0; for (const k in reactAt) delete reactAt[k]; for (const k in recuAt) delete recuAt[k]; });   // sans attendre 10 s
const pret = async p => { await libre(); await p.evaluate(() => 0); await until(() => p.evaluate(() => !document.querySelector('[data-react=prout]').disabled), 12000); };
const reagir = (p, k, to) => p.evaluate(([k, to]) => { if (to) document.getElementById('react-to').value = to; const b = document.querySelector(`[data-react=${k}]`); b.disabled = false; b.click(); }, [k, to]);

/* ---------- Écran de 360 px ---------- */
const g = await P.Alice.evaluate(() => { const l = [...document.querySelectorAll('[data-react]')].map(e => e.getBoundingClientRect()); return { n: l.length, col: new Set(l.map(r => Math.round(r.left))).size, dehors: l.filter(r => r.left < 0 || r.right > innerWidth).length, coupes: [...document.querySelectorAll('[data-react]')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent), large: document.documentElement.scrollWidth - innerWidth }; });
ok(g.n === 12 && g.col === 3 && !g.dehors && !g.coupes.length && g.large <= 0, '360 px : 12 réactions en grille de 3, rien ne dépasse', g);
await P.Alice.evaluate(() => document.getElementById('react-box').scrollIntoView()); await photo(P.Alice, 'joueur-reactions');

/* ---------- Les huit nouvelles, sur la TV ---------- */
for (const k of ['prout', 'peutetre', 'klaxon', 'woohoo', 'paillettes', 'colere', 'calimero', 'what']) {
  await libre(); await reagir(P.Bob, k);
  ok(await until(() => tv.evaluate(k => window.__sons.includes(k), k), 3000), 'TV : ' + k);
  if (k === 'paillettes') { ok(await until(() => tv.evaluate(() => document.querySelectorAll('.paillettes i').length > 40), 2000), 'pluie de paillettes sur la TV'); await tv.waitForTimeout(900); await photo(tv, 'tv-paillettes'); }
}
ok(await until(() => tv.evaluate(() => !document.querySelector('.paillettes')), 6000), 'les paillettes disparaissent');

/* ---------- Envoyée à un joueur ---------- */
await pret(P.Alice); const nTv = await tv.evaluate(() => window.__sons.length);
await P.Bob.bringToFront(); await P.Bob.mouse.click(5, 5);        // geste : autorise le son
ok(await P.Alice.evaluate(() => [...document.querySelectorAll('#react-to option')].map(o => o.textContent).join()) === '📺 Sur la télé,📱 À Bob,📱 À Chloe', 'choix : la TV puis les autres joueurs');
await reagir(P.Alice, 'paillettes', bob);
ok(await until(() => P.Bob.evaluate(() => document.getElementById('react-in').className === 'on' && /✨.*Alice/.test(document.getElementById('react-in').textContent) && window.__sons.includes('paillettes') && !!document.querySelector('.paillettes'))), 'Bob : son, nom de l\'expéditeur et paillettes sur son écran');
await photo(P.Bob, 'joueur-recoit');
ok(await until(async () => /Envoyé à Bob/.test(await P.Alice.textContent('#react-status'))) && await P.Alice.inputValue('#react-to') === '', 'Alice : « Envoyé à Bob », retour sur la TV');
ok(await tv.evaluate(n => window.__sons.length === n && !document.querySelector('.paillettes'), nTv) && await P.Chloe.evaluate(() => document.getElementById('react-in').className === 'hidden'), 'rien sur la TV ni chez Chloe');
await reagir(P.Alice, 'rire', bob);
ok(await until(async () => /Wizz/.test(await P.Alice.textContent('#react-status'))), 'même règle des 10 s vers un joueur');

/* ---------- Mes sons ---------- */
await host.evaluate(() => { document.querySelector('header [data-tab=data]').click(); document.getElementById('r-sons').open = true; document.getElementById('r-sons').scrollIntoView(); });
await host.bringToFront(); await clic(host, '[data-ms=rec][data-k=calimero]');
ok(await until(async () => /Parlez/.test(await host.textContent('#ms-status'))), 'enregistrement en cours'); await photo(host, 'animateur-mes-sons');
ok(await until(async () => /✓ Enregistré/.test(await host.textContent('#ms-status')), 6000), 'arrêt tout seul après 3 s');
ok(await until(() => tv.evaluate(() => TCLP.sons.perso().join() === 'calimero')), 'la TV a reçu la voix et sait la lire');
ok(!(await host.evaluate(() => JSON.stringify(data))).includes('data:audio'), 'la voix n\'est pas dans les données exportées');
await tv.reload(); await tv.click('#start-btn');
ok(await until(() => tv.evaluate(() => { const c = new AudioContext(); TCLP.sons.preload(c); return new Promise(r => setTimeout(() => r(TCLP.sons.perso().join() === 'calimero'), 300)); }), 25000), 'TV rechargée : la voix revient');
// la TV vient d'être rechargée : attendre que les deux téléphones soient revenus
for (const n of ["Bob", "Chloe"]) await until(() => host.evaluate(n => playersArr().find(p => p.pseudo === n).online, n), 25000);
await pret(P.Chloe); await until(() => P.Chloe.evaluate(id => !!document.querySelector(`#react-to option[value="${id}"]`), bob), 25000); await reagir(P.Chloe, 'calimero', bob);
ok(await until(() => P.Bob.evaluate(() => window.__sons.includes('calimero+voix'))), 'la voix part aussi vers le téléphone d\'un joueur', await Promise.all([P.Chloe.textContent('#react-status'), P.Bob.evaluate(() => window.__sons.join()), P.Bob.textContent('#react-in')]));
await clic(host, '[data-ms=del][data-k=calimero]');
ok(await until(() => tv.evaluate(() => !TCLP.sons.perso().length)), 'son d\'origine remis');

/* ---------- Verrou ---------- */
await clic(host, '#btn-verrou'); await photo(host, 'animateur-verrou');
await clic(host, `[data-verrou="${alice}"]`);
const texte = () => P.Alice.textContent('#react-status'), bloque = () => P.Alice.evaluate(() => [...document.querySelectorAll('[data-react]')].every(b => b.disabled));
ok(await until(async () => /verrouillé tes réactions : encore [45]:\d\d/.test(await texte()) && await bloque()), 'Alice : message clair et temps restant', await texte());
await P.Alice.evaluate(() => document.getElementById('react-box').scrollIntoView()); await photo(P.Alice, 'joueur-verrou');
await libre(); const n1 = await tv.evaluate(() => window.__sons.length); await reagir(P.Alice, 'prout'); await P.Alice.waitForTimeout(400);
ok(await tv.evaluate(n => window.__sons.length === n, n1), 'bouton forcé : refusé par l\'animateur');
await P.Alice.reload(); ok(await until(async () => /verrouillé/.test(await texte()) && await bloque(), 12000), 'le verrou survit au rechargement du joueur');
await host.reload(); await until(() => host.$('#dot.on'));
ok(/\(1\)/.test(await host.textContent('#btn-verrou')) && await until(async () => /verrouillé/.test(await texte())), 'et à celui de la télécommande');
ok(await host.evaluate(id => suggestRule(id).ok, alice), 'les propositions restent ouvertes');
await clic(host, '#btn-verrou'); await clic(host, `[data-verrou="${alice}"]`);
ok(await until(async () => !(await bloque()) && !/verrouillé/.test(await texte())), 'déverrouillée');
await host.evaluate(id => { data.players[id].verrou = Date.now() + 1500; save(); verrouArme(); }, alice);
ok(await until(bloque, 1400) && await until(async () => !(await bloque()), 5000), 'fin du verrou : libérée toute seule');
await clic(host, '#verrou-fermer');

/* ---------- Extrait de blind test : coupées, même vers un joueur ---------- */
await host.evaluate(() => { data.blind = [{ id: 'b1', yt: 'abcdefghijk', title: 'Thriller', artist: 'MJ', start: 0 }]; save(); playBlind(0); });
await until(async () => /Chut/.test(await texte())); await libre(); const n2 = await P.Bob.evaluate(() => window.__sons.length);
await reagir(P.Alice, 'klaxon', bob); await P.Alice.waitForTimeout(400);
ok(/Chut/.test(await texte()) && await P.Bob.evaluate(n => window.__sons.length === n, n2), 'pendant un extrait : rien, même vers un joueur');
// fichier audio du téléphone, et chaque réaction porte l'émoji et le son de son bouton
await host.$eval('[data-ms=file][data-k=calimero]', e => { document.getElementById('ms-fichier').dataset.k = e.dataset.k; });
await host.setInputFiles('#ms-fichier', { name: 'injuste.mp3', mimeType: 'audio/mpeg', buffer: readFileSync(new URL('../sons/calimero.mp3', import.meta.url)) });
ok(await until(() => tv.evaluate(() => TCLP.sons.perso().join() === 'calimero')), 'fichier audio choisi : la TV l\'a reçu et sait le lire');
const boutons = await P.Alice.$$eval('[data-react]', l => l.map(b => [b.dataset.react, b.querySelector('i').textContent])), liens = await host.evaluate(() => Object.entries(REACTS).map(([k, r]) => [k, r.emo]));
ok(JSON.stringify(boutons) === JSON.stringify(liens), 'même émoji sur le bouton et sur la TV, pour les 12', [boutons, liens]);
ok(await host.evaluate(async () => (await Promise.all(['prout', 'peutetre', 'klaxon', 'woohoo', 'paillettes', 'colere', 'calimero', 'what'].map(async k => { const c = new AudioContext(), b = await c.decodeAudioData(await (await fetch('sons/' + k + '.mp3')).arrayBuffer()); return b.duration <= 3.02 && Math.abs(b.duration - SFX_DUR[k]) < .15; }))).every(Boolean)), 'les huit sons : 3 s au plus, durées à jour');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

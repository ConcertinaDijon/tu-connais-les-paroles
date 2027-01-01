// Ni chanson rejouée, ni artiste avant 5 chansons (tous jeux et listes confondus) ; session retrouvée après un rechargement ou un onglet touché par erreur.
// Sans serveur PeerJS (faux-peer.js). Prérequis : python3 -m http.server 8080 à la racine. CAPTURES=dossier : enregistre les écrans.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/', DIR = process.env.CAPTURES;
const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
const jsErr = [], dits = [], ctx = await b.newContext({ viewport: { width: 800, height: 1100 }, deviceScaleFactor: DIR ? 2 : 1 }); ctx.setDefaultTimeout(6000);
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
let accepter = true;
const mk = async url => { const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(e.message)); p.on('dialog', d => { dits.push(d.message()); return accepter ? d.accept() : d.dismiss(); }); await p.goto(BASE + url); return p; };
const tv = await mk('tv.html'); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.click('#start-btn');
await until(async () => (await tv.textContent('#code')).trim().length === 4);
const code = (await tv.textContent('#code')).trim(), host = await mk('remote.html?room=' + code); ok(await until(() => host.$('#dot.on')), 'animateur connecté');
const H = (f, a) => host.evaluate(f, a), clic = s => host.$eval(s, e => e.click());
const recharger = async () => { await host.reload(); await until(() => host.$('#dot.on')); await host.waitForTimeout(400); };

/* ---------- Répétitions ---------- */
await H(() => {
  let n = 0; const S = (title, artist, session, lrc) => ({ id: 's' + n, yt: 'vid' + String(n++).padStart(8, '0'), title, artist, session, lrc: lrc ? Array.from({ length: 30 }, (_, i) => `[00:${String(i * 2).padStart(2, '0')}.00]Le petit robot compte ligne ${i}`).join('\n') : '' });
  const noms = ['Ana', 'Bruno', 'Carla', 'Denis', 'Elsa', 'Fabien', 'Gina', 'Hugo'];
  data.blind = noms.flatMap(a => [S('Air de ' + a, a, 'T1'), S('Second de ' + a, a, 'T1')]).concat(S('Air de Ana', 'ANA', 'T2'), S('Inédit', 'Zoé', 'T2'));
  data.karaoke = [S('Air de Ana (Remix)', 'Ana', 'K'), S('Chant de Hugo', 'Hugo', 'K'), S('Chant de Ines', 'Ines', 'K')];
  data.lyrics = [S('Air de Bruno', 'Bruno', 'L', 1), S('Texte de Jules', 'Jules', 'L', 1)];
  data.settings.pauseEvery = 10; data.settings.lChoix = false; save(); render(); lancerPartie('Essai', '', true, 'solo');
});
await H(() => startSession('blind', 'T1'));
const suite = [];
for (let i = 0; i < 10; i++) { await clic(i ? '#b-next' : '#b-play'); suite.push(await H(() => { const x = cours('blind'); revealBlind(); return [x.title, x.artist]; })); }
ok(new Set(suite.map(x => x[0])).size === 10, '10 extraits différents', suite);
const ecart = l => l.every((x, i) => !l.slice(Math.max(0, i - 5), i).some(y => y[1].toLowerCase() === x[1].toLowerCase()));
ok(ecart(suite), 'même artiste : au moins 5 chansons entre deux passages', suite.map(x => x[1]));
ok(await H(() => data.cur.blind) === 9, 'les numéros d\'extrait se suivent');
ok(await H(() => { const s = suivante(); return !!s && s.id === data.blind[prochaine('blind')].yt; }), 'préchargement : la même chanson que « Suivant »');

/* ---------- Rechargement de la télécommande (tablette déconnectée) ---------- */
await recharger();
ok(await H(() => tab) === 'blind' && await host.isVisible('#tab-blind'), 'rechargée : onglet de la session, pas le karaoké', await H(() => tab));
ok(await H(() => sessions().blind.active && sessions().blind.played.length) === 10, 'rechargée : 10 chansons toujours comptées');
if (DIR) await host.screenshot({ path: DIR + '/apres-rechargement.png' });
await clic('nav [data-tab=karaoke]');
ok(await host.isVisible('#sess-retour') && /Blind test.*T1.*10 chansons/.test(await host.textContent('#sess-retour')), 'autre onglet : rappel de la session en cours', await host.textContent('#sess-retour'));
for (const [w, h] of [[360, 760], [800, 1280], [1280, 680]]) { await host.setViewportSize({ width: w, height: h }); ok(await H(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#sess-retour button').getBoundingClientRect().right <= innerWidth), 'rappel lisible en ' + w + '×' + h); if (DIR) await host.screenshot({ path: DIR + '/rappel-' + w + '.png' }); }
await clic('#sess-retour button'); ok(await H(() => tab) === 'blind' && !(await host.isVisible('#sess-retour')), '« Y revenir » rouvre le bon onglet');
dits.length = 0; await clic('#b-next');
ok(dits.some(m => /^10 chansons/.test(m)) && await until(async () => /Bilan provisoire/.test(await tv.textContent('#scores'))), 'bilan après 10 chansons malgré le rechargement', dits);
await recharger(); ok(await H(() => scene.mode) === 'recap' && /Bilan provisoire/.test(await tv.textContent('#scores')), 'rechargée pendant le bilan : il reste affiché', await H(() => scene.mode));
await clic('#sess-go-blind'); ok(await H(() => sessions().blind.played.length) === 10, '« Continuer la session » ne remet rien à zéro');
accepter = true; await clic('#sess-end-blind'); ok(await host.isVisible('#sess-re-blind'), 'terminée par erreur : « Reprendre la session »');
await clic('#sess-re-blind'); ok(await H(() => sessions().blind.active && sessions().blind.played.length) === 10, 'session reprise avec ses 10 chansons');

/* ---------- D'un jeu et d'une liste à l'autre ---------- */
ok(await H(() => passee(data.karaoke[0]) && passee(data.lyrics[0]) && passee(data.blind.find(s => s.session === 'T2' && s.artist === 'ANA'))), 'chanson passée au blind test : bloquée au karaoké, au TCLP et dans une autre liste');
await H(() => { data.histo = [{ title: 'Autre', artist: 'Hugo', yt: 'x', g: 'blind', at: Date.now() }, { title: 'Air de Ana', artist: 'Ana', yt: 'y', g: 'blind', at: Date.now() }]; startSession('karaoke', 'K'); });
await clic('nav [data-tab=karaoke]'); await clic('#k-next'); ok(await H(() => cours('karaoke').title) === 'Chant de Ines', 'karaoké : ni la chanson passée, ni l\'artiste passé il y a 1 chanson', await H(() => cours('karaoke').title));
await clic('#k-next'); ok(await H(() => cours('karaoke').title) === 'Chant de Hugo', 'il ne reste que lui : il passe quand même');
ok(await H(() => prochaine('karaoke')) === -1, 'la chanson passée au blind test n\'est jamais proposée');
await H(() => startSession('lyrics', 'L')); await clic('nav [data-tab=lyrics]'); await H(() => nextLyrics());
ok(await H(() => cours('lyrics').title) === 'Air de Bruno' && await H(() => passee(data.lyrics[0])), 'TCLP : chanson lancée retenue dans la partie');
accepter = false; dits.length = 0; await H(() => play('blind', data.blind.findIndex(s => s.title === 'Air de Bruno')));
ok(dits.some(m => /déjà passée/.test(m)) && await H(() => scene.mode) === 'lyrics', 'relance à la main : confirmation demandée', dits); accepter = true;
// réponse à une proposition : ne dévoile pas la chanson en cours
ok(await H(() => { playBlind(data.blind.findIndex(s => s.title === 'Inédit')); const a = dansPartie({ title: 'Inédit', artist: 'Zoé' }); revealBlind(); return !a && dansPartie({ title: 'Inédit', artist: 'Zoé' }); }), 'proposition : chanson en cours non dévoilée, refusée une fois révélée');
// scores à zéro : rien n'est oublié ; nouvelle partie : tout peut repasser
ok(await H(() => { scoresAZero(); const n = histo().length; lancerPartie('Deux', '', true, 'solo'); return n > 3 && histo().length === 0; }), 'seule une nouvelle partie remet les chansons en jeu');
ok(await H(() => { data.blind = [0, 1, 2].map(i => ({ id: 'z' + i, yt: 'solo0000000'.slice(0, 10) + i, title: 'Solo ' + i, artist: 'Unique', session: 'Spécial' })); save(); startSession('blind', 'Spécial'); const l = []; for (let i; (i = prochaine('blind')) >= 0;) { l.push(i); playBlind(i); revealBlind(); } return l.length; }) === 3, 'thème d\'un seul artiste : jouable en entier');
// session annoncée : un onglet touché par erreur laisse « Préparez-vous ! » sur la TV
ok(await H(() => { lancerPartie('Trois', '', true, 'solo'); startSession('blind', 'Spécial'); document.querySelector('nav [data-tab=karaoke]').click(); return scene.mode === 'home' && !!scene.prep; }), 'onglet touché par erreur : la TV garde l\'annonce');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

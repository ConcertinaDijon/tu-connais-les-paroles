// P17 : buzzer du blind test (facultatif) + avatar du candidat TCLP sur la TV (vert / rouge).
// Buzzer : désactivé par défaut ; 1er buzz = pause + son + grand avatar ; les suivants refusés ; faux = reprise + joueur bloqué
// jusqu'à la chanson suivante ; juste = points du barème ; le proposeur ne peut pas buzzer ; rechargements (animateur, joueur).
// Sans serveur PeerJS (faux-peer.js). Prérequis : python3 -m http.server 8080 à la racine.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };
const jsErr = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
async function mk(name, url, init) { const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); if (init) await p.addInitScript(init); await p.goto(BASE + url); return p; }
const tv = await mk('TV', 'tv.html', () => { window.__sons = []; const t = setInterval(() => { if (typeof TCLP !== 'undefined' && TCLP.sons && !TCLP.sons.__espion) { const p = TCLP.sons.play; TCLP.sons.play = (k, c) => { window.__sons.push(k); return p(k, c); }; TCLP.sons.__espion = true; clearInterval(t); } }, 50); });
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.click('#start-btn');
await until(async () => (await tv.textContent('#code')).trim().length === 4);
const code = (await tv.textContent('#code')).trim();
// espion : toutes les commandes qui passent sur le faux réseau
const spy = await mk('SPY', 'index.html'); await spy.evaluate(() => { window.__t = []; new BroadcastChannel('faux-peer').onmessage = e => { const d = e.data && e.data.d; if (d && d.t) window.__t.push(d.t); }; });
const cmds = () => spy.evaluate(() => window.__t.splice(0));
const host = await mk('HOST', 'remote.html?room=' + code);
ok(await until(() => host.$('#dot.on')), 'animateur connecté');
const P = {};
for (const [nom, av] of [['Proposeur', 'mj'], ['Bea', 'elvis'], ['Cali', 'piaf']]) {
  const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(nom + ': ' + e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { const m = sessionStorage.getItem('moi'); if (m) localStorage.setItem('tclp-player', m); else localStorage.removeItem('tclp-player'); });
  await p.goto(BASE + 'player.html?room=' + code);
  await p.fill('#pseudo', nom); await p.click('.av-btn[data-id=' + av + ']'); await p.click('#join-btn');
  ok(await until(() => p.$('#s-game:not(.hidden)')), nom + ' connecté');
  await p.evaluate(() => sessionStorage.setItem('moi', localStorage.getItem('tclp-player')));
  P[nom] = p;
}
const data = () => host.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
const idOf = async nom => Object.values((await data()).players).find(p => p.pseudo === nom).id;
const own = await idOf('Proposeur'), bea = await idOf('Bea'), cali = await idOf('Cali');
const blindPts = async id => ((await data()).players[id].sc || {}).blind || 0;
const LRC = '[00:05.00]premiere ligne du couplet\n[00:10.00]voici la ligne cachee ici\n[00:15.00]et puis la suite encore';
await host.evaluate(({ own, LRC }) => {
  const d = JSON.parse(localStorage.getItem('tclp-data-v1'));
  d.blind = [{ id: 'b1', yt: 'aaaaaaaaaaa', title: 'Zorglub Express', artist: 'Les Zorgs', start: 0, suggestedBy: own, proposePar: 'Proposeur' },
    { id: 'b2', yt: 'ccccccccccc', title: 'Deuxième Chanson', artist: 'Groupe Deux', start: 0 }];
  d.lyrics = [{ id: 'ly1', yt: 'bbbbbbbbbbb', title: 'Chanson TCLP', artist: 'Zorg', lrc: LRC, hideIndex: 1, hideManual: true }];
  d.settings.levels = false; d.settings.blindScore = { t: 1, a: 1, b: [3, 2, 1] };
  localStorage.setItem('tclp-data-v1', JSON.stringify(d));
}, { own, LRC });
await host.reload(); ok(await until(() => host.$('#dot.on')), 'animateur reconnecté');
await host.$eval('nav [data-tab=blind]', e => e.click());
ok(!(await host.$eval('#b-buzzer', e => e.checked)), 'buzzer désactivé par défaut');

console.log('Sans buzzer : formulaire habituel');
await host.evaluate(() => document.querySelector('#list-blind [data-play="0"]').click());
ok(await until(() => P.Bea.$eval('#blind-form', e => !e.classList.contains('hidden'))), 'Bea : réponses au micro / écrites comme avant');
ok(await P.Bea.$eval('#blind-buzz', e => e.classList.contains('hidden')), 'pas de bouton buzzer');

console.log('Mode buzzer');
await host.$eval('#b-buzzer', e => { e.checked = true; e.dispatchEvent(new Event('change')); });
ok(await until(() => P.Bea.$eval('#blind-buzz', e => !e.classList.contains('hidden'))), 'Bea : bouton 🔔 à la place des réponses, sur sa page habituelle');
ok(await P.Bea.$eval('#blind-form', e => e.classList.contains('hidden')), 'Bea : plus de formulaire');
ok(await until(async () => /ta chanson/.test(await P.Proposeur.textContent('#blind-closed')) && await P.Proposeur.isHidden('#blind-buzz')), 'proposeur : pas de bouton buzzer');
await cmds();
// le proposeur tente quand même (message forgé)
await P.Proposeur.evaluate(() => { document.getElementById('blind-buzz').classList.remove('hidden'); const x = document.getElementById('a-buzz'); x.disabled = false; x.click(); });
ok(await until(async () => /ta chanson/.test(await P.Proposeur.textContent('#bz-status'))), 'buzz du proposeur refusé', await P.Proposeur.textContent('#bz-status'));
ok(!(await host.evaluate(() => document.getElementById('b-buzz-etat').textContent)).includes('a buzzé'), 'animateur : aucun buzz pris');
// Bea et Cali buzzent presque en même temps : seul le premier reçu par l'animateur compte
await Promise.all([P.Bea.$eval('#a-buzz', e => e.click()), P.Cali.$eval('#a-buzz', e => e.click())]);
ok(await until(async () => /a buzzé/.test(await host.textContent('#b-buzz-etat'))), 'animateur : un buzz à juger');
const premier = /Bea a buzzé/.test(await host.textContent('#b-buzz-etat')) ? 'Bea' : 'Cali', second = premier === 'Bea' ? 'Cali' : 'Bea';
const idP = premier === 'Bea' ? bea : cali, idS = premier === 'Bea' ? cali : bea;
ok(await until(async () => /Tu as la main/.test(await P[premier].textContent('#bz-status'))), premier + ' : « Tu as la main »');
ok(await until(async () => /a buzzé/.test(await P[second].textContent('#bz-status')) && await P[second].$eval('#a-buzz', e => e.disabled)), second + ' : refusé, bouton bloqué', await P[second].textContent('#bz-status'));
const c1 = await cmds();
ok(c1.includes('pause'), 'la musique est mise en pause', c1.filter(t => t !== 'pstate' && t !== 'scene'));
ok(await until(() => tv.evaluate(() => window.__sons.includes('buzzer'))), 'TV : son du buzzer');
ok(await until(() => tv.$eval('#buzz', (e, n) => e.className === 'wait' && e.textContent.includes(n), premier)), 'TV : grand avatar de ' + premier + ' (cercle doré)');
await tv.screenshot({ path: '/tmp/p17-tv-buzz.png' });
await P[premier].screenshot({ path: '/tmp/p17-tel-main.png' });
await P[second].screenshot({ path: '/tmp/p17-tel-attente.png' });
await host.screenshot({ path: '/tmp/p17-animateur.png' });
// rechargement de l'animateur pendant le buzz : il est toujours à juger
await host.reload(); ok(await until(() => host.$('#dot.on')), 'animateur rechargé'); await host.$eval('nav [data-tab=blind]', e => e.click());
ok(await until(async () => new RegExp(premier + ' a buzzé').test(await host.textContent('#b-buzz-etat'))), 'rechargement : le buzz attend toujours le verdict');
// faux
await cmds();
await host.$eval('#bz-ko', e => e.click());
ok(await until(() => tv.$eval('#buzz', e => e.className === 'ko')), 'faux : avatar cerclé de rouge sur la TV');
ok((await cmds()).includes('play'), 'faux : la musique reprend');
ok(await until(async () => /Raté/.test(await P[premier].textContent('#bz-status')) && await P[premier].$eval('#a-buzz', e => e.disabled)), premier + ' : bloqué');
ok(await until(() => tv.$eval('#found', (e, n) => !!e.querySelector('.fd.ko') && e.textContent.includes(n), premier)), 'TV : bulle rouge de ' + premier);
ok(await until(() => tv.$eval('#buzz', e => e.classList.contains('hidden')), 5000), 'le rouge disparaît après quelques secondes');
// le joueur bloqué recharge sa page : toujours bloqué
await P[premier].reload(); ok(await until(async () => /Raté/.test(await P[premier].textContent('#bz-status'))), premier + ' rechargé : toujours bloqué');
await P[premier].evaluate(() => { const x = document.getElementById('a-buzz'); x.disabled = false; x.click(); });
ok(await until(async () => /chanson suivante/.test(await P[premier].textContent('#bz-status'))), 'nouveau buzz du bloqué refusé');
// le second buzze : juste
ok(await until(async () => !(await P[second].$eval('#a-buzz', e => e.disabled))), second + ' : peut buzzer à son tour');
await P[second].click('#a-buzz');
ok(await until(async () => new RegExp(second + ' a buzzé').test(await host.textContent('#b-buzz-etat'))), second + ' a la main');
await host.$eval('#bz-ok', e => e.click());
ok(await until(() => tv.$eval('#buzz', (e, n) => e.className === 'ok' && e.textContent.includes(n), second)), 'juste : avatar cerclé de vert');
ok(await until(async () => (await blindPts(idS)) === 5), 'juste : titre + artiste + bonus du 1er (barème) = 5', await blindPts(idS));
ok((await blindPts(idP)) === 0 && (await blindPts(own)) === 0, 'aucun point pour le faux ni pour le proposeur');
ok(!/Zorglub|Zorgs/.test(await P[second].textContent('body')), 'toujours pas de solution sur les téléphones avant la révélation');
await tv.screenshot({ path: '/tmp/p17-tv-juste.png' });
await host.$eval('#b-reveal', e => e.click());
ok(await until(async () => /Zorglub/.test(await P[second].textContent('#blind-closed'))), 'révélation possible ensuite');
ok(await until(() => tv.$eval('#buzz', e => e.classList.contains('hidden'))), 'TV : plus de grand avatar après la révélation');
// chanson suivante : plus personne n'est bloqué, le proposeur peut buzzer
await host.$eval('#b-next', e => e.click());
ok(await until(async () => !(await P[premier].$eval('#a-buzz', e => e.disabled)) && !(await P.Proposeur.isHidden('#blind-buzz'))), 'chanson suivante : tout le monde peut buzzer (le proposeur aussi)');

console.log('Candidat TCLP sur la TV');
await host.$eval('nav [data-tab=lyrics]', e => e.click());
await host.evaluate(() => document.querySelector('#list-lyrics [data-play]').click());
await host.waitForTimeout(400);
await host.selectOption('#l-cand', bea);
ok(await until(() => tv.$eval('#cand', e => !e.classList.contains('hidden') && e.textContent.includes('Bea') && e.className === '')), 'TV : avatar du candidat affiché');
await host.$eval('#l-pick-1, [data-line="1"]', e => e.click()).catch(() => {});
await host.evaluate(() => { const L = document.querySelector('#l-start'); L && L.click(); });
await host.waitForTimeout(500);
await host.fill('#l-prop', 'pas du tout ça'); await host.$eval('#l-check', e => e.click());
ok(await until(() => tv.$eval('#cand', e => e.className === 'ko'), 10000), 'mauvaise réponse : cercle rouge');
await tv.screenshot({ path: '/tmp/p17-tv-candidat-ko.png' });
await host.fill('#l-prop', 'voici la ligne cachee ici'); await host.$eval('#l-check', e => e.click());
ok(await until(() => tv.$eval('#cand', e => e.className === 'ok'), 12000), 'bonne réponse : cercle vert');
await tv.screenshot({ path: '/tmp/p17-tv-candidat-ok.png' });
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

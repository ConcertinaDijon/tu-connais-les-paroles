// P17 + P21 : buzzer du blind test (facultatif) + avatar du candidat TCLP sur la TV (vert / rouge).
// Buzzer : désactivé par défaut ; 1er buzz = pause + son + grand avatar + compte à rebours (TV, téléphone) ; titre et artiste jugés
// séparément ; faux ou temps écoulé = reprise automatique, avatar retiré de la TV ; rebuzz après un délai, priorité à qui n'a pas eu
// la main ; révélation quand tout est trouvé ; animateur joueur (« Voir la réponse » le prive de buzz) ; « Masquer la réponse » ;
// le proposeur ne peut pas buzzer ; rechargements. Fin d'extrait et limite : test-e2e-blind-auto.mjs et test-e2e-saut.mjs.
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
  await p.fill('#pseudo', nom); await p.$eval('.av-btn[data-id=' + av + ']', e => e.click()); await p.click('#join-btn');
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
  d.settings.levels = false; d.settings.blindScore = { t: 1, a: 1, b: [3, 2, 1] }; d.settings.buzzSec = 8;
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
ok(await host.isVisible('#b-buzz-cfg') && (await host.inputValue('#b-buzzsec')) === '8', 'animateur : temps pour répondre réglable (8 s)');
ok(await host.isVisible('#b-buzz-aide'), 'animateur qui ne joue pas : l\'appli explique pourquoi il ne buzze pas');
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
ok(await until(async () => /⏱ [1-8]/.test(await P[premier].textContent('#bz-chrono'))), premier + ' : compte à rebours sur son téléphone', await P[premier].textContent('#bz-chrono'));
ok(await until(async () => /le prochain à répondre/.test(await P[second].textContent('#bz-status')) && await P[second].$eval('#a-buzz', e => e.disabled)), second + ' : dans la file, bouton bloqué', await P[second].textContent('#bz-status'));
const c1 = await cmds();
ok(c1.includes('pause'), 'la musique est mise en pause');
ok(await until(() => tv.evaluate(() => window.__sons.includes('buzzer'))), 'TV : son du buzzer');
ok(await until(() => tv.$eval('#buzz', (e, n) => e.className === 'wait' && e.textContent.includes(n), premier)), 'TV : grand avatar de ' + premier + ' (cercle doré)');
ok(await until(async () => /^[1-8]$/.test(await tv.textContent('#buzz .bz-chrono'))), 'TV : compte à rebours du joueur', await tv.textContent('#buzz .bz-chrono'));
ok(await host.isVisible('[data-bzj=t]') && await host.isVisible('[data-bzj=a]') && /Zorglub/.test(await host.textContent('#b-buzz-etat')), 'animateur : titre et artiste jugés séparément, réponse affichée');
const vis = await host.$$eval('[data-bzj]', l => l.map(e => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t === e; }));
ok(vis.length === 4 && vis.every(Boolean), 'animateur : les 4 boutons de jugement visibles sans défiler', vis);
await tv.waitForTimeout(500); await tv.screenshot({ path: '/tmp/p21-tv-buzz.png' });
await P[premier].screenshot({ path: '/tmp/p21-tel-main.png' });
await host.screenshot({ path: '/tmp/p21-animateur.png' });
ok(await until(async () => (await tv.textContent('#buzz .bz-file')).includes(second)), 'TV : « Ensuite : ' + second + ' »');
// rechargement de l'animateur pendant le buzz : il est toujours à juger
await host.reload(); ok(await until(() => host.$('#dot.on')), 'animateur rechargé'); await host.$eval('nav [data-tab=blind]', e => e.click());
ok(await until(async () => new RegExp(premier + ' a buzzé').test(await host.textContent('#b-buzz-etat'))), 'rechargement : le buzz attend toujours le verdict');
ok((await host.textContent('.bz-file')).includes(second), 'rechargement : la file est gardée');
await host.$eval('[data-bzf]', e => e.click()); ok(await until(async () => !(await host.$('[data-bzf]')) && /Buzze pour répondre après/.test(await P[second].textContent('#bz-status'))), 'animateur : ✖ retire ' + second + ' de la file');
// faux sur les deux
await cmds();
await host.$eval('#bz-rien', e => e.click());
ok(await until(() => tv.$eval('#buzz', e => e.className === 'ko')), 'faux : avatar cerclé de rouge sur la TV');
ok(await until(async () => (await cmds()).includes('play'), 4000), 'faux : l\'extrait reprend tout seul');
ok(await until(() => tv.$eval('#buzz', e => e.classList.contains('hidden')), 1500), 'la lecture reprend : l\'avatar disparaît de la TV');
ok(await until(() => tv.$eval('#found', (e, n) => !!e.querySelector('.fd.ko') && e.textContent.includes(n), premier)), 'TV : bulle rouge de ' + premier);
ok(await until(async () => /rebuzzer/.test(await P[premier].textContent('#bz-status')) || /Attends un instant/.test(await P[premier].textContent('#bz-status'))) && await P[premier].$eval('#a-buzz', e => e.disabled), premier + ' : petit délai anti-spam', await P[premier].textContent('#bz-status'));
ok(await until(async () => !(await P[premier].$eval('#a-buzz', e => e.disabled)), 6000), premier + ' : peut rebuzzer après le délai');
// buzz simultanés : priorité à qui n'a pas encore eu la main
await P[premier].$eval('#a-buzz', e => e.click()); await P[second].waitForTimeout(150); await P[second].$eval('#a-buzz', e => e.click());
ok(await until(async () => new RegExp(second + ' a buzzé').test(await host.textContent('#b-buzz-etat'))), 'buzz en même temps : ' + second + ' (pas encore eu la main) passe devant');
ok(await until(async () => /le prochain à répondre/.test(await P[premier].textContent('#bz-status'))), premier + ' : placé dans la file', await P[premier].textContent('#bz-status'));
// titre juste, artiste faux : points du titre, l'artiste reste à prendre ; le suivant de la file a la main tout de suite (durée ramenée à 4 s)
await host.$eval('#b-buzzsec', e => { e.value = 4; e.dispatchEvent(new Event('change')); }); await cmds();
await host.$eval('[data-bzj=t][data-v="1"]', e => e.click()); await host.$eval('[data-bzj=a][data-v="0"]', e => e.click());
ok(await until(() => tv.$eval('#buzz', (e, n) => e.className === 'ok part' && /titre trouvé/.test(e.textContent), second)), 'titre seul : verdict vert « titre trouvé »');
ok(await until(async () => (await blindPts(idS)) === 4), 'titre seul : 1 point + bonus du 1er (3) = 4', await blindPts(idS));
ok(await until(() => tv.$eval('#buzz-reste', e => !e.classList.contains('hidden') && /Titre ✔/.test(e.textContent) && /Artiste à trouver/.test(e.textContent))), 'TV : « Titre ✔ / Artiste à trouver »');
await tv.waitForTimeout(300); await tv.screenshot({ path: '/tmp/p21-tv-titre.png' });
ok(await until(async () => new RegExp(premier + ' a buzzé').test(await host.textContent('#b-buzz-etat')), 4000), 'file : ' + premier + ' a la main à son tour');
ok(!(await cmds()).includes('play'), 'file : la musique reste en pause entre les deux');
ok(!(await tv.evaluate(() => document.getElementById('mask').classList.contains('gone'))), 'pas encore de révélation (artiste à trouver)');
ok(!(await host.$('[data-bzj=t]')) && await host.isVisible('[data-bzj=a]'), 'animateur : seul l\'artiste reste à juger');
await cmds();
ok(await until(() => tv.$eval('#buzz', e => e.className === 'wait' && /l'animateur juge/.test(e.textContent)), 7000), 'à zéro : la TV attend le jugement de l\'animateur');
ok(await until(async () => /Temps écoulé/.test(await P[premier].textContent('#bz-status'))), premier + ' : « Temps écoulé, l\'animateur juge »', await P[premier].textContent('#bz-status')); await host.screenshot({ path: '/tmp/s102-juger.png' }); await tv.screenshot({ path: '/tmp/s102-tv.png' });
await host.waitForTimeout(2500); ok(!(await cmds()).includes('play') && await host.isVisible('[data-bzj=a][data-v="1"]'), 'à zéro : musique en pause, « Juste » et « Faux » toujours là');
await host.$eval('[data-bzj=a][data-v="0"]', e => e.click());
ok(await until(() => tv.$eval('#buzz', e => e.className === 'ko')), 'jugé faux après la fin du temps : tour terminé');
ok(await until(async () => (await cmds()).includes('play'), 4000), 'ensuite : l\'extrait reprend tout seul');
// artiste juste au buzz suivant → révélation automatique
ok(await until(async () => !(await P[premier].$eval('#a-buzz', e => e.disabled)), 7000), premier + ' peut rebuzzer');
await P[premier].$eval('#a-buzz', e => e.click());
ok(await until(async () => new RegExp(premier + ' a buzzé').test(await host.textContent('#b-buzz-etat')), 3000), premier + ' a de nouveau la main');
ok(!/Zorglub|Zorgs/.test(await P[premier].textContent('body')) && !/Zorglub|Zorgs/.test(await tv.textContent('body')), 'toujours pas de solution sur les téléphones ni la TV avant la révélation');
await host.$eval('[data-bzj=a][data-v="1"]', e => e.click());
ok(await until(async () => (await blindPts(idP)) === 3), premier + ' : artiste 1 + bonus du 2e (2) = 3', await blindPts(idP));
ok(await until(async () => /Zorglub/.test(await P[second].textContent('#blind-closed')), 5000), 'titre et artiste trouvés : révélation automatique');
ok((await blindPts(own)) === 0, 'aucun point pour le proposeur');
ok(await until(() => tv.$eval('#buzz', e => e.classList.contains('hidden'))), 'TV : plus de grand avatar après la révélation');
// « 🙈 Masquer la réponse »
ok(!(await host.$eval('#b-hide', e => e.disabled)) && /Masquer la réponse/.test(await host.textContent('#b-hide')), '« 🙈 Masquer la réponse » actif après la révélation');
await host.$eval('#b-hide', e => e.click());
ok(await until(() => tv.$eval('#mask', e => !e.classList.contains('gone'))), 'Masquer : la TV repasse en mode caché');
ok(await host.$eval('#b-hide', e => e.disabled), 'Masquer : grisé quand rien n\'est révélé');

console.log('Animateur joueur et buzzer');
await host.$eval('#b-hostplay', e => { e.checked = true; e.dispatchEvent(new Event('change')); });
await host.$eval('#b-next', e => e.click());
ok(await until(async () => !(await P.Proposeur.isHidden('#blind-buzz')) && !(await P.Proposeur.$eval('#a-buzz', e => e.disabled))), 'chanson suivante : tout le monde peut buzzer (le proposeur aussi)');
ok(await until(() => host.$eval('#b-host-buzz', e => !e.classList.contains('hidden') && !e.disabled)), 'animateur qui joue : bouton 🔔 BUZZ ! sur la télécommande');
ok(!/Deuxième|Groupe Deux/.test(await host.textContent('#tab-blind')), 'animateur qui joue : réponse masquée sur la télécommande');
await host.$eval('#b-host-buzz', e => e.click());
ok(await until(async () => /Animateur a buzzé/.test(await host.textContent('#b-buzz-etat'))), 'l\'animateur a la main');
ok(await host.isVisible('#bz-voir') && !/Deuxième/.test(await host.textContent('#b-buzz-etat')), 'réponse cachée : bouton « 👁 Voir la réponse pour juger »');
await host.$eval('#bz-voir', e => e.click());
ok(await until(async () => /Deuxième Chanson/.test(await host.textContent('#b-buzz-etat'))), 'réponse visible pour juger');
await host.$eval('[data-bzj=t][data-v="1"]', e => e.click()); await host.$eval('[data-bzj=a][data-v="0"]', e => e.click());
ok(await until(async () => ((await data()).players.animateur.sc || {}).blind === 4), 'animateur : titre + bonus = 4', (await data()).players.animateur);
ok(await until(() => host.$eval('#b-host-buzz', e => e.disabled)) && /vu la réponse/.test(await host.textContent('#b-host-etat')), 'après avoir vu la réponse : plus de buzz pour l\'animateur sur ce titre');
ok(await until(async () => /Reste à trouver/.test(await P.Bea.textContent('#bz-status')) && !(await P.Bea.$eval('#a-buzz', e => e.disabled)), 7000), 'Bea peut buzzer pour l\'artiste');
await P.Bea.$eval('#a-buzz', e => e.click());
ok(await until(async () => /Bea a buzzé/.test(await host.textContent('#b-buzz-etat'))), 'Bea a la main', [await P.Bea.textContent('#bz-status'), await host.textContent('#b-buzz-etat')]);
await host.$eval('[data-cmd=toggle]', e => e.click());
ok(await until(() => tv.$eval('#buzz', e => e.classList.contains('hidden'))) && !/a buzzé/.test(await host.textContent('#b-buzz-etat')), 'lecture relancée à la main (⏯) : tour abandonné, avatar retiré');
await P.Bea.waitForTimeout(400); await P.Bea.$eval('#a-buzz', e => e.click());
ok(await until(async () => /Bea a buzzé/.test(await host.textContent('#b-buzz-etat'))), 'Bea a de nouveau la main');
await host.$eval('[data-bzj=a][data-v="1"]', e => e.click());
ok(await until(() => tv.$eval('#mask', e => e.classList.contains('gone')), 5000), 'tout trouvé : révélation');
await host.$eval('#b-hostplay', e => { e.checked = false; e.dispatchEvent(new Event('change')); });

await host.$eval('#b-buzzer', e => { e.checked = false; e.dispatchEvent(new Event('change')); });      // fin d'extrait sans buzzer : voir test-e2e-blind-auto.mjs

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

// P27 : textes des joueurs sur 360 px, catalogue (catégories, recherche, chanson, catégorie entière) et télécommande sur tablette.
// Sans serveur PeerJS (faux-peer.js). Prérequis : python3 -m http.server 8080 à la racine.
// CAPTURES=dossier : enregistre les écrans. CHROME=chemin : autre navigateur (essai d'un Chrome ancien).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/', DIR = process.env.CAPTURES;
const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
const ctx = await b.newContext({ hasTouch: true }); ctx.setDefaultTimeout(6000);
const jsErr = [];
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
async function mk(name, url, width, height) { const p = await ctx.newPage(); await p.setViewportSize({ width, height }); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.goto(BASE + url); return p; }
const photo = async (p, n) => { if (DIR) { await p.bringToFront(); await p.screenshot({ path: DIR + '/' + n + '.png' }); } };
const large = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const tv = await mk('TV', 'tv.html', 1280, 720); await tv.click('#start-btn');
await until(async () => (await tv.textContent('#code')).trim().length === 4);
const code = (await tv.textContent('#code')).trim();
const host = await mk('HOST', 'remote.html?room=' + code, 800, 1140);
ok(await until(() => host.$('#dot.on')), 'animateur connecté');
const data = () => host.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
// base de l'animateur : une chanson de sa propre liste, une chanson supprimée du catalogue, un thème chargé
await host.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('tclp-data-v1')), t = TCLP_LISTES[0];
  const s = (l, i, g) => { const p = l.split('|').map(x => x.trim()); return { id: g + i, yt: p[0].slice(-11), title: p[1], artist: p[2], start: 0, session: t.nom, lrc: g === 'b' ? '' : '[00:01.00]un deux trois quatre\n[00:20.00]cinq six sept huit' }; };
  d.blind = t.blind.map((l, i) => s(l, i, 'b')); d.lyrics = t.tclp.map((l, i) => s(l, i, 'l'));
  d.karaoke = [{ id: 'perso1', yt: 'zzzzzzzzzzz', title: 'Zorglub à la plage', artist: 'Zorg', start: 0, session: 'Liste de Mamie', lrc: '[00:01.00]secret des paroles' }];
  localStorage.setItem('tclp-data-v1', JSON.stringify(d));
});
await host.reload(); await until(() => host.$('#dot.on'));

/* ---------- Joueur sur 360 px ---------- */
const p1 = await mk('P1', 'player.html?room=' + code, 360, 640);
await p1.fill('#pseudo', 'Lulu'); await p1.$eval('.av-btn[data-id=mj]', e => e.click()); await p1.click('#join-btn');
ok(await until(() => p1.$('#s-game:not(.hidden)')), 'joueur connecté');
await p1.evaluate(() => { window.__m = []; const d = JSON.parse; const bus = new BroadcastChannel('faux-peer'); bus.onmessage = e => { if (e.data.d && ['cat', 'toPlayer'].includes(e.data.d.t)) window.__m.push(JSON.stringify(e.data.d)); }; });
await p1.click('nav [data-tab=kara]');
ok(await until(async () => (await p1.$$('#cat-fams .pill')).length > 8), 'familles du catalogue en pilules');
ok(await large(p1) <= 0, 'onglet Proposer : rien ne dépasse sur 360 px');
await photo(p1, 'joueur-familles');
await p1.click('#cat-fams .pill >> nth=0');
ok(await until(async () => (await p1.$$('#cat-themes .pill')).length > 4), 'catégories de la famille');
await photo(p1, 'joueur-categories');
await p1.click('#cat-themes .pill >> nth=1');
ok(await until(() => p1.$('#cat-songs li')), 'chansons de la catégorie');
const theme = await p1.$eval('#cat-themes .pill.on', e => e.dataset.n);
const titres = await p1.$$eval('#cat-songs li b', l => l.map(x => x.textContent));
ok(titres.join() === [...titres].sort((a, c) => a.localeCompare(c, 'fr')).join(), 'ordre alphabétique (ne trahit pas l\'ordre du blind test)');
ok(await large(p1) <= 0, 'liste de chansons : rien ne dépasse');
await photo(p1, 'joueur-chansons');
const titre = titres[2]; await p1.click('#cat-songs li >> nth=2 >> button');
ok(await until(async () => (await data()).karaoke.some(s => s.title === titre && s.suggestedBy && s.catProp === theme && (s.aussi || []).includes(theme))), 'chanson dans la file, avec proposeur et catégorie');
ok(await until(async () => /Ajoutée|ajoutée|prête/.test(await p1.textContent('#cat-status'))), 'réponse affichée sous le catalogue');
ok(await until(() => p1.$('#cat-songs li:nth-child(3) button:disabled')), 'chanson marquée ✓');
ok((await host.textContent('#list-karaoke')).includes('🏷 ' + theme), 'catégorie visible chez l\'animateur');
// catégorie entière
await p1.click('[data-toute]');
ok(await until(async () => /Toute la catégorie/.test(await p1.textContent('#cat-status'))), 'catégorie entière proposée');
const d1 = (await data()).demandes.karaoke[theme];
ok(d1 && d1.pseudo === 'Lulu', 'demande notée avec le nom du proposeur');
ok(await host.isVisible(`#sess-ask-karaoke [data-charger="${theme}"]`), 'rappel chez l\'animateur avec « Charger »');
await photo(host, 'tablette-demande');
await host.bringToFront(); await host.click(`#sess-ask-karaoke [data-charger="${theme}"]`);
ok(await until(async () => (await data()).karaoke.filter(s => s.session === theme).length >= 4), 'liste chargée d\'un toucher');
ok(await until(() => host.isVisible(`#sess-ask-karaoke [data-lancer="${theme}"]`)), 'la demande devient « à lancer »');
ok((await data()).karaoke.filter(s => s.suggestedBy).length === 1, 'les chansons de la catégorie ne comptent pas comme proposées une par une');
await host.click('#sess-go-karaoke');
ok(await until(async () => !(await data()).demandes.karaoke[theme]), 'demande effacée au démarrage de la session');
// recherche, liste perso, hors catalogue (au lancement d'une session, le téléphone revient de lui-même sur « Jeu »)
await p1.bringToFront(); await until(() => p1.isVisible('#tab-jeu')); await p1.click('#prep [data-pr=solo]'); await p1.click('#prep [data-pr=fermer]'); await p1.click('nav [data-tab=kara]');
await p1.fill('#cat-q', 'zorg plage');
ok(await until(async () => /Zorglub/.test(await p1.textContent('#cat-songs')) && /Liste de Mamie/.test(await p1.textContent('#cat-songs'))), 'recherche dans la base de l\'animateur');
await photo(p1, 'joueur-recherche');
await p1.fill('#cat-q', 'Chanson inconnue'); await p1.click('[data-libre]');
ok(await p1.inputValue('#sg-title') === 'Chanson inconnue', 'hors catalogue : titre repris dans le formulaire');
await p1.selectOption('#sg-cat', 'Liste de Mamie'); await p1.click('#sg-send');
ok(await until(async () => (await data()).karaoke.some(s => s.title === 'Chanson inconnue' && s.catProp === 'Liste de Mamie')), 'chanson libre avec catégorie');
const recus = await p1.evaluate(() => window.__m.filter(x => x.includes('"cat"')));
ok(recus.length > 3 && !recus.some(x => /youtu|zzzzzzzzzzz|secret des paroles|"lrc"/.test(x)), 'ni lien ni paroles envoyés', recus.length);
ok(Math.max(...recus.map(x => x.length)) < 12000, 'petits messages', Math.max(...recus.map(x => x.length)));
// catalogue fermé pendant une manche
await p1.selectOption('#sg-game', 'blind'); await p1.fill('#cat-q', '');
await host.click('nav [data-tab=blind]'); await host.evaluate(() => document.querySelector('#b-play').click());
ok(await until(async () => await p1.$eval('#cat-box', e => e.classList.contains('hidden'))), 'catalogue caché pendant une manche de blind test');
await p1.evaluate(() => document.querySelector('nav [data-tab=jeu]').click());
for (const s of ['#a-mic', '#a-status', '#me-score']) { const t = await p1.$eval(s, e => parseFloat(getComputedStyle(e).fontSize)); ok(t >= 18, 'texte lisible ' + s + ' : ' + t + ' px'); }
ok(await large(p1) <= 0, 'onglet Jeu : rien ne dépasse');
await photo(p1, 'joueur-blind');

/* ---------- Télécommande sur tablette (SM-T510). 1140 et 680 = hauteur utile sous la barre de Chrome ---------- */
// sans défiler : visible en entier dans la fenêtre et pas recouvert
const vus = (p, sels) => p.evaluate(ss => ss.filter(s => { const e = document.querySelector(s); if (!e) return true; const r = e.getBoundingClientRect();
  if (!r.width || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) return true;
  const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(x && (e.contains(x) || x.contains(e))); }), sels);
const petits = p => p.evaluate(() => [...document.querySelectorAll('button,select,a.btn,summary')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 47.5; }).map(e => (e.id || e.textContent.trim().slice(0, 20)) + ' ' + Math.round(e.getBoundingClientRect().height)));
const BARRE = ['[data-cmd=toggle]', '#btn-home', '#sfx-jingle', '#cue-good', '#cue-bad', '[data-sfx=applause]', '[data-sfx=ohnon]', '#sfx-players', '[data-cmd=rel]', '#volume'];
const JEU = { karaoke: ['#step-karaoke .bigbtn', '#k-note-go', '#k-lyrics'], blind: ['#step-blind .bigbtn', '#b-replay', '#b-more', '#b-next'], lyrics: ['#step-lyrics .bigbtn', '#l-start', '#l-cand', '#l-prop', '#l-check', '#l-continue'] };
await host.bringToFront();
const go = (s) => host.evaluate(x => document.querySelector(x).click(), s);
for (const soiree of [false, true]) {
  if (soiree) await go('#btn-soiree');
  for (const [w, h] of [[800, 1280], [800, 1140], [1280, 800], [1280, 680]]) {
    await host.setViewportSize({ width: w, height: h });
    for (const g of ['karaoke', 'blind', 'lyrics']) {
      await go(`nav [data-tab=${g}]`); await host.evaluate(() => scrollTo(0, 0));
      const nom = `${w}×${h} ${g}${soiree ? ' (soirée)' : ''}`;
      const cache = await vus(host, w > 1000 ? BARRE.concat(JEU[g]) : BARRE.concat(JEU[g].slice(0, 1)));
      ok(!cache.length, nom + ' : boutons visibles sans défiler', cache);
      const pt = await petits(host); ok(!pt.length, nom + ' : boutons de 48 px au moins', pt.slice(0, 8));
      ok(await large(host) <= 0, nom + ' : rien ne dépasse en largeur');
      if (w > 1000) ok(await host.evaluate(g => { const a = document.querySelector(`#tab-${g} .col-jeu`).getBoundingClientRect(), l = document.querySelector('#list-' + g).getBoundingClientRect(); return l.left >= a.right && l.width > 300; }, g), nom + ' : liste à côté');
      await photo(host, `tablette-${w}x${h}-${g}${soiree ? '-soiree' : ''}`);
    }
  }
}
// en paysage, la page défile (liste) mais les boutons restent
await go('nav [data-tab=blind]'); await host.evaluate(() => scrollTo(0, 600));
ok(!(await vus(host, BARRE.concat(JEU.blind))).length, 'paysage : boutons toujours là après défilement de la liste');
await go('nav [data-tab=karaoke]'); await host.evaluate(() => scrollTo(0, 0));
ok(!(await vus(host, ['#list-karaoke [data-play]'])).length, 'paysage, session en cours : liste visible sans défiler');
await host.click('#sess-plus-karaoke'); ok(await host.isVisible('#sess-tiles-karaoke'), '« Changer de thème » rouvre les tuiles');
// téléphone : même présentation qu'avant (barre défilante, « Plus » replié)
for (const [w, h] of [[390, 844], [844, 390]]) {
  await host.setViewportSize({ width: w, height: h });
  ok(await host.evaluate(() => getComputedStyle(document.querySelector('.sfx-bar')).display === 'flex' && getComputedStyle(document.querySelector('#tr-more')).display === 'none' && getComputedStyle(document.querySelector('#sess-plus-karaoke')).display === 'none'), `téléphone ${w}×${h} : présentation inchangée`);
}
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

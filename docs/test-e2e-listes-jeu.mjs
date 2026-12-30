// Test P22 : chaque jeu a sa liste (chargement, vidage, tuiles de la TV, deuxième onglet, synchro), « Vider la liste » laisse la musique
// continuer, et le blind test ne passe jamais deux fois de suite le même artiste. Lancer : node docs/test-tout.mjs listes-jeu
// YouTube, PeerJS (docs/faux-peer.js) et GitHub sont simulés.
import { chromium } from 'playwright-core';
import { readFileSync, readdirSync } from 'node:fs';
const racine = new URL('..', import.meta.url).pathname, BASE = process.env.BASE || 'http://localhost:8080/';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const fails = [], errs = [];
const check = (n, ok, x = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + (ok ? '' : x)); if (!ok) fails.push(n); };
const JEUX = ['karaoke', 'blind', 'lyrics'];
const fauxYT = () => {
  let st = -1; window.ytLog = [];
  window.YT = { Player: function (id, o) {
    Object.assign(this, { playVideo: () => { st = 1; window.ytLog.push('play'); }, pauseVideo: () => { st = 2; window.ytLog.push('pause'); }, stopVideo: () => { st = -1; window.ytLog.push('stop'); }, unMute() {}, setVolume() {},
      loadVideoById: () => { st = 1; window.ytLog.push('load'); }, cueVideoById: () => { st = 5; }, seekTo() {}, getCurrentTime: () => 3, getPlayerState: () => st, getDuration: () => 300 });
    setTimeout(o.events.onReady, 0);
  } };
};
const contexte = async github => {
  const c = await b.newContext({ viewport: { width: 420, height: 860 } });
  await c.addInitScript({ path: racine + 'docs/faux-peer.js' }); await c.addInitScript(fauxYT);
  await c.route(/peerjs\.min\.js/, r => r.fulfill({ body: '', contentType: 'text/javascript' }));
  await c.route(/^https:/, r => r.abort());
  if (github) await c.route('https://api.github.com/**', github);
  return c;
};
const page = async (c, url) => { const p = await c.newPage(); p.setDefaultTimeout(8000); p.dlg = []; p.on('dialog', d => { p.dlg.push(d.message()); d.accept(); }); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + url); return p; };
const clic = async (p, s, ms = 200) => { await p.$eval(s, e => e.click()); await p.waitForTimeout(ms); };
const lire = p => p.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1') || '{}'));
const parJeu = d => Object.fromEntries(JEUX.map(g => [g, JSON.stringify([d[g], (d.sessions || {})[g], (d.themes || {})[g], (d.cur || {})[g], (d.reserve || {})[g]])]));
const autres = async (p, g, quoi, faire) => { const a = parJeu(await lire(p)); await faire(); await p.waitForTimeout(200); const z = parJeu(await lire(p));
  check(quoi + ' (' + g + ') : seul ce jeu change', a[g] !== z[g] && JEUX.every(x => x === g || a[x] === z[x]), JEUX.filter(x => a[x] !== z[x]).join(',') + ' changé(s)'); };
const charger = async (p, g, v) => { await clic(p, `[data-bulk=${g}]`); await p.selectOption('#bulk-theme', v); await clic(p, '#dlg-bulk button[value=ok]', 300); };
const nb = async (p, g) => (await lire(p))[g].length;

/* 1. Un jeu à la fois, avec la TV */
const c1 = await contexte();
const tv = await page(c1, 'tv.html'); await tv.click('#start-btn'); await tv.waitForTimeout(500);
const code = await tv.textContent('#code');
const rm = await page(c1, 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
for (const g of JEUX) await charger(rm, g, 't01');
for (const g of JEUX) await autres(rm, g, 'charger une liste', () => charger(rm, g, 't02'));
for (const g of JEUX) { await autres(rm, g, 'vider', () => clic(rm, `[data-clear=${g}]`)); check('liste vidée (' + g + ')', await nb(rm, g) === 0); await charger(rm, g, 't01'); }
await clic(rm, 'nav [data-tab=blind]'); await clic(rm, '#sess-tv-blind', 500);
await autres(rm, 'blind', 'thème choisi sur la TV', async () => { await tv.evaluate(() => [...document.querySelectorAll('#themes .th-tile')].find(e => /années 80/.test(e.textContent)).click()); await tv.waitForTimeout(600); });
check('la session choisie sur la TV est lancée', ((await lire(rm)).sessions.blind || {}).active === true);

/* 2. « Vider la liste » ne coupe pas la musique */
await clic(rm, '#b-next', 600);
const titre = (await lire(rm)).blind[0].title;
await tv.evaluate(() => { window.ytLog = []; });
await clic(rm, '[data-clear=blind]', 500);
check('vider : pas de pause ni d\'arrêt sur la TV', !(await tv.evaluate(() => window.ytLog)).some(x => /pause|stop/.test(x)), JSON.stringify(await tv.evaluate(() => window.ytLog)));
await rm.reload(); await rm.waitForSelector('#dot.on', { timeout: 15000 }); await clic(rm, 'nav [data-tab=blind]', 400);
check('après rechargement du téléphone : la réponse est toujours là', (await rm.textContent('#b-now')).includes(titre), await rm.textContent('#b-now'));
await clic(rm, '#b-reveal', 400);
check('après vidage, « Révéler » marche encore', (await tv.evaluate(() => document.body.innerText)).includes(titre));
await charger(rm, 'blind', 't03'); await clic(rm, '#b-next', 500);
check('la chanson suivante vient de la nouvelle liste', (await lire(rm)).cur.blind === 0 && (await tv.evaluate(() => window.ytLog)).includes('load'));
for (const [g, sel] of [['karaoke', '#k-next'], ['lyrics', '#list-lyrics [data-play="0"]']]) {
  await clic(rm, `nav [data-tab=${g}]`);
  if (g === 'lyrics') { await clic(rm, '[data-add=lyrics]'); await rm.fill('#dlg [name=title]', 'Essai'); await rm.fill('#dlg [name=artist]', 'Moi'); await rm.fill('#dlg [name=yt]', 'https://youtu.be/abcdefghijk'); await rm.fill('#dlg [name=lrc]', '[00:10.00]un deux trois quatre\n[00:20.00]cinq six sept huit\n[00:30.00]neuf dix onze douze'); await clic(rm, '#dlg-ok', 300); }
  await clic(rm, g === 'lyrics' ? `#list-lyrics [data-play="${await nb(rm, 'lyrics') - 1}"]` : sel, 400);
  if (g === 'lyrics') await clic(rm, '#l-start', 400);
  await tv.evaluate(() => { window.ytLog = []; });
  await clic(rm, `[data-clear=${g}]`, 500);
  check('vider ' + g + ' : la TV continue', !(await tv.evaluate(() => window.ytLog)).some(x => /pause|stop/.test(x)));
}
await clic(rm, '[data-tab=lyrics]'); await rm.fill('#l-prop', 'un'); await clic(rm, '#l-check', 400);

/* 3. Deux onglets animateur ouverts : l'un n'écrase plus les autres jeux de l'autre */
const c2 = await contexte();
const o1 = await page(c2, 'remote.html?room=ZZZZ'); for (const g of JEUX) await charger(o1, g, 't01');
const o2 = await page(c2, 'remote.html?room=ZZZZ'); await o2.waitForTimeout(300);
await clic(o1, '[data-clear=karaoke]', 300);
check('2e onglet : affiche aussitôt la liste vidée', /Liste vide/.test(await o2.textContent('#list-karaoke')));
await autres(o1, 'lyrics', '2e onglet, vider', () => clic(o2, '[data-clear=lyrics]', 300));
check('2 onglets : karaoké et paroles vides, blind test intact', await nb(o1, 'karaoke') === 0 && await nb(o1, 'lyrics') === 0 && await nb(o1, 'blind') > 20);
await charger(o1, 'karaoke', 't02'); await charger(o2, 'lyrics', 't03');
check('2 onglets : chaque ajout est gardé', await nb(o2, 'karaoke') === 5 && await nb(o1, 'lyrics') === 5, [await nb(o2, 'karaoke'), await nb(o1, 'lyrics')].join('/'));

/* 4. Synchro : un détail changé ici (durée mesurée, lien vérifié) n'annule plus un vidage fait sur un autre appareil */
const depot = {}; let sha = 0;
const github = r => { const u = r.request().url(), h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,PUT' }, rep = (status, json) => r.fulfill({ status, headers: h, json });
  if (r.request().method() === 'PUT') { const q = r.request().postDataJSON(), n = u.split('/contents/')[1]; if (depot[n] && q.sha !== depot[n].sha) return rep(409, {}); depot[n] = { content: q.content, sha: 's' + (++sha) }; return rep(200, {}); }
  if (u.includes('/git/blobs/')) return rep(200, { content: Object.values(depot).find(f => u.endsWith('/' + f.sha)).content });
  if (u.includes('/contents/')) { const f = depot[u.split('/contents/')[1]]; return f ? rep(200, { sha: f.sha }) : rep(404, {}); }
  return rep(200, { private: true }); };
const synchro = async p => { await p.$eval('#s-status', e => { e.textContent = ''; }); await clic(p, '#s-sync', 0); await p.waitForFunction(() => /^(✓|⚠)/.test(document.getElementById('s-status').textContent)); await p.waitForTimeout(150); };
const appareil = async () => { const p = await page(await contexte(github), 'remote.html?room=ZZZZ'); await clic(p, '[data-tab=data]'); await p.fill('#s-token', 'cle-factice'); await clic(p, '#s-save', 0); await p.waitForFunction(() => /^(✓|⚠)/.test(document.getElementById('s-status').textContent)); return p; };
const A = await appareil(); await charger(A, 'karaoke', 't01'); await charger(A, 'blind', 't01'); await synchro(A);
const B = await appareil(); await synchro(B);
check('2 appareils : mêmes listes au départ', await nb(B, 'karaoke') === 5 && await nb(B, 'blind') > 20);
await clic(A, '[data-clear=karaoke]'); await synchro(A);
await B.waitForTimeout(50);
// sur B, corriger le lien d'une chanson du blind test qui est aussi en karaoké : la copie karaoké change
await clic(B, 'nav [data-tab=blind]');   // un onglet caché n'est pas dessiné
await B.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')), i = d.blind.findIndex(s => d.karaoke.some(k => k.title === s.title)); document.querySelector(`#list-blind [data-edit="${i}"]`).click(); });
await B.fill('#dlg [name=yt]', 'https://youtu.be/nouveaulien'); await clic(B, '#dlg-ok', 300);
check('préparation : la copie karaoké a bien changé sur B', (await lire(B)).karaoke.some(s => s.yt === 'nouveaulien'));
await synchro(B); await synchro(A);
check('synchro : le karaoké vidé sur A reste vide sur les deux', await nb(A, 'karaoke') === 0 && await nb(B, 'karaoke') === 0, [await nb(A, 'karaoke'), await nb(B, 'karaoke')].join('/'));
check('synchro : la correction du blind test arrive sur A', (await lire(A)).blind.some(s => s.yt === 'nouveaulien'));

/* 5. Jamais deux fois de suite le même artiste au blind test */
const p = await page(await contexte(), 'remote.html?room=ZZZZ');
check('même artiste : accents, casse, « feat. », duos', await p.evaluate(() => { const m = TCLP.memeArtiste;
  return m('Céline Dion', 'CELINE DION') && m('Rihanna feat. Jay-Z', 'Jay-Z') && m('Queen et David Bowie', 'Queen') && m('Maître Gims', 'Gims') && m('Beyoncé (ft. Shakira)', 'Shakira') && m('M / Matthieu Chedid', '-M-')
    && !m('France Gall', 'Michel Berger') && !m('U2', 'ABBA') && !m('', 'ABBA') && !m('', ''); }));
const voisins = l => p.evaluate(l => l.slice(1).filter((a, i) => TCLP.memeArtiste(l[i], a)).length, l);
const themes = await p.evaluate(() => TCLP_LISTES.map(t => ({ nom: t.nom, a: t.blind.map(l => l.split('|').map(x => x.trim())).map(x => /^http/.test(x[0]) ? x[2] : x[1]) })));
// « Générique » (thèmes 71 à 74) veut dire « interprète non confirmé » : ce n'est pas un artiste, deux à la suite ne comptent pas
const mauvais = []; for (const t of themes) t.a = t.a.map((a, i) => a === 'Générique' ? 'zz' + i : a);
for (const t of themes) if (!/^Spécial /.test(t.nom) && await voisins(t.a)) mauvais.push(t.nom);
check('listes fournies : aucun voisinage (hors « Spécial … »)', !mauvais.length, mauvais.join(', '));
const parFichier = readdirSync(racine + 'docs/listes').filter(f => /^\d/.test(f)).length;
check('js/listes.js : tous les thèmes', themes.length === parFichier && readFileSync(racine + 'js/listes.js', 'utf8').includes('TCLP_FAMILLES'));
const enListe = async (nom) => (await lire(p)).blind.filter(s => !nom || s.session === nom || (s.aussi || []).includes(nom)).map(s => s.artist);
await charger(p, 'blind', 'f0'); await charger(p, 'blind', 't27'); await charger(p, 'blind', 't28');
check('famille entière (9 thèmes) : aucun voisinage', await voisins(await enListe('Français : années 60 à 80')) === 0);
let pire = 0; for (let k = 0; k < 15; k++) { await clic(p, '#b-shuffle', 20); pire = Math.max(pire, await voisins(await enListe())); }
check('« Mélanger » 15 fois : aucun voisinage', pire === 0, pire);
check('« Mélanger » ne perd rien', new Set((await lire(p)).blind.map(s => s.id)).size === await nb(p, 'blind'));

// déroulé réel : chanson lancée à la main puis « Suivant » jusqu'au bout, avec la TV
await clic(rm, 'nav [data-tab=blind]'); await clic(rm, '[data-clear=blind]');
await clic(rm, '[data-bulk=blind]'); await rm.$eval('#bulk-more', e => { e.open = true; }); await rm.fill('#bulk-text', ['A1|Queen', 'A2|Queen feat. David Bowie', 'B1|ABBA', 'C1|Céline Dion', 'C2|CELINE DION', 'D1|David Bowie', 'E1|Air'].map((l, i) => 'https://youtu.be/aaaaaaaaaa' + i + '|' + l).join('\n')); await clic(rm, '#dlg-bulk button[value=ok]', 300);
const i0 = (await lire(rm)).blind.findIndex(s => s.title === 'A1');
await clic(rm, `#list-blind [data-play="${i0}"]`, 300);
const joues = []; const actuel = async () => { const d = await lire(rm); return d.blind[d.cur.blind]; };
// une chanson du même artiste est ajoutée juste après celle qui joue
await rm.evaluate(() => { document.querySelector('[data-add=blind]').click(); }); await rm.fill('#dlg [name=title]', 'A3'); await rm.fill('#dlg [name=artist]', 'QUEEN'); await rm.fill('#dlg [name=yt]', 'https://youtu.be/aaaaaaaaaa9'); await clic(rm, '#dlg-ok', 300);
await rm.evaluate(() => { const l = [...document.querySelectorAll('#list-blind [data-up]')]; l[l.length - 1].click(); });
joues.push((await actuel()).artist);
for (let k = 0; k < 8; k++) { const av = (await actuel()).id; await clic(rm, '#b-next', 200); const z = await actuel(); if (!z || z.id === av) break; joues.push(z.artist); }
check('« Suivant » jusqu\'au bout : jamais le même artiste de suite', joues.length >= 4 && await voisins(joues) === 0, joues.join(' > '));

check('aucune erreur JS', !errs.length, errs.join(' ; '));
await b.close(); process.exit(fails.length ? 1 : 0);

// Synchronisation des paroles : GitHub est simulé. Prérequis : python3 -m http.server 8080.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [], errors = [];
const check = (n, ok, x = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + x); if (!ok) fails.push(n); };
const depot = {}; let sha = 0, prive = true, panne = false, conflit = false;
const lire = (n, c) => depot[n] ? JSON.parse(Buffer.from(depot[n].content, 'base64').toString())[c] : {};
const lib = () => lire('paroles.json', 'songs');
const listes = () => lire('listes.json', 'listes');
const appareil = async () => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.route(/^https:\/\/(?!api\.github)/, r => r.abort());
  await c.route('https://api.github.com/**', r => {
    const u = r.request().url(), h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,PUT' };
    const rep = (status, json) => r.fulfill({ status, headers: h, json });
    if (panne) return r.abort();
    if (r.request().method() === 'PUT') {
      const body = r.request().postDataJSON();
      if (conflit) { conflit = false; return rep(409, {}); }
      const n = u.split('/contents/')[1];
      if (depot[n] && body.sha !== depot[n].sha) return rep(409, {});
      depot[n] = { content: body.content, sha: 's' + (++sha) }; return rep(200, {});
    }
    if (u.includes('/git/blobs/')) return rep(200, { content: Object.values(depot).find(f => u.endsWith('/' + f.sha)).content });
    if (u.includes('/contents/')) { const f = depot[u.split('/contents/')[1]]; return f ? rep(200, { sha: f.sha }) : rep(404, {}); }
    return rep(200, { private: prive });
  });
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8080/remote.html'); return p;
};
const clic = (p, s) => p.$eval(s, e => e.click());
const ajoute = async (p, titre, lrc) => {
  await clic(p, '[data-add=karaoke]'); await p.fill('#dlg-form [name=title]', titre); await p.fill('#dlg-form [name=artist]', 'Testeur');
  await p.fill('#dlg-form [name=yt]', 'https://youtu.be/abcdefghijk'); await p.fill('#dlg-form [name=lrc]', lrc); await clic(p, '#dlg-ok'); await p.waitForTimeout(300);
};
const statut = async (p, btn) => { await p.$eval('#s-status', e => e.textContent = ''); await clic(p, btn);
  await p.waitForFunction(() => /^(✓|⚠|Sans|Collez)/.test(document.getElementById('s-status').textContent)); return p.textContent('#s-status'); };
const chanson = (p, t) => p.evaluate(t => (JSON.parse(localStorage.getItem('tclp-data-v1') || '{"karaoke":[]}').karaoke.find(s => s.title === t) || {}), t);
const connecte = async p => { await clic(p, '[data-tab=data]'); await p.fill('#s-token', 'cle-factice'); return statut(p, '#s-save'); };

const a = await appareil(); await ajoute(a, 'Été', '[00:01.00]ça déjà là');
prive = false; let t = await connecte(a);
check('dépôt public refusé, rien envoyé', t.includes('public') && !sha, t);
prive = true; t = await statut(a, '#s-sync');
check('envoi avec accents', depot['paroles.json'] && lib()['ete|testeur'].lrc === '[00:01.00]ça déjà là', t);

const c = await appareil(); await ajoute(c, 'Local seul', ''); await connecte(c);
check('2e appareil : paroles reçues', (await chanson(c, 'Été')).lrc === '[00:01.00]ça déjà là');
await ajoute(c, 'Hiver', '[00:02.00]neige'); conflit = true; await statut(c, '#s-sync');
check('conflit d\'écriture : nouvel essai', lib()['hiver|testeur'] && lib()['ete|testeur']);

panne = true; t = await statut(a, '#s-purge').catch(() => ''); await a.waitForTimeout(500);
check('hors ligne : rien effacé', (await chanson(a, 'Été')).lrc !== '', await a.textContent('#s-status'));
panne = false; await statut(a, '#s-purge'); await a.waitForTimeout(500);
check('paroles retirées de l\'appareil', (await chanson(a, 'Été')).lrc === '' && lib()['ete|testeur'].lrc !== '');
await a.reload(); await a.waitForTimeout(800);
check('pas de retour automatique après retrait', (await chanson(a, 'Été')).lrc === '');
await statut(a, '#s-sync');
check('« Synchroniser » les fait revenir', (await chanson(a, 'Été')).lrc !== '');

await clic(c, '#list-karaoke [data-i="0"][data-lrc], #list-karaoke [data-lrc]'); await c.fill('#dlg-form [name=lrc]', '[00:09.00]corrigé'); await clic(c, '#dlg-ok'); await c.waitForTimeout(300);
await statut(c, '#s-sync'); await statut(a, '#s-sync');
check('correction propagée', (await chanson(a, 'Été')).lrc === '[00:09.00]corrigé', (await chanson(a, 'Été')).lrc);
check('clé absente des données exportées', !(await a.evaluate(() => localStorage.getItem('tclp-data-v1'))).includes('cle-factice'));
// listes
const titres = p => p.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).karaoke.map(s => s.title).sort().join(','));
await statut(a, '#s-sync');
check('première synchro : listes réunies, rien perdu', await titres(a) === 'Hiver,Local seul,Été' && await titres(c) === 'Hiver,Local seul,Été', await titres(a) + ' / ' + await titres(c));
check('pas de paroles dans listes.json', !JSON.stringify(listes()).includes('corrigé'));
await clic(a, '#list-karaoke [data-del="0"]'); await a.waitForTimeout(300); await statut(a, '#s-sync'); await statut(c, '#s-sync');
check('suppression propagée', await titres(c) === await titres(a) && (await titres(c)).split(',').length === 2, await titres(c));
const n = await appareil(); await connecte(n);
check('appareil neuf : reçoit les listes', await titres(n) === await titres(a), await titres(n));
await ajoute(n, 'Nouvelle', '[00:01.00]n'); await statut(n, '#s-sync'); await statut(a, '#s-sync');
check('ajout propagé avec ses paroles', (await titres(a)).includes('Nouvelle') && (await chanson(a, 'Nouvelle')).lrc === '[00:01.00]n');
// base de chansons
const base = async (p, jeu = 'karaoke') => { await clic(p, '[data-tab=data]'); await p.$eval('#r-base', d => { d.open = true; }); await p.selectOption('#b-game', jeu);
  // depuis la session 50, la base est rangée en groupes repliés : tout déplier avant de lire les titres
  await p.evaluate(() => { let b; while ((b = document.querySelector('#b-list [data-bgrp][aria-expanded=false]'))) b.click(); });
  return p.$$eval('#b-list li.base b', l => l.map(e => e.textContent)); };
await statut(c, '#s-sync');
const avant = (await titres(a)).split(',').length;
await clic(a, '[data-clear=karaoke]'); await a.waitForTimeout(300); await statut(a, '#s-sync'); await statut(c, '#s-sync');
check('liste vidée partout', await titres(a) === '' && await titres(c) === '');
check('base remplie sur les deux appareils', (await base(a)).length >= avant && (await base(c)).length >= avant, (await base(c)).join('|'));
check('paroles gardées en ligne', !!lib()['nouvelle|testeur'].lrc);
const d2 = await appareil(); await connecte(d2);
check('appareil neuf : reçoit la base', (await base(d2)).length >= avant && await titres(d2) === '');
await d2.fill('#b-search', 'nouvelle'); await clic(d2, '#b-list [data-back]'); await statut(d2, '#s-sync'); await statut(a, '#s-sync');
check('reprise avec paroles, propagée', await titres(a) === 'Nouvelle' && (await chanson(d2, 'Nouvelle')).lrc === '[00:01.00]n', await titres(a));
// « Hiver » présente aussi dans la liste du blind test : la suppression la retire de partout
await a.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')); d.blind.push({ id: 'b-hiver', title: 'Hiver', artist: 'Testeur', yt: 'abcdefghijk' }); localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await a.reload(); await a.waitForTimeout(800); await statut(a, '#s-sync'); await statut(c, '#s-sync');
const blind = p => p.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).blind.map(s => s.title));
check('présente dans le blind test des deux appareils', (await blind(c)).includes('Hiver'));
await base(a); await a.fill('#b-search', 'hiver'); await clic(a, '#b-list [data-forget]'); await a.waitForTimeout(300); await statut(a, '#s-sync'); await statut(c, '#s-sync');
await c.fill('#b-search', '');
check('suppression définitive propagée', !(await base(c)).some(x => x.startsWith('Hiver')));
check('retirée de la liste de l\'autre jeu aussi', !(await blind(a)).includes('Hiver') && !(await blind(c)).includes('Hiver') && !listes().blind.songs.some(s => s.title === 'Hiver'));
check('paroles supprimées en ligne', lib()['hiver|testeur'].lrc === '' && !!lib()['ete|testeur'].lrc);
check('aucune erreur JavaScript', !errors.length, errors.join(' | '));
await b.close(); process.exit(fails.length ? 1 : 0);

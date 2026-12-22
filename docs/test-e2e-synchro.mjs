// Synchronisation des paroles : GitHub est simulé. Prérequis : python3 -m http.server 8080.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [], errors = [];
const check = (n, ok, x = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + x); if (!ok) fails.push(n); };
let fichier = null, sha = 0, prive = true, panne = false, conflit = false;
const lib = () => JSON.parse(Buffer.from(fichier, 'base64').toString()).songs;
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
      if (fichier && body.sha !== 's' + sha) return rep(409, {});
      fichier = body.content; sha++; return rep(200, {});
    }
    if (u.includes('/git/blobs/')) return rep(200, { content: fichier });
    if (u.includes('/contents/')) return fichier ? rep(200, { sha: 's' + sha }) : rep(404, {});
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
check('dépôt public refusé, rien envoyé', t.includes('public') && !fichier, t);
prive = true; t = await statut(a, '#s-sync');
check('envoi avec accents', fichier && lib()['ete|testeur'].lrc === '[00:01.00]ça déjà là', t);

const c = await appareil(); await ajoute(c, 'Été', ''); await connecte(c);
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
check('aucune erreur JavaScript', !errors.length, errors.join(' | '));
await b.close(); process.exit(fails.length ? 1 : 0);

// Relais de connexion synchronisé entre appareils (relais.json dans le dépôt privé). GitHub est simulé. Prérequis : python3 -m http.server 8080.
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

const a = await appareil(); await connecte(a);
const c = await appareil(); await connecte(c);
const relaisTxt = 'iceServers: [ { urls: "turn:global.relay.metered.ca:80", username: "u9", credential: "p9" } ]';
await a.$eval('#r-relais', e => e.open = true); await a.fill('#t-turn', relaisTxt); await clic(a, '#t-save'); await a.waitForTimeout(300); await statut(a, '#s-sync');
check('relais envoyé dans relais.json', (lire('relais.json', 'relais').list || [])[0]?.username === 'u9');
await statut(c, '#s-sync');
check('relais reçu par l\'autre appareil', await c.evaluate(() => TCLP.ownTurn()[0]?.username === 'u9') && (await c.inputValue('#t-turn')).includes('u9'));
check('relais absent des paroles et des listes', !JSON.stringify(depot['paroles.json'] || '').includes('u9') && !JSON.stringify(listes()).includes('u9'));
await c.$eval('#r-relais', e => e.open = true); await c.fill('#t-turn', ''); await clic(c, '#t-save'); await c.waitForTimeout(300); await statut(c, '#s-sync'); await statut(a, '#s-sync');
check('relais retiré sur un appareil : retiré partout', await a.evaluate(() => !TCLP.ownTurn().length));
check('aucune erreur JavaScript', !errors.length, errors.join(' | '));
console.log(fails.length ? 'ÉCHECS : ' + fails.length : 'TOUT OK');
await b.close(); process.exit(fails.length ? 1 : 0);

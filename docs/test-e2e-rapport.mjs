// Envoi du journal sur GitHub (bouton 🐞 animateur, joueur, TV). PeerJS et GitHub sont simulés. Prérequis : python3 -m http.server 8080.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const errors = [];
const ok = (c, m, x = '') => { console.log((c ? 'OK   ' : 'ECHEC') + ' ' + m + ' ' + x); if (!c) fails++; };
const depot = {}; let sha = 0, prive = true;
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
await ctx.route(/^https:\/\/(?!api\.github)/, r => r.abort());
await ctx.route('**/vendor/peerjs.min.js', r => r.fulfill({ path: new URL('faux-peer.js', import.meta.url).pathname, contentType: 'text/javascript' }));
await ctx.route('https://api.github.com/**', r => {
  const u = r.request().url(), h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,PUT' };
  const rep = (status, json) => r.fulfill({ status, headers: h, json });
  if (r.request().method() === 'PUT') {
    const body = r.request().postDataJSON(), n = u.split('/contents/')[1];
    if (depot[n] && body.sha !== depot[n].sha) return rep(409, {});
    depot[n] = { content: body.content, sha: 's' + (++sha) }; return rep(200, {});
  }
  if (u.includes('/git/blobs/')) return rep(200, { content: Object.values(depot).find(f => u.endsWith('/' + f.sha)).content });
  if (u.includes('/contents/')) { const f = depot[u.split('/contents/')[1]]; return f ? rep(200, { sha: f.sha }) : rep(404, {}); }
  return rep(200, { private: prive });
});
const texte = () => Object.entries(depot).filter(([n]) => n.startsWith('journaux/')).map(([, f]) => Buffer.from(f.content, 'base64').toString()).join('');
const page = async url => { const p = await ctx.newPage(); p.on('pageerror', e => errors.push(url + ' : ' + e.message)); p.on('dialog', d => d.accept()); await p.goto('http://localhost:8080/' + url); return p; };
const attendre = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await f()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };

const tv = await page('tv.html'); await tv.click('#start-btn');
const code = await tv.textContent('#code');
await tv.click('#tv-rapport');
ok(/partira/.test(await tv.textContent('#tv-rapport')), 'TV sans animateur : demande gardée');
const host = await page('remote.html?room=' + code); await host.waitForSelector('#dot.on');
ok(await attendre(async () => (await host.textContent('#global-alert')).includes('clé GitHub')), 'sans clé : message clair');
ok(!Object.keys(depot).length, 'sans clé : rien envoyé');
await host.evaluate(() => localStorage.setItem('tclp-synchro', JSON.stringify({ token: 'factice' })));

prive = false; await host.click('#btn-rapport');
ok(await attendre(async () => (await host.textContent('#j-send-status')).includes('public')) && !Object.keys(depot).length, 'dépôt public refusé');
prive = true; await host.click('#btn-rapport');
ok(await attendre(() => /Envoi du journal demandé par l'animateur/.test(texte())), 'bouton animateur : journal envoyé');
ok(Object.keys(depot).every(n => /^journaux\/\d{4}-\d\d-\d\d-\w+\.txt$/.test(n)), 'un fichier par jour', Object.keys(depot).join(' '));

await tv.click('#tv-rapport');
ok(await attendre(async () => (await tv.textContent('#tv-rapport')).includes('✓')), 'bouton TV : accusé de réception');
ok(/Problème signalé depuis la TV/.test(texte()), 'journal de la TV dans le fichier');

await tv.screenshot({ path: process.env.CAPTURE ? process.env.CAPTURE + '/tv.png' : '/tmp/rapport-tv.png' });
const p = await page('player.html?room=' + code);
await p.fill('#pseudo', 'Lulu'); await p.$eval('.av-btn[data-id=mj]', e => e.click()); await p.click('#rap-join');
ok(await attendre(async () => /prochaine connexion/.test(await p.textContent('#rap-join-status'))), 'joueur pas encore connecté : demande gardée');
await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)');
ok(await attendre(() => /Joueur « Lulu ».*Problème signalé par le joueur/.test(texte())), 'demande gardée envoyée à la connexion');
ok(await attendre(() => p.evaluate(() => !localStorage.getItem('tclp-player-rapport'))), 'demande soldée');
await p.click('#rap-game');
ok(await attendre(async () => (await p.textContent('#rap-game-status')).includes('✓')), 'bouton joueur en jeu : accusé de réception');
const cap = process.env.CAPTURE || '/tmp'; await p.screenshot({ path: cap + '/rapport-joueur.png' }); await host.screenshot({ path: cap + '/rapport-anim.png' });
const l = texte().split('\n').filter(Boolean);
ok(new Set(l).size === l.length, 'pas de ligne en double', l.length + ' lignes');
ok(!errors.length, 'aucune erreur JS', errors.join(' | '));
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); process.exit(fails ? 1 : 0);

// P15 : paroles d'une grosse base rangées dans IndexedDB (js/stock.js). Migration sans perte, rechargement, deux onglets, export,
// IndexedDB indisponible ou effacée. Sans serveur PeerJS. Prérequis : python3 -m http.server 8080 à la racine.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = []; const check = (n, ok, x = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + (ok ? '' : ' ' + x)); if (!ok) fails.push(n); };
const errs = [], URL0 = 'http://localhost:8080/remote.html';
// 900 chansons par jeu, paroles communes au karaoké et à TCLP, dont une dans la base (retirée) : ~2,3 millions de caractères de paroles
const paroles = i => Array.from({ length: 50 }, (_, l) => `[${String(l * 4 / 60 | 0).padStart(2, '0')}:${String(l * 4 % 60).padStart(2, '0')}.00]Chanson ${i} « été » ligne ${l} tralala lalère`).join('\n');
const N = 900;
const ancienne = async (p, compact) => p.evaluate(([N, src, compact]) => {
  const paroles = new Function('return ' + src)(), textes = Array.from({ length: N }, (_, i) => paroles(i));
  const s = (g, i) => ({ id: g + i, yt: g[0].repeat(8) + String(100 + i), title: 'Titre ' + i, artist: 'Zaza', start: 0, lrc: compact ? '\u0001' + i : textes[i], lrcMaj: 5 });
  const l = g => Array.from({ length: N }, (_, i) => s(g, i));
  const d = { karaoke: l('karaoke').slice(1), blind: [], lyrics: l('lyrics'), reserve: { karaoke: { karaoke0: { maj: 5, s: s('karaoke', 0) } }, blind: {}, lyrics: {} }, players: { p1: { id: 'p1', pseudo: 'Mig', score: 7, sc: { blind: 7 }, k20: 1, k100: 1 } }, settings: {}, cur: {} };
  if (compact) d.textes = textes;
  localStorage.setItem('tclp-data-v1', JSON.stringify(d));
}, [N, '(' + paroles.toString() + ')', compact]);
const mk = async (c = null, init = null) => { c = c || await b.newContext({ viewport: { width: 400, height: 860 }, acceptDownloads: true });
  await c.route(u => !/^localhost$/.test(u.hostname), r => r.abort()); if (init) await c.addInitScript(init);
  const p = await c.newPage(); p.dit = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { p.dit.push(d.message()); d.accept(); }); return p; };
const stock = p => p.evaluate(() => { const t = localStorage.getItem('tclp-data-v1'), d = JSON.parse(t); return { n: t.length, textes: d.textes ? Object.keys(d.textes).length : 0, ref: String((d.lyrics[3] || {}).lrc).slice(0, 2), score: ((d.players || {}).p1 || {}).score }; });
const attendre = (p, fn) => p.waitForFunction(fn, null, { timeout: 15000 }).then(() => true, () => false);
const range = p => attendre(p, () => { const t = localStorage.getItem('tclp-data-v1'); return t.length < 1e6 && t.includes('"\\u0001h') && !t.includes('"textes":'); });
const exporter = async p => { const [d] = await Promise.all([p.waitForEvent('download'), p.$eval('#d-export', e => e.click())]); return JSON.parse(readFileSync(await d.path(), 'utf8')); };
const entier = d => { const bon = (l, dec = 0) => l.every((s, k) => s.lrc.replace(/^\[length:[^\n]*\n/, '') === paroles(k + dec)); return d.karaoke.length === N - 1 && d.lyrics.length === N && bon(d.karaoke, 1) && bon(d.lyrics) && d.reserve.karaoke.karaoke0.s.lrc === paroles(0) && !JSON.stringify(d).includes('lrcRef'); };
// Une modification quelconque : la file des propositions s'ouvre ou se ferme
const bouger = p => p.$eval('#k-suggest', e => e.click());

for (const compact of [false, true]) {
  const nom = compact ? 'format compact (session 53)' : 'format d\'origine', p = await mk();
  await p.goto('http://localhost:8080/index.html'); await ancienne(p, compact); const avant = (await stock(p)).n;
  await p.goto(URL0); await bouger(p);
  check(nom + ' : paroles déplacées dans IndexedDB', await range(p), JSON.stringify(await stock(p)));
  const s = await stock(p); console.log('      ' + avant + ' → ' + s.n + ' caractères');
  check('… scores et listes toujours là', s.score === 7 && s.ref === '\u0001h');
  check('… export : toutes les paroles, à l\'identique', entier(await exporter(p)));
  const t = Date.now(); await p.reload(); await attendre(p, () => document.querySelectorAll('#list-karaoke [data-play]').length > 0); console.log('      ouverture ' + (Date.now() - t) + ' ms');
  check('… après rechargement aussi', entier(await exporter(p)));
  if (compact) { await p.context().close(); continue; }

  // Deux onglets : une chanson ajoutée dans l'un arrive, avec ses paroles, dans l'autre
  const q = await mk(p.context()); await q.goto(URL0); await attendre(q, () => document.querySelectorAll('#list-karaoke [data-play]').length > 0);
  await p.setInputFiles('#d-import', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(Object.assign(await exporter(p), { blind: [{ id: 'neuve', yt: 'nnnnnnnnnnn', title: 'Neuve', artist: 'Zed', lrc: '[00:01.00]toute neuve', start: 0 }] }))) });
  await range(p); await q.waitForTimeout(1500);
  const dq = await exporter(q); check('deux onglets : chanson et paroles reçues', dq.blind.length === 1 && dq.blind[0].lrc === '[00:01.00]toute neuve', JSON.stringify(dq.blind));
  await bouger(q); await p.waitForTimeout(800); const dp = await exporter(p);
  check('… et rien de perdu dans le premier', entier(dp) && dp.blind[0].lrc === '[00:01.00]toute neuve'); await q.close();

  // IndexedDB en panne à l'ouverture : l'appli démarre, rien n'est écrasé
  const c = p.context(), brut = await p.evaluate(() => localStorage.getItem('tclp-data-v1'));
  await p.addInitScript(() => { if (sessionStorage.getItem('panne')) indexedDB.open = () => { throw new Error('panne simulée'); }; });
  await p.evaluate(() => sessionStorage.setItem('panne', '1')); await p.reload();
  check('IndexedDB en panne : message clair', await attendre(p, () => /momentanément illisibles/.test(document.getElementById('global-alert').textContent)), await p.textContent('#global-alert'));
  await bouger(p); await p.waitForTimeout(400);
  const refs = t => (t.match(/\\u0001h/g) || []).length;
  check('… un enregistrement garde tous les renvois', refs(await p.evaluate(() => localStorage.getItem('tclp-data-v1'))) === refs(brut), refs(brut));
  await p.evaluate(() => { localStorage.setItem('tclp-synchro', JSON.stringify({ token: 'x' })); }); await p.$eval('#s-sync', e => e.click()); 
  check('… et la synchronisation est refusée', await attendre(p, () => /pas encore lues/.test(document.getElementById('s-status').textContent)), await p.textContent('#s-status'));
  await p.evaluate(() => { sessionStorage.removeItem('panne'); localStorage.removeItem('tclp-synchro'); }); await p.reload(); await attendre(p, () => document.querySelectorAll('#list-karaoke [data-play]').length > 0);
  check('… panne finie : toutes les paroles sont revenues', entier(await exporter(p)));

  // IndexedDB effacée par le navigateur : signalé, et la date est retirée pour que la synchro redonne les paroles
  await p.goto('http://localhost:8080/index.html'); await p.evaluate(() => new Promise(r => { const x = indexedDB.deleteDatabase('tclp-textes'); x.onsuccess = x.onerror = r; }));
  await p.goto(URL0); check('IndexedDB effacée : signalé', await attendre(p, () => /effacées par le navigateur/.test(document.getElementById('global-alert').textContent)));
  const v = await exporter(p); check('… chansons gardées, paroles à reprendre en ligne', v.lyrics.length === N && !v.lyrics[5].lrc && !v.lyrics[5].lrcMaj);
  await c.close();
}
// Navigateur sans IndexedDB : ancien fonctionnement, rien ne se perd
{ const p = await mk(null, () => { indexedDB.open = () => { throw new Error('interdit'); }; });
  await p.goto('http://localhost:8080/index.html'); await ancienne(p, false); await p.goto(URL0); await bouger(p); await p.waitForTimeout(800);
  const s = await stock(p); check('sans IndexedDB : textes gardés dans tclp-data-v1', s.textes === N, JSON.stringify(s));
  await p.reload(); await p.waitForTimeout(500); check('… et relus en entier', entier(await exporter(p))); check('… sans alerte', !p.dit.length, p.dit.join()); await p.context().close(); }
// Petite base : rien ne change
{ const p = await mk(); await p.goto(URL0); await bouger(p); const s = await p.evaluate(() => localStorage.getItem('tclp-data-v1')); check('petite base : paroles en clair, comme avant', !s.includes('\\u0001') && /Au clair de la lune/.test(s)); await p.context().close(); }
check('aucune erreur JavaScript', !errs.length, [...new Set(errs)].join(' | '));
await b.close(); console.log(fails.length ? 'ECHECS ' + fails.length : 'TOUT OK'); process.exit(fails.length ? 1 : 0);

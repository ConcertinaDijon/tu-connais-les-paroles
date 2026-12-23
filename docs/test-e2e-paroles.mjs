// Recherche de paroles : LRCLIB, Megalobiz et lrcmux sont simulés (réponses factices). Prérequis : python3 -m http.server 8080.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
const fails = [], errors = [];
const check = (n, ok, x = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + x); if (!ok) fails.push(n); };
let mode = 'les2', appelsMux = 0;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Retry-After' };
await c.route('https://lrclib.net/**', r => {
  const get = r.request().url().includes('/api/get');
  const hit = { trackName: 'Essai', artistName: 'Testeur', duration: 100, syncedLyrics: '[00:01.00]ligne lrclib' };
  if (mode === 'les2') return r.fulfill({ headers: cors, json: get ? hit : [hit, { ...hit, artistName: 'Autre', syncedLyrics: '[00:01.00]autre' }] });
  return get ? r.fulfill({ status: 404, headers: cors, json: {} }) : r.fulfill({ headers: cors, json: [] });
});
await c.route('https://api.megalobiz.com/**', r => {
  if (mode === 'mega-bloque') return r.abort();
  const fiche = { id: 7, title: 'Essai', artist: 'Testeur', duration: 100, url: 'https://www.megalobiz.com/lrc/maker/essai.7' };
  if (r.request().url().includes('/search')) return r.fulfill({ headers: cors, json: { results: mode === 'les2' || mode === 'mega' ? [fiche] : [] } });
  r.fulfill({ headers: cors, json: { ...fiche, lrc: '[00:02.00]ligne mega' } });
});
await c.route('https://lrcmux.dev/**', r => {
  appelsMux++;
  if (mode === 'limite') return r.fulfill({ status: 429, headers: { ...cors, 'Retry-After': '600' }, body: '' });
  r.fulfill({ headers: cors, json: { track: { title: 'Essai', artist: 'Testeur', duration: 101 }, meta: { level: 'line', source: { name: 'Factice' } }, lines: [{ start: 61500, text: 'ligne mux' }] } });
});
let appelsPlus = 0;
await c.route(/lyricsplus\./, r => { appelsPlus++; if (mode !== 'plus') return r.fulfill({ status: 404, headers: cors, json: {} });
  r.fulfill({ headers: cors, json: { type: 'Line', metadata: { source: 'Factice' }, lyrics: [{ time: 2000, text: 'ligne plus' }] } }); });
await c.route('https://api.lrc.cx/**', r => r.fulfill({ headers: cors, json: mode !== 'cx' ? [] : [
  { title: 'Autre chose', artist: 'Testeur', lyrics: '[00:01.00]mauvais titre' },
  { title: 'Essai', artist: 'Testeur', lyrics: '[00:00.00]作词 : x\n[00:03.00]ligne cx' }] }));
const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
await p.goto('http://localhost:8080/remote.html');
const clic = sel => p.$eval(sel, e => e.click());
await clic('[data-add=karaoke]');
await p.fill('#dlg-form [name=title]', 'Essai (Remastered)'); await p.fill('#dlg-form [name=artist]', 'Testeur');
await clic('#lrc-search'); await p.waitForSelector('#lrc-results button');
const noms = await p.$$eval('#lrc-results button', l => l.map(e => e.textContent));
check('résultats des trois sources', noms.length === 4 && noms[0].startsWith('LRCLIB') && noms[2].startsWith('Megalobiz') && noms[3].startsWith('lrcmux (Factice)'), JSON.stringify(noms));
await clic('#lrc-results button:last-child');
check('choix lrcmux converti en .lrc', /^(\[length: \d+:\d\d\]\n)?\[01:01\.50\]ligne mux$/.test(await p.inputValue('#dlg-form [name=lrc]')));   // P7 : durée de la source notée en [length:]
await p.evaluate(() => { window.open = u => { window.__u = u; }; });
await clic('#lrc-lyricsify');
check('lien Lyricsify', await p.evaluate(() => window.__u) === 'https://www.lyricsify.com/search?q=Testeur+Essai', await p.evaluate(() => window.__u));
await clic('#lrc-results button:nth-child(3)');
check('choix Megalobiz avec lien vers la fiche', (await p.inputValue('#dlg-form [name=lrc]')).includes('ligne mega') && await p.$eval('#lrc-status a', e => e.href.includes('megalobiz.com')));
mode = 'mega';
let r = await p.evaluate(() => TCLP_PAROLES.meilleure('Essai', 'Testeur'));
check('secours Megalobiz avant lrcmux', r && r.source === 'Megalobiz', r && r.source);
mode = 'mega-bloque';
r = await p.evaluate(() => TCLP_PAROLES.meilleure('Essai', 'Testeur'));
check('Megalobiz bloqué : lrcmux prend le relais', r && r.lrc.includes('mux'));
mode = 'secours';
r = await p.evaluate(() => TCLP_PAROLES.meilleure('Essai', 'Testeur'));
check('secours lrcmux si LRCLIB ne trouve rien', r && r.lrc.includes('mux'));
r = await p.evaluate(() => TCLP_PAROLES.meilleure('Essai', 'Zzzzzz Qqqqq'));
check('mauvais artiste refusé en automatique', r === null);
mode = 'limite'; appelsMux = 0;
for (let i = 0; i < 3; i++) await p.evaluate(() => TCLP_PAROLES.meilleure('Essai', 'Testeur').catch(() => null));
check('pause après « trop de demandes »', appelsMux === 1, String(appelsMux));
mode = 'plus';
let q = await p.evaluate(() => TCLP_PAROLES.meilleure('Essai', 'Testeur'));
check('LyricsPlus en secours', q && q.lrc === '[00:02.00]ligne plus', q && q.lrc);
mode = 'cx';
q = await p.evaluate(() => TCLP_PAROLES.meilleure('Essai', 'Testeur'));
check('LrcApi en secours, bon titre, sans générique', q && q.lrc === '[00:03.00]ligne cx', q && q.lrc);
check('aucune erreur JavaScript', !errors.length, errors.join(' | '));
await b.close(); process.exit(fails.length ? 1 : 0);

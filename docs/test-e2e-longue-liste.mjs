// P30 et P31 : listes dessinées seulement dans leur onglet, et file du karaoké raccourcie pour les joueurs.
// Prérequis : voir test-e2e-media.mjs (ou node docs/test-tout.mjs longue-liste).
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [], logs = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + (ok ? '' : extra)); if (!ok) fails.push(n); };
const page = async () => { const c = await b.newContext({ viewport: { width: 400, height: 860 } });
  await c.addInitScript(() => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false })));
  await c.route(u => !/^(localhost|127\.0\.0\.1)$/.test(u.hostname), r => r.abort());
  const p = await c.newPage(); p.on('pageerror', e => logs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await page(); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const anim = await page(); await anim.goto('http://localhost:8080/remote.html?room=' + code);
await anim.waitForSelector('#dot.on', { timeout: 15000 });
const j = await page(); await j.goto('http://localhost:8080/player.html?room=' + code);
await j.fill('#pseudo', 'Lulu'); await j.$eval('.av-btn', e => e.click()); await j.click('#join-btn'); await j.waitForSelector('#s-game:not(.hidden)', { timeout: 20000 });
await anim.waitForFunction(() => /Lulu/.test(localStorage.getItem('tclp-data-v1')), null, { timeout: 8000 });
// 100 chansons par jeu ; la 1re est jouée, la 71e est proposée par Lulu
await anim.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')), pid = Object.keys(d.players)[0];
  for (const g of ['karaoke', 'blind', 'lyrics']) d[g] = Array.from({ length: 100 }, (_, i) => ({ id: g + i, yt: g[0].repeat(8) + String(100 + i), title: 'Titre ' + g + ' ' + (i + 1), artist: 'Zaza ' + g, start: 0, lrc: '' }));
  d.karaoke[0].done = true; Object.assign(d.karaoke[70], { suggestedBy: pid, singer: 'Lulu', singers: [pid] }); localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await anim.reload(); await anim.waitForSelector('#dot.on', { timeout: 15000 });
const n = g => anim.$$eval('#list-' + g + ' [data-play]', l => l.length), aller = t => anim.$eval(`[data-tab=${t}]`, e => e.click());
check('au départ : seule la liste du karaoké est dessinée', await n('karaoke') === 100 && await n('blind') === 0 && await n('lyrics') === 0);
check('… et pas la base', await anim.$$eval('#b-list li', l => l.length) === 0);
for (const g of ['blind', 'lyrics', 'karaoke']) { await aller(g); check('onglet ' + g + ' : liste complète', await n(g) === 100); }
await aller('data'); check('réglages : base comptée et dessinée', /^300 chanson/.test(await anim.textContent('#b-count')) && await anim.$$eval('#b-list li', l => l.length) > 0, await anim.textContent('#b-count'));
await anim.evaluate(() => { document.querySelectorAll('#list-karaoke [data-del]')[1].click(); }); await aller('karaoke');
check('chanson retirée : la liste suit', await n('karaoke') === 99);
await aller('scores'); await aller('blind'); await aller('karaoke');
await j.waitForFunction(() => document.querySelectorAll('#queue li').length === 42, null, { timeout: 8000 }).catch(() => {});
const file = await j.$$eval('#queue li', l => l.map(x => x.textContent.trim()));
check('joueur : 40 chansons, la sienne et le reste compté', file.length === 42 && /et 57 autres/.test(file[41]), file.length + ' ' + file.at(-1));
check('joueur : sa chanson garde son vrai rang (69e)', /^69Titre karaoke 71/.test(file[40]) && await j.$$eval('#queue li.cur', l => l.length) === 1, file[40]);
await anim.evaluate(() => document.querySelectorAll('#list-karaoke [data-play]')[90].click());
await j.waitForFunction(() => /▶/.test(document.getElementById('queue').textContent), null, { timeout: 8000 }).catch(() => {});
check('chanson en cours loin dans la liste : affichée quand même', /▶Titre karaoke 92/.test(await j.textContent('#queue')));
check('aucune erreur JavaScript', !logs.length, logs.join(' | '));
await b.close(); console.log(fails.length ? 'ECHECS ' + fails.length : 'TOUT OK'); process.exit(fails.length ? 1 : 0);

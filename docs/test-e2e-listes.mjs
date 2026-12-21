// Test session 11 : menu « Charger une liste » (familles, cibles par jeu). Ne nécessite que le serveur statique (pas de TV).
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [], errs = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + extra); if (!ok) fails.push(n); };
const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage();
p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8080/remote.html?room=ZZZZ');
for (const [g, mini] of [['blind', 100], ['karaoke', 5], ['lyrics', 5]]) {
  await p.$eval('[data-bulk=' + g + ']', e => e.click());
  const opts = await p.$$eval('#bulk-theme option', o => o.map(x => x.textContent));
  check(g + ' : menu avec familles', opts.some(o => o.includes('Toute la famille')), opts.length + ' options');
  check(g + ' : avertissement « court »', g === 'blind' ? opts.some(o => o.includes('⚠ court')) : !opts.some(o => o.includes('⚠')));
  await p.selectOption('#bulk-theme', 'f1');
  const n = (await p.inputValue('#bulk-text')).split('\n').filter(Boolean).length;
  check(g + ' : famille chargée', n >= (g === 'blind' ? 60 : 5), n + ' lignes');
  await p.selectOption('#bulk-theme', 'all');
  const nall = (await p.inputValue('#bulk-text')).split('\n').filter(Boolean).length;
  check(g + ' : tous les thèmes', nall >= mini, nall + ' lignes');
  await p.$eval('#dlg-bulk button[value=cancel]', e => e.click());
}
check('aucune erreur JS', !errs.length, errs.join(';'));
await b.close(); process.exit(fails.length ? 1 : 0);

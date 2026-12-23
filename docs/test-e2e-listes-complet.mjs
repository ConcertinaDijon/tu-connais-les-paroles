// Test session 26 : option « tous les titres » en Karaoké et TCLP. Ne nécessite que le serveur statique.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [], errs = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + extra); if (!ok) fails.push(n); };
const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage();
p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8080/remote.html?room=ZZZZ');
for (const g of ['karaoke', 'lyrics', 'blind']) {
  await p.$eval('[data-bulk=' + g + ']', e => e.click());
  const nb = await p.$$eval('#bulk-theme option[value^=a]:not([value=all])', o => o.length);
  check(g + ' : options « tous les titres »', g === 'blind' ? nb === 0 : nb > 20, nb + '');
  if (g !== 'blind') {
    await p.selectOption('#bulk-theme', 'a24');
    const l = (await p.inputValue('#bulk-text')).split('\n').filter(Boolean);
    check(g + ' : thème entier', l.length === 30 && l.every(x => x.split('|').length === 3), l.length + ' lignes');
  }
  await p.$eval('#dlg-bulk button[value=cancel]', e => e.click());
}
check('aucune erreur JS', !errs.length, errs.join(';'));
await b.close(); process.exit(fails.length ? 1 : 0);

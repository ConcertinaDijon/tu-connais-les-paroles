// Test : boutons « Vider la liste » et « Annuler l'ajout » (3 onglets). Ne nécessite que le serveur statique.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [], errs = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + extra); if (!ok) fails.push(n); };
const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage();
p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
await p.goto('http://localhost:8080/remote.html?room=ZZZZ');
const n = g => p.evaluate(g => JSON.parse(localStorage.getItem('tclp-data-v1'))[g].length, g);
for (const g of ['karaoke', 'blind', 'lyrics']) {
  await p.$eval('[data-bulk=' + g + ']', e => e.click());
  await p.selectOption('#bulk-theme', 't22');
  await p.$eval('#dlg-bulk button[value=ok]', e => e.click()); await p.waitForTimeout(300);
  const avant = await n(g); check(g + ' : liste chargée', avant >= 16, avant);
  // annuler le chargement d'une 2e liste, puis annuler l'ajout d'une chanson
  await p.$eval('[data-bulk=' + g + ']', e => e.click()); await p.selectOption('#bulk-theme', 't23');
  await p.$eval('#dlg-bulk button[value=ok]', e => e.click()); await p.waitForTimeout(300);
  const plus = await n(g); check(g + ' : 2e liste ajoutée', plus > avant, plus);
  check(g + ' : bouton annuler visible', await p.$eval('[data-undo=' + g + ']', e => !e.hidden));
  await p.$eval('[data-undo=' + g + ']', e => e.click()); await p.waitForTimeout(300);
  check(g + ' : ajout annulé', (await n(g)) === avant, await n(g));
  check(g + ' : bouton annuler masqué ensuite', await p.$eval('[data-undo=' + g + ']', e => e.hidden));
  await p.$eval('[data-add=' + g + ']', e => e.click()); await p.fill('#dlg [name=yt]', 'https://youtu.be/dQw4w9WgXcQ'); await p.fill('#dlg [name=title]', 'Test annuler'); await p.fill('#dlg [name=artist]', 'Moi');
  await p.$eval('#dlg-ok', e => e.click()); await p.waitForTimeout(300);
  check(g + ' : chanson ajoutée', (await n(g)) === avant + 1, await n(g));
  await p.$eval('[data-undo=' + g + ']', e => e.click()); await p.waitForTimeout(300);
  check(g + ' : ajout de chanson annulé', (await n(g)) === avant, await n(g));
  
  await p.$eval('[data-clear=' + g + ']', e => e.click()); await p.waitForTimeout(300);
  check(g + ' : liste vidée', (await n(g)) === 0);
}
check('aucune erreur JS', !errs.length, errs.join(';'));
await b.close(); process.exit(fails.length ? 1 : 0);

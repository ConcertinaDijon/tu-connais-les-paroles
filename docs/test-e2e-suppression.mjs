// Une chanson supprimée de la base ne revient pas en chargeant une liste ; « ♻ » l'autorise à nouveau.
// Prérequis : python3 -m http.server 8080 à la racine.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
const p = await ctx.newPage(); const jsErr = []; p.on('pageerror', e => jsErr.push(e.message));
let dernier = ''; p.on('dialog', d => { dernier = d.message(); d.accept(); });
await p.goto('http://localhost:8080/remote.html');
const noms = () => p.evaluate(() => (JSON.parse(localStorage.getItem('tclp-data-v1')) || { karaoke: [] }).karaoke.map(s => s.title));
const charger = async texte => {
  await p.click('[data-tab=karaoke]'); await p.click('[data-bulk=karaoke]');
  if (texte) { await p.$eval('#bulk-more', d => d.open = true); await p.fill('#bulk-text', texte); } else await p.selectOption('#bulk-theme', 't01');
  await p.click('#dlg-bulk button[value=ok]'); await p.waitForTimeout(400);
};
await charger(); ok((await noms()).includes('Mistral gagnant'), 'liste chargée');
await p.click('header [data-tab=data]'); await p.$eval('#r-base', e => { e.open = true; });
await p.fill('#b-search', 'mistral'); await p.click('#b-list [data-forget]');
ok(!(await noms()).includes('Mistral gagnant'), 'supprimée de la base et de la liste');
await charger(); ok(!(await noms()).includes('Mistral gagnant'), 'thème rechargé : elle ne revient pas');
await charger('Mistral gagnant | Renaud');
ok(!(await noms()).includes('Mistral gagnant') && /Supprimée/.test(dernier), 'liste collée : écartée et signalée', dernier);
await p.click('header [data-tab=data]'); await p.$eval('#b-sup', e => { e.open = true; });
await p.click('#b-sup-list [data-oui]'); await charger();
ok((await noms()).includes('Mistral gagnant'), '♻ : de nouveau chargée');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

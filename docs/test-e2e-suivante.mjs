// Test : bouton commun « Chanson suivante » (onglet Paroles). Ne nécessite que le serveur statique.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [], errs = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + extra); if (!ok) fails.push(n); };
const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage();
p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
await p.goto('http://localhost:8080/remote.html?room=ZZZZ');
await p.evaluate(() => { const lrc = '[00:01.00]Une ligne\n[00:05.00]Deux lignes\n[00:09.00]Trois lignes\n'; localStorage.setItem('tclp-data-v1', JSON.stringify({ karaoke: [], blind: [], lyrics: [1, 2, 3].map(i => ({ id: 'x' + i, yt: '', title: 'Chanson ' + i, artist: 'A', lrc, start: 0, duration: 0 })), teams: [], settings: {}, players: {}, cur: { karaoke: null, blind: null, lyrics: null } })); });
await p.reload();
await p.$eval('nav button[data-tab=lyrics]', e => e.click());
const cur = () => p.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).cur.lyrics);
check('bouton visible dans la barre de lecture', await p.$eval('#btn-next', e => !!e.offsetParent));
await p.$eval('#btn-next', e => e.click()); await p.waitForTimeout(300);
check('1er clic : chanson 1', (await cur()) === 0, await cur());
await p.$eval('#btn-next', e => e.click()); await p.waitForTimeout(300);
check('2e clic : chanson 2', (await cur()) === 1, await cur());
check('aucune erreur JS', !errs.length, errs.join(';'));
await b.close(); process.exit(fails.length ? 1 : 0);

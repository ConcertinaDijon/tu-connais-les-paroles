// Test P19 (session 62) : choix du thème sur la TV. « 📺 Choisir sur la TV » → tuiles sur la TV, flèches + Entrée → la session démarre
// (annonce + jingle) ; Échap annule ; 🎲 au hasard. Lancer par : node docs/test-tout.mjs themes-tv
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
const logs = [], fails = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + extra); if (!ok) fails.push(n); };
const mk = async (vp, mobile, dsf) => { const c = await b.newContext({ viewport: vp, isMobile: mobile, deviceScaleFactor: dsf || 1 }); await c.addInitScript(peerCfg); const p = await c.newPage(); p.on('pageerror', e => logs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await mk({ width: 1280, height: 720 }, false, 1.5); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
await tv.evaluate(() => { window.__sons = []; const p = TCLP.sons.play; TCLP.sons.play = (k, c) => { window.__sons.push(k); return p(k, c); }; });
const code = await tv.textContent('#code');
const rm = await mk({ width: 400, height: 860 }, true); await rm.goto('http://localhost:8080/remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const rc = async sel => { await rm.$eval(sel, e => e.click()); await rm.waitForTimeout(250); };
await rc('nav [data-tab=blind]');
for (const t of ['t01', 't11', 't27', 't08']) { await rc('[data-bulk=blind]'); await rm.selectOption('#bulk-theme', t); await rc('#dlg-bulk button[value=ok]'); }
await rm.evaluate(() => document.querySelector('#tab-blind [data-mode=anim]').click()); await rm.waitForTimeout(300);
await rm.$$eval('#sess-tiles-blind details', l => l.forEach(d => d.open = true));
await rc('[data-star][data-t="Noël et réveillon"]');
// tuiles affichées seules (session 67) : retour à l'accueil sans session en cours, puis changement de jeu
await rc('#btn-home'); await tv.waitForTimeout(600);
check('accueil sans session : tuiles affichées seules, QR des joueurs visible', await tv.evaluate(() => !document.getElementById('themes').classList.contains('hidden') && !document.getElementById('joinqr').classList.contains('hidden')));
await tv.screenshot({ path: '/tmp/themes-auto.png' });
await rc('nav [data-tab=karaoke]'); await tv.waitForTimeout(500);
check('jeu sans chanson : pas de tuiles', await tv.evaluate(() => document.getElementById('themes').classList.contains('hidden')));
await rc('nav [data-tab=blind]'); await tv.waitForTimeout(500);
check('retour au blind test : tuiles de nouveau', await tv.evaluate(() => !document.getElementById('themes').classList.contains('hidden')));
// 📺 Choisir sur la TV
await rc('#sess-tv-blind'); await tv.waitForTimeout(600);
const vis = () => tv.evaluate(() => !document.getElementById('themes').classList.contains('hidden'));
check('la TV affiche les tuiles de thèmes', await vis());
const tv1 = await tv.evaluate(() => ({ h: document.querySelector('#themes h2').textContent, fams: [...document.querySelectorAll('#themes h3')].map(e => e.textContent), n: document.querySelectorAll('#themes .th-tile').length, zone: document.getElementById('stage').dataset.zone, focus: document.activeElement.dataset.t }));
check('titre du jeu, familles, programme en tête, couleurs du blind test', /Blind test/.test(tv1.h) && /Programme/.test(tv1.fams[0]) && tv1.fams.some(f => /Fêtes et réveillon/.test(f)) && tv1.zone === 'blind', JSON.stringify(tv1));
check('une tuile a le focus dès l\'ouverture', !!tv1.focus || tv1.focus === '', JSON.stringify(tv1.focus));
await tv.screenshot({ path: '/tmp/themes-tv.png' });
// flèches
const f0 = await tv.evaluate(() => document.activeElement.dataset.t);
await tv.keyboard.press('ArrowRight'); await tv.waitForTimeout(150);
const f1 = await tv.evaluate(() => document.activeElement.dataset.t);
await tv.keyboard.press('ArrowDown'); await tv.waitForTimeout(150);
const f2 = await tv.evaluate(() => document.activeElement.dataset.t);
await tv.keyboard.press('ArrowLeft'); await tv.keyboard.press('ArrowUp'); await tv.waitForTimeout(150);
check('flèches : le focus se déplace', f1 !== f0 && f2 !== f1, JSON.stringify([f0, f1, f2]));
// Échap : annulation
await tv.keyboard.press('Escape'); await tv.waitForTimeout(600);
check('Retour/Échap : la TV revient à l\'accueil', !(await vis()));
// choix au clavier d'un thème précis : Goldman
await rc('#sess-tv-blind'); await tv.waitForTimeout(500);
for (let k = 0; k < 20; k++) { const t = await tv.evaluate(() => document.activeElement.dataset.t); if (t === 'Spécial Jean-Jacques Goldman') break; await tv.keyboard.press('ArrowDown'); await tv.waitForTimeout(80); }
let ft = await tv.evaluate(() => document.activeElement.dataset.t);
if (ft !== 'Spécial Jean-Jacques Goldman') await tv.focus('#themes .th-tile[data-t="Spécial Jean-Jacques Goldman"]');
await tv.evaluate(() => window.__sons = []);
await tv.keyboard.press('Enter'); await tv.waitForTimeout(900);
const d = await rm.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).sessions.blind);
check('OK : la session démarre sur la télécommande', d && d.active && d.name === 'Spécial Jean-Jacques Goldman', JSON.stringify(d && { a: d.active, n: d.name }));
const an = await tv.evaluate(() => ({ jingle: window.__sons.includes('jingle'), txt: document.getElementById('jingle').textContent, themes: !document.getElementById('themes').classList.contains('hidden') }));
check('TV : tuiles fermées, annonce du thème avec le jingle', an.jingle && /Goldman/.test(an.txt) && !an.themes, JSON.stringify(an));
check('télécommande : tuile « en cours »', await rm.$eval('#sess-tiles-blind .ts-tile[data-t="Spécial Jean-Jacques Goldman"]', e => /en cours/.test(e.textContent)));
// 🎲 depuis la TV (clic)
await tv.waitForTimeout(3000);
await rc('#sess-tv-blind'); await tv.waitForTimeout(500);
await tv.click('#themes .th-rnd'); await tv.waitForTimeout(900);
const d2 = await rm.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).sessions.blind);
check('🎲 sur la TV : un thème pas encore joué démarre', d2 && d2.active && d2.name !== 'Spécial Jean-Jacques Goldman' && !!d2.name, d2 && d2.name);
// le choix sur la télécommande se voit sur la TV
await tv.waitForTimeout(3000);
await rc('#sess-tv-blind'); await tv.waitForTimeout(400);
await rc('#sess-tiles-blind details:not([data-fam=prog]) .ts-tile[data-t="Tubes français des années 80"]'); await tv.waitForTimeout(500);
check('tuile choisie sur la télécommande : marquée sur la TV', await tv.evaluate(() => [...document.querySelectorAll('#themes .th-tile.sel')].some(e => e.dataset.t === 'Tubes français des années 80')));
check('aucune erreur JS', !logs.length, logs.join(' | '));
console.log(fails.length ? 'ÉCHECS : ' + fails.length : 'TOUT OK');
await b.close(); process.exit(fails.length ? 1 : 0);

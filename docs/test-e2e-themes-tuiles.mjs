// Test session 61 : choix du thème en tuiles (familles, recherche, filtre « pas encore joués », 🎲, ⭐ programme, avancement, aperçu).
// Prérequis : voir test-e2e-session9.mjs (serveur PeerJS local + http.server 8080 : lancer par node docs/test-tout.mjs themes-tuiles).
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
const logs = [], fails = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + extra); if (!ok) fails.push(n); };
const mk = async (vp, mobile, dsf) => { const c = await b.newContext({ viewport: vp, isMobile: mobile, deviceScaleFactor: dsf || 1 }); await c.addInitScript(peerCfg); const p = await c.newPage(); p.on('pageerror', e => logs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await mk({ width: 1280, height: 720 }); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const rm = await mk({ width: 400, height: 860 }, true, 2); await rm.goto('http://localhost:8080/remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const rc = async sel => { await rm.$eval(sel, e => e.click()); await rm.waitForTimeout(250); };
await rc('nav [data-tab=blind]');
for (const t of ['t01', 't11', 't27', 't08']) { await rc('[data-bulk=blind]'); await rm.selectOption('#bulk-theme', t); await rc('#dlg-bulk button[value=ok]'); }
await rm.evaluate(() => document.querySelector('#tab-blind [data-mode=anim]').click()); await rm.waitForTimeout(300);
const fams = () => rm.$$eval('#sess-tiles-blind details', l => l.map(d => d.querySelector('summary').textContent.trim() + (d.open ? ' [ouvert]' : '')));
let f = await fams();
check('familles des listes fournies', f.some(x => /Français : années 60 à 80/.test(x)) && f.some(x => /Fêtes et réveillon/.test(x)) && f.some(x => /Spécial artistes français/.test(x)) && f.some(x => /Films, TV, scène/.test(x)), JSON.stringify(f));
check('le tri suit la famille la plus précise (Goldman dans « Spécial artistes français »)', await rm.$eval('#sess-tiles-blind', e => { const d = [...e.querySelectorAll('details')].find(x => /Spécial artistes français/.test(x.textContent)); return !!d && /Goldman/.test(d.textContent); }));
check('tuiles : nombre de chansons et « neuf »', await rm.$eval('.ts-tile[data-t="Noël et réveillon"]', e => /\d+ chansons/.test(e.textContent) && /neuf/.test(e.textContent)));
// recherche
await rm.fill('#sess-q-blind', 'noel'); await rm.waitForTimeout(200);
let tiles = await rm.$$eval('#sess-tiles-blind .ts-tile', l => l.map(e => e.dataset.t));
check('recherche « noel » (sans accent)', tiles.length === 1 && tiles[0] === 'Noël et réveillon', JSON.stringify(tiles));
await rm.fill('#sess-q-blind', ''); await rm.$eval('#sess-q-blind', e => e.dispatchEvent(new Event('input')));
// toucher une tuile = choisir le thème
await rm.$eval('details:has(.ts-tile[data-t="Noël et réveillon"])', d => d.open = true);
await rc('.ts-tile[data-t="Noël et réveillon"]');
check('tuile touchée : thème choisi', await rm.inputValue('#sess-sel-blind') === 'Noël et réveillon' && /Noël et réveillon/.test(await rm.textContent('#sess-choix-blind')));
// programme : ⭐ sur Goldman puis Écran (dessins animés), Goldman remonté en 1er
await rm.$$eval('#sess-tiles-blind details', l => l.forEach(d => d.open = true));
await rc('[data-star][data-t="Dessins animés, films et génériques"]'); await rc('[data-star][data-t="Spécial Jean-Jacques Goldman"]');
let prog = await rm.$$eval('#sess-tiles-blind details[data-fam=prog] .ts-tile', l => l.map(e => e.dataset.t));
check('programme de la soirée en tête, dans l\'ordre', /Programme/.test((await fams())[0]) && JSON.stringify(prog) === JSON.stringify(['Dessins animés, films et génériques', 'Spécial Jean-Jacques Goldman']), JSON.stringify(prog));
await rc('details[data-fam=prog] [data-up][data-t="Spécial Jean-Jacques Goldman"]');
prog = await rm.$$eval('#sess-tiles-blind details[data-fam=prog] .ts-tile', l => l.map(e => e.innerText.replace(/\s+/g, ' ')));
check('↑ change l\'ordre (numéros 1, 2)', /^1 .*Goldman/.test(prog[0]) && /^2 .*Dessins/.test(prog[1]), JSON.stringify(prog));
// aperçu
await rc('details[data-fam=prog] [data-peek][data-t="Spécial Jean-Jacques Goldman"]');
check('aperçu : quelques artistes', /Goldman/.test(await rm.$eval('details[data-fam=prog] .ts-peek', e => e.textContent).catch(() => '')));
await rm.$eval('#sess-blind', e => e.scrollIntoView()); await rm.screenshot({ path: '/tmp/themes-tuiles.png' });
// session sur Goldman : en cours, avancement après 1 extrait, date ; fin de session → thème suivant du programme proposé
await rc('details[data-fam=prog] .ts-tile[data-t="Spécial Jean-Jacques Goldman"]');
await rc('#sess-go-blind'); await tv.waitForTimeout(3600);
check('tuile « en cours »', await rm.$eval('details[data-fam=prog] .ts-tile[data-t="Spécial Jean-Jacques Goldman"]', e => /en cours/.test(e.textContent)));
await rc('#b-next'); await rm.waitForTimeout(400); await rc('#b-reveal');
const tg = await rm.$eval('details[data-fam=prog] .ts-tile[data-t="Spécial Jean-Jacques Goldman"]', e => e.innerText.replace(/\s+/g, ' '));
check('avancement : 1 jouée', /1\/\d+ jouées/.test(tg), tg);
await rm.$eval('#sess-end-blind', e => e.click()); await rm.waitForTimeout(500);
check('fin de session : thème suivant du programme proposé', await rm.inputValue('#sess-sel-blind') === 'Dessins animés, films et génériques' && /Thème suivant du programme/.test(await rm.textContent('#global-alert')), await rm.textContent('#global-alert'));
check('tuile Goldman : « joué le … »', await rm.$eval('details[data-fam=prog] .ts-tile[data-t="Spécial Jean-Jacques Goldman"]', e => /joué le/.test(e.textContent)));
// filtre « pas encore joués » et 🎲
await rm.$eval('#sess-neuf-blind', e => e.click()); await rm.waitForTimeout(200);
tiles = await rm.$$eval('#sess-tiles-blind .ts-tile', l => l.map(e => e.dataset.t));
check('filtre « pas encore joués » : Goldman masqué', !tiles.includes('Spécial Jean-Jacques Goldman') && tiles.includes('Noël et réveillon'), JSON.stringify(tiles));
await rm.$eval('#sess-neuf-blind', e => e.click());
for (let k = 0; k < 5; k++) { await rc('#sess-rnd-blind'); const v = await rm.inputValue('#sess-sel-blind'); if (v === 'Spécial Jean-Jacques Goldman') { check('🎲 ne tire jamais un thème déjà joué', false); break; } }
check('🎲 choisit un thème', ['Tubes français des années 80', 'Noël et réveillon', 'Dessins animés, films et génériques'].includes(await rm.inputValue('#sess-sel-blind')), await rm.inputValue('#sess-sel-blind'));
// « Je joue aussi » : pas d'aperçu
await rm.$eval('#b-hostplay', e => e.click()); await rm.waitForTimeout(200);
check('« Je joue aussi » : pas de bouton d\'aperçu', !(await rm.$('#sess-tiles-blind [data-peek]')));
await rm.$eval('#b-hostplay', e => e.click());
// rechargement : programme gardé
await rm.reload(); await rm.waitForSelector('#dot.on', { timeout: 15000 }); await rc('nav [data-tab=blind]');
prog = await rm.$$eval('#sess-tiles-blind details[data-fam=prog] .ts-tile', l => l.map(e => e.dataset.t));
check('programme gardé après rechargement', prog.length === 2 && prog[0] === 'Spécial Jean-Jacques Goldman', JSON.stringify(prog));
check('aucune erreur JS', !logs.length, logs.join(' | '));
console.log(fails.length ? 'ÉCHECS : ' + fails.length : 'TOUT OK');
await b.close(); process.exit(fails.length ? 1 : 0);

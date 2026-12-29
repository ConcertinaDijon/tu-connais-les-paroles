// Test session 80 : bouton de lancement et de fin de partie, avec nom et date. Prérequis : voir test-e2e-media.mjs (ou node docs/test-tout.mjs partie).
// CAPTURES=dossier : garde des captures d'écran. CHROME=chemin : autre navigateur.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const logs = [], fails = [], D = process.env.CAPTURES;
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + (ok ? '' : extra)); if (!ok) fails.push(n); };
const page = async (w, h, mobile) => { const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!mobile, deviceScaleFactor: 2, acceptDownloads: true });
  await c.addInitScript(() => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false })));
  await c.route(/^https:/, r => r.abort()); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => logs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await page(1280, 720); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code'), anim = await page(360, 740, true); await anim.goto('http://localhost:8080/remote.html?room=' + code);
// Avant : des scores sans partie lancée (soirée d'essai), une session en cours
await anim.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')) || {}, j = (id, s) => ({ id, pseudo: id, avatar: 'robot', score: s, k20: true, sc: { blind: s, lyrics: 0, karaoke: 0 }, st: { b1: 1 } });
  d.players = { Ancien: j('Ancien', 7), Autre: j('Autre', 3) }; d.teams = [{ name: 'Rouges', score: 4 }]; d.karaoke = []; d.lyrics = []; d.blind = [{ id: 'x', yt: 'aaaaaaaaaaa', title: 'Alouette', artist: '', start: 0 }];
  d.joues = { at: new Date('2026-12-28T21:00:00').getTime(), blind: ['x'] }; d.sessions = { blind: { name: '', base: {}, active: true } }; localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await anim.reload(); await anim.waitForSelector('#dot.on', { timeout: 15000 });
const pause = ms => anim.waitForTimeout(ms), D1 = () => anim.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
const cap = async (p, n) => { if (D) { await p.bringToFront(); await p.screenshot({ path: `${D}/${n}.png` }); } };
const large = async n => check(n + ' : rien ne déborde en largeur', await anim.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
const joueur = await page(360, 740, true); await joueur.goto('http://localhost:8080/player.html?room=' + code); await joueur.fill('#pseudo', 'LiLoo'); await joueur.$$eval('.av-btn', l => l[3].click()); await joueur.click('#join-btn'); await joueur.waitForSelector('#s-game:not(.hidden)', { timeout: 12000 });

check('bouton visible en haut, invite à lancer', (await anim.textContent('#btn-partie')).includes('▶ Partie')); await large('téléphone 360 px');
check('bouton lisible en entier', await anim.$eval('#btn-partie', e => e.scrollWidth <= e.clientWidth));
await cap(anim, 'partie-bouton'); await anim.click('#btn-partie');
const auj = await anim.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
check('date du jour déjà remplie', await anim.inputValue('#partie-date') === auj.split('-').reverse().join('/'));
check('prévenu : les scores actuels sont gardés', /Parties précédentes/.test(await anim.textContent('#partie-garde')));
await anim.fill('#partie-nom', 'Réveillon chez Zorglub'); await anim.fill('#partie-date', '31/02/2026'); await anim.click('#partie-ok'); check('date impossible refusée', await anim.isVisible('#partie-err') && !(await D1()).partie);
await anim.fill('#partie-date', ''); await anim.locator('#partie-date').pressSequentially('31122026'); check('barres ajoutées toutes seules', await anim.inputValue('#partie-date') === '31/12/2026', await anim.inputValue('#partie-date')); await cap(anim, 'partie-lancer');
await anim.click('#partie-ok'); await pause(700); let d = await D1();
check('partie enregistrée', d.partie.nom === 'Réveillon chez Zorglub' && d.partie.date === '2026-12-31' && !d.partie.fin, JSON.stringify(d.partie));
check('scores à zéro, joueurs et équipes', Object.values(d.players).every(p => !p.score && !p.st) && !d.teams[0].score);
check('session en cours fermée', !d.sessions.blind.active);
check('soirée d\'essai gardée', d.parties.length === 1 && d.parties[0].vue.date === '2026-12-28' && d.parties[0].vue.rows[0].score === 7, JSON.stringify(d.parties));
check('TV : nom et date', await tv.textContent('#tc-title') === '🎉 Réveillon chez Zorglub' && await tv.textContent('#tc-sub') === '31/12/2026', await tv.textContent('#tc-sub'));
check('TV : jingle au nom de la partie', (await tv.textContent('#jingle')).includes('Réveillon chez Zorglub'));
check('téléphone du joueur prévenu', (await joueur.textContent('#idle-txt')).includes('Réveillon chez Zorglub'), await joueur.textContent('#idle-txt'));
await pause(7500); await cap(tv, 'partie-tv'); await cap(joueur, 'partie-joueur');
await anim.reload(); await anim.waitForSelector('#dot.on', { timeout: 15000 }); await pause(300); check('« 🏁 Fin » lisible en haut', await anim.$eval('#btn-partie', e => e.innerText.trim() === '🏁 Fin' && e.scrollWidth <= e.clientWidth));
check('page rechargée : toujours en cours', (await anim.getAttribute('#btn-partie', 'title')).startsWith('Partie en cours'));

// Corriger le nom pendant la partie
await anim.click('#btn-partie'); check('pas de remise à zéro proposée en cours de partie', !(await anim.isVisible('#partie-zero')));
await anim.fill('#partie-nom', 'Réveillon 2026'); await cap(anim, 'partie-encours'); await anim.click('#partie-ok'); await pause(400);
check('nom corrigé sur la TV, même partie', await tv.textContent('#tc-title') === '🎉 Réveillon 2026' && (await D1()).partie.debut === d.partie.debut);
await anim.click('nav [data-tab=scores]'); await anim.click('#p-qr'); await pause(400); check('salon : nom de la partie', await tv.textContent('#lobby h1.logo') === '🎉 Réveillon 2026');
await anim.evaluate(() => document.querySelector('#players [data-v="1"]').click()); await pause(200); await large('onglet Scores');

// Fin
await anim.click('#partie-go'); await pause(900); d = await D1();
check('partie terminée et archivée', d.partie.fin > 0 && d.parties.length === 2 && d.parties[0].vue.nom === 'Réveillon 2026' && d.parties[0].vue.date === '2026-12-31');
check('TV : écran de fin avec nom et date', /Réveillon 2026 · 31\/12\/2026/.test(await tv.textContent('#fin .fsub')), await tv.textContent('#fin')); await cap(tv, 'partie-fin');
await joueur.waitForFunction(() => /^data:image/.test(document.getElementById('sv-img').src), null, { timeout: 8000 }); check('souvenir sur le téléphone du joueur', true);
await anim.$eval('#parties-box', e => { e.open = true; e.scrollIntoView({ block: 'end' }); }); await cap(anim, 'partie-precedentes'); await large('parties précédentes');
const [dl] = await Promise.all([anim.waitForEvent('download'), anim.click('#parties .partie-l:last-child [data-pa-t=image]')]); if (D) await dl.saveAs(D + '/partie-souvenir.jpg'); check('souvenir d\'une ancienne partie', /jpg$/.test(dl.suggestedFilename()));
// Terminée par erreur
await anim.click('#btn-partie'); await anim.click('#partie-reprendre'); await pause(400); d = await D1();
check('reprise : en cours, scores gardés, archive retirée', !d.partie.fin && d.parties.length === 1 && Object.values(d.players).some(p => p.score === 1));
await anim.click('#partie-go'); await pause(300);
// Nouvelle partie sans nom et sans remise à zéro
await anim.click('#partie-go'); await anim.uncheck('#partie-zero'); await anim.click('#partie-ok'); await pause(500); d = await D1();
check('sans remise à zéro : scores gardés ; sans nom : titre habituel', Object.values(d.players).some(p => p.score === 1) && d.parties.length === 2 && d.partie.date === auj && !/🎉/.test(await tv.textContent('#tc-title')), await tv.textContent('#tc-title'));
check('aucune erreur JavaScript', !logs.length, logs.join(' | '));
await b.close(); console.log(fails.length ? 'ECHECS : ' + fails.join(' ; ') : 'Tout est bon'); process.exit(fails.length ? 1 : 0);

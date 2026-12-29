// Test session 8 : décalage individuel (karaoké), effets bonne/mauvaise réponse, image fixe en TCLP, règles de propositions, synchro des téléphones.
// Prérequis : voir test-e2e-media.mjs (peer-local.mjs + http.server 8080).
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
const logs = [], fails = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + extra); if (!ok) fails.push(n); };
const mk = async (vp, mobile) => { const c = await b.newContext({ viewport: vp, isMobile: mobile }); await c.addInitScript(peerCfg); const p = await c.newPage();
  p.on('pageerror', e => logs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await mk({ width: 1280, height: 720 }); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const rm = await mk({ width: 400, height: 860 }, true); await rm.goto('http://localhost:8080/remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const rc = async sel => { await rm.$eval(sel, e => e.click()); await rm.waitForTimeout(250); };
const join = async (name, av) => { const p = await mk({ width: 390, height: 844 }, true); await p.goto('http://localhost:8080/player.html?room=' + code);
  await p.fill('#pseudo', name); await p.$eval('.av-btn[data-id=' + av + ']', e => e.click()); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 10000 }); return p; };
const p1 = await join('Anna', 'mj'), p2 = await join('Bob', 'napoleon');
// démo : chargement des deux comptines pour le karaoké
await rm.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1') || '{}'); });
await rc('nav [data-tab=karaoke]');
await rc('[data-add=karaoke]'); await rm.fill('#dlg-form [name=yt]', 'https://youtu.be/abcdefghijk'); await rm.fill('#dlg-form [name=title]', 'Chanson A'); await rm.fill('#dlg-form [name=singer]', 'Anna');
await rm.fill('#dlg-form [name=lrc]', '[00:01.00]Une ligne\n[00:05.00]Deux lignes'); await rc('#dlg-ok');
await rc('[data-add=karaoke]'); await rm.fill('#dlg-form [name=yt]', 'https://youtu.be/bbbbbbbbbbb'); await rm.fill('#dlg-form [name=title]', 'Chanson B'); await rm.fill('#dlg-form [name=lrc]', '[00:01.00]Autre\n[00:05.00]Encore'); await rc('#dlg-ok');
await rc('#list-karaoke [data-play="0"]'); await rm.waitForTimeout(500);
// 1. décalage individuel
await rc('[data-koff="0.25"]'); await rc('[data-koff="0.25"]');
let offs = await rm.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).karaoke.map(s => s.offset || 0));
check('décalage gardé pour la chanson A seulement', offs[0] === 0.5 && offs[1] === 0, JSON.stringify(offs));
await rc('#list-karaoke [data-play="1"]'); await rm.waitForTimeout(300);
check('chanson B repart à 0', (await rm.textContent('#k-offset')).trim() === '0 s', await rm.textContent('#k-offset'));
await rc('#list-karaoke [data-play="0"]'); await rm.waitForTimeout(300);
check('chanson A garde +0,5 s', (await rm.textContent('#k-offset')).includes('0,5'));
// 2. propositions en karaoké : Anna chante → refus ; Bob → accepté
await p1.click('nav [data-tab=kara]'); await p2.click('nav [data-tab=kara]'); await p1.waitForTimeout(500);
check('Anna (chanteuse) ne peut pas proposer', await p1.$eval('#sg-send', e => e.disabled) && /chanter/.test(await p1.textContent('#sg-closed')));
check('Bob peut proposer', !(await p2.$eval('#sg-send', e => e.disabled)));
await p2.fill('#sg-title', 'Proposée par Bob'); await p2.click('#sg-send'); await p2.waitForFunction(() => /Ajoutée/.test(document.getElementById('sg-status').textContent), null, { timeout: 5000 });
check('proposition de Bob ajoutée', true);
// 3. blind test en cours : propositions refusées, puis permises après révélation
await rc('nav [data-tab=blind]'); await rc('[data-add=blind]'); await rm.fill('#dlg-form [name=yt]', 'https://youtu.be/ccccccccccc'); await rm.fill('#dlg-form [name=title]', 'Thriller'); await rm.fill('#dlg-form [name=artist]', 'Michael Jackson'); await rc('#dlg-ok');
await rc('#list-blind [data-play="0"]'); await p2.waitForSelector('#blind-box:not(.hidden)'); await p2.waitForTimeout(400);
check('téléphone synchronisé : onglet Jeu + phase affichée', await p2.isVisible('#tab-jeu') && /Blind test/.test(await p2.textContent('#phase')));
await p2.click('nav [data-tab=kara]'); await p2.waitForTimeout(300);
check('proposition refusée pendant le blind test', await p2.$eval('#sg-send', e => e.disabled) && /Blind test en cours/.test(await p2.textContent('#sg-closed')));
check('dictée : micro principal, saisie repliée', !(await p2.$eval('#a-manual', e => e.open)));
await rc('#b-reveal'); await p2.waitForTimeout(500);
check('proposition possible après la révélation', !(await p2.$eval('#sg-send', e => e.disabled)));
// 4. effets bonne / mauvaise réponse sur la TV
await rc('#cue-good'); await tv.waitForTimeout(300);
check('lumière verte', (await tv.getAttribute('#cue', 'class')) === 'good');
await rc('#cue-bad'); await tv.waitForTimeout(300);
check('lumière rouge', (await tv.getAttribute('#cue', 'class')) === 'bad');
await tv.screenshot({ path: '/tmp/s8-cue-bad.png' });
// 5. TCLP : image fixe, vidéo masquée, téléphone synchronisé
await rc('nav [data-tab=lyrics]'); await rc('[data-add=lyrics]'); await rm.fill('#dlg-form [name=yt]', 'https://youtu.be/ddddddddddd'); await rm.fill('#dlg-form [name=title]', 'Comptine');
await rm.fill('#dlg-form [name=lrc]', '[00:01.00]Une\n[00:03.00]Deux trois quatre\n[00:06.00]Cinq six sept'); await rc('#dlg-ok');
await rc('#list-lyrics li:last-child [data-play]'); await tv.waitForTimeout(800);
const st = await tv.evaluate(() => ({ src: document.getElementById('still').getAttribute('src'), hidden: document.getElementById('still').classList.contains('hidden'), pw: document.getElementById('player-wrap').className }));
check('image fixe + lecteur masqué en TCLP', /ytimg\.com\/vi\/ddddddddddd\//.test(st.src || '') && /off/.test(st.pw), JSON.stringify(st));
await p1.waitForTimeout(400);
check('téléphone suit la phase TCLP', /paroles/.test(await p1.textContent('#phase')) && await p1.isVisible('#tab-jeu'));
await p2.click('nav [data-tab=kara]'); await p2.waitForTimeout(300);
check('proposition refusée pendant une manche TCLP', await p2.$eval('#sg-send', e => e.disabled));
await rc('#l-showvid'); await tv.waitForTimeout(500);
check('« Montrer vidéo » réaffiche la vidéo', !/off/.test(await tv.getAttribute('#player-wrap', 'class')) && await tv.$eval('#still', e => e.classList.contains('hidden')));
console.log(logs.length ? logs.join('\n') : 'aucune erreur JS');
await b.close(); process.exit(fails.length ? 1 : 0);

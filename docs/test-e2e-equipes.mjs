// Test session 81 : équipes créées sur les téléphones, solo ou équipe pour chaque jeu, avatars en volets. Prérequis : voir test-e2e-media.mjs (ou node docs/test-tout.mjs equipes).
// CAPTURES=dossier : garde des captures d'écran. CHROME=chemin : autre navigateur.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
// Dictée simulée : window.__dit(texte) = ce que le navigateur aurait entendu
const dictee = () => { window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__dit = t => { this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }); }; } stop() { setTimeout(() => this.onend && this.onend(), 10); } }; };
const logs = [], fails = [], D = process.env.CAPTURES;
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + (ok ? '' : extra)); if (!ok) fails.push(n); };
const page = async (w, h, mobile) => { const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!mobile, deviceScaleFactor: 2, acceptDownloads: true }); await c.addInitScript(peerCfg); await c.addInitScript(dictee);
  await c.route(/^https:\/\/(www\.youtube|www\.googleapis|lrclib|i\.ytimg)/, r => { const u = r.request().url();
    if (/v3\/search/.test(u)) return r.fulfill({ json: { items: [{ id: { videoId: 'clipclip001' } }, { id: { videoId: 'offioffi001' } }, { id: { videoId: 'autreautre1' } }] } });
    if (/v3\/videos/.test(u)) { const v = (id, title, ch) => ({ id, snippet: { title, channelTitle: ch }, contentDetails: { duration: 'PT3M20S' }, status: { embeddable: true } }); return r.fulfill({ json: { items: [v('clipclip001', 'Zorglub (clip officiel)', 'Zaza'), v('autreautre1', 'Zorglub', 'Fan de Zaza'), v('offioffi001', 'Zorglub', 'Zaza - Topic')] } }); }
    return r.abort(); });
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => logs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await page(1280, 720); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code'), anim = await page(400, 860, true); await anim.goto('http://localhost:8080/remote.html?room=' + code);
await anim.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')) || {}; d.teams = [];
  d.blind = [['Alouette', 'Zorg'], ['Frère Jacques', 'Mirliton'], ['Au clair de la lune', 'Pierrot']].map(([title, artist], i) => ({ id: 'bl' + i, yt: 'aaaaaaaaaa' + i, title, artist, start: 0 }));
  d.karaoke = [{ id: 'k0', yt: 'ccccccccccc', title: 'Zorglub', artist: '' }]; d.lyrics = JSON.parse(JSON.stringify(TCLP_DEMO.lyrics)); localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await anim.reload(); await anim.waitForSelector('#dot.on', { timeout: 15000 });
const pause = ms => anim.waitForTimeout(ms), T = async s => { await anim.$eval(s, e => e.click()); await pause(250); };
const D1 = () => anim.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
const etat = async () => { const d = await D1(), o = {}; for (const p of Object.values(d.players)) o[p.pseudo] = p.score || 0; for (const t of d.teams) o['@' + t.name] = t.score || 0; return o; };
const cap = async (p, n) => { if (D) { await p.bringToFront(); await p.waitForTimeout(150); await p.screenshot({ path: `${D}/${n}.png` }); } };
const P = {};
for (const [n, av] of [['Anna', 'mj'], ['Bob', 'elvis'], ['Cleo', 'piaf'], ['Dan', 'johnny']]) { const p = P[n] = await page(360, 740, true); await p.goto('http://localhost:8080/player.html?room=' + code); await p.fill('#pseudo', n);
  if (n === 'Anna') {
    check('avatars : un volet par thème, un seul ouvert', (await p.$$('.av-cat')).length === 6 && (await p.$$('.av-cat[open]')).length === 1); await cap(p, 'eq-avatars');
    await p.click('.av-cat:last-child summary'); check('volet déplié puis replié', await p.isVisible('.av-cat:last-child .av-btn')); await p.click('.av-cat:last-child summary'); check('… replié', !(await p.isVisible('.av-cat:last-child .av-btn'))); }
  await p.click(`.av-btn[data-id=${av}]`); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 }); }
await pause(500);

/* --- Créer, rejoindre, rester solo --- */
check('équipe proposée à l\'arrivée', await P.Anna.isVisible('#eq-nom') && /Solo ou en équipe/.test(await P.Anna.textContent('#eq-moi')));
await P.Anna.fill('#eq-nom', 'Les Rouges'); await P.Anna.click('#eq-creer'); await pause(600);
check('équipe créée, volet refermé', /Les Rouges/.test(await P.Anna.textContent('#eq-moi')) && !(await P.Anna.isVisible('#eq-choix')));
await cap(P.Bob, 'eq-rejoindre'); await P.Bob.click('[data-eqid]'); await P.Cleo.fill('#eq-nom', 'Les Bleus'); await P.Cleo.click('#eq-creer'); await P.Dan.click('#eq-solo'); await pause(500);
let d = await D1(); const qui = n => Object.values(d.players).find(p => p.pseudo === n), eq = n => d.teams.find(t => t.id === qui(n).eq);
check('Bob chez les Rouges, Cleo chez les Bleus, Dan en solo', eq('Bob').name === 'Les Rouges' && eq('Cleo').name === 'Les Bleus' && !qui('Dan').eq && d.teams[0].coul !== d.teams[1].coul);
check('Dan : bouton discret', !(await P.Dan.isVisible('#eq-choix')) && await P.Dan.isVisible('[data-eqo]'));

/* --- Blind test : session, une réponse d'équipe à deux --- */
await T('nav [data-tab=blind]'); await T('#sess-go-blind'); await pause(400);
check('nouvelle session : on demande solo ou équipe', /tu joues comment/.test(await P.Bob.textContent('#eq-moi'))); check('sur une ligne : équipe, solo ou équipe, ✎', await P.Bob.evaluate(() => { const y = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; }; return Math.abs(y('#eq-moi .eq-nom') - y('#eq-moi [data-eqo]')) < 6; })); await cap(P.Bob, 'eq-session');
await T('#b-play'); await pause(500);
const ecrit = async (n, t, a) => { const p = P[n]; await p.$eval('#a-manual', e => { e.open = true; }); await p.fill('#a-title', t); await p.fill('#a-artist', a); await p.click('#a-send'); await pause(450); };
d = await D1(); const T0 = [d.blind[d.cur.blind].title, d.blind[d.cur.blind].artist]; let av = await etat();
await ecrit('Anna', T0[0], ''); check('Bob voit que son équipe a le titre, et peut chercher l\'artiste', /🎵 titre/.test(await P.Bob.textContent('#eq-status')) && await P.Bob.isVisible('#blind-form')); await cap(P.Bob, 'eq-blind');
await ecrit('Dan', T0[0], ''); await ecrit('Bob', '', T0[1]); let ap = await etat(); const de = n => Math.round(((ap[n] || 0) - (av[n] || 0)) * 10) / 10;
check('Rouges : titre + artiste + bonus du 1er = 5 pour Anna et Bob, une fois pour l\'équipe ; Dan 1 + 2', de('Anna') === 5 && de('Bob') === 5 && de('@Les Rouges') === 5 && de('Dan') === 3 && de('Cleo') === 0, JSON.stringify(ap));
check('TV : une seule bulle pour l\'équipe', (await tv.$$('#found .fd')).length === 2 && /Les Rouges/.test(await tv.textContent('#found'))); await cap(tv, 'eq-tv-blind');
await T(`#b-answers [data-pid="${qui('Bob').id}"][data-k=a]`); ap = await etat(); check('correction de l\'animateur : tout suit', de('Anna') === 4 && de('Bob') === 4 && de('@Les Rouges') === 4); await T(`#b-answers [data-pid="${qui('Bob').id}"][data-k=a]`);
await P.Bob.click('[data-eqm=blind][data-v=""]'); await pause(400); ap = await etat(); check('Bob passe en solo pendant l\'extrait : rien ne change pour celui-ci', de('Bob') === 5 && /prochain extrait/.test(await P.Bob.textContent('#eq-status')));
await T('#b-reveal'); await pause(300); check('téléphone d\'Anna : résultat de l\'équipe', /Résultat de ton équipe/.test(await P.Anna.textContent('#blind-closed')));
await T('#b-next'); await pause(500); d = await D1(); const T1 = [d.blind[d.cur.blind].title, d.blind[d.cur.blind].artist]; av = await etat();
await ecrit('Bob', T1[0], T1[1]); ap = await etat(); check('extrait suivant : Bob marque seul', de('Bob') === 5 && de('Anna') === 0 && de('@Les Rouges') === 0, JSON.stringify([av, ap])); await T('#b-reveal');
check('Bob reste en équipe au TCLP', (await D1().then(x => Object.values(x.players).find(p => p.pseudo === 'Bob').em)).lyrics !== false);

/* --- TCLP : chacun pour soi, une réponse par équipe --- */
await T('nav [data-tab=lyrics]'); await T('[data-lm=tous]'); await T('#list-lyrics [data-play="0"]'); await T('#l-start'); await pause(500);
let rep = await anim.$eval('#l-truth b', e => e.textContent.replace(' / ', ' ')); av = await etat();
await P.Anna.fill('#lc-text', 'faux'); await P.Anna.click('#lc-send'); await pause(400); check('Bob voit la réponse d\'Anna, Cleo non', /faux/.test(await P.Bob.textContent('#lc-equipe')) && !/faux/.test(await P.Cleo.textContent('#lc-equipe')));
await P.Bob.fill('#lc-text', rep); await P.Bob.click('#lc-send'); await P.Dan.fill('#lc-text', rep); await P.Dan.click('#lc-send'); await pause(500);
check('TV : 2 réponses sur 3 (Rouges, Bleus, Dan)', /2 réponses sur 3/.test(await tv.textContent('#multi')), await tv.textContent('#multi'));
await T('#l-check'); await pause(500); ap = await etat(); const n = de('Dan');
check('dernière réponse de l\'équipe : points pour Anna et Bob, une fois pour l\'équipe', n > 0 && de('Anna') === n && de('Bob') === n && de('@Les Rouges') === n && de('Cleo') === 0, JSON.stringify([av, ap]));
check('Anna : bravo', /Bravo/.test(await P.Anna.textContent('#lc-res'))); await cap(tv, 'eq-tv-tous');
await T(`[data-rep="${qui('Bob').id}"]`); ap = await etat(); check('jugée fausse : tout est repris', de('Anna') === 0 && de('Bob') === 0 && de('@Les Rouges') === 0); await T(`[data-rep="${qui('Bob').id}"]`);

/* --- TCLP : une équipe appelée --- */
await T('[data-lm=equipe]'); await T('[data-lteq]'); await T('#list-lyrics [data-play="0"]'); await T('#l-start'); await pause(500); await anim.$eval('.lm-choix', e => e.scrollIntoView()); await cap(anim, 'eq-anim-tclp');
check('les Rouges répondent, nommés sur la TV', await P.Bob.isVisible('#lc-text') && !(await P.Cleo.isVisible('#lc-text')) && /Les Rouges/.test(await tv.textContent('#cand')));
await P.Bob.click('[data-eqm=lyrics][data-v=""]'); await pause(400); check('Bob passe en solo : il ne répond plus avec eux', !(await P.Bob.isVisible('#lc-text'))); await P.Bob.click('[data-eqm=lyrics][data-v="1"]'); await pause(400);
rep = await anim.$eval('#l-truth b', e => e.textContent.replace(' / ', ' ')); av = await etat(); await P.Anna.fill('#lc-text', rep); await P.Anna.click('#lc-send'); await pause(500); await T('#l-check');
await anim.waitForFunction(() => !document.getElementById('l-award').classList.contains('hidden'), null, { timeout: 15000 }); ap = await etat(); check('points à chaque membre et à l\'équipe', de('Anna') > 0 && de('Bob') === de('Anna') && de('@Les Rouges') === de('Anna'));
await T('#l-award-undo'); ap = await etat(); check('annulable', !de('Anna') && !de('@Les Rouges'));

/* --- Quiz : la première réponse vaut pour l'équipe --- */
await T('#list-lyrics [data-play="0"]'); await T('#l-start'); await T('#q-go'); await pause(500); av = await etat();
if (await P.Anna.isVisible('#quiz-box')) {
  const bon = await anim.evaluate(() => JSON.parse(localStorage.getItem('tclp-session-v1') || '{}').Q); const k = bon ? bon.answer : 0;
  await P.Anna.$$eval('#qz-choices button', (l, i) => l[i].click(), k); await pause(400); check('Bob : Anna a répondu pour l\'équipe', /Anna a répondu/.test(await P.Bob.textContent('#qz-status')), await P.Bob.textContent('#qz-status'));
  await P.Cleo.$$eval('#qz-choices button', (l, i) => l[i].click(), (k + 1) % 4); await P.Dan.$$eval('#qz-choices button', (l, i) => l[i].click(), k); await pause(500); ap = await etat();
  if (bon) check('quiz clos dès que tous ont répondu : même gain, bonus compris, pour toute l\'équipe', de('Anna') > de('Dan') && de('Dan') > 0 && de('Bob') === de('Anna') && de('@Les Rouges') === de('Anna') && !de('Cleo'), JSON.stringify([av, ap]));
} else check('quiz affiché', false);

/* --- Karaoké : la note compte aussi pour l'équipe du chanteur --- */
await T('nav [data-tab=karaoke]'); await T('#list-karaoke [data-play="0"]'); await pause(400); await anim.selectOption('#k-chanteur', qui('Cleo').id); await T('#k-note-go'); await pause(400); av = await etat();
await P.Dan.click('#kv-notes [data-n="14"]'); await pause(300); await T('#k-note-end'); ap = await etat(); check('14 pour Cleo et pour les Bleus', de('Cleo') === 14 && de('@Les Bleus') === 14, JSON.stringify(ap));

/* --- Scores, fin, départ --- */
await T('nav [data-tab=scores]'); check('animateur : membres sous l\'équipe', /Anna, Bob|Bob, Anna|Anna \+ Bob|Bob \+ Anna/.test(await anim.textContent('#teams')), await anim.textContent('#teams')); await anim.$eval('#teams', e => e.scrollIntoView({ block: 'center' })); await cap(anim, 'eq-anim-scores');
await T('#t-show'); await pause(400); check('TV : classement des équipes', /Les Rouges/.test(await tv.textContent('#scores .eqs'))); await cap(tv, 'eq-tv-scores'); await T('#t-show');
await T('#fin-go'); await pause(900); const f = await tv.evaluate(() => { const e = document.getElementById('fin'), l = [...e.children].filter(x => !x.classList.contains('cf')).map(x => x.getBoundingClientRect()); return { t: e.innerText, ok: l.every(r => r.top >= 0 && r.bottom <= innerHeight) }; });
check('écran de fin : équipe de la soirée, tout tient', /Équipe de la soirée/.test(f.t) && /Les Bleus/.test(f.t) && f.ok, JSON.stringify(f)); await cap(tv, 'eq-tv-fin');
await P.Anna.click('nav [data-tab=board]'); check('téléphone : classement des équipes', await P.Anna.isVisible('#eq-rang li')); await P.Anna.click('nav [data-tab=jeu]');
await P.Anna.click('[data-eqo]'); await cap(P.Anna, 'eq-changer'); check('rien ne déborde sur le téléphone', await P.Anna.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await P.Anna.click('[data-eqid]'); await pause(500); d = await D1(); check('Anna change d\'équipe', eq('Anna').name === 'Les Bleus');
await P.Anna.click('[data-eqo]'); await P.Anna.click('#eq-quitter'); await pause(500); d = await D1(); check('puis la quitte, ses points restent', !qui('Anna').eq && qui('Anna').score > 0);
await P.Bob.reload(); await P.Bob.waitForSelector('#dot.on', { timeout: 15000 }); await pause(500); check('Bob recharge sa page : toujours dans son équipe', /Les Rouges/.test(await P.Bob.textContent('#eq-moi')));
check('aucune erreur JavaScript', !logs.length, logs.join(' | '));
await b.close(); console.log(fails.length ? 'ECHECS : ' + fails.join(' ; ') : 'Tout est bon'); process.exit(fails.length ? 1 : 0);

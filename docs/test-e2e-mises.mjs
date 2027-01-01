// Test session 82 : modes de partie (solo, binômes tirés au sort), mises au TCLP, karaoké sur 100, score final arrondi. Prérequis : voir test-e2e-media.mjs (ou node docs/test-tout.mjs mises).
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
  d.blind = [['Alouette', 'Zorg'], ['Frère Jacques', 'Mirliton'], ['Au clair de la lune', 'Pierrot'], ['Savez-vous planter', 'Lechou'], ['Il pleut bergère', 'Fabre']].map(([title, artist], i) => ({ id: 'bl' + i, yt: 'aaaaaaaaaa' + i, title, artist, start: 0 }));
  d.karaoke = [0, 1].map(i => ({ id: 'k' + i, yt: 'cccccccccc' + i, title: 'Zorglub ' + i, artist: '' }));
  // paroles inventées : une ligne toutes les 0,5 s, un dernier mot différent à chaque ligne
  const lrc = Array.from({ length: 60 }, (_, i) => { const t = 2 + i * 0.5; return `[00:${String(Math.floor(t)).padStart(2, '0')}.${String(Math.round(t % 1 * 100)).padStart(2, '0')}]le petit robot numero compte ligne${'abcdefghij'[i % 10]}${'klmnop'[Math.floor(i / 10)]}`; }).join('\n');
  d.lyrics = [0, 1, 2].map(i => ({ id: 'ly' + i, title: 'Robot ' + i, artist: 'Personne', lrc })); localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await anim.reload(); await anim.waitForSelector('#dot.on', { timeout: 15000 });
const pause = ms => anim.waitForTimeout(ms), T = async s => { await anim.$eval(s, e => e.click()); await pause(250); };
const D1 = () => anim.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1'))), r2 = x => Math.round(x * 100) / 100;
const etat = async (k = 'score') => { const d = await D1(), o = {}; for (const p of Object.values(d.players)) o[p.pseudo] = k === 'score' ? p.score || 0 : (p.sc || {})[k] || 0; return o; };
const cap = async (p, n) => { if (D) { await p.bringToFront(); await p.waitForTimeout(200); await p.screenshot({ path: `${D}/${n}.png` }); } };
const P = {}, noms = ['Anna', 'Bob', 'Cleo', 'Dan', 'Eve'];
for (const [n, av] of [['Anna', 'mj'], ['Bob', 'elvis'], ['Cleo', 'piaf'], ['Dan', 'johnny'], ['Eve', 'robot']]) { const p = P[n] = await page(360, 740, true); await p.goto('http://localhost:8080/player.html?room=' + code); await p.fill('#pseudo', n);
  await p.$eval(`.av-btn[data-id=${av}]`, e => e.click()); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 }); }
await pause(500); let d = await D1(); const id = Object.fromEntries(Object.values(d.players).map(p => [p.pseudo, p.id]));
const groupes = async () => { const d = await D1(); return d.teams.filter(t => t.bin).map(t => Object.values(d.players).filter(p => p.eq === t.id).map(p => p.pseudo).sort()); };
const memes = (a, b) => JSON.stringify(a.map(x => x.join()).sort()) === JSON.stringify(b.map(x => x.join()).sort());

/* --- Binômes aléatoires --- */
await T('#btn-partie'); check('trois modes au lancement', (await anim.$$('[name=partie-mode]')).length === 3); await anim.check('[name=partie-mode][value=binomes]'); await cap(anim, 'mises-lancement');
await T('#partie-ok'); await pause(900); check('téléphone : pas d\'équipe à choisir, binôme annoncé', /tiré au sort/.test(await P.Anna.textContent('#eq-moi')) && !(await P.Anna.isVisible('#eq-choix')));
await T('nav [data-tab=blind]'); await T('#sess-go-blind'); await pause(600); const g1 = await groupes();
check('session lancée : un binôme et un trio pour 5 joueurs', g1.map(x => x.length).sort().join() === '2,3', JSON.stringify(g1));
const avec = g1.find(x => x.includes('Anna')).filter(x => x !== 'Anna'); const ta = await P.Anna.textContent('#eq-moi'); check('Anna sait avec qui elle joue', avec.every(x => ta.includes(x)), ta);
await tv.waitForTimeout(3600); check('TV : les binômes à l\'écran', (await tv.$$('#binomes .qui')).length === 5); await cap(tv, 'mises-tv-binomes'); await cap(P.Anna, 'mises-binome-tel');

/* --- Blind test : chacun marque comme en solo, puis la moyenne --- */
const ecrit = async (n, t, a) => { const p = P[n]; await p.$eval('#a-manual', e => { e.open = true; }); await p.fill('#a-title', t); await p.fill('#a-artist', a); await p.click('#a-send'); await pause(450); };
await T('#b-play'); await pause(500); d = await D1(); let s = d.blind[d.cur.blind], ga = g1.find(x => x.includes('Anna')), gb = g1.find(x => x !== ga), x = ga.find(n => n !== 'Anna');
await ecrit('Anna', s.title, s.artist); await ecrit(x, s.title, ''); let e = await etat();                 // Anna 1 + 1 + 3 = 5, son partenaire 1 + 2 = 3
check('moyenne pour chaque membre, 0 pour les autres', ga.every(n => e[n] === r2(8 / ga.length)) && gb.every(n => e[n] === 0), JSON.stringify([ga, e]));
check('TV : une bulle par joueur', (await tv.$$('#found .fd')).length === 2); await T('#b-reveal'); await pause(400);
check('téléphone : ses points et la moyenne', /\+5 points/.test(await P.Anna.textContent('#blind-closed')) && /Moyenne de ton équipe/.test(await P.Anna.textContent('#blind-closed')), await P.Anna.textContent('#blind-closed')); await cap(P.Anna, 'mises-blind-moyenne');
await T('#b-next'); await T('#b-reveal'); await T('#b-next'); await T('#b-reveal'); check('avant la moitié : mêmes binômes', memes(await groupes(), g1));
await T('#b-next'); await pause(500); const g2 = await groupes(); check('milieu de la session (4e titre sur 5) : nouveaux binômes', !memes(g2, g1) && /Nouveaux binômes/.test(await tv.textContent('#bn-title')), JSON.stringify([g1, g2]));
await T('#b-reveal'); await T('#b-next'); check('un seul changement au milieu', memes(await groupes(), g2)); await T('#b-reveal');

/* --- TCLP : les mises --- */
await T('nav [data-tab=lyrics]'); await T('#sess-go-lyrics'); await pause(500); const g3 = await groupes(); check('nouvelle session : nouveau tirage', !memes(g3, g2));
// solo pour la suite, en cours de partie
await T('#btn-partie'); await anim.check('[name=partie-mode][value=solo]'); await T('#partie-ok'); await pause(500); check('mode solo : plus d\'équipe', !(await groupes()).length && !(await P.Anna.isVisible('#eq-box')));
await T('#step-lyrics .bigbtn'); await pause(700);
// Session 100 : choix entre 2 chansons avant les mises
const choisir = async votes => { for (const [n, k] of votes) { await P[n].click(`#choix-box [data-choix="${k}"]`); await pause(150); } await tv.waitForFunction(() => !document.getElementById('mises').classList.contains('hidden'), null, { timeout: 9000 }); await pause(300); };
check('2 chansons au choix, pas encore de mises', await tv.$$eval('#choix .cc', l => l.length) === 2 && !(await tv.isVisible('#mises')) && await P.Anna.isVisible('#choix-box')); const titre2 = await P.Anna.$eval('#choix-box [data-choix="1"]', e => e.textContent);
await P.Anna.click('#choix-box [data-choix="1"]'); await cap(tv, 'choix-tv'); await cap(P.Anna, 'choix-tel'); await cap(anim, 'choix-animateur');
await choisir([['Bob', 1], ['Cleo', 0], ['Dan', 1], ['Eve', 0]]); { const Ls = await anim.evaluate(() => JSON.parse(localStorage.getItem('tclp-session-v1')).L), d = await D1(); check('la chanson la plus demandée est lancée', !!Ls && titre2.includes((d.lyrics[d.cur.lyrics] || {}).title), titre2); }
check('avant la chanson : chacun mise', await P.Anna.isVisible('[data-mise="0"]') && await tv.isVisible('#mises') && /Robot/.test(await P.Anna.textContent('#mise-titre')));
check('bouton de lancement en attente', await anim.$eval('#step-lyrics .bigbtn', e => e.disabled)); await cap(P.Anna, 'mises-tel'); 
const mise = async (n, k) => { await P[n].click(`[data-mise="${k}"]`); await pause(200); };
await mise('Anna', 0); await mise('Bob', 1); await mise('Cleo', 0); await mise('Dan', 3); await mise('Bob', 2); await pause(200);
check('TV : 4 mises sur 5, Bob a changé', /4 mises sur 5/.test(await tv.textContent('#mises')) && /Bob/.test(await tv.textContent('#mises .n2')) && !/Bob/.test(await tv.textContent('#mises .n1')));
check('télécommande : qui a misé quoi, Eve en attente', /En attente : Eve/.test(await anim.textContent('#l-mises'))); await cap(tv, 'mises-tv'); await cap(anim, 'mises-animateur');
await mise('Eve', 2); check('toujours pas parti dans la seconde', await tv.isVisible('#mises'));
await tv.waitForFunction(() => document.getElementById('mises').classList.contains('hidden'), null, { timeout: 6000 }); check('tout le monde a misé : départ automatique', true);
await pause(400); d = await anim.evaluate(() => JSON.parse(localStorage.getItem('tclp-session-v1')).L.mises); check('3 arrêts, de plus en plus loin, le premier au début', d.ordre.join() === '0,2,3' && d.plan[0] < d.plan[1] && d.plan[1] < d.plan[2] && d.plan[0] <= 21, JSON.stringify(d));
const arret = async () => anim.waitForFunction(() => JSON.parse(localStorage.getItem('tclp-session-v1')).L.stopped, null, { timeout: 40000 }), verite = () => anim.$eval('#l-truth b', e => e.textContent.replace(' / ', ' '));
const repond = async (n, t) => { await P[n].fill('#lc-text', t); await P[n].click('#lc-send'); await pause(300); };
await arret(); await pause(500); check('niveau facile : Anna et Cleo répondent, pas Bob', await P.Anna.isVisible('#lc-text') && await P.Cleo.isVisible('#lc-text') && !(await P.Bob.isVisible('#lc-text')) && /Facile/.test(await P.Anna.textContent('#lc-title')));
check('Bob : rappel de sa mise', /Difficile/.test(await P.Bob.textContent('#idle-txt'))); let av = await etat(); const v1 = await verite();
await repond('Anna', v1); await repond('Cleo', 'zut'); await T('#step-lyrics .bigbtn'); await pause(500); e = await etat();
check('facile : +2 pour Anna, rien pour Cleo', e.Anna - av.Anna === 2 && e.Cleo === av.Cleo, JSON.stringify([av, e])); check('bouton : niveau difficile ensuite', /niveau difficile/.test(await anim.textContent('#step-lyrics .bigbtn')));
await cap(tv, 'mises-tv-resultat'); await T('#step-lyrics .bigbtn'); await pause(300); check('la chanson reprend', !(await anim.evaluate(() => JSON.parse(localStorage.getItem('tclp-session-v1')).L.stopped)));
await arret(); await pause(500); check('niveau difficile : Bob et Eve', await P.Bob.isVisible('#lc-text') && await P.Eve.isVisible('#lc-text') && !(await P.Anna.isVisible('#lc-text')));
await anim.reload(); await anim.waitForSelector('#dot.on', { timeout: 15000 }); await pause(600); await T('nav [data-tab=lyrics]');
const v2 = await verite(); check('télécommande rechargée : même niveau, toute la ligne', v2.split(' ').length === 6, v2); await repond('Bob', v2); await repond('Eve', v2);
await T('#step-lyrics .bigbtn'); await pause(400); e = await etat(); check('difficile : +10 chacun', e.Bob - av.Bob === 10 && e.Eve - av.Eve === 10, JSON.stringify(e));
await T(`[data-rep="${id.Eve}"]`); check('l\'animateur refuse la réponse d\'Eve', (await etat()).Eve === av.Eve); await T(`[data-rep="${id.Eve}"]`);
await T('#step-lyrics .bigbtn'); await arret(); await pause(500); const v3 = await verite(); await repond('Dan', v3); await T('#step-lyrics .bigbtn'); await pause(400); e = await etat();
check('maîtrise : 2 lignes, +20', v3.split(' ').length === 12 && e.Dan - av.Dan === 20, v3); check('dernier niveau : finir la chanson', /Finir/.test(await anim.textContent('#step-lyrics .bigbtn')));
await T('#step-lyrics .bigbtn'); await T('#step-lyrics .bigbtn'); await pause(600); await choisir(['Anna', 'Bob', 'Cleo', 'Dan', 'Eve'].map(n => [n, 0])); check('chanson suivante : nouvelles mises, à zéro', await tv.isVisible('#mises') && /0 mise sur 5/.test(await tv.textContent('#mises')));
await T('[data-lm=solo]'); await pause(400); check('autre mode avant le départ : plus de mises', !(await tv.isVisible('#mises')) && !(await P.Anna.isVisible('#mise-box')));

/* --- Karaoké : une note par chanteur, moyenne sur 100 --- */
await T('nav [data-tab=karaoke]'); await T('#tab-karaoke [data-mode=anim]'); await T('#list-karaoke [data-play="0"]'); await pause(400);
await T('#k-plusieurs'); for (const n of ['Anna', 'Bob']) { await anim.$eval(`#k-qui input[value="${id[n]}"]`, x => x.click()); await pause(150); }
await T('#k-note-go'); await pause(500); const note = async (n, v) => { await P[n].click(`#kv-notes [data-n="${v}"]`); await pause(300); };
check('Cleo choisit qui elle note', (await P.Cleo.$$('#kv-qui [data-q]')).length === 2); await note('Cleo', 20); await cap(P.Cleo, 'mises-karaoke');
check('après Anna, on passe à Bob', /Bob/.test(await P.Cleo.textContent('#kv-qui .act'))); await note('Cleo', 10); await note('Dan', 20); await note('Dan', 12);
check('notes complètes seulement', /2 notes sur 4/.test(await tv.textContent('#knote'))); await T('#k-note-end'); await pause(500); let k = await etat('karaoke');
check('Anna 20/20 = 100, Bob 11/20 = 55', k.Anna === 100 && k.Bob === 55 && k.Cleo === 0, JSON.stringify(k)); await cap(tv, 'mises-tv-karaoke'); check('téléphone de Bob : sa note et son score sur 100', /11 \/ 20/.test(await P.Bob.textContent('#kv-status')) && /55 \/ 100/.test(await P.Bob.textContent('#kv-status')));
await T('#list-karaoke [data-play="1"]'); await pause(300); await anim.selectOption('#k-chanteur', { label: 'Anna' }); await T('#k-note-go'); await pause(400); await note('Cleo', 11); await T('#k-note-end'); await pause(400);
k = await etat('karaoke'); e = await etat(); check('2e chanson à 11/20 : la moyenne 15,5/20 donne 77,5', k.Anna === 77.5, JSON.stringify(k));

/* --- Retour dans son équipe après les binômes (session 83) --- */
const mode = async m => { await T('#btn-partie'); await anim.check(`[name=partie-mode][value=${m}]`); await T('#partie-ok'); await pause(400); };
await mode('equipes'); check('sans équipe avant le tirage : sans équipe après', Object.values((await D1()).players).every(p => !p.eq && !p.eqAv));
await anim.evaluate(o => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')); d.teams.push({ id: 'EQA', name: 'Les Zorgs', score: 6, sc: { blind: 6 } }, { id: 'EQB', name: 'Les Flops', score: 0, sc: {}, auto: true });
  d.players[o.Anna].eq = d.players[o.Bob].eq = 'EQA'; d.players[o.Bob].em = { blind: false }; d.players[o.Cleo].eq = 'EQB'; localStorage.setItem('tclp-data-v1', JSON.stringify(d)); }, id);
await anim.goto(anim.url()); await anim.waitForSelector('#dot.on', { timeout: 15000 }); await pause(800);
await mode('binomes'); check('binômes : chacun a quitté son équipe', (await groupes()).flat().length === 5); await T('nav [data-tab=scores]'); await T('#bin-tirer'); await T('#bin-tirer'); check('nouveau tirage : toujours 5 joueurs en binômes', (await groupes()).flat().length === 5);
await anim.goto(anim.url()); await anim.waitForSelector('#dot.on', { timeout: 15000 }); await pause(800); await mode('equipes'); d = await D1();
check('chacun retrouve son équipe et ses choix, même après deux tirages et une page rechargée', d.players[id.Anna].eq === 'EQA' && d.players[id.Bob].eq === 'EQA' && d.players[id.Bob].em.blind === false && d.players[id.Cleo].eq === 'EQB' && !d.players[id.Dan].eq && !d.teams.some(t => t.bin) && d.teams.find(t => t.id === 'EQA').score === 6, JSON.stringify([d.teams, Object.values(d.players).map(p => [p.pseudo, p.eq, p.em])]));
await P.Anna.waitForTimeout(300); check('téléphone d\'Anna : son équipe', /Les Zorgs/.test(await P.Anna.textContent('body')));
await mode('binomes');

/* --- Score final arrondi au point supérieur --- */
await T('nav [data-tab=scores]'); await T('#partie-go'); await pause(800); d = await D1(); const vue = d.parties[0].vue;
check('fin en binômes : équipes retrouvées, seule celle qui a joué est classée', d.players[id.Cleo].eq === 'EQB' && vue.equipes.map(t => t.nom).join() === 'Les Zorgs', JSON.stringify(vue.equipes));
check('score final entier, arrondi au-dessus', vue.rows.every(r => r.score === Math.ceil(Math.round(e[r.pseudo] * 10) / 10)) && noms.some(n => e[n] % 1), JSON.stringify([e, vue.rows.map(r => [r.pseudo, r.score])])); await cap(tv, 'mises-tv-fin');
// ancienne sauvegarde : notes additionnées sur 20 → moyenne sur 100
await anim.evaluate(i => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')), p = d.players[i]; delete p.k100; delete p.kar; p.sc = { blind: 4, lyrics: 0, karaoke: 30 }; p.score = 34; p.st = { kn: { a: { n: 20 }, b: { n: 10 } } }; localStorage.setItem('tclp-data-v1', JSON.stringify(d)); }, id.Eve);
await anim.goto(anim.url()); await anim.waitForSelector('#dot.on', { timeout: 15000 }); await pause(600); d = await D1(); check('ancienne sauvegarde convertie : 15/20 de moyenne = 75', d.players[id.Eve].sc.karaoke === 75 && d.players[id.Eve].score === 79, JSON.stringify(d.players[id.Eve]));
console.log(logs.length ? 'ECHEC ' + logs.join('\n') : 'aucune erreur JS'); await b.close(); process.exit(fails.length || logs.length ? 1 : 0);

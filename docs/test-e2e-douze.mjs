// Test session 79 : retours de la soirée d'essai du 29/12/2026, avec 12 joueurs. Prérequis : voir test-e2e-media.mjs (ou node docs/test-tout.mjs douze).
// CAPTURES=dossier : garde des captures d'écran. CHROME=chemin : autre navigateur.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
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
  const p = await c.newPage(); p.on('pageerror', e => logs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await page(1280, 720); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const anim = await page(400, 860, true); await anim.goto('http://localhost:8080/remote.html?room=' + code);
// Joueur d'avant la mise à jour : le karaoké n'était pas compté dans son total
await anim.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')) || {}; d.players = { ancien00: { id: 'ancien00', pseudo: 'Ancien', avatar: 'robot', score: 10, sc: { blind: 8, lyrics: 2, karaoke: 15 } } };
  d.blind = ['aaaaaaaaaaa', 'bbbbbbbbbbb'].map((yt, i) => ({ id: 'bl' + i, yt, title: ['Alouette', 'Frère Jacques'][i], artist: '', start: 0 }));
  d.karaoke = []; d.lyrics = JSON.parse(JSON.stringify(TCLP_DEMO.lyrics)); localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await anim.reload(); await anim.waitForSelector('#dot.on', { timeout: 15000 });
const pause = ms => anim.waitForTimeout(ms), T = async s => { await anim.$eval(s, e => e.click()); await pause(250); };
const joueurs = () => anim.evaluate(() => Object.fromEntries(Object.values(JSON.parse(localStorage.getItem('tclp-data-v1')).players).map(p => [p.pseudo, p])));
const cap = async (p, n) => { if (D) { await p.bringToFront(); await p.screenshot({ path: `${D}/${n}.png` }); } };
const large = async (p, n) => check(n + ' : rien ne déborde en largeur', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

const NOMS = ['LiLoo', 'Mig', 'Anna', 'Bob', 'Charlotte', 'Dédé', 'Éléonore-Marie', 'Fifi', 'Gaspard', 'Hugo', 'Inès'], AV = ['mj', 'napoleon', 'robot'], P = {};
await Promise.all(NOMS.map(async (n, i) => { const p = P[n] = await page(360, 740, true); await p.goto('http://localhost:8080/player.html?room=' + code);
  await p.fill('#pseudo', n); await p.$$eval('.av-btn', (l, k) => l[k].click(), i * 3); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 30000 }); }));
await pause(500);
const J = await joueurs(), id = n => J[n].id;
check('ancien joueur : karaoké ramené sur 100 et compté dans le total (10 + 75)', J.Ancien.score === 85);
await anim.reload(); await anim.waitForSelector('#dot.on', { timeout: 15000 }); await pause(400);
check('… une seule fois', (await joueurs()).Ancien.score === 85, (await joueurs()).Ancien.score);

/* --- Blind test : l'image de la vidéo ne se voit jamais avant la révélation --- */
const suivi = () => tv.evaluate(() => { window.__vu = []; const f = () => { const s = i => +getComputedStyle(document.getElementById(i)).opacity; window.__vu.push([s('mask'), s('player-wrap')]); window.__raf = requestAnimationFrame(f); }; new MutationObserver((m, o) => { if (!document.getElementById('mask').classList.contains('gone')) { o.disconnect(); f(); } }).observe(document.getElementById('mask'), { attributes: true }); });
const vus = () => tv.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__vu; });
await T('nav [data-tab=blind]'); await tv.bringToFront(); await suivi(); await T('#b-play'); await pause(900);
let v = await vus(); check('1er extrait : masque opaque et vidéo invisible dès la 1re image', v.length > 5 && v.every(([m, w]) => m === 1 && w === 0), JSON.stringify(v.slice(0, 5)));
const barre = await tv.$eval('#scorebar', e => { const r = e.getBoundingClientRect(), l = [...e.children].map(x => x.getBoundingClientRect()); return { n: l.length, h: r.height / innerHeight, lignes: new Set(l.map(x => Math.round(x.top))).size, dans: l.every(x => x.left >= 0 && x.right <= innerWidth) }; });
check('barre des 12 joueurs : une ligne, moins de 10 % de la hauteur', barre.n === 12 && barre.lignes === 1 && barre.h < .1 && barre.dans, JSON.stringify(barre));
await P.LiLoo.$eval('#a-manual', e => { e.open = true; }); await P.LiLoo.fill('#a-title', 'Alouette'); await P.LiLoo.click('#a-send'); await pause(400); await cap(tv, 'tv-blind-12');
await T('#b-reveal'); await pause(900);
check('révélée : la vidéo se voit', await tv.evaluate(() => +getComputedStyle(document.getElementById('player-wrap')).opacity === 1 && +getComputedStyle(document.getElementById('mask')).opacity === 0));
await tv.bringToFront(); await suivi(); await T('#b-next'); await pause(900);
v = await vus(); check('extrait suivant (après une révélation) : idem', v.length > 5 && v.every(([m, w]) => m === 1 && w === 0), JSON.stringify(v.slice(0, 5)));
await T('#b-reveal');

/* --- Propositions : qui chante, repérage chez l'animateur, vidéo et paroles --- */
await T('nav [data-tab=karaoke]'); await T('#btn-home');
const onglet = (p, t) => p.$eval(`nav [data-tab=${t}]`, e => e.click()), ch = (p, x) => p.$eval(`#sg-qui [data-ch="${x}"]`, e => e.click());
const prop = async (n, titre, art) => { const p = P[n]; await p.fill('#sg-title', titre); await p.fill('#sg-artist', art); await p.$eval('#sg-send', e => e.click()); await pause(500); };
await onglet(P.Mig, 'kara'); await pause(300);
check('« Moi » coché au départ', await P.Mig.$eval('#sg-qui .on', e => e.textContent) === '🎤 Moi' && (await P.Mig.$$('#sg-qui .on')).length === 1);
await ch(P.Mig, id('LiLoo')); await cap(P.Mig, 'joueur-proposer'); await large(P.Mig, 'joueur');
await prop('Mig', 'Zorglub', 'Zaza');
await onglet(P.Anna, 'kara'); await ch(P.Anna, 'tous'); await prop('Anna', 'Turlututu', 'Zaza');
await onglet(P.Bob, 'kara'); await P.Bob.selectOption('#sg-game', 'blind');
check('blind test : pas de question « qui chante »', !(await P.Bob.isVisible('#sg-chante')));
const K = () => anim.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).karaoke);
let k = await K();
check('duo et « tout le monde » enregistrés', k.length === 2 && k[0].singers.length === 2 && k[0].singer === 'Mig + LiLoo' && k[1].tous === true && k[1].singer === 'Tout le monde', JSON.stringify(k));
check('après l\'envoi, le choix revient à « Moi »', await P.Mig.$eval('#sg-qui .on', e => e.textContent) === '🎤 Moi');
const txt = s => anim.$eval(s, e => e.textContent);
check('animateur : compteur sur l\'onglet et carte des propositions', await txt('nav [data-tab=karaoke] .nb') === '2' && /Mig propose.*Zorglub.*Mig \+ LiLoo.*Vidéo à trouver.*Paroles à trouver/s.test(await txt('#prop-karaoke')) && /2 propositions.*2 à compléter/.test(await txt('#prop-lien-karaoke')), await txt('#prop-karaoke'));
await anim.$eval('#prop-karaoke', e => e.scrollIntoView()); await cap(anim, 'animateur-propositions');
await anim.fill('.prop:nth-of-type(2) [data-plien]', 'https://youtu.be/ttttttttttt'); await pause(400);
check('lien collé : vidéo enregistrée', (await K())[1].yt === 'ttttttttttt');
await anim.evaluate(() => localStorage.setItem('tclp-ytcle', 'cle-de-test')); await anim.reload(); await anim.waitForSelector('#dot.on', { timeout: 15000 }); await pause(500);
await T('.prop [data-pv]'); await pause(400);
check('recherche : audio officiel d\'abord, pas de clip', /✓ Audio officiel.*À écouter avant/s.test(await txt('.prop-vids')) && !/clip/.test(await txt('.prop-vids')), await txt('#prop-karaoke'));
await anim.$eval('#prop-karaoke', e => e.scrollIntoView()); await cap(anim, 'animateur-video'); await large(anim, 'animateur');
await T('.prop [data-pch="0"]'); check('résultat touché : vidéo choisie', (await K())[0].yt === 'offioffi001');
await T('.prop [data-ppar]'); check('« Trouver les paroles » ouvre la fenêtre et cherche', await anim.$eval('#dlg', e => e.open && e.classList.contains('paroles-seules')) && /Recherche|résultat|Rien|Sans réponse/.test(await txt('#lrc-status'))); await anim.$eval('#dlg', e => e.close('non'));

/* --- Karaoké : duo noté, points dans le total --- */
await T('.prop [data-pplay]'); await pause(500);
check('chanson lancée : elle quitte les propositions', await txt('nav [data-tab=karaoke] .nb') === '1');
check('bandeau TV au nom du duo', /Mig \+ LiLoo/.test(await tv.textContent('#bn-title')));
const avant = await joueurs(); await T('#k-note-go'); await pause(500);
check('les deux chanteurs ne notent pas, les autres oui', !(await P.Mig.isVisible('#kv-notes')) && !(await P.LiLoo.isVisible('#kv-notes')) && await P.Anna.isVisible('#kv-notes'));
for (const [n, v] of [['Anna', 16], ['Bob', 17]]) { await P[n].click(`#kv-notes [data-n="${v}"]`); await P[n].waitForSelector('#kv-qui [data-q]:nth-child(2).act'); await P[n].click(`#kv-notes [data-n="${v}"]`); await pause(300); } await T('#k-note-end');
let a = await joueurs();
check('16,5 / 20 = 82,5 pour chacun, compté dans le total', ['Mig', 'LiLoo'].every(n => a[n].sc.karaoke === 82.5 && a[n].score === Math.round(((avant[n].score || 0) + 82.5) * 10) / 10), JSON.stringify([a.Mig, a.LiLoo]));
await T('#k-plusieurs'); check('animateur : chanteurs à cocher', (await anim.$$('#k-qui input:checked')).length === 2);

/* --- TCLP : chacun pour soi, puis équipe, avec dictée --- */
await T('nav [data-tab=lyrics]'); await T('[data-lm=tous]'); await T('#list-lyrics [data-play="0"]'); await T('#l-start'); await pause(500);
const rep = await anim.$eval('#l-truth b', e => e.textContent.replace(' / ', ' '));
check('chaque téléphone peut répondre', (await Promise.all(NOMS.map(n => P[n].isVisible('#lc-text')))).every(Boolean));
const dicte = async (p, t) => { await p.dispatchEvent('#lc-mic', 'pointerdown', { pointerId: 1 }); await p.evaluate(x => window.__dit(x), t); await p.dispatchEvent('#lc-mic', 'pointerup', { pointerId: 1 }); await p.waitForTimeout(60); };
await dicte(P.LiLoo, rep); check('dictée : le texte arrive dans le champ', await P.LiLoo.inputValue('#lc-text') === rep); await cap(P.LiLoo, 'joueur-chacun');
await P.LiLoo.click('#lc-send'); await P.Mig.fill('#lc-text', rep); await P.Mig.click('#lc-send'); await P.Anna.fill('#lc-text', 'complètement autre chose'); await P.Anna.click('#lc-send');
await pause(600);
check('TV : 3 réponses sur 11, sans les textes', /3 réponses sur 11/.test(await tv.textContent('#multi')), await tv.textContent('#multi'));
check('aucun téléphone ne sait si c\'est juste avant « Vérifier »', !(await P.LiLoo.isVisible('#lc-res')) && /Reçue/.test(await P.LiLoo.textContent('#lc-status')));
await anim.$eval('.lm-choix', e => e.scrollIntoView()); await cap(anim, 'animateur-chacun'); await cap(tv, 'tv-chacun-avant');
for (const n of NOMS.slice(3)) { await P[n].fill('#lc-text', n === 'Hugo' ? rep : 'je ne sais plus du tout'); await P[n].click('#lc-send'); }
await pause(500); const av2 = await joueurs(); await T('#l-check'); await pause(700); a = await joueurs();
const pts = a.LiLoo.score - av2.LiLoo.score;
check('justes : LiLoo, Mig et Hugo gagnent les points, pas Anna', pts > 0 && a.Mig.score - av2.Mig.score === pts && a.Hugo.score - (av2.Hugo.score || 0) === pts && a.Anna.score === av2.Anna.score);
check('résultat sur les téléphones', /Bravo/.test(await P.LiLoo.textContent('#lc-res')) && /Raté/.test(await P.Anna.textContent('#lc-res')));
const mr = await tv.evaluate(() => { const l = [...document.querySelectorAll('#multi .mr')].map(e => e.getBoundingClientRect()), h = document.querySelector('#lyrics .cur').getBoundingClientRect(), s = document.getElementById('scorebar').getBoundingClientRect(); return { n: l.length, ok: l.every(r => r.top > h.bottom && r.bottom <= s.top + 1 && r.right <= innerWidth) }; });
check('TV : 11 réponses entre la ligne et la barre des joueurs', mr.n === 11 && mr.ok, JSON.stringify(mr)); await cap(tv, 'tv-chacun-apres');
await T(`[data-rep="${id('Anna')}"]`); check('l\'animateur compte juste la réponse d\'Anna', (await joueurs()).Anna.score - av2.Anna.score === pts); await T(`[data-rep="${id('Anna')}"]`); check('… et revient en arrière', (await joueurs()).Anna.score === av2.Anna.score);

await T('[data-lm=equipe]'); for (const n of ['Anna', 'Bob']) { await anim.$eval(`#l-equipe input[value="${id(n)}"]`, e => { e.click(); }); await pause(200); }
await T('#list-lyrics [data-play="0"]'); await T('#l-start'); await pause(500);
check('équipe : seuls Anna et Bob répondent', await P.Anna.isVisible('#lc-text') && await P.Bob.isVisible('#lc-text') && !(await P.Hugo.isVisible('#lc-text')) && /votre équipe/.test(await P.Anna.textContent('#lc-title')));
check('TV : les deux avatars', (await tv.$$('#cand img')).length === 2);
const rep2 = await anim.$eval('#l-truth b', e => e.textContent.replace(' / ', ' ')); await P.Bob.fill('#lc-text', rep2); await P.Bob.click('#lc-send'); await pause(500);
check('Anna voit la réponse envoyée par Bob', (await P.Anna.textContent('#lc-equipe')).includes(rep2)); await cap(P.Anna, 'joueur-equipe');
const av3 = await joueurs(); await T('#l-check'); await anim.waitForFunction(() => !document.getElementById('l-award').classList.contains('hidden'), null, { timeout: 15000 }); a = await joueurs();
check('points du niveau pour chaque membre', a.Anna.score > av3.Anna.score && a.Bob.score > av3.Bob.score && a.Hugo.score === av3.Hugo.score); await T('#l-award-undo'); check('annulable', (await joueurs()).Bob.score === av3.Bob.score);

/* --- Fin de soirée et souvenir --- */
await T('nav [data-tab=scores]'); await T('#fin-go'); await pause(900);
const fin = await tv.evaluate(() => { const e = document.getElementById('fin'); return { t: e.innerText, bas: Math.max(...[...e.children].filter(x => !x.classList.contains('cf')).map(x => x.getBoundingClientRect().bottom)), haut: Math.min(...[...e.children].filter(x => !x.classList.contains('cf')).map(x => x.getBoundingClientRect().top)), h: innerHeight, n: e.querySelectorAll('.pod,.freste>div').length }; });
check('TV : merci, 12 joueurs, meilleurs de chaque jeu, tout tient', /Merci à toutes et à tous/.test(fin.t) && fin.n === 12 && /Oreille d'or/.test(fin.t) && /Mémoire d'éléphant/.test(fin.t) && /Voix d'or/.test(fin.t) && fin.haut >= 0 && fin.bas <= fin.h, JSON.stringify(fin));
await cap(tv, 'tv-fin'); await cap(anim, 'animateur-fin');
await P.Mig.waitForFunction(() => /^data:image\/jpeg/.test(document.getElementById('sv-img').src), null, { timeout: 8000 });
check('téléphone : souvenir affiché tout seul', await P.Mig.isVisible('#sv-img')); await cap(P.Mig, 'joueur-souvenir');
const dl = async (p, s) => { const [d] = await Promise.all([p.waitForEvent('download'), p.$eval(s, e => e.click())]); const f = '/tmp/' + d.suggestedFilename(); await d.saveAs(f); return readFileSync(f); };
const jpg = await dl(P.Mig, '#sv-image'), pdf = await dl(P.Mig, '#sv-pdf');
check('image JPEG et PDF valides', jpg[0] === 0xff && jpg[1] === 0xd8 && jpg.length > 50000 && pdf.subarray(0, 5).toString() === '%PDF-' && /%%EOF$/.test(pdf.toString('latin1')), jpg.length + ' ' + pdf.length);
check('animateur : PDF aussi', (await dl(anim, '#fin-pdf')).length > 50000);
await P.Mig.reload(); await pause(800); check('page rechargée : le souvenir est toujours là', await P.Mig.$eval('#sv-img', e => e.src.startsWith('data:image/jpeg')));
await T('#btn-home'); check('retour à l\'accueil : l\'écran de fin disparaît', !(await tv.isVisible('#fin')));
check('aucune erreur JavaScript', !logs.length, logs.join(' | '));
await b.close(); console.log(fails.length ? 'ECHECS : ' + fails.join(' ; ') : 'Tout est bon'); process.exit(fails.length ? 1 : 0);

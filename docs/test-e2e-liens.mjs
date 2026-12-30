// Test P7 : mise à jour des liens YouTube des chansons déjà enregistrées depuis les listes (audio officiel),
// pastilles « décalage à re-régler », Karaoké sans .lrc signalé (téléphone et TV).
// Prérequis : voir test-e2e-connexion.mjs (serveur PeerJS local lancé par le test, http.server 8080, Chrome).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const jsErr = [];
async function mk(opts, name, init) { const c = await b.newContext(opts); await c.addInitScript(peerCfg); if (init) await c.addInitScript(init); const p = await c.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); return p; }
const tv = await mk({ viewport: { width: 1280, height: 720 } }, 'TV');
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
// Données « anciennes » : liens des vidéos à paroles d'avant le 23/12/2026
const OLD = 'pMmIzjO0Ofw';               // Quand la musique est bonne (ancienne vidéo à paroles)
const preset = old => { if (localStorage.getItem('tclp-data-v1')) return; localStorage.setItem('tclp-data-v1', JSON.stringify({
  karaoke: [{ id: 'k1', yt: old, title: 'Quand la musique est bonne', artist: 'Jean-Jacques Goldman', lrc: '[00:01.00]ligne\n[00:03.00]suite', offset: 1.5, start: 0, singer: '', duration: 0 },
            { id: 'k2', yt: 'dQw4w9WgXcQ', title: 'Ma chanson perso', artist: 'Moi', lrc: '', start: 0, singer: '', duration: 0 }],
  blind: [{ id: 'b1', yt: old, title: 'Quand la musique est bonne', artist: 'Jean-Jacques Goldman', start: 42, lrc: '', singer: '', duration: 0 }],
  lyrics: [{ id: 'l1', yt: '', title: 'Quand la musique est bonne', artist: 'Jean-Jacques Goldman', lrc: '' }],
  teams: [], players: { p1: { pseudo: 'Ana', score: 7 } }, settings: { kLyrics: true }, cur: { karaoke: null, blind: null, lyrics: null } })); };
const rm = await mk({ viewport: { width: 390, height: 844 }, isMobile: true }, 'HOST', `(${preset})(${JSON.stringify(OLD)})`);
await rm.goto(BASE + 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
// Une liste (ou la base) n'est dessinée que dans son onglet (P30)
const onglet = t => rm.$eval(`[data-tab=${t}]`, e => e.click()), lu = async (sel, t) => { await onglet(t); return rm.textContent(sel); };
const NEW = await rm.evaluate(o => TCLP_ANCIENS[o], OLD);
ok(!!NEW && NEW !== OLD, 'TCLP_ANCIENS connaît l\'ancien lien', NEW);
ok(/nouveau lien/.test(await lu('#list-karaoke', 'karaoke')), 'bandeau « nouveau lien » dans la liste Karaoké');
ok(/✗ Pas de texte sur la TV/.test(await lu('#list-karaoke', 'karaoke')), 'Karaoké : chanson sans .lrc signalée');
ok(/2 chanson|1 chanson/.test(await lu('#m-liens-status', 'data')), 'Réglages : nombre de chansons à mettre à jour', await lu('#m-liens-status', 'data'));
await onglet('data'); await rm.$eval('#m-liens', e => e.click()); await rm.waitForTimeout(400);
const d = await rm.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
ok(d.karaoke[0].yt === NEW && d.blind[0].yt === NEW, 'liens remplacés (Karaoké et Blind test)');
ok(d.lyrics[0].yt === NEW, 'lien manquant complété (Paroles)');
ok(d.karaoke[1].yt === 'dQw4w9WgXcQ', 'lien personnel non touché');
ok(d.karaoke[0].lrc.includes('ligne') && d.karaoke[0].offset === 1.5 && d.players.p1.score === 7, 'paroles, décalage et scores gardés');
// Depuis la fiche unique (session 50), la copie Paroles reçoit les paroles et le décalage de la copie Karaoké : elle est donc à re-régler aussi.
ok(d.karaoke[0].aRegler && d.blind[0].aRegler && d.lyrics[0].aRegler && !d.karaoke[1].aRegler, 'décalage/début à re-régler marqués (pas pour une chanson sans réglage)');
ok(/Décalage, début ou refrain à re-régler/.test(await lu('#m-liens-status', 'data')), 'liste des chansons à re-régler affichée', await lu('#m-liens-status', 'data'));
ok(/décalage à re-régler/.test(await lu('#list-karaoke', 'karaoke')) && /début à revérifier/.test(await lu('#list-blind', 'blind')), 'pastilles ⏱ dans les listes');
ok(!/nouveau lien \(audio/.test(await lu('#list-karaoke', 'karaoke')), 'bandeau disparu après mise à jour');
await onglet('data'); ok(await rm.$eval('#m-liens', e => e.disabled), 'bouton désactivé quand tout est à jour');
// Karaoké : lancer la chanson sans .lrc → la TV le signale ; avec .lrc → pas de bandeau
await rm.$eval('nav [data-tab=karaoke]', e => e.click());
await rm.evaluate(() => document.querySelectorAll('#list-karaoke [data-play]')[1].click()); await rm.waitForTimeout(800);
ok(await tv.evaluate(() => !document.getElementById('nolyrics').classList.contains('hidden')), 'TV : « Pas de paroles à l\'écran » pour une chanson sans .lrc');
await tv.screenshot({ path: '/tmp/p7-tv-sans-lrc.png' });
await rm.evaluate(() => document.querySelectorAll('#list-karaoke [data-play]')[0].click()); await rm.waitForTimeout(800);
ok(await tv.evaluate(() => document.getElementById('nolyrics').classList.contains('hidden')), 'TV : pas de bandeau quand la chanson a un .lrc');
// Régler le décalage efface la pastille
await rm.evaluate(() => document.querySelector('[data-koff="0.25"]').click()); await rm.waitForTimeout(300);
ok(!(await rm.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).karaoke[0].aRegler)), 'pastille effacée après réglage du décalage');
await rm.screenshot({ path: '/tmp/p7-phone.png', fullPage: false });
// Durées audio ↔ .lrc (LRCLIB simulé) : chanson des listes dont la durée d'audio est connue (TCLP_DUREES)
const NEWD = await rm.evaluate(n => TCLP_DUREES[n], NEW);
ok(NEWD > 100, 'durée de l\'audio connue pour le nouveau lien', NEWD);
const LRC = '[00:01.00]un\n[00:03.00]deux';
await rm.route('https://lrclib.net/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(r.request().url().includes('/get?') ? { trackName: 'Quand la musique est bonne', artistName: 'Jean-Jacques Goldman', duration: NEWD + 20, syncedLyrics: LRC } : []) }));
await rm.evaluate(([lrc, n]) => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')); 
  // paroles pas encore vérifiées : une chanson validée (décalage réglé plus haut) n'est plus recherchée
  [d.karaoke[0], d.lyrics[0]].forEach(s => { s.lrc = lrc; s.offset = 0; delete s.verif; delete s.aRegler; delete s.dureeOk; }); localStorage.setItem('tclp-data-v1', JSON.stringify(d)); }, [LRC, NEW]);
await rm.reload(); await rm.waitForTimeout(800);
ok(!/Durée :/.test(await lu('#list-lyrics', 'lyrics')), 'pas d\'alerte tant que la durée du .lrc est inconnue (dernière ligne avant la fin)');
await rm.$eval('#m-durees', e => e.click());
await rm.waitForFunction(() => /écart|Aucun/.test(document.getElementById('m-durees-status').textContent), null, { timeout: 8000 });
ok(/2 durée\(s\) de paroles retrouvée/.test(await rm.textContent('#m-durees-status')), 'durée du .lrc retrouvée sur LRCLIB (copies karaoké et paroles)', await rm.textContent('#m-durees-status'));
ok(/écart/.test(await rm.textContent('#m-durees-status')), 'écart de 20 s signalé');
ok(/⏱ Durée : audio/.test(await lu('#list-lyrics', 'lyrics')), 'pastille « Durée » dans la liste Paroles');
ok((await rm.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).lyrics[0].lrc)).startsWith('[length: '), 'balise [length:] ajoutée au .lrc');
ok(!jsErr.length, 'aucune erreur JS', jsErr);
await b.close(); srv.kill(); process.exit(fails ? 1 : 0);

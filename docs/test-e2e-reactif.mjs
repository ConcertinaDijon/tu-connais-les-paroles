// Test (P23) : appuis ⏪ / ⏩ regroupés, retour visuel, chanson suivante préparée dans un second lecteur, repli si la préparation gêne, mesures du journal.
// YouTube est remplacé par un faux lecteur LENT (chargement complet 1,5 s, saut 0,6 s), un état par lecteur.
// Prérequis : npm i playwright-core peer ; node peer-local.mjs ; python3 -m http.server 8080 (racine du dépôt).
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const faux = () => {
  localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false }));
  window.appels = []; window.lecteurs = {};
  window.YT = { Player: function (id, o) {
    let st = -1, base = 0, since = 0, vid = null, but = 1, t = null, son = true, tampon = false;
    const get = () => base + (st === 1 ? (performance.now() - since) / 1000 : 0);
    const etat = s => { base = get(); st = s; since = performance.now(); setTimeout(() => o.events.onStateChange({ data: s }), 0); };
    const charger = ms => { but = 1; etat(3); clearTimeout(t); t = setTimeout(() => { tampon = true; etat(but); }, ms); };
    const note = (n, x) => window.appels.push(id + ':' + n + (x === undefined ? '' : ':' + x));
    Object.assign(this, {
      playVideo: () => { note('play'); but = 1; if (st === 3 || window.bloque === id) return; tampon ? etat(1) : charger(1500); },
      pauseVideo: () => { note('pause'); but = 2; if (st !== 3) etat(2); }, stopVideo: () => { note('stop'); clearTimeout(t); tampon = false; etat(-1); },
      mute: () => { son = false; }, unMute: () => { son = true; }, setVolume() {},
      loadVideoById: v => { note('load', v.videoId); vid = v.videoId; tampon = false; st = -1; base = v.startSeconds; charger(1500); },
      cueVideoById: v => { note('cue', v.videoId); vid = v.videoId; tampon = false; st = -1; base = v.startSeconds; etat(5); },
      seekTo: s => { note('seek', Math.round(s)); const p = st; st = -1; base = s; if (p === 1 || p === 3) charger(600); else st = p; },
      getCurrentTime: get, getPlayerState: () => st, getDuration: () => 300 });
    window.lecteurs[id] = { etat: () => ({ st, vid, son, t: get() }), gener: () => { clearTimeout(t); etat(3); } };
    setTimeout(o.events.onReady, 0);
  } };
};
const c = await b.newContext({ viewport: { width: 1280, height: 720 } }); await c.addInitScript(faux);
const c2 = await b.newContext({ viewport: { width: 400, height: 860 } }); await c2.addInitScript(faux);
for (const x of [c, c2]) await x.route(/youtube|ytimg|google/, r => r.abort());
const errors = [];
const tv = await c.newPage(); tv.on('pageerror', e => errors.push('TV ' + e.message));
await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const rm = await c2.newPage(); rm.on('pageerror', e => errors.push('RM ' + e.message)); rm.on('dialog', d => d.accept());
const lrc = '[00:10.00]un deux trois quatre\n[00:20.00]cinq six sept huit\n[02:40.00]neuf dix onze douze\n[02:50.00]fin de la chanson';
await rm.addInitScript(lrc => {
  if (localStorage.getItem('tclp-data-v1')) return;
  const s = (p, n, x) => Object.assign({ id: p + n, yt: (p + n + 'aaaaaaaaaaa').slice(0, 11), title: 'Titre ' + p + n, artist: 'Artiste ' + n, start: 30 }, x);
  localStorage.setItem('tclp-data-v1', JSON.stringify({ karaoke: [1, 2, 3, 4].map(n => s('k', n)), blind: [1, 2, 3].map(n => s('b', n)), lyrics: [1, 2].map(n => s('l', n, { lrc, start: 0 })) }));
}, lrc);
await rm.goto('http://localhost:8080/remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const ok = (cond, label) => { console.log((cond ? 'OK   ' : 'ÉCHEC ') + label); if (!cond) process.exitCode = 1; };
const appels = () => tv.evaluate(() => window.appels.splice(0));
const lect = id => tv.evaluate(id => window.lecteurs[id] && window.lecteurs[id].etat(), id);
const journal = () => tv.evaluate(() => JSON.parse(localStorage.getItem('tclp-journal') || '[]').map(e => e.m + (e.x ? ' [' + e.x + ']' : '')));
const mesures = async () => (await journal()).filter(x => x.includes('repartie'));
const joue = id => tv.waitForFunction(id => window.lecteurs[id] && window.lecteurs[id].etat().st === 1, id, { timeout: 8000 });

// 1. Lancement, puis trois appuis rapprochés
await rm.evaluate(() => { document.querySelector('#list-karaoke [data-play="0"]').click(); });
await tv.waitForFunction(() => document.getElementById('saut').textContent.includes('Chargement') && !document.getElementById('saut').classList.contains('hidden'), null, { timeout: 3000 });
ok(true, 'TV : « ⏳ Chargement… » pendant l\'attente');
await joue('yt'); await tv.waitForTimeout(1500);
ok((await mesures()).some(x => /Lancement : musique repartie en 1,[4-9] s \[chargement complet\]/.test(x)), 'journal : durée du 1er lancement (' + (await mesures()).at(-1) + ')');
await appels();
const av = (await lect('yt')).t;
await rm.evaluate(async () => { const x = document.querySelector('[data-cmd="rel"][data-d="10"]'); for (let i = 0; i < 3; i++) { x.click(); await new Promise(r => setTimeout(r, 150)); } });
await tv.waitForTimeout(100);
ok((await tv.textContent('#saut')) === '⏩ +30 s' && await tv.isVisible('#saut'), 'TV : « ⏩ +30 s » affiché tout de suite');
await tv.waitForTimeout(1500);
const sauts = (await appels()).filter(x => x.includes(':seek:')), ap = (await lect('yt')).t;
ok(sauts.length === 1 && ap - av > 29 && ap - av < 33, 'trois appuis = un seul saut de 30 s (' + sauts.join(' ') + ')');
ok((await mesures()).some(x => /\+30 s \(3 appuis\) : musique repartie/.test(x)), 'journal : durée du saut (' + (await mesures()).at(-1) + ')');
await rm.evaluate(() => { document.querySelector('[data-cmd="rel"][data-d="10"]').click(); document.querySelector('[data-cmd="rel"][data-d="-10"]').click(); }); await tv.waitForTimeout(600);
ok(!(await appels()).some(x => x.includes(':seek:')), 'avancer puis reculer : aucun saut inutile');

// 2. Chanson suivante préparée dans le second lecteur
await tv.waitForFunction(() => window.lecteurs.yt2 && window.lecteurs.yt2.etat().st === 2, null, { timeout: 12000 });
let p = await lect('yt2'); ok(p.vid === 'k2aaaaaaaaa' && !p.son && p.t < 0.5, 'chanson suivante prête, muette, en pause au début');
ok((await lect('yt')).st === 1, 'la chanson en cours continue');
await appels();
await rm.evaluate(() => document.getElementById('k-next').click()); await joue('yt2'); await tv.waitForTimeout(400);
p = await lect('yt2'); ok(p.son && (await lect('yt')).st === -1, 'suivante : son rétabli, ancien lecteur arrêté ' + JSON.stringify([p, await lect('yt')]));
{ const a = await appels(); ok(!a.some(x => x.includes(':load:')), 'suivante : aucun rechargement (' + a.join(' ') + ')'); }
ok((await mesures()).some(x => /Lancement : musique repartie en 0,[0-4] s \[préchargée\]/.test(x)), 'journal : ' + (await mesures()).at(-1));
ok(await tv.evaluate(() => !document.getElementById('ec2').classList.contains('prep') && document.getElementById('ec1').classList.contains('prep')), 'TV : le bon lecteur est affiché');

// 3. Le lecteur suivant ne démarre pas : repli sur un chargement complet, puis plus de préchargement
await tv.waitForFunction(() => window.lecteurs.yt.etat().st === 2, null, { timeout: 12000 });
await tv.evaluate(() => { window.bloque = 'yt'; });
await rm.evaluate(() => document.getElementById('k-next').click()); await joue('yt'); await tv.waitForTimeout(500);
p = await lect('yt'); ok(p.vid === 'k3aaaaaaaaa' && p.son, 'préparation ratée : la chanson est chargée normalement');
ok((await journal()).some(x => x.includes('Préchargement de la chanson suivante arrêté')), 'journal : préchargement arrêté');
await appels(); await tv.waitForTimeout(8000);
ok(!(await appels()).some(x => x.startsWith('yt2:load')), 'plus de préchargement ensuite');

// 4. TCLP et blind test sur une TV rechargée ; la chanson en cours est gênée → préchargement coupé
await tv.reload(); await tv.click('#start-btn'); await rm.waitForSelector('#dot.on', { timeout: 20000 }); await tv.waitForTimeout(1500);
await rm.evaluate(() => { document.querySelector('nav [data-tab=lyrics]').click(); document.querySelector('#list-lyrics [data-play="0"]').click(); }); await tv.waitForTimeout(500); await appels();
await rm.evaluate(() => document.getElementById('l-start').click()); await joue('yt');
let a = await appels(); ok(!a.some(x => x.includes(':load:')) && a.includes('yt:play'), 'TCLP : chanson déjà en place, lancée sans la recharger');
await tv.waitForFunction(() => window.lecteurs.yt2 && window.lecteurs.yt2.etat().st === 2, null, { timeout: 12000 });
ok((await lect('yt2')).vid === 'l2aaaaaaaaa', 'TCLP : chanson suivante préparée');
await rm.evaluate(() => { document.querySelector('nav [data-tab=blind]').click(); document.querySelector('#list-blind [data-play="0"]').click(); }); await joue('yt');
await tv.waitForFunction(() => window.lecteurs.yt2.etat().vid === 'b2aaaaaaaaa' && window.lecteurs.yt2.etat().st === 3, null, { timeout: 12000 });
await tv.evaluate(() => window.lecteurs.yt.gener()); await tv.waitForTimeout(1200);
ok((await journal()).at(-1).includes('gênée') && (await lect('yt2')).st === -1, 'chanson en cours gênée : préchargement coupé ' + JSON.stringify([(await journal()).slice(-2), await lect('yt'), await lect('yt2')]));

// 5. Réglage décoché : rien n'est préparé
await tv.reload(); await tv.click('#start-btn'); await rm.waitForSelector('#dot.on', { timeout: 20000 }); await tv.waitForTimeout(1500);
await rm.evaluate(() => { const x = document.getElementById('d-precharge'); x.checked = false; x.onchange({ target: x }); document.querySelector('#list-blind [data-play="0"]').click(); });
await joue('yt'); await tv.waitForTimeout(8500);
ok(!(await lect('yt2')), 'réglage décoché : aucun second lecteur');
ok(!errors.length, 'aucune erreur JS ' + errors.join(' | '));
await b.close();

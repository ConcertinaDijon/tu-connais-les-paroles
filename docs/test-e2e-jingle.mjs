// Test : annonce de session. « Démarrer la session » : la TV joue sons/jingle.mp3 et annonce le jeu puis le thème (session 59).
// Le 1er morceau part ensuite directement. Une session enregistrée avec l'ancien c.jingle garde le jingle avant le 1er morceau.
// Prérequis : npm i peer playwright-core ; python3 -m http.server 8080 à la racine ; Chrome dans /usr/bin/google-chrome (ou CHROME=...).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
// Faux lecteur YouTube (le bac à sable n'a pas accès à youtube.com) : note chaque appel avec son heure
const fakeYT = () => {
  window.__yt = [];
  const log = (k, a) => window.__yt.push({ k, id: a && a.videoId, at: performance.now() });
  window.YT = { Player: function (el, o) {
    let st = -1;
    Object.assign(this, { loadVideoById: a => { log('load', a); st = 1; }, cueVideoById: a => { log('cue', a); st = 5; }, playVideo: () => { log('play'); st = 1; },
      pauseVideo: () => { log('pause'); st = 2; }, stopVideo: () => {}, unMute: () => {}, setVolume: () => {}, seekTo: () => {}, getCurrentTime: () => 0, getPlayerState: () => st, getDuration: () => 200 });
    setTimeout(() => o.events.onReady(), 50);
  } };
};
const logs = [], fails = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + extra); if (!ok) fails.push(n); };
const mk = async (vp, mobile, init) => { const c = await b.newContext({ viewport: vp, isMobile: mobile }); await c.addInitScript(peerCfg); if (init) await c.addInitScript(init); const p = await c.newPage(); p.on('pageerror', e => logs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await mk({ width: 1280, height: 720 }, false, fakeYT); await tv.goto('http://localhost:8080/tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
await tv.evaluate(() => { window.__sons = []; const p = TCLP.sons.play; TCLP.sons.play = (k, c) => { window.__sons.push({ k, at: performance.now() }); return p(k, c); }; });
const code = await tv.textContent('#code');
const rm = await mk({ width: 400, height: 860 }, true); await rm.goto('http://localhost:8080/remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const rc = async sel => { await rm.$eval(sel, e => e.click()); await rm.waitForTimeout(250); };
check('jingle.mp3 présent dans les sons chargés', await tv.evaluate(() => TCLP.sons.fichiers().jingle === 'jingle.mp3'));
check('jingle.mp3 servi', await tv.evaluate(() => fetch('sons/jingle.mp3').then(r => r.ok)));
// Une session de 2 chansons de karaoké
await rc('nav [data-tab=karaoke]');
await rm.evaluate(() => document.querySelector('[data-mode=prep]') && document.querySelector('[data-mode=prep]').click());
await rc('[data-bulk=karaoke]');
await rm.$eval('#bulk-more', d => d.open = true); await rm.fill('#bulk-text', 'https://youtu.be/aaaaaaaaaaa | Chanson Un | Artiste\nhttps://youtu.be/bbbbbbbbbbb | Chanson Deux | Artiste');
await rc('#dlg-bulk button[value=ok]');
await rm.evaluate(() => document.querySelector('[data-mode=anim]') && document.querySelector('[data-mode=anim]').click());
await tv.evaluate(() => { window.__yt = []; window.__sons = []; });
await rc('#sess-go-karaoke');
await tv.waitForTimeout(300); await tv.screenshot({ path: '/tmp/jingle-1.png' });
let s = await tv.evaluate(() => ({ yt: window.__yt, sons: window.__sons }));
check('« Démarrer la session » : jingle joué tout de suite par la TV', s.sons.some(x => x.k === 'jingle'), JSON.stringify(s.sons.map(x => x.k)));
check('« Démarrer la session » : aucune vidéo lancée', !s.yt.some(x => x.k === 'play' || x.k === 'load'), JSON.stringify(s.yt.map(x => x.k)));
await tv.waitForTimeout(1200); await tv.screenshot({ path: '/tmp/jingle-2.png' });
const jt = await tv.evaluate(() => { const e = document.getElementById('jingle'); const q = c => (e.querySelector(c) || {}).textContent || '';
  return { vis: !e.classList.contains('hidden'), zone: e.dataset.zone, game: q('.jg-game'), lbl: q('.jg-theme-lbl'), theme: q('.jg-title'), n: q('.jg-sub') }; });
check('annonce : le jeu, le thème et « Préparez-vous ! », aux couleurs du jeu', jt.vis && jt.zone === 'karaoke' && /Karaoké/.test(jt.game) && jt.lbl === 'Thème' && /Liste collée/.test(jt.theme) && jt.n === 'Préparez-vous !', JSON.stringify(jt));
await tv.waitForTimeout(500); await tv.screenshot({ path: '/tmp/jingle-3.png' });
await tv.waitForTimeout(1800);
check('annonce retirée après le jingle', await tv.evaluate(() => document.getElementById('jingle').classList.contains('hidden')));
await tv.evaluate(() => { window.__yt = []; window.__sons = []; });
await rc('#k-next'); await tv.waitForTimeout(800);
s = await tv.evaluate(() => ({ yt: window.__yt, sons: window.__sons }));
check('1er morceau : pas de 2e jingle, lancement direct', !s.sons.some(x => x.k === 'jingle') && s.yt.some(x => x.k === 'load' && x.id === 'aaaaaaaaaaa'), JSON.stringify({ yt: s.yt.map(x => x.k), sons: s.sons.map(x => x.k) }));
// Ancien fonctionnement (session démarrée avant la mise à jour : c.jingle enregistré) : jingle puis vidéo ~3,2 s plus tard
await rm.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')); d.sessions.karaoke.jingle = true; localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await rm.reload(); await rm.waitForSelector('#dot.on', { timeout: 15000 }); await rm.waitForTimeout(500);
await rc('nav [data-tab=karaoke]');
await tv.evaluate(() => { window.__yt = []; window.__sons = []; });
await rc('#k-next'); await tv.waitForTimeout(4000);
s = await tv.evaluate(() => ({ yt: window.__yt, sons: window.__sons }));
const pl = s.yt.find(x => x.k === 'play'), j = s.sons.find(x => x.k === 'jingle');
check('ancienne session : vidéo préparée puis lancée après le jingle (~3,2 s)', s.yt.some(x => x.k === 'cue' && x.id === 'bbbbbbbbbbb') && pl && j && pl.at - j.at > 3000 && pl.at - j.at < 3800, pl && j ? Math.round(pl.at - j.at) + ' ms' : JSON.stringify(s));
// Bouton « 🎺 Jingle » : son + animation à la demande
await tv.evaluate(() => { window.__sons = []; });
await rc('#sfx-jingle'); await tv.waitForTimeout(600);
const man = await tv.evaluate(() => ({ sons: window.__sons.map(x => x.k), vis: !document.getElementById('jingle').classList.contains('hidden') }));
check('bouton 🎺 Jingle : son et animation sur la TV', man.sons.includes('jingle') && man.vis, JSON.stringify(man));
check('bouton 🎺 Jingle : gros, dans la barre « Sur la TV », hors des effets', await rm.$eval('#sfx-jingle', e => { const r = e.getBoundingClientRect(); return !!e.closest('.tr-main') && !e.closest('#sfx-bar') && r.height >= 48 && r.width > 200; }));
await rm.screenshot({ path: '/tmp/p24-telecommande.png' });
// P24 : fin de session = scores + jingle, sans l'animation qui les cacherait
const raz = () => tv.evaluate(() => { window.__yt = []; window.__sons = []; });
const etat = () => tv.evaluate(() => ({ jingles: window.__sons.filter(x => x.k === 'jingle').length, anim: !document.getElementById('jingle').classList.contains('hidden'), titre: document.querySelector('#jingle .jg-title') ? document.querySelector('#jingle .jg-title').textContent : '',
  scores: !document.getElementById('scores').classList.contains('hidden') && document.getElementById('scores').textContent, yt: window.__yt.map(x => x.k) }));
await raz(); await rc('#k-next'); await tv.waitForTimeout(700); let e = await etat();
check('plus de chanson dans la session : scores et jingle ensemble, sans animation', e.jingles === 1 && !e.anim && /Fin de la session/.test(e.scores), JSON.stringify(e));
await tv.screenshot({ path: '/tmp/p24-fin.png' });
// Chanson d'un autre jeu : jingle, puis la chanson 3,2 s plus tard ; même jeu ensuite : rien
const ajoute = async (jeu, id) => { await rc(`nav [data-tab=${jeu}]`); await rm.evaluate(() => [...document.querySelectorAll('[data-mode=prep]')].forEach(b => b.click())); await rc(`[data-bulk=${jeu}]`); await rm.$eval('#bulk-more', d => d.open = true);
  await rm.fill('#bulk-text', `https://youtu.be/${id}1 | Titre A | Artiste A\nhttps://youtu.be/${id}2 | Titre B | Artiste B`); await rc('#dlg-bulk button[value=ok]'); await rm.evaluate(() => [...document.querySelectorAll('[data-mode=anim]')].forEach(b => b.click())); };
await ajoute('blind', 'cccccccccc');
await raz(); await rc('#list-blind [data-play="0"]'); await tv.waitForTimeout(700); e = await etat();
check('karaoké → blind test : jingle avec le nom du jeu, vidéo pas encore lancée', e.jingles === 1 && e.anim && /Blind test/.test(e.titre) && !e.yt.includes('play') && !e.yt.includes('load'), JSON.stringify(e));
await tv.waitForTimeout(3300); e = await etat();
check('puis la vidéo démarre', e.yt.includes('play') && !e.anim, JSON.stringify(e));
await raz(); await rc('#b-next'); await tv.waitForTimeout(700); e = await etat();
check('chanson suivante du même jeu : pas de jingle', e.jingles === 0 && !e.anim, JSON.stringify(e));
// Le jeu en cours survit au rechargement de la télécommande
await rm.reload(); await rm.waitForSelector('#dot.on', { timeout: 15000 }); await rm.waitForTimeout(500); await rc('nav [data-tab=blind]');
await raz(); await rc('#list-blind [data-play="1"]'); await tv.waitForTimeout(700); e = await etat();
check('après rechargement, même jeu : pas de jingle', e.jingles === 0, JSON.stringify(e));
await raz(); await rc('#b-next'); await tv.waitForTimeout(700); e = await etat();
check('liste finie sans session : scores et jingle', e.jingles === 1 && !e.anim && /Scores/.test(e.scores), JSON.stringify(e));
await raz(); await rc('#b-next'); await tv.waitForTimeout(500); e = await etat();
check('nouvel appui : pas de second jingle', e.jingles === 0, JSON.stringify(e));
// « Démarrer la session » d'un autre jeu : un seul jingle, pas de second au 1er morceau
await rc('nav [data-tab=karaoke]'); await raz(); await rm.evaluate(() => { data.histo = []; save(); }); await rc('#sess-go-karaoke'); await tv.waitForTimeout(3400); await rc('#k-next'); await tv.waitForTimeout(700); e = await etat();
check('nouvelle session d\'un autre jeu : un seul jingle', e.jingles === 1 && e.yt.includes('load'), JSON.stringify(e));
check('TV et animateur : même version, pas d\'alerte', !/autre version/.test(await rm.textContent('#global-alert')));
// TV restée ouverte sur une ancienne version : l'animateur prévient
const rm2 = await mk({ width: 400, height: 860 }, true);
await rm2.route('**/js/common.js', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/const VERSION = '[^']*'/, "const VERSION = 'future'") }); });
await rm2.goto('http://localhost:8080/remote.html?room=' + code); await rm2.waitForSelector('#dot.on', { timeout: 15000 }); await rm2.waitForTimeout(800);
check('version différente : alerte « rechargez la page de la TV »', /rechargez la page de la TV/.test(await rm2.textContent('#global-alert')), await rm2.textContent('#global-alert'));
check('aucune erreur JS', !logs.length, logs.join(' | '));
console.log(fails.length ? 'ÉCHECS : ' + fails.length : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails.length ? 1 : 0);

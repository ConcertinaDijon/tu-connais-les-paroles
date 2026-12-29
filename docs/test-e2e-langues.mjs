// Test P25 : la langue de la dictée suit la chanson (listes fournies ou fiche), le joueur la change d'un toucher, chaque écoute
// de la reconnaissance vocale est comparée, et une faute de frappe est comptée juste au TCLP sur la TV (jamais un autre mot réel).
// Prérequis : voir test-e2e-connexion.mjs (serveur PeerJS local lancé par le test, http.server 8080, Chrome).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
const jsErr = [];
// Reconnaissance simulée : note la langue demandée, puis « entend » les écoutes de window.__dit (une liste : la 1re est la plus probable)
const fakeSR = () => {
  window.__langs = [];
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { window.__langs.push(this.lang + '/' + this.maxAlternatives); const dit = window.__dit; window.__dit = null;
      if (dit) setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [Object.assign(dit.map(t => ({ transcript: t })), { isFinal: true })] }), 60); }
    stop() { setTimeout(() => this.onend && this.onend(), 20); }
  };
};
const mob = { viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true };
const mk = async (o, ...init) => { const c = await b.newContext(o); for (const f of [peerCfg, ...init]) await c.addInitScript(f); const p = await c.newPage(); p.on('pageerror', e => jsErr.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tv = await mk({ viewport: { width: 1280, height: 720 } });
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const preset = () => { if (localStorage.getItem('tclp-data-v1')) return; localStorage.setItem('tclp-data-v1', JSON.stringify({ karaoke: [], teams: [], players: {},      // ancien format : aucun champ lang
  blind: [{ id: 'b1', yt: 'aaaaaaaaaaa', title: 'Baile de Verão', artist: 'José Malhoa' }, { id: 'b2', yt: 'bbbbbbbbbbb', title: 'Halo', artist: 'Beyoncé' }, { id: 'b3', yt: 'ccccccccccc', title: 'Chanson inconnue', artist: 'Moi' }],
  lyrics: [{ id: 'l1', title: 'Cantiga de teste', artist: 'Eu', lrc: '[00:00.30]Linha um\n[00:01.50]o meu coração é teu\n[00:05.00]fim', hideIndex: 1, hideManual: true }],
  settings: { levels: false, precharge: false }, cur: { karaoke: null, blind: null, lyrics: null } })); };
const rm = await mk({ viewport: { width: 400, height: 860 }, isMobile: true, hasTouch: true }, preset); await rm.goto(BASE + 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const pl = await mk(mob, fakeSR); await pl.goto(BASE + 'player.html?room=' + code);
await pl.fill('#pseudo', 'Bob'); await pl.$eval('.av-btn[data-id=mj]', e => e.click()); await pl.click('#join-btn'); await pl.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 });
const pilule = zone => pl.$eval(zone + ' [data-langues] .on', e => e.textContent), langs = () => pl.evaluate(() => window.__langs);
const dicter = async (btn, ...dit) => { await pl.evaluate(d => { window.__dit = d; }, dit); await pl.dispatchEvent(btn, 'pointerdown', { pointerId: 1, isPrimary: true }); await pl.waitForTimeout(250); await pl.dispatchEvent(btn, 'pointerup', { pointerId: 1, isPrimary: true }); await pl.waitForTimeout(100); };
const lancer = (jeu, i) => rm.$eval(`#list-${jeu} [data-play="${i}"]`, e => e.click());

// 1) Blind test : portugais deviné, autre écoute comptée, puis anglais, puis français par défaut
await rm.$eval('nav [data-tab=blind]', e => e.click()); await lancer('blind', 0);
await pl.waitForSelector('#a-mic', { state: 'visible', timeout: 8000 });
ok(await until(async () => await pilule('#blind-box') === 'PT'), 'chanson portugaise des listes : pilule PT');
await pl.screenshot({ path: '/tmp/p25-blind.png' });
await dicter('#a-mic', 'baila de verdade', 'baile de verao');
ok((await langs()).at(-1) === 'pt-PT/3', 'dictée en pt-PT, 3 écoutes demandées', await langs());
ok(await until(() => pl.$eval('#c-t', e => e.classList.contains('ok'))), 'titre trouvé grâce à la 2e écoute');
await pl.click('#blind-box [data-l=fr]'); ok(await pilule('#blind-box') === 'FR', 'un toucher passe en FR');
await dicter('#a-mic', 'je ne sais pas'); ok((await langs()).at(-1) === 'fr-FR/3', 'dictée suivante en fr-FR');
await lancer('blind', 1); ok(await until(async () => await pilule('#blind-box') === 'EN'), 'chanson suivante en anglais : pilule EN, le choix du joueur est oublié');
await pl.evaluate(() => { document.getElementById('a-manual').open = true; }); await pl.fill('#a-title', 'the hallo'); await pl.fill('#a-artist', 'beyonse'); await pl.click('#a-send');
ok(await until(async () => /titre \+ .*artiste/.test(await pl.textContent('#a-status'))), 'réponse écrite avec fautes : titre et artiste justes', await pl.textContent('#a-status'));
await lancer('blind', 2); ok(await until(async () => await pilule('#blind-box') === 'FR'), 'chanson inconnue : français par défaut');

// 2) Fiche de la chanson : langue choisie par l'animateur, gardée et envoyée au candidat
await rm.$eval('nav [data-tab=lyrics]', e => e.click()); await rm.$eval('#list-lyrics [data-edit="0"]', e => e.click());
ok(await rm.$eval('#dlg-form [name=lang]', e => e.value === '' && e.options[0].textContent === 'Automatique (français)'), 'fiche : « Automatique (français) »');
await rm.selectOption('#dlg-form [name=lang]', 'pt'); await rm.$eval('#dlg-ok', e => e.click());
ok(await until(() => rm.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')).lyrics[0].lang === 'pt')), 'langue enregistrée avec la chanson');
await lancer('lyrics', 0); await rm.waitForTimeout(400); await rm.$eval('#l-start', e => e.click());
ok(await until(() => tv.evaluate(() => document.querySelectorAll('#lyrics .w.blank').length === 5), 8000), 'TV : 5 mots cachés');
await rm.selectOption('#l-cand', { label: 'Bob' }); await pl.waitForSelector('#lc-mic', { state: 'visible', timeout: 5000 });
ok(await pilule('#lc-box') === 'PT', 'candidat : pilule PT'); await pl.screenshot({ path: '/tmp/p25-candidat.png' });
await dicter('#lc-mic', 'o meu canção é teu', 'o meu coração é teu'); ok((await langs()).at(-1) === 'pt-PT/3', 'candidat : dictée en pt-PT');
ok(await pl.inputValue('#lc-text') === 'o meu canção é teu', 'le champ montre la 1re écoute');
await pl.click('#lc-send'); ok(await until(async () => await rm.inputValue('#l-prop') === 'o meu coração é teu'), 'animateur : la 2e écoute, juste, est retenue', await rm.textContent('#l-heard'));
ok(await until(async () => /Reçue/.test(await pl.textContent('#lc-status'))) && !/coração/.test(await pl.textContent('#lc-status')), 'le téléphone n\'apprend pas la bonne écoute');
await pl.fill('#lc-text', 'o meu canção é teu'); await pl.click('#lc-send');
ok(await until(async () => await rm.inputValue('#l-prop') === 'o meu canção é teu'), 'texte retouché à la main : pris tel quel');
await rm.waitForFunction(() => Object.keys(TCLP.dico.mots).length === 3);
const cases = () => tv.evaluate(() => [...document.querySelectorAll('#lyrics .w')].filter(e => /good|bad/.test(e.className)).map(e => e.classList.contains('good') ? 1 : 0).join(''));
await rm.$eval('#l-check', e => e.click()); ok(await until(async () => await cases() === '11011', 9000), 'TV : « canção » pour « coração » reste faux (mot réel)', await cases());
await rm.$eval('#l-reset', e => e.click()); await until(() => tv.evaluate(() => document.querySelectorAll('#lyrics .w.blank').length === 5), 8000);
await pl.waitForSelector('#lc-text', { state: 'visible', timeout: 5000 }); await pl.fill('#lc-text', 'o meu corasão e teu'); await pl.click('#lc-send');
await until(async () => await rm.inputValue('#l-prop') === 'o meu corasão e teu'); await rm.$eval('#l-check', e => e.click());
ok(await until(async () => await cases() === '11111', 9000), 'TV : « corasão » (faute de frappe) compte juste', await cases());
ok(await until(() => rm.evaluate(() => (Object.values(JSON.parse(localStorage.getItem('tclp-data-v1')).players)[0].sc || {}).lyrics === 1), 9000), 'point donné au candidat');
ok(await pl.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'téléphone de 360 px : rien ne dépasse');
ok(!jsErr.length, 'aucune erreur JS', jsErr);
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK'); await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

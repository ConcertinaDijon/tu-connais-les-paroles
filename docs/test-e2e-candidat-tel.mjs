// Test P20 : le candidat TCLP répond depuis son téléphone, par écrit puis par dictée simulée (corrigée à la main avant l'envoi).
// Trois candidats : Alice (navigateur sans reconnaissance vocale), Lili (l'animateur dans un onglet joueur du même navigateur,
// micro refusé), Bob (dictée simulée). La solution n'arrive jamais sur les téléphones avant la vérification.
// Prérequis : voir test-e2e-connexion.mjs (serveur PeerJS local lancé par le test, http.server 8080, Chrome).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const BASE = 'http://localhost:8080/';
const srv = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const peerCfg = () => localStorage.setItem('tclp-peer', JSON.stringify({ host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }));
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };
const jsErr = [];
const TRUTH = "je n'ai pas oublié ta voix";
// Reconnaissance vocale simulée : chaque start() « entend » la phrase suivante de window.__srPhrases (provisoire puis finale),
// ou refuse le micro si window.__srMode === 'deny'. Les messages reçus par le téléphone sont gardés pour chercher la solution.
const fakeSR = () => {
  class FakeSR {
    start() {
      this.ended = false; window.__srStarts = (window.__srStarts || 0) + 1;
      const fin = () => { if (!this.ended) { this.ended = true; this.onend && this.onend(); } };
      if (window.__srMode === 'deny') { setTimeout(() => { this.onerror && this.onerror({ error: 'not-allowed' }); fin(); }, 30); return; }
      const ph = (window.__srPhrases || []).shift();
      const ev = (t, f) => ({ resultIndex: 0, results: [Object.assign([{ transcript: t, confidence: 0.9 }], { isFinal: f })] });
      if (ph) { setTimeout(() => this.onresult && this.onresult(ev(ph.split(' ')[0], false)), 40); setTimeout(() => this.onresult && this.onresult(ev(ph, true)), 120); }
      setTimeout(fin, 220);
    }
    stop() { setTimeout(() => { if (!this.ended) { this.ended = true; this.onend && this.onend(); } }, 20); }
  }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
};
const noSR = () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; };
// Espion : tout ce que le téléphone reçoit par PeerJS (gestionnaires « data » des liaisons), gardé en JSON dans window.__recu.
const spy = () => { window.__recu = '';
  const arme = () => { const P = window.Peer; if (!P) return setTimeout(arme, 10);
    const co = P.prototype.connect; P.prototype.connect = function (...a) { const c = co.apply(this, a), on = c.on.bind(c);
      c.on = (ev, f) => on(ev, ev === 'data' ? m => { try { window.__recu += JSON.stringify(m); } catch (e) {} f(m); } : f); return c; }; };
  arme(); };
async function mk(ctx, name, ...init) { for (const f of init) await ctx.addInitScript(f); const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); return p; }
const tvCtx = await b.newContext({ viewport: { width: 1280, height: 720 } }); await tvCtx.addInitScript(peerCfg);
const tv = await mk(tvCtx, 'TV');
await tv.goto(BASE + 'tv.html'); await tv.click('#start-btn');
await tv.waitForFunction(() => document.getElementById('conn-state').textContent.includes('attente'), null, { timeout: 15000 });
const code = await tv.textContent('#code');
const mob = { viewport: { width: 400, height: 860 }, isMobile: true, hasTouch: true };
const preset = () => { if (localStorage.getItem('tclp-data-v1')) return; localStorage.setItem('tclp-data-v1', JSON.stringify({ karaoke: [], blind: [], teams: [], players: {},
  lyrics: [{ id: 'l1', title: 'Chanson test', artist: 'Moi', lrc: "[00:00.30]Première ligne ici\n[00:01.50]je n'ai pas oublié ta voix\n[00:05.00]fin de la chanson", hideIndex: 1, hideManual: true }],
  settings: { levels: false, hostPlays: true, hostTab: 'onglet' }, cur: { karaoke: null, blind: null, lyrics: null } })); };
// Animateur : télécommande + onglet joueur « Lili » dans le même navigateur (session 68)
const hostCtx = await b.newContext(mob); await hostCtx.addInitScript(peerCfg); await hostCtx.addInitScript(preset);
const rm = await mk(hostCtx, 'HOST'); await rm.goto(BASE + 'remote.html?room=' + code); await rm.waitForSelector('#dot.on', { timeout: 15000 });
const P = {};
const join = async (p, n) => { await p.goto(BASE + 'player.html?room=' + code); await p.fill('#pseudo', n); await p.$eval('.av-btn[data-id=mj]', e => e.click()); await p.click('#join-btn'); await p.waitForSelector('#s-game:not(.hidden)', { timeout: 15000 }); P[n] = p; };
{ const c = await b.newContext(mob); await c.addInitScript(peerCfg); await join(await mk(c, 'Alice', noSR, spy), 'Alice'); }
{ const c = await b.newContext(mob); await c.addInitScript(peerCfg); await join(await mk(c, 'Bob', fakeSR, spy), 'Bob'); }
{ const p = await hostCtx.newPage(); p.on('pageerror', e => jsErr.push('Lili: ' + e.message)); await p.addInitScript(fakeSR); await p.addInitScript(() => { window.__srMode = 'deny'; }); await join(p, 'Lili'); }
const idOf = n => P[n].evaluate(() => JSON.parse(localStorage.getItem('tclp-player')).id);
await rm.bringToFront();
await rm.$eval('nav [data-tab=lyrics]', e => e.click());
await rm.evaluate(() => { const l = [...document.querySelectorAll('#list-lyrics [data-play]')]; l[l.length - 1].click(); });
await rm.waitForTimeout(500);
await rm.$eval('#l-start', e => e.click());
ok(await until(() => tv.evaluate(() => document.querySelectorAll('#lyrics .w.blank').length === 7), 8000), 'TV : ligne cachée (7 blancs)');
const prop = () => rm.inputValue('#l-prop');
const status = n => P[n].textContent('#lc-status');
const choose = async n => { await rm.selectOption('#l-cand', await idOf(n)); return until(() => P[n].$eval('#lc-box', e => !e.classList.contains('hidden')), 5000); };

// 1) Alice : pas de reconnaissance vocale → message clair, champ d'écriture visible tout de suite
ok(await choose('Alice'), 'Alice candidate : « C\'est à toi » affiché');
ok(await P.Alice.$eval('#lc-mic', e => e.classList.contains('hidden')), 'Alice : bouton micro caché (navigateur sans dictée)');
ok(/pas disponible/.test(await P.Alice.textContent('#lc-micinfo')), 'Alice : message « dictée pas disponible »', await P.Alice.textContent('#lc-micinfo'));
ok(await P.Alice.isVisible('#lc-text') && await P.Alice.isVisible('#lc-send'), 'Alice : champ et bouton Envoyer visibles sans rien déplier');
ok(await P.Bob.$eval('#lc-box', e => e.classList.contains('hidden')), 'Bob ne voit pas la zone candidat');
await P.Alice.fill('#lc-text', 'je ne sais plus'); await P.Alice.click('#lc-send');
ok(await until(async () => (await prop()) === 'je ne sais plus', 4000), 'écrit : la réponse d\'Alice arrive chez l\'animateur');
ok(await until(async () => /Reçue/.test(await status('Alice')), 4000), 'Alice : accusé « Reçue par l\'animateur »', await status('Alice'));

// 2) Lili = l'animateur dans son onglet joueur, micro refusé
ok(await choose('Lili'), 'Lili (animateur, onglet joueur) candidate : zone affichée');
await P.Lili.bringToFront();
await P.Lili.dispatchEvent('#lc-mic', 'pointerdown', { pointerId: 1, isPrimary: true });
await P.Lili.waitForTimeout(300); await P.Lili.dispatchEvent('#lc-mic', 'pointerup', { pointerId: 1, isPrimary: true });
ok(await until(async () => /Micro refusé/.test(await status('Lili')), 3000), 'Lili : message « Micro refusé » clair', await status('Lili'));
ok(await P.Lili.$eval('#lc-mic', e => e.disabled), 'Lili : bouton micro grisé après le refus');
await P.Lili.fill('#lc-text', 'je n\'ai rien oublié'); await P.Lili.press('#lc-text', 'Enter');
ok(await until(async () => (await prop()) === 'je n\'ai rien oublié', 4000), 'onglet joueur de l\'animateur : réponse reçue (touche Entrée)');
await rm.bringToFront();

// 3) Bob : dictée simulée, puis correction à la main avant l'envoi
ok(await choose('Bob'), 'Bob candidat : zone affichée');
const recu = await P.Bob.evaluate(() => window.__recu) + await P.Alice.evaluate(() => window.__recu);
ok(/pstate/.test(recu) && /lcand/.test(recu) && !/oubli/.test(recu), 'aucun message reçu par les téléphones ne contient la solution', recu.length);
ok(!/oubli/.test(await P.Bob.evaluate(() => document.body.innerText + JSON.stringify(localStorage))), 'Bob : rien de la solution à l\'écran ni dans le stockage');
await rm.fill('#l-prop', 'texte de l\'animateur');
await P.Bob.evaluate(() => { window.__srPhrases = ["je n'ai pas", 'oublié ta voie']; });
await P.Bob.dispatchEvent('#lc-mic', 'pointerdown', { pointerId: 1, isPrimary: true });
ok(await until(() => P.Bob.$eval('#lc-mic', e => e.classList.contains('on')), 2000), 'Bob : bouton micro « J\'écoute » pendant l\'appui');
await P.Bob.waitForTimeout(900);
await P.Bob.dispatchEvent('#lc-mic', 'pointerup', { pointerId: 1, isPrimary: true });
ok(await until(async () => (await P.Bob.inputValue('#lc-text')) === "je n'ai pas oublié ta voie", 3000), 'dictée : les deux phrases reconnues s\'ajoutent dans le champ', await P.Bob.inputValue('#lc-text'));
ok(await until(async () => /Relis/.test(await status('Bob')), 2000), 'Bob : invité à relire avant d\'envoyer', await status('Bob'));
await P.Bob.screenshot({ path: '/tmp/p20-bob-dictee.png' });
ok((await prop()) === 'texte de l\'animateur', 'rien n\'est envoyé tant que Bob n\'a pas touché Envoyer');
await P.Bob.fill('#lc-text', TRUTH);                                        // correction à la main : « voie » → « voix »
await P.Bob.click('#lc-send');
ok(await until(async () => (await prop()) === TRUTH, 4000), 'la réponse corrigée remplace la proposition de l\'animateur', await prop());
ok(await until(async () => /Reçue/.test(await status('Bob')), 4000), 'Bob : accusé de réception');
await P.Bob.screenshot({ path: '/tmp/p20-bob-envoye.png' }); await rm.screenshot({ path: '/tmp/p20-animateur.png' });
ok(/Bob a envoyé/.test(await rm.textContent('#l-heard')), 'animateur : « Bob a envoyé … » affiché');
await P.Bob.evaluate(() => { window.__srPhrases = ['chérie']; });
await P.Bob.dispatchEvent('#lc-mic', 'pointerdown', { pointerId: 1, isPrimary: true }); await P.Bob.waitForTimeout(400);
await P.Bob.dispatchEvent('#lc-mic', 'pointerup', { pointerId: 1, isPrimary: true });
ok(await until(async () => (await P.Bob.inputValue('#lc-text')) === TRUTH + ' chérie', 3000), 'nouvelle dictée ajoutée au texte déjà écrit');
ok(/Modifiée|Relis/.test(await status('Bob')), 'Bob : prévenu que la version modifiée n\'est pas envoyée', await status('Bob'));
await P.Bob.fill('#lc-text', TRUTH);
const score = async () => rm.evaluate(id => (JSON.parse(localStorage.getItem('tclp-data-v1')).players[id].sc || {}).lyrics || 0, await idOf('Bob'));
await rm.$eval('#l-showprop', e => e.click());
await rm.$eval('#l-check', e => e.click());
ok(await until(async () => (await score()) === 1, 12000), 'ligne juste : +1 au candidat', await score());
ok(await until(() => P.Bob.$eval('#lc-box', e => e.classList.contains('hidden')), 4000), 'après Vérifier, la zone candidat se ferme');
ok(!jsErr.length, 'aucune erreur JS', jsErr);
console.log(fails ? 'ÉCHECS : ' + fails : 'TOUT OK');
await b.close(); srv.kill('SIGKILL'); process.exit(fails ? 1 : 0);

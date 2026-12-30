// Proposition d'une chanson déjà dans la base : le joueur voit sa thématique, l'animateur est prévenu qu'il faudra la lancer.
// Sans serveur PeerJS (faux-peer.js) ni Internet. Prérequis : python3 -m http.server 8080 à la racine.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return false; };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const jsErr = [];
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
async function mk(name, url) { const p = await ctx.newPage(); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.goto(BASE + url); return p; }
const tv = await mk('TV', 'tv.html'); await tv.click('#start-btn');
await until(async () => (await tv.textContent('#code')).trim().length === 4);
const code = (await tv.textContent('#code')).trim();
const host = await mk('HOST', 'remote.html?room=' + code);
ok(await until(() => host.$('#dot.on')), 'animateur connecté');
const data = () => host.evaluate(() => JSON.parse(localStorage.getItem('tclp-data-v1')));
// deux thématiques de blind test dans la base
await host.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1'));
  const s = (id, title, artist, session) => ({ id, yt: id.padEnd(11, 'x'), title, artist, start: 0, singer: '', duration: 0, lrc: '', session });
  d.blind = [s('a1', 'Résiste', 'France Gall', 'Années 80'), s('a2', 'Voyage voyage', 'Desireless', 'Années 80'), s('d1', 'Libérée, délivrée', 'Anaïs Delva', 'Disney'), s('d2', 'Hakuna Matata', 'Le Roi Lion', 'Disney')];
  localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await host.reload(); await until(() => host.$('#dot.on'));
await host.click('nav [data-tab=blind]');
await host.selectOption('#sess-sel-blind', 'Disney');
ok(await until(async () => { const d = await data(); if (d.sessions && d.sessions.blind && d.sessions.blind.active) return true; await host.click('#sess-go-blind'); return false; }, 12000), 'session « Disney » lancée');
const p1 = await mk('P1', 'player.html?room=' + code);
await p1.fill('#pseudo', 'Lulu'); await p1.$eval('.av-btn[data-id=mj]', e => e.click()); await p1.click('#join-btn');
ok(await until(() => p1.$('#s-game:not(.hidden)')), 'joueur connecté');
await p1.click('#prep [data-pr=solo]'); await p1.click('#prep [data-pr=fermer]');        // « Préparez-vous ! » (P37)
await p1.click('nav [data-tab=kara]');
const propose = async (titre, artiste) => { await p1.selectOption('#sg-game', 'blind'); await p1.fill('#sg-title', titre); await p1.fill('#sg-artist', artiste); await p1.evaluate(() => document.getElementById('sg-status').textContent = ''); await p1.click('#sg-send');
  await until(async () => { const t = (await p1.textContent('#sg-status')).trim(); return t && !/Envoi/.test(t); }); return p1.textContent('#sg-status'); };
const hostAlert = () => host.textContent('#global-alert');
// 1. chanson d'une autre thématique (artiste en minuscules, sans accent)
let st = await propose('resiste', 'france gall');
ok(/thématique « Années 80 »/.test(st) && /lancera/.test(st), 'joueur : thématique indiquée', st);
ok(/Années 80/.test(await hostAlert()) && /lancer/.test(await hostAlert()), 'animateur prévenu', await hostAlert());
let d = await data();
ok(d.blind.length === 4 && d.blind.find(x => x.id === 'a1').suggestedBy && d.blind.find(x => x.id === 'a1').proposePar === 'Lulu', 'pas de doublon, proposition rattachée à la chanson existante');
ok(await host.isVisible('#sess-ask-blind') && /Années 80/.test(await host.textContent('#sess-ask-blind')) && /Résiste/.test(await host.textContent('#sess-ask-blind')), 'rappel « thématique à lancer » dans la carte Session', await host.textContent('#sess-ask-blind'));
if (process.env.CAPTURE) { await host.evaluate(() => document.getElementById('sess-blind').scrollIntoView({ block: 'start' })); await host.screenshot({ path: process.env.CAPTURE }); }
ok(/🙋 Années 80/.test(await host.textContent('#sess-sel-blind')), 'thématique marquée 🙋 dans la liste des sessions');
// 2. chanson de la session en cours, sans artiste
st = await propose('Hakuna matata', '');
ok(/en cours/.test(st) && /Disney/.test(st), 'joueur : chanson de la session en cours', st);
ok(!/Disney/.test(await host.textContent('#sess-ask-blind')), 'la session en cours n\'est pas à lancer');
// 3. deux fois la même
st = await propose('Résiste', 'France Gall');
ok(/déjà proposé/.test(st) && /Années 80/.test(st), 'deuxième proposition refusée avec la thématique', st);
// 4. bouton du rappel : choisit la session, puis fin de session → rappel
await host.click('#sess-ask-blind [data-lancer]');
ok(await host.inputValue('#sess-sel-blind') === 'Années 80', 'le bouton du rappel choisit la thématique');
await host.click('#sess-end-blind');
ok(await until(async () => /lancez « Années 80 », « Disney »/.test(await hostAlert())), 'rappel à la fin de la session (Disney : Hakuna Matata pas encore jouée)', await hostAlert());
await host.click('#sess-go-blind');
ok(await until(async () => !/Années 80/.test(await host.textContent('#sess-ask-blind')) && /Disney/.test(await host.textContent('#sess-ask-blind'))), 'thématique lancée : elle sort du rappel', await host.textContent('#sess-ask-blind'));
// 5. chanson jouée : refus
await host.evaluate(() => { const d = JSON.parse(localStorage.getItem('tclp-data-v1')); d.blind.find(x => x.id === 'a2').done = true; localStorage.setItem('tclp-data-v1', JSON.stringify(d)); });
await host.reload(); await until(() => host.$('#dot.on'));
await until(() => p1.$('#s-game:not(.hidden)'));
await new Promise(r => setTimeout(r, 2000));   // le temps que l'animateur rechargé retrouve les joueurs
await p1.$$eval('#prep [data-pr=solo], #prep [data-pr=fermer]', l => l.forEach(e => e.click())); await p1.waitForTimeout(500); await p1.$$eval('#prep [data-pr=fermer]', l => l.forEach(e => e.click()));
await p1.click('nav [data-tab=kara]');         // après l'attente : le rechargement de l'animateur ramène le joueur sur « Jeu »
st = await propose('Voyage voyage', 'Desireless');
ok(/déjà été jouée/.test(st), 'chanson déjà jouée refusée', st);
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

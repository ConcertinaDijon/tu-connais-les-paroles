// P34 : pendant un extrait de blind test, tout le bloc de l'extrait (réponse, boutons, points) est visible sans défiler,
// avec et sans buzzer, animateur joueur ou non, en mode soirée ou non, sur téléphone et sur tablette ; nom proposé au joueur.
// Sans serveur PeerJS (faux-peer.js). Prérequis : python3 -m http.server 8080 à la racine. CAPTURES=dossier : enregistre les écrans.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require(process.env.PW || 'playwright'); }
const BASE = 'http://localhost:8080/', DIR = process.env.CAPTURES;
const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fails = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + m + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
const ctx = await b.newContext({ hasTouch: true, deviceScaleFactor: DIR ? 2 : 1 }); ctx.setDefaultTimeout(6000);
const jsErr = [];
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
await ctx.route(/peerjs\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('faux-peer.js', import.meta.url), 'utf8') }));
async function mk(name, url, width, height) { const p = await ctx.newPage(); await p.setViewportSize({ width, height }); p.on('pageerror', e => jsErr.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.goto(BASE + url); return p; }

const tv = await mk('TV', 'tv.html', 1280, 720); await tv.click('#start-btn');
await until(async () => (await tv.textContent('#code')).trim().length === 4);
const code = (await tv.textContent('#code')).trim();
const host = await mk('HOST', 'remote.html?room=' + code, 390, 844);
ok(await until(() => host.$('#dot.on')), 'animateur connecté');
await host.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('tclp-data-v1')), t = TCLP_LISTES[0];
  d.blind = t.blind.map((l, i) => { const p = l.split('|').map(x => x.trim()); return { id: 'b' + i, yt: p[0].slice(-11), title: p[1], artist: p[2], start: 0, session: t.nom, lrc: '' }; });
  localStorage.setItem('tclp-data-v1', JSON.stringify(d));
});
await host.reload(); await until(() => host.$('#dot.on'));

const p1 = await mk('P1', 'player.html?room=' + code, 360, 640);
ok(/Jean Bonnot/.test(await p1.getAttribute('#pseudo', 'placeholder')), 'nom proposé : Jean Bonnot');
if (DIR) await p1.screenshot({ path: DIR + '/joueur-nom.png' });
await p1.fill('#pseudo', 'Lulu'); await p1.$eval('.av-btn[data-id=mj]', e => e.click()); await p1.click('#join-btn');
ok(await until(() => p1.$('#s-game:not(.hidden)')), 'joueur connecté');

const go = s => host.evaluate(x => document.querySelector(x).click(), s);
const coche = (s, v) => host.evaluate(([x, v]) => { const e = document.querySelector(x); if (e.checked !== v) e.click(); }, [s, v]);
// visible en entier dans la fenêtre et pas recouvert (barre « Sur la TV », onglets)
const vus = sels => host.evaluate(ss => ss.filter(s => { const e = document.querySelector(s); if (!e) return true; const r = e.getBoundingClientRect();
  if (!r.width || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) return true;
  return [r.top + 3, r.bottom - 3].some(y => { const x = document.elementFromPoint(r.left + r.width / 2, y); return !(x && e.contains(x)); }); }), sels);
await host.bringToFront(); await go('nav [data-tab=blind]');
await go('#b-play');
ok(await until(() => host.evaluate(() => scene.mode === 'blind' && B && B.open)), 'extrait lancé');
const TAILLES = [[360, 640], [390, 844], [800, 1280], [800, 1140], [1280, 800], [1280, 680]];
for (const soiree of [false, true]) {
  if (soiree) await go('#btn-soiree');
  for (const joue of [false, true]) for (const buzzer of [false, true]) {
    await coche('#b-hostplay', joue); await coche('#b-buzzer', buzzer);
    for (const [w, h] of TAILLES) {
      await host.setViewportSize({ width: w, height: h }); await host.evaluate(() => scrollTo(0, 0)); await host.waitForTimeout(60);
      const nom = `${w}×${h}${buzzer ? ', buzzer' : ''}${joue ? ', animateur joueur' : ''}${soiree ? ', soirée' : ''}`;
      const cache = await vus(['#b-now', '#b-play', '#b-replay', '#b-more', '#b-next', '#b-hide', '#b-teams']);
      ok(!cache.length, nom + ' : bloc de l\'extrait visible sans défiler', cache);
      if (DIR) await host.screenshot({ path: `${DIR}/${w}x${h}${buzzer ? '-buzzer' : ''}${joue ? '-joue' : ''}${soiree ? '-soiree' : ''}.png` });
    }
  }
}
// le bouton agit toujours : 10 secondes de plus, et la TV les reçoit
const d0 = await host.evaluate(() => scene.blind.duration);
await go('#b-more');
ok(await host.evaluate(() => scene.blind.duration) === d0 + 10, '+10 s ajoute 10 secondes');
// un joueur buzze : le jugement passe devant le bloc de l'extrait, puis reprend sa place
await host.setViewportSize({ width: 390, height: 844 });
const haut = s => host.$eval(s, e => e.getBoundingClientRect().top);
await p1.evaluate(() => document.querySelector('#a-buzz').click());
ok(await until(() => host.$('#b-juge [data-bzj]')), 'buzz reçu');
await host.evaluate(() => scrollTo(0, 0));
ok(await haut('#b-juge') < await haut('#b-extrait'), 'buzz : jugement tout en haut');
ok(!(await vus(['#b-juge [data-bzj=t][data-v="1"]', '#b-juge [data-bzj=t][data-v="0"]'])).length, 'buzz : Juste et Faux visibles sans défiler');
if (DIR) await host.screenshot({ path: DIR + '/buzz.png' });
await go('#b-more');
ok(await until(async () => await haut('#b-extrait') < await haut('#b-juge')), 'après le tour : bloc de l\'extrait de nouveau en tête');
ok(!jsErr.length, 'aucune erreur JavaScript', jsErr);
await b.close(); console.log(fails ? fails + ' échec(s)' : 'Tout est bon'); process.exit(fails ? 1 : 0);

// Test P13 : « 🎉 Mode soirée » de la télécommande (écran simplifié pour animer).
// Ne nécessite que le serveur statique (python3 -m http.server 8080 à la racine). Captures dans /tmp/soiree-*.png.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [], errs = [];
const check = (n, ok, extra = '') => { console.log((ok ? 'OK   ' : 'ECHEC') + ' ' + n + ' ' + extra); if (!ok) fails.push(n); };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
p.on('pageerror', e => errs.push(e.message));
let repondre = true; p.on('dialog', d => repondre ? d.accept() : d.dismiss());
await p.goto('http://localhost:8080/remote.html?room=ZZZZ');
const clic = sel => p.$eval(sel, e => e.click());
const onglet = async t => { await clic('nav [data-tab=' + t + '], header [data-tab=' + t + ']'); await p.waitForTimeout(200); };
const vu = sel => p.$eval(sel, e => e.checkVisibility());
const donnees = () => p.evaluate(() => localStorage.getItem('tclp-data-v1'));

// une liste chargée dans chaque jeu
for (const g of ['karaoke', 'blind', 'lyrics']) {
  await onglet(g); await clic('#tab-' + g + ' [data-mode=prep]');
  await clic('[data-bulk=' + g + ']'); await p.selectOption('#bulk-theme', 't22');
  await clic('#dlg-bulk button[value=ok]'); await p.waitForTimeout(300);
}
await onglet('blind');
check('hors soirée : mode Préparer accessible', await vu('#tab-blind .modes') && await vu('[data-add=blind]'));
const avant = await donnees();

await clic('#btn-soiree'); await p.waitForTimeout(300);
check('mode soirée activé', await p.evaluate(() => document.body.classList.contains('soiree') && localStorage.getItem('tclp-soiree') === '1'));
check('bouton en haut marqué', await p.$eval('#btn-soiree', e => e.getAttribute('aria-pressed') === 'true' && e.checkVisibility()));
for (const g of ['karaoke', 'blind', 'lyrics']) {
  await onglet(g);
  check(g + ' : boutons Animer/Préparer masqués', !(await vu('#tab-' + g + ' .modes')));
  check(g + ' : en mode Animer', await p.$eval('#tab-' + g, e => e.dataset.mode === 'anim'));
  check(g + ' : ajout, chargement et vidage masqués', !(await vu('[data-add=' + g + ']')) && !(await vu('[data-clear=' + g + ']')));
  check(g + ' : grand bouton de l\'étape suivante visible', await vu('#step-' + g + ' .bigbtn'));
  check(g + ' : liste des chansons visible', await vu('#list-' + g));
}
await onglet('blind'); await p.screenshot({ path: '/tmp/soiree-blind.png' });
check('blind : Révéler visible', await vu('#b-reveal'));
await onglet('karaoke');
check('karaoké : décalage des paroles visible', await vu('[data-koff="0.25"]'));
await p.screenshot({ path: '/tmp/soiree-karaoke.png' });
await onglet('lyrics');
check('paroles : décalage et vérification visibles', await vu('[data-off="0.25"]') && await vu('#l-check'));
await p.screenshot({ path: '/tmp/soiree-paroles.png' });
check('barre « Sur la TV » visible', await vu('#transport') && await vu('[data-cmd=toggle]'));
check('effets sonores visibles', await vu('#sfx-bar') && await vu('[data-sfx=applause]'));
check('connexion à la TV visible', await vu('#btn-room'));
await onglet('scores');
check('scores : QR code joueurs et correction des points visibles', await vu('#p-qr') && await vu('#players'));
await onglet('data');
await p.screenshot({ path: '/tmp/soiree-reglages.png', fullPage: true });
check('réglages : message du mode soirée', await vu('#tab-data .soiree-only'));
for (const [sel, n] of [['#r-base', 'base de chansons'], ['#r-journal', 'journal'], ['#s-token', 'synchro'], ['#y-key', 'clé YouTube'], ['#bs-t', 'barème'], ['#d-export', 'export'], ['#d-clear', 'tout effacer'], ['#t-turn', 'config du relais']])
  check('réglages : ' + n + ' masqué', !(await vu(sel)));
check('réglages : état et test du relais visibles', await vu('#r-relais') && await p.evaluate(() => { document.getElementById('r-relais').open = true; return document.getElementById('t-test').checkVisibility() && document.getElementById('t-tv').checkVisibility(); }));
check('réglages : écran TV (accueil, QR code) visible', await vu('#d-home') && await vu('#d-lobby'));
check('alertes globales jamais masquées', await p.evaluate(() => { const a = document.getElementById('global-alert'); a.textContent = 'TV déconnectée'; a.className = 'alert'; const v = a.checkVisibility(); a.className = 'alert hidden'; return v; }));
check('aucune donnée modifiée', (await donnees()) === avant);

await p.reload(); await p.waitForTimeout(500);
check('rechargement : toujours en mode soirée', await p.evaluate(() => document.body.classList.contains('soiree')) && !(await vu('#tab-karaoke .modes')));
check('pas de mode soirée dans l\'export', !(await donnees()).includes('soiree'));
repondre = false; await clic('#btn-soiree'); await p.waitForTimeout(200);
check('sortie refusée : reste en mode soirée', await p.evaluate(() => document.body.classList.contains('soiree')));
repondre = true; await clic('#btn-soiree'); await p.waitForTimeout(200);
check('sortie confirmée : écran complet', await p.evaluate(() => !document.body.classList.contains('soiree') && !localStorage.getItem('tclp-soiree')) && await vu('#tab-karaoke .modes'));
await onglet('data');
check('hors soirée : base et synchro de retour', await vu('#r-base') && await vu('#s-token'));
check('données toujours intactes', (await donnees()) === avant);
check('aucune erreur JavaScript', !errs.length, errs.join(' | '));
console.log(fails.length ? 'ÉCHECS : ' + fails.length : 'TOUT OK');
await b.close(); process.exit(fails.length ? 1 : 0);

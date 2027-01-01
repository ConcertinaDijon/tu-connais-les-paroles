/* Télécommande de l'animateur — Chanson suivante sans répétition et session retrouvée (demandes de LiLoo, 01/01/2027).
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
/* ---------- Ni chanson rejouée, ni artiste trop proche ----------
   data.histo = [{title, artist, yt, g (jeu), at}] : chansons lancées depuis le début de la partie, tous jeux et toutes listes confondus, dans
   l'ordre. Une chanson qui y est ne repasse plus ; un artiste attend ECART autres chansons. Vidé par « Lancer une partie » (pas par « Scores à 0 »).
   Sans partie en cours, il s'oublie tout seul 12 h après la dernière chanson. */
const ECART = 5, SOIREE_MS = 12 * 3600 * 1000;
function histo() {
  const h = data.histo || (data.histo = []);
  if (h.length && !enCours() && Date.now() - h[h.length - 1].at > SOIREE_MS) data.histo = [];
  return data.histo;
}
const clesTitre = new WeakMap();                        // chanson → {t, k} : simplify() sur toute une liste, à chaque préchargement, serait lent
function titreSimple(s) { let c = clesTitre.get(s); if (!c || c.t !== s.title) { c = { t: s.title, k: TCLP.simplify(s.title) || String(s.title || '').trim().toLowerCase() }; clesTitre.set(s, c); } return c.k; }
const sansArtiste = a => ['', 'generique', 'inconnu'].includes(TCLP.simplify(a));      // « Générique » : interprète non confirmé, ce n'est pas un artiste
const memeChanson = (x, s) => (!!s.yt && x.yt === s.yt) || (!!titreSimple(s) && titreSimple(x) === titreSimple(s)
  && (sansArtiste(x.artist) || sansArtiste(s.artist) || TCLP.memeArtiste(x.artist, s.artist)));
const passee = (s, h = histo()) => h.some(x => memeChanson(x, s));
function noterPassee(g, s) {
  const h = histo(), d = h[h.length - 1];
  if (!d || !memeChanson(d, s)) h.push({ title: s.title || '', artist: s.artist || '', yt: s.yt || '', g, at: Date.now() });      // même chanson relancée : une seule fois
}
// Nombre de chansons passées depuis cet artiste (0 = la dernière), Infinity s'il n'est pas dans les ECART dernières
function depuisArtiste(s, h = histo()) {
  if (sansArtiste(s.artist)) return Infinity;
  for (let k = 0; k < ECART && k < h.length; k++) { const a = h[h.length - 1 - k].artist; if (!sansArtiste(a) && TCLP.memeArtiste(a, s.artist)) return k; }
  return Infinity;
}
const jouable = { karaoke: s => !s.done && !isPending(s), blind: s => !(s.suggestedBy && isPending(s)), lyrics: s => !!(s.lrc || '').trim() && !(s.suggestedBy && isPending(s)) };
const restantes = (g, h = histo()) => data[g].filter(s => inSession(g, s) && jouable[g](s) && !passee(s, h));
/* Rang de la chanson que « Suivant » lancerait (-1 : aucune) : la première de la liste, à partir de la chanson en cours puis depuis le début, qui n'est
   pas passée et dont l'artiste a assez attendu. S'il ne reste que des artistes trop récents (thème « Spécial … »), celui qui a attendu le plus.
   Hors karaoké (l'ordre de passage des chanteurs compte), un artiste très présent passe d'abord, pour ne pas finir la liste avec lui seul. */
function prochaine(g, sauf) {
  const l = data[g], c = data.cur[g] ?? -1, h = histo(), cur = cours(g), n = l.length, pool = [];
  for (let k = 1; k <= n; k++) { const s = l[(c + k) % n]; if (s !== cur && s !== sauf && inSession(g, s) && jouable[g](s) && !passee(s, h)) pool.push(s); }
  if (!pool.length) return -1;
  const nb = {}; pool.forEach(s => { nb[s.artist] = (nb[s.artist] || 0) + 1; });
  const presse = s => !sansArtiste(s.artist) && nb[s.artist] > 1 && (nb[s.artist] - 1) * (ECART + 1) + 1 >= pool.length;
  let s = (g !== 'karaoke' && pool.find(x => presse(x) && depuisArtiste(x, h) === Infinity)) || pool.find(x => depuisArtiste(x, h) === Infinity);
  if (!s) s = pool.reduce((m, x) => depuisArtiste(x, h) > depuisArtiste(m, h) ? x : m);
  return l.indexOf(s);
}
// Chanson lancée à la main (▶) malgré la règle : l'animateur confirme. En « Je joue aussi », rien sur le titre ni l'artiste.
function confirmerRepetition(g, s) {
  if (!s || s === cours(g)) return true;
  const k = depuisArtiste(s), cache = g === 'blind' && hostHides(s), nom = cache ? 'Cette chanson' : '« ' + songLine(s) + ' »';
  if (passee(s)) return confirm(nom + ' est déjà passée dans cette partie. La relancer quand même ?');
  if (k === Infinity) return true;
  return confirm((cache ? 'L\'artiste de cette chanson' : s.artist) + ' est passé il y a moins de ' + ECART + ' chansons. Lancer ' + (cache ? 'cette chanson' : nom) + ' quand même ?');
}
// Liste finie alors qu'il y reste des chansons, toutes passées dans la partie
const toutPasse = g => data[g].some(s => inSession(g, s) && passee(s)) ? ' Les chansons déjà passées reviendront à la prochaine partie (bouton ▶ Partie).' : '';

/* ---------- Session retrouvée ----------
   data.sessions survit à un rechargement, mais l'appli rouvrait toujours l'onglet Karaoké : la session semblait perdue, et la redémarrer remettait à
   zéro son compteur (bilan toutes les 10 chansons, binômes de la mi-session). c.vu = dernière activité. */
function sessionRecente() {                             // [jeu, session] : la dernière session en cours, si elle est d'aujourd'hui
  const l = Object.entries(sessions()).filter(([g, c]) => SGAMES[g] && c && c.active && Date.now() - (c.vu || c.startedAt || 0) < SOIREE_MS);
  return l.sort((a, b) => (b[1].vu || b[1].startedAt) - (a[1].vu || a[1].startedAt))[0] || null;
}
const nbJouees = c => { const n = (c.played || []).length; return n + ' chanson' + (n > 1 ? 's' : '') + ' jouée' + (n > 1 ? 's' : ''); };
function renderRetour() {                               // rappel en haut de tous les autres onglets
  const r = sessionRecente(), el = $('sess-retour'), on = !!r && r[0] !== tab;
  el.classList.toggle('hidden', !on); if (!on) return;
  el.innerHTML = `<span>▶ En cours : <b>${SGAMES[r[0]]}</b>${r[1].name ? ' · ' + esc(r[1].name) : ''} (${nbJouees(r[1])})</span><button type="button" class="btn s g">↩ Y revenir</button>`;
  el.querySelector('button').onclick = () => { const b = document.querySelector(`nav [data-tab=${r[0]}]`); if (b) b.click(); window.scrollTo(0, 0); };
}
// Session terminée par erreur : peut reprendre tant qu'on est dans la même partie
function reprenable(g) {
  const c = sessions()[g];
  return !!(c && !c.active && c.endedAt && Date.now() - c.endedAt < SOIREE_MS && !(data.partie && (data.partie.fin || c.startedAt < data.partie.debut)));
}
// Session en cours ou terminée par erreur : on continue, rien n'est remis à zéro
function reprendreSession(g) {
  const c = sessions()[g]; if (!c) return;
  c.active = true; delete c.endedAt; c.vu = Date.now(); save();
  if (scene.mode !== g && !(paused() && scene.recap.game === SGAMES[g])) setScene({ mode: 'home', title: '🎬 ' + (c.name || SGAMES[g]), sub: SGAMES[g] + ' · suite' });
  $('now-label').textContent = 'Session : ' + (c.name || 'toutes les chansons');
  notice('▶ La session continue : ' + nbJouees(c) + '. Pour repartir de zéro : 🏁 Terminer, puis ▶ Démarrer.');
  render();
}

/* Télécommande de l'animateur (1/12) — Données de l'animateur : lecture, enregistrement, deux onglets, points des joueurs et des équipes.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
const $ = id => document.getElementById(id);
const esc = TCLP.esc;
const STORE = 'tclp-data-v1';

/* ---------- Données ---------- */
function blank() {
  return { karaoke: [], blind: [], lyrics: [], reserve: { karaoke: {}, blind: {}, lyrics: {} }, teams: [{ name: 'Équipe 1', score: 0 }, { name: 'Équipe 2', score: 0 }], players: {},
    settings: { blindDuration: 20, title: '', sub: '', kLyrics: true, suggestOpen: true, quiz: false, quizTime: 20, levels: true, perLevel: 2, pauseEvery: 10, blindScore: { t: 1, a: 1, b: [3, 2, 1] }, hostPlays: false, hostPseudo: 'Animateur', hostAvatar: 'boule-disco', autoNext: 10 }, cur: { karaoke: null, blind: null, lyrics: null } };
}
/* Stockage : voir js/stock.js (les paroles vont dans IndexedDB quand la base est grosse). */
const lireStock = (brut = localStorage.getItem(STORE)) => TCLP_STOCK.lire(brut);
function ecrireStock(d) { dernierStock = TCLP_STOCK.ecrire(STORE, d, persist); }
/* Animateur ouvert dans deux onglets (P22) : chacun réécrivait TOUTES les données à partir de sa copie, et vider un jeu dans l'un
   faisait revenir (ou disparaître) les listes des autres jeux. Avant d'écrire, on reprend donc ce que l'autre onglet a changé et que
   celui-ci n'a pas touché, jeu par jeu. dernierStock = texte lu ou écrit en dernier par cet onglet. */
let dernierStock = localStorage.getItem(STORE);
const PAR_CLE = ['cur', 'sessions', 'themes', 'programme', 'reserve', 'listMaj', 'listBase', 'listOrdre', 'settings', 'players', 'bannies', 'demandes'];
function reprendreAutreOnglet() {
  const brut = localStorage.getItem(STORE);
  if (!brut || brut === dernierStock) return false;
  let autre, base;
  try { autre = lireStock(brut); base = lireStock(dernierStock) || blank(); } catch (e) { return false; }
  dernierStock = brut;
  const txt = v => JSON.stringify(v), JEUX = ['karaoke', 'blind', 'lyrics'];
  const encours = {}; JEUX.forEach(g => { encours[g] = (data[g][data.cur[g]] || {}).id; });
  const listesIci = JEUX.filter(g => txt(data[g]) !== txt(base[g]));
  const fusion = (ici, avant, la, garder) => {
    for (const k of new Set([...Object.keys(ici), ...Object.keys(la)])) {
      if ((garder && garder(k)) || txt(ici[k]) !== txt(avant[k]) || txt(la[k]) === txt(avant[k])) continue;
      if (la[k] === undefined) delete ici[k]; else ici[k] = la[k];
    }
  };
  const curIci = JEUX.filter(g => data.cur[g] !== (base.cur || {})[g]);
  for (const k of PAR_CLE) if (autre[k] || data[k]) fusion(data[k] || (data[k] = {}), base[k] || {}, autre[k] || {}, k === 'cur' ? g => listesIci.includes(g) : null);
  fusion(data, base, autre, k => PAR_CLE.includes(k));
  for (const g of JEUX) {
    if (listesIci.includes(g)) continue;
    if (curIci.includes(g) && encours[g]) { const i = data[g].findIndex(s => s.id === encours[g]); data.cur[g] = i < 0 ? null : i; }
    synchro.adopter(g);
  }
  return true;
}
let data;
try { data = Object.assign(blank(), lireStock() || {}); } catch (e) { data = blank(); }
data.settings = Object.assign(blank().settings, data.settings || {});
data.cur = Object.assign(blank().cur, data.cur || {});
if (!localStorage.getItem(STORE)) { data.lyrics = JSON.parse(JSON.stringify(TCLP_DEMO.lyrics)); }
if (!data.players || typeof data.players !== 'object') data.players = {};
let pleinSignale = false;
const persist = () => {
  reprendreAutreOnglet();
  try { ecrireStock(data); pleinSignale = false; }
  catch (e) {                                          // mémoire pleine : le dire, au lieu d'échouer sans message
    console.error(e);
    const dire = () => { if (!pleinSignale) { pleinSignale = true; alert('⚠ Mémoire de l\'appli pleine : la dernière modification n\'est pas enregistrée. Exportez une sauvegarde (⚙️ Réglages).'); } };
    const depot = TCLP_STOCK.enCours();                 // paroles en route vers IndexedDB : la place va se libérer, et persist() sera rappelé
    if (depot) depot.then(ok => { if (!ok) dire(); }); else dire();
  }
};
const synchro = TCLP_SYNCHRO({ data: () => data, persist, changed: () => { if (harmoniser()) save(); render(); }, skip: new Set(TCLP_DEMO.lyrics.map(s => s.id)),
  status: t => { $('s-status').textContent = t; }, pret: () => !TCLP_STOCK.attente(data).length,
  relaisRecu: () => { $('t-turn').value = localStorage.getItem('tclp-turn-url') || (TCLP.ownTurn().length ? JSON.stringify(TCLP.ownTurn()) : ''); $('t-status').textContent = '✓ Relais reçu par la synchronisation.'; sendTurn(); } });
const save = () => { reprendreAutreOnglet(); synchro.note(); persist(); schedulePush(); };
window.addEventListener('storage', e => { if (e.key === STORE && reprendreAutreOnglet()) { render(); if (TCLP_STOCK.attente(data).length) combler().then(render, () => {}); } });
// Paroles rangées dans IndexedDB : remplit les chansons qui attendent la leur. Ce n'est pas une modification (synchro.adopter)
const combler = () => TCLP_STOCK.completer(() => data).then(r => {
  if (r.n || r.perdus) ['karaoke', 'blind', 'lyrics'].forEach(g => synchro.adopter(g));
  if (r.perdus) { J.log('info', r.perdus + ' paroles introuvables dans IndexedDB'); alertMsg('⚠ Les paroles de ' + r.perdus + ' chanson(s) ont été effacées par le navigateur. « ⟳ Synchroniser » (⚙️ Réglages) ou un import les fera revenir.', true); }
  return r;
});
/* Chanson lancée en dernier dans chaque jeu : elle continue (révélation, points, décalage) même si elle n'est plus dans la liste
   (« Vider la liste », 🗑, mélange, liste vidée sur un autre appareil). cours(jeu) = la chanson en cours. */
const lancee = { karaoke: null, blind: null, lyrics: null };
let jeuCourant = null;                                  // dernier jeu lancé (jingle au changement de jeu, P24, voir withJingle)
const cours = g => (data[g] && data.cur[g] != null ? data[g][data.cur[g]] : lancee[g]) || undefined;
const playersArr = () => Object.values(data.players);
/* Points par jeu : p.sc = {blind, lyrics, karaoke}. Le total (p.score) = la somme des trois (karaoké compris depuis
   le 29/12/2026, demande de LiLoo), plus les points donnés à la main. p.k20 : joueur dont le total compte déjà le karaoké. */
const GAMES3 = ['blind', 'lyrics', 'karaoke'];
const r2 = x => Math.round(x * 100) / 100;               // moyennes d'équipe : deux décimales, pas d'erreurs d'arrondi qui s'accumulent
/* Karaoké sur 100 (demande de LiLoo, 30/12/2026) : p.kar = {passage: {n (sur 20), at}} ; p.sc.karaoke = moyenne de ses notes × 5,
   quel que soit le nombre de chansons. p.k100 : joueur déjà converti (avant, les notes s'additionnaient). */
const notesKar = (p, depuis = 0) => Object.values(p.kar || {}).filter(x => (x.at || 0) >= depuis);
const sur100 = l => l.length ? r2(l.reduce((s, x) => s + x.n, 0) / l.length * 5) : 0;
function noterKar(pid, n, passage) {
  const p = data.players[pid]; if (!p) return;
  (p.kar || (p.kar = {}))[passage] = { n, at: Date.now() };
  addPts(pid, 'karaoke', sur100(notesKar(p)) - ((p.sc || {}).karaoke || 0));
}
function totauxKaraoke() {                               // anciennes sauvegardes, converties une seule fois
  for (const p of playersArr()) {
    const k = (p.sc || {}).karaoke || 0;
    if (!p.k20) { p.score = r2((p.score || 0) + k); p.k20 = true; }                     // avant le 29/12/2026 : karaoké hors du total
    if (!p.k100) {
      p.k100 = true; if (!k) continue;
      const l = Object.values((p.st || {}).kn || {}).map(x => x.n), nb = Math.ceil(k / 20), notes = l.length ? l : Array(nb).fill(k / nb);
      p.kar = Object.fromEntries(notes.map((n, i) => ['avant' + i, { n, at: 0 }]));
      addPts(p.id, 'karaoke', sur100(notesKar(p)) - k);
    }
  }
  for (const t of data.teams || []) if (t.sc && t.sc.karaoke) { t.score = r2((t.score || 0) - t.sc.karaoke); t.sc.karaoke = 0; }      // désormais calculé (karEq)
}
totauxKaraoke();
function addPts(pid, game, pts) {
  const p = data.players[pid]; if (!p) return;
  const sc = p.sc || (p.sc = { blind: 0, lyrics: 0, karaoke: 0 });
  sc[game] = r2((sc[game] || 0) + pts);
  p.score = r2((p.score || 0) + pts);
}
/* Équipes (demande de LiLoo, 29/12/2026) : data.teams = [{id, name, coul, score, sc, auto}] ; le joueur a p.eq (id de son équipe) et p.em =
   {jeu: false} s'il joue ce jeu en solo (en équipe sinon). Il change quand il veut depuis son téléphone ({t:'equipe'}, {t:'eqMode'}).
   Points (règle validée par LiLoo, 30/12/2026) : chacun répond et marque comme en solo, puis chaque membre reçoit la moyenne de
   l'équipe (moyennes), qui s'ajoute aussi au score de l'équipe (addEq). Karaoké : note individuelle ; l'équipe affiche la moyenne
   de ses membres sur 100 (karEq). Au blind test, les équipes sont figées pour l'extrait en cours (B.eq), au TCLP à la vérification.
   Mode de la partie (data.partie.mode) : 'solo' (pas d'équipes), 'equipes' (au choix de chacun) ou 'binomes' (tirés au sort, t.bin). */
const modeP = () => (data.partie && !data.partie.fin && data.partie.mode) || 'equipes';
function equipes() {
  for (const t of data.teams) { if (!t.id) t.id = TCLP.uid(); if (!t.coul) t.coul = TCLP.COUL_EQ.find(c => !data.teams.some(x => x.coul === c)) || TCLP.COUL_EQ[0]; }
  return data.teams;
}
const equipe = id => (id && equipes().find(t => t.id === id)) || null;
const eqDe = pid => { const m = modeP(), t = m === 'solo' ? null : equipe((data.players[pid] || {}).eq); return t && (m !== 'binomes' || t.bin) ? t : null; };
const eqJoue = (pid, g) => { const p = data.players[pid]; return p && !(p.em && p.em[g] === false) ? eqDe(pid) : null; };
const membres = (id, g) => modeP() === 'solo' ? [] : playersArr().filter(p => p.pseudo && p.eq === id && (!g || eqJoue(p.id, g))).map(p => p.id);
function addEq(id, game, pts) {
  const t = equipe(id); if (!t || !pts) return;
  const sc = t.sc || (t.sc = {});
  sc[game] = r2((sc[game] || 0) + pts); t.score = r2((t.score || 0) + pts);
}
const karEq = id => { const l = membres(id, 'karaoke'); return l.length ? r2(l.reduce((s, x) => s + scOf(data.players[x]).karaoke, 0) / l.length) : 0; };
const scoreEq = t => r2((t.score || 0) + karEq(t.id));
const equipesOn = () => equipes().filter(t => modeP() === 'binomes' ? t.bin : !t.bin && (modeP() !== 'solo' || !t.auto && !playersArr().some(p => p.eq === t.id)));
const equipesVue = () => equipesOn().map(t => ({ id: t.id, name: t.name, coul: t.coul, bin: t.bin, score: scoreEq(t), m: membres(t.id) }));
// Membres connectés qui jouent ce jeu en équipe : {pid: id de l'équipe}
const eqsDe = g => Object.fromEntries(playersArr().filter(p => p.pseudo && p.online).map(p => [p.id, (eqJoue(p.id, g) || {}).id]).filter(x => x[1]));
// brut = {pid: points gagnés soi-même} → {j: {pid: points reçus}, eq: {équipe: moyenne}} ; un membre sans réponse compte 0
function moyennes(brut, eqs) {
  const j = Object.assign({}, brut), T = {}, eq = {};
  for (const [pid, id] of Object.entries(eqs || {})) if (id && data.players[pid]) (T[id] || (T[id] = [])).push(pid);
  for (const [id, l] of Object.entries(T)) { eq[id] = r2(l.reduce((s, x) => s + (brut[x] || 0), 0) / l.length); l.forEach(x => { j[x] = eq[id]; }); }
  return { j, eq };
}
// Donne ou reprend la différence avec ce qui a déjà été compté (deja = {j, eq})
function regler(game, m, deja) {
  for (const x of new Set([...Object.keys(m.j), ...Object.keys(deja.j || {})])) { const d = r2((m.j[x] || 0) - ((deja.j || {})[x] || 0)); if (d) addPts(x, game, d); }
  for (const x of new Set([...Object.keys(m.eq), ...Object.keys(deja.eq || {})])) addEq(x, game, r2((m.eq[x] || 0) - ((deja.eq || {})[x] || 0)));
}
/* Binômes tirés au sort parmi les joueurs connectés (nombre impair : un trio), au début de chaque session de blind test ou de TCLP, et
   une fois de plus au milieu d'une session de blind test. data.partie.paires = {'a|b': nombre de fois} : on évite les duos déjà vus. */
// Fin des binômes : chacun retrouve l'équipe (et ses choix solo / équipe) qu'il avait avant le tirage (p.eqAv = {eq, em})
function oterBinomes() {
  data.teams = data.teams.filter(t => !t.bin);
  playersArr().forEach(p => { if (p.eqAv) { p.eq = p.eqAv.eq; if (p.eqAv.em) p.em = p.eqAv.em; else delete p.em; delete p.eqAv; }
    if (p.eq && !data.teams.some(t => t.id === p.eq)) { delete p.eq; delete p.em; } });
}
function tirerBinomes() {
  const ids = playersArr().filter(p => p.pseudo && p.online).map(p => p.id);
  oterBinomes(); if (ids.length < 2) return false;
  const vus = data.partie.paires || (data.partie.paires = {}), cle = (a, b) => [a, b].sort().join('|');
  const duos = g => g.flatMap((a, i) => g.slice(i + 1).map(b => cle(a, b)));
  let mieux = null, note = Infinity;
  for (let k = 0; k < 300 && note > 0; k++) {
    const l = shuffle(ids.slice()), G = []; while (l.length > 3 || l.length === 2) G.push(l.splice(0, 2)); if (l.length) G.push(l);
    const n = G.flatMap(duos).reduce((s, x) => s + (vus[x] || 0), 0); if (n < note) { note = n; mieux = G; }
  }
  for (const g of mieux) {
    const t = { id: TCLP.uid(), name: g.map(x => data.players[x].pseudo).join(' & '), score: 0, auto: true, bin: true }; data.teams.push(t); equipes();
    g.forEach(x => { const p = data.players[x]; if (p.eq) p.eqAv = { eq: p.eq, em: p.em }; p.eq = t.id; delete p.em; }); duos(g).forEach(x => { vus[x] = (vus[x] || 0) + 1; });
  }
  J.log('info', 'binômes tirés au sort : ' + mieux.length); save(); return true;
}
const binomesTxt = () => equipesOn().map(t => t.name).join(' · ');
// Avant une chanson : premier tirage s'il n'y en a pas encore eu, ou changement au milieu de la session de blind test
function binomesAvant(game, s) {
  if (modeP() !== 'binomes') return false;
  if (!data.teams.some(t => t.bin)) return tirerBinomes();
  const c = sessions()[game]; if (game !== 'blind' || !c || !c.active || c.mi || (c.played || []).includes(s.id)) return false;
  const tot = (c.played || []).length + restantes('blind').length + 1;      // chansons déjà passées dans la partie : jamais jouées, donc pas comptées
  if (tot < 4 || (c.played || []).length < Math.ceil(tot / 2)) return false;
  c.mi = true; return tirerBinomes();
}
function quitterEquipe(p) {
  const t = eqDe(p.id); delete p.eq; delete p.em;
  if (t && t.auto && !t.score && !membres(t.id).length) data.teams = data.teams.filter(x => x !== t);      // équipe créée sur un téléphone, vide et sans points
}
function onEquipe(pid, m, jeu) {                                // jeu : choix fait sur l'écran « Préparez-vous ! » (P37), on joue ce jeu en équipe ; rend true si accepté
  const p = data.players[pid], non = reason => toPlayer(pid, { t: 'ackEquipe', ok: false, reason });
  if (modeP() !== 'equipes') return non(modeP() === 'solo' ? 'Cette partie se joue en solo.' : 'Les binômes sont tirés au sort.');
  if (m.t === 'eqMode') { if (!GAMES3.includes(m.game) || !eqDe(pid)) return; (p.em || (p.em = {}))[m.game] = !!m.v; }
  else if (m.nom != null) {
    const nom = clip(m.nom, 20); if (!nom) return non('Donne un nom à ton équipe.');
    let t = equipes().find(x => TCLP.simplify(x.name) === TCLP.simplify(nom));
    if (!t && data.teams.length >= 12) return non('Il y a déjà 12 équipes : rejoins-en une.');
    if (!t) { t = { id: TCLP.uid(), name: nom, score: 0, auto: true }; data.teams.push(t); equipes(); }
    if (p.eq !== t.id) { quitterEquipe(p); p.eq = t.id; }
    notice('👥 ' + p.pseudo + ' joue avec « ' + t.name + ' ».');
  } else if (m.id) {
    const t = equipe(m.id); if (!t) return non('Cette équipe n\'existe plus.');
    if (p.eq !== t.id) { quitterEquipe(p); p.eq = t.id; notice('👥 ' + p.pseudo + ' rejoint « ' + t.name + ' ».'); }
  } else quitterEquipe(p);
  if (jeu) (p.em || (p.em = {}))[jeu] = true;
  toPlayer(pid, { t: 'ackEquipe', ok: true }); save(); sendScene(); render(); renderCand(); return true;
}
/* Le joueur qui a proposé la chanson en cours (song.suggestedBy) connaît la réponse (P10) :
   blind test = aucun point dessus (ni bonus, ni comptage pour la révélation automatique) ;
   TCLP = moitié des points du niveau, et pas de bonus du plus rapide au quiz. Karaoké : inchangé.
   Calculé depuis data (chanson en cours) : la règle tient après rechargement et reconnexion. */
const ownerOf = g => { const s = data[g] && cours(g); return (s && s.suggestedBy) || null; };
const ptsFor = (pid, pts) => pid && pid === ownerOf('lyrics') ? pts / 2 : pts;      // TCLP seulement
const fmt = TCLP.fmtPts;
const gameNow = () => ['lyrics', 'choix'].includes(scene.mode) ? 'lyrics' : scene.mode === 'karaoke' ? 'karaoke' : 'blind';
const scOf = p => Object.assign({ blind: 0, lyrics: 0, karaoke: 0 }, p.sc || {});
const clip = (x, n = 60) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n);

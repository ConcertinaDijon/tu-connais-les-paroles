/* Télécommande de l'animateur (12/12) — Réglages en ligne, reprise après rechargement, affichage général et démarrage (à charger en dernier).
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
/* ---------- Paroles en ligne (synchro.js) ---------- */
$('s-token').value = synchro.config().token || '';
$('s-repo').value = synchro.config().repo || synchro.DEPOT;
const reessayer = () => synchro.sync().catch(() => {});
$('s-save').onclick = () => {
  const token = $('s-token').value.trim(), repo = $('s-repo').value.trim() || synchro.DEPOT;
  synchro.setConfig({ token, repo });
  if (token) reessayer(); else $('s-status').textContent = 'Synchronisation désactivée sur cet appareil.';
};
$('s-sync').onclick = () => {
  if (!synchro.config().token) { $('s-status').textContent = 'Collez d\'abord la clé, puis « Enregistrer ».'; return; }
  synchro.setConfig(Object.assign(synchro.config(), { pause: false })); reessayer();
};
$('s-purge').onclick = async () => {
  if (!synchro.config().token) { $('s-status').textContent = 'Sans synchronisation, les paroles seraient perdues : rien n\'a été effacé.'; return; }
  if (!confirm('Retirer les paroles de cet appareil ? Elles restent en ligne.')) return;
  try {
    const { n, gardees } = await synchro.effacer();
    Object.keys(undo).forEach(g => delete undo[g]);
    forgetSession(); localStorage.removeItem(SESSION); parsed = null; render();
    $('s-status').textContent = `✓ ${n} paroles retirées de cet appareil` + (gardees ? ` (${gardees} sans titre gardées)` : '') + '. « Synchroniser » les fera revenir.';
  } catch (e) {}                                        // échec : message déjà affiché, rien n'est effacé
};
window.addEventListener('online', () => { if (!synchro.config().pause) reessayer(); });
/* Recherche automatique sur YouTube : clé gardée sur cet appareil (ni export, ni synchro) */
$('y-key').value = TCLP_YT.cle();
$('y-save').onclick = () => { TCLP_YT.setCle($('y-key').value.trim()); $('y-status').textContent = TCLP_YT.cle() ? '✓ Clé enregistrée sur cet appareil.' : 'Clé retirée : seules la base et les listes fournies servent.'; };
$('y-manquants').onclick = async () => {
  const restantes = () => Object.keys(SGAMES).flatMap(g => data[g].filter(s => s.suggestedBy && incomplete(g, s)).map(s => [g, s.id]));
  const todo = restantes();
  if (!todo.length) { $('y-status').textContent = 'Aucune proposition incomplète.'; return; }
  $('y-status').textContent = 'Recherche pour ' + todo.length + ' proposition(s)…';
  await Promise.all(todo.map(([g, id]) => aCompleter(g, id)));
  $('y-status').textContent = 'Terminé : ' + restantes().length + ' proposition(s) encore incomplète(s).';
};
/* Cartes repliables des réglages : état gardé sur l'appareil */
document.querySelectorAll('details.card').forEach(d => {
  const k = 'tclp-ouvert-' + d.id;
  try { d.open = localStorage.getItem(k) === '1'; } catch (e) {}
  d.addEventListener('toggle', () => { try { localStorage.setItem(k, d.open ? '1' : '0'); } catch (e) {} });
});
/* Barème du blind test */
function renderBscore() { const b = bscore(); $('bs-t').value = b.t; $('bs-a').value = b.a; $('bs-1').value = b.b[0] || 0; $('bs-2').value = b.b[1] || 0; $('bs-3').value = b.b[2] || 0; }
renderBscore();
['bs-t', 'bs-a', 'bs-1', 'bs-2', 'bs-3'].forEach(id => $(id).onchange = () => {
  const n = id => Math.max(0, Math.min(20, Math.round(Number($(id).value) || 0)));
  data.settings.blindScore = { t: n('bs-t'), a: n('bs-a'), b: [n('bs-1'), n('bs-2'), n('bs-3')] };
  renderBscore(); applyBlind(); sendScene(); render();
});
$('d-pause').value = String(data.settings.pauseEvery);
$('d-pause').onchange = e => { data.settings.pauseEvery = Number(e.target.value); save(); };
$('d-title').value = data.settings.title; $('d-sub').value = data.settings.sub;
$('d-title').onchange = e => { data.settings.title = e.target.value; save(); if (scene.mode === 'home') sendScene(); };
$('d-sub').onchange = e => { data.settings.sub = e.target.value; save(); if (scene.mode === 'home') sendScene(); };
$('d-home').onclick = goHome;
$('d-lobby').onclick = () => { if (needTv()) return; send({ t: 'pause' }); setScene({ mode: 'lobby' }); };

/* ---------- Reprise après rechargement de la page ----------
   Le téléphone peut recharger la page (mise en veille, retour arrière…) : la partie en cours est gardée 3 h. */
const SESSION = 'tclp-session-v1';
let resume = null;                 // à faire une fois reconnecté à la TV
function saveSession() {
  try {
    localStorage.setItem(SESSION, JSON.stringify({ at: Date.now(), room, L, CH, Q, KV, kPass, jeu: jeuCourant, lancee: lancee[scene.mode] || null,
      scene: Object.assign({}, scene, { banner: null }), B: B && Object.assign({}, B, { revealTimer: undefined }) }));
  } catch (e) {}                   // stockage plein : la partie continue, sans reprise possible
}
// Chanson en cours qui n'est plus dans sa liste : reprise elle aussi après un rechargement
function lireLancees() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION) || 'null');
    if (s && s.jeu in lancee && s.room === room && Date.now() - s.at <= 3 * 3600 * 1000) jeuCourant = s.jeu;
    if (s && s.lancee && s.scene && s.scene.mode in lancee && s.room === room && Date.now() - s.at <= 3 * 3600 * 1000) lancee[s.scene.mode] = s.lancee;
  } catch (e) {}
}
function forgetSession() { Object.keys(lancee).forEach(g => { lancee[g] = null; }); jeuCourant = null; cancelQuiz(); clearTimeout(kvT); KV = null; kPass = TCLP.uid(); clearTimeout(miseT); oublierChoix(); B = null; L = null; scene = { mode: 'home' }; sendScene(); }
function restoreSession() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SESSION) || 'null'); } catch (e) {}
  if (!s || !s.scene || s.room !== room || Date.now() - s.at > 3 * 3600 * 1000) return;
  let mode = s.scene.mode;
  if (mode === 'themes') { mode = 'home'; s.scene = { mode }; }
  const cur = data[mode] ? cours(mode) : null;
  if (s.CH && s.CH.ids) CH = s.CH;
  if (mode === 'choix' ? !CH : !['home', 'lobby', 'recap', 'fin'].includes(mode) && !cur) return;           // la chanson a disparu entre-temps
  scene = s.scene; B = s.B || null;
  if (mode === 'karaoke' || (mode === 'blind' && scene.blind && scene.blind.chant)) { KV = s.KV && s.KV.votes && s.kPass ? s.KV : null; if (s.kPass) kPass = s.kPass; }
  if (B) {                                            // ancienne manche (avant les points automatiques) : rien n'est redonné
    B.revealTimer = null; B.fix = B.fix || {}; B.doneIds = B.doneIds || []; if (B.bz) bzOf();
    if (!B.applied) B.applied = B.awarded && B.results ? Object.fromEntries(Object.entries(B.results).map(([k, v]) => [k, v.pts || 0])) : {};
    if (!B.awarded && !B.open && !Object.keys(B.applied).length) applyBlind();
  }
  if (s.L && parsed && parsed.lines.length) { L = s.L; Q = s.Q || null; $('l-prop').value = L.proposal || ''; chronoArme(); }
  if (mode === 'choix') L = null;
  if (cur) $('now-label').innerHTML = ({ karaoke: 'Karaoké', blind: 'Blind test', lyrics: 'Paroles' })[mode] + ' : <b>' + esc(songLine(cur)) + '</b>';
  if (mode === 'blind') $('b-now').innerHTML = '▶ ' + extrait() + '. ' + blindLabel();
  resume = () => {
    armQuiz(); chronoArme(); kvArme(); choixArme();
    // révélation ou verdict qui attendaient un minuteur au moment du rechargement
    if (scene.mode === 'blind' && B && B.open) { if (B.sursis) revelerAuto(); else checkAutoReveal(); bzArme(); }
    if (scene.mode === 'lyrics' && L && L.check && !L.verdict && L.hideIndex != null) { L.verdict = (L.check.words ? L.check.words.every(r => r.ok) : verifierMots(L.check.proposal).win) ? 'good' : 'bad'; pushLyrics(); }
  };
}

/* ---------- Rendu ---------- */
// P30 : la liste d'un jeu et la base ne sont dessinées que si leur onglet est affiché (changer d'onglet appelle render())
function render() {
  if (SGAMES[tab]) renderList(tab);
  if (tab === 'data') { renderBase(); renderMajLiens(); }
  renderRetour(); renderPrep(); renderKOffset(); renderKNote(); renderSessions(); renderPropos(); renderUndo(); renderJournal();
  $('k-suggest').textContent = data.settings.suggestOpen === false ? '🙋 Propositions : fermées' : '🙋 Propositions : ouvertes';
  $('k-lyrics').textContent = data.settings.kLyrics ? '📝 Paroles .lrc : affichées' : '📝 Paroles .lrc : masquées';
  teamButtons($('b-teams')); teamButtons($('l-teams'));
  renderTeams(); renderPlayers(); renderBlindPanel(); renderBuzz(); renderHost(); renderHideBtn();
  if (tab === 'lyrics') renderLyricsPanel();
  renderChoix();
  renderLevels();
  laterStep();
}

function demarrer(paroles = true) {
  // Restaure la chanson de la manche « Paroles » sans rien envoyer
  lireLancees();
  if (cours('lyrics')) { parsed = TCLP.parseLrc(cours('lyrics').lrc); if (parsed.lines.length) { L = null; newRound(false); } }
  restoreSession();
  if (paroles && harmoniser()) save();                             // copies d'une même chanson : une seule fiche
  render();
  if (!synchro.config().pause) reessayer();
  const ici = scene.mode in lancee ? scene.mode : scene.mode === 'choix' ? 'lyrics' : (sessionRecente() || ['karaoke'])[0];      // la session en cours, pas toujours le karaoké
  ouvrirOnglet(ici); setMode(ici);
  appliquerSoiree();
  connect();
  TCLP.keepAwake();
}
/* Petite base : tout est déjà lu, on démarre tout de suite. Sinon, on attend les paroles d'IndexedDB (quelques dizaines de ms).
   Si elles restent illisibles, l'appli démarre sans elles : elles ne sont ni effacées ni synchronisées (s.lrcRef, voir stock.js). */
if (!TCLP_STOCK.attente(data).length) demarrer();
else combler().catch(() => new Promise(r => setTimeout(r, 800)).then(combler)).then(() => demarrer(), e => {
  demarrer(false); J.log('info', 'Paroles illisibles dans IndexedDB : ' + (e && e.message || e));
  alertMsg('⚠ Paroles momentanément illisibles sur cet appareil. Elles ne sont pas perdues : fermez les autres onglets de l\'appli, puis rechargez la page.', true);
});
setTimeout(() => TCLP_STOCK.menage(STORE), 60000);

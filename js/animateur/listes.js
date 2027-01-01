/* Télécommande de l'animateur (5/12) — Onglets, étape suivante, mode soirée, barre de lecture, listes de chansons et leur édition.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
/* ---------- Modes « Animer / Préparer » et gros bouton de l'étape suivante ---------- */
const modeSel = {};
function setMode(g, m) {
  modeSel[g] = soiree() ? 'anim' : m || modeSel[g] || (data[g].length ? 'anim' : 'prep');
  const sec = $('tab-' + g); sec.dataset.mode = modeSel[g];
  sec.querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === modeSel[g]; b.classList.toggle('act', on); b.setAttribute('aria-pressed', on); });
  renderStep();
}
document.querySelectorAll('button[data-mode]').forEach(b => b.onclick = () => setMode(b.closest('section').id.slice(4), b.dataset.mode));

/* ---------- Mode soirée (P13) : masque Préparer, la base, le journal et les réglages avancés.
   Gardé sur ce téléphone seulement (clé tclp-soiree), hors données et export : rien n'est modifié ni supprimé. */
function soiree() { return localStorage.getItem('tclp-soiree') === '1'; }
function appliquerSoiree() {
  const on = soiree();
  document.body.classList.toggle('soiree', on);
  $('btn-soiree').setAttribute('aria-pressed', on);
  $('btn-soiree').title = on ? 'Mode soirée activé : touchez pour en sortir' : 'Mode soirée : écran simplifié pour animer';
  if (on) ['karaoke', 'blind', 'lyrics'].forEach(g => setMode(g, 'anim'));
}
$('btn-soiree').onclick = () => {
  if (!soiree()) localStorage.setItem('tclp-soiree', '1');
  else if (confirm('Quitter le mode soirée ? Le mode Préparer, la base de chansons et tous les réglages réapparaissent.')) localStorage.removeItem('tclp-soiree');
  else return;
  J.log('info', soiree() ? 'mode soirée activé' : 'mode soirée quitté');
  appliquerSoiree();
};

const empty = g => ({ label: '🛠 Ajouter des chansons', run: () => setMode(g, 'prep') });
function karaokeStep() {
  if (KV && KV.open) return { label: '✔ Clore la notation', target: 'k-note-end' };
  if (!data.karaoke.length) return empty('karaoke');
  return { label: scene.mode === 'karaoke' ? '⏭ Chanson suivante' : '▶ Lancer une chanson', target: 'k-next', next: true };
}
function blindStep() {
  if (!data.blind.length && !(scene.mode === 'blind' && scene.blind && !scene.blind.revealed && cours('blind'))) return empty('blind');
  const cur = cours('blind');
  if (KV && KV.open && kvChanson()) return { step: 3, label: '✔ Clore la notation', target: 'k-note-end' };
  if (paused() && scene.recap.game === SGAMES.blind) return { step: 3, label: '⏭ Reprendre : morceau suivant', target: 'b-next', next: true };
  if (scene.mode !== 'blind' || !scene.blind) return cur && cur.done ? { step: 3, label: '⏭ Morceau suivant', target: 'b-next', next: true } : { step: 0, label: '▶ Lancer l\'extrait', target: 'b-play' };
  if (!scene.blind.revealed && buzzOn() && B && B.bz && B.bz.cur) return { step: 1, label: '🔔 ' + ((data.players[B.bz.cur] || {}).pseudo || '?') + ' a buzzé', off: true, hint: 'Jugez le titre et l\'artiste tout en haut (✓ Juste / ✗ Faux).' };
  if (!scene.blind.revealed) return { step: 1, label: '👁 Révéler la réponse', target: 'b-reveal', hint: B && Object.keys(B.answers).length ? 'Points donnés automatiquement : corrigez si besoin dans « Réponses des joueurs ».' : '' };
  const manual = !(B && Object.keys(B.answers).length);   // sans réponse sur téléphone : points à la main, juste en dessous
  return { step: manual ? 2 : 3, label: '⏭ Morceau suivant', target: 'b-next', next: true, hint: manual ? 'Donnez d\'abord les points avec les boutons verts.' : '' };
}
function lyricsStep() {
  if (!data.lyrics.length && !(scene.mode === 'lyrics' && L && L.started && !L.continued)) return empty('lyrics');
  if (CH) {
    if (scene.mode !== 'choix') return { step: 0, label: '🎵 Reprendre le choix de la chanson', run: () => { if (needTv()) return; setScene({ mode: 'choix' }); choixArme(); } };
    const v = choixVue();
    return v.gagne != null ? { step: 0, label: '🎵 ' + v.l[v.gagne].title, off: true, hint: 'Les mises commencent tout de suite.' }
      : { step: 0, label: v.n ? `✔ Clore le vote (${v.n} sur ${v.sur})` : '🎲 Tirer au sort entre les 2', run: () => fermerChoix(), hint: 'À égalité, l\'appli tire au sort. L\'autre chanson part à la fin de la liste.' };
  }
  if (!L) return { step: 0, label: data.cur.lyrics == null ? '▶ Préparer la première chanson' : '⏭ Chanson suivante', run: nextLyrics };
  if (paused() && scene.recap.game === SGAMES.lyrics) return { step: 3, label: '⏭ Reprendre : chanson suivante', run: nextLyrics, next: true };
  if (L.mises && L.mises.open) {
    if (scene.mode !== 'lyrics') return { step: 0, label: '🎲 Ouvrir les mises', target: 'l-start' };
    const n = miseurs().length, sur = Math.max(n, joueursTel().length);
    return n ? { step: 0, label: `▶ Lancer la chanson (${n} mise${n > 1 ? 's' : ''} sur ${sur})`, target: 'l-start', hint: n < sur ? 'Sans mise, un joueur ne joue pas cette chanson.' : 'Tout le monde a misé : départ automatique.' }
      : { step: 0, label: '⏳ Les joueurs misent…', off: true, hint: sur ? 'Chacun choisit son niveau sur son téléphone.' : 'Aucun joueur connecté : choisissez « Un candidat » plus bas.' };
  }
  if (scene.mode !== 'lyrics' || !L.started) return { step: 0, label: '▶ Lancer la chanson', target: 'l-start', hint: L.level || '' };
  if (L.continued) return { step: 3, label: '⏭ Chanson suivante', run: nextLyrics, next: true };
  if (Q && Q.open) return { step: 1, label: '⏹ Clore le quiz et révéler', target: 'q-go' };
  if (L.check || L.revealAll) return { step: 2, label: miseSuivante() ? '▶ Continuer : niveau ' + LEVELS[miseSuivante()[0]].nom.toLowerCase() : '▶ Finir la chanson', target: 'l-continue', hint: L.multi && L.multi.res ? 'Points donnés automatiquement : touchez une réponse pour corriger.' : 'Donnez les points avec les boutons verts.' };
  if (!L.stopped) return parsed.timed ? { step: 0, label: '🎵 En écoute… arrêt automatique', off: true } : { step: 0, label: 'Ligne suivante ▶', target: 'l-nextline' };
  if (chacun() && !Q) { const n = Object.keys((L.multi || {}).rep || {}).length, sur = candIds().length; return n ? { step: 1, label: `✔ Vérifier les réponses (${n} sur ${Math.max(n, sur)})`, target: 'l-check' } : L.chrono && L.chrono.done ? { step: 1, label: '👁 Révéler la réponse', target: 'l-revealall' } : { step: 1, label: '⏳ Les joueurs répondent…', off: true, hint: sur ? 'Chacun écrit ou dicte sur son téléphone.' : 'Aucun joueur connecté.' }; }
  if (!$('l-prop').value.trim()) return { step: 1, label: '⌨ Taper la proposition', run: () => $('l-prop').focus() };
  return { step: 1, label: '✔ Vérifier la proposition', target: 'l-check' };
}
const STEPS = { karaoke: [], blind: ['Extrait', 'Révéler', 'Points', 'Suivant'], lyrics: ['Écouter', 'Proposition', 'Réponse', 'Suivante'] };
const stepFns = { karaoke: karaokeStep, blind: blindStep, lyrics: lyricsStep };
function renderStep() {
  const fn = stepFns[tab]; let doubled = false;
  document.querySelectorAll('.is-big').forEach(e => e.classList.remove('is-big'));
  if (fn) {
    const box = $('step-' + tab), a = fn(), btn = box.querySelector('.bigbtn');
    box.querySelector('.steps').innerHTML = STEPS[tab].map((n, i) => `<li class="${i === a.step ? 'act' : ''}">${i + 1}. ${n}</li>`).join('');
    btn.textContent = a.label; btn.disabled = !!a.off;
    btn.onclick = () => { if (a.run) a.run(); else $(a.target).click(); renderStep(); };
    box.querySelector('.step-hint').textContent = a.hint || '';
    if (modeSel[tab] === 'anim') { if (a.target) $(a.target).classList.add('is-big'); doubled = !!a.next; }
  }
  $('btn-next').hidden = !fn || doubled;           // pas deux « suivant » à l'écran
}
let stepT = null;
const laterStep = () => { clearTimeout(stepT); stepT = setTimeout(renderStep, 0); };
$('l-prop').addEventListener('input', renderStep);

/* ---------- Onglets ---------- */
let tab = 'karaoke';
function ouvrirOnglet(t) {
  tab = t;
  document.body.dataset.zone = tab;          // couleur de la zone (css/appli.css)
  document.querySelectorAll('button[data-tab]').forEach(x => x.classList.toggle('act', x.dataset.tab === tab));
  document.querySelectorAll('section').forEach(s => s.classList.toggle('hidden', s.id !== 'tab-' + tab));
}
document.querySelectorAll('button[data-tab]').forEach(b => b.onclick = () => {
  ouvrirOnglet(b.dataset.tab);
  render();
  if (stepFns[tab]) setMode(tab); else renderStep();
  if (scene.mode === 'home' && scene.prep) return;      // session annoncée, pas encore commencée : un onglet touché par erreur n'efface pas « Préparez-vous ! »
  if (stepFns[tab] && (scene.mode === 'home' || scene.mode === 'themes') && !themesAuto() && scene.mode === 'themes') setScene({ mode: 'home' });
});

/* ---------- Barre de lecture ---------- */
document.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => { if (b.dataset.cmd === 'toggle') bzAbandon(); send({ t: b.dataset.cmd, d: Number(b.dataset.d || 0) }); });
$('volume').oninput = e => send({ t: 'volume', v: Number(e.target.value) });
$('btn-home').onclick = goHome;
$('btn-more').onclick = () => {
  const open = $('transport').classList.toggle('open');
  $('btn-more').textContent = open ? '▼ Moins' : '▲ Plus';
  $('btn-more').setAttribute('aria-expanded', open);
};
function goHome() { if (needTv()) return; send({ t: 'pause' }); if (!themesAuto()) setScene({ mode: 'home' }); $('now-label').textContent = 'Écran d\'accueil'; }
$('btn-room').onclick = () => { $('connect-box').classList.toggle('hidden'); $('room-input').value = room; };
$('room-go').onclick = () => {
  const v = $('room-input').value.trim().toUpperCase();
  if (!v) return;
  room = v;
  history.replaceState(null, '', '?room=' + room);
  $('room-label').textContent = room; localStorage.setItem('tclp-room', room); lienJoueur(); $('connect-box').classList.add('hidden');
  lk.retry();
};

/* ---------- Listes ---------- */
function songLine(s) { return [s.title, s.artist].filter(Boolean).join(' — ') || (s.yt ? 'Vidéo ' + s.yt : 'Sans titre'); }
function checkTag(s) {
  if (isPending(s)) return '<span class="tag ko">vidéo à trouver</span>';
  if (s.media) return mediaTag(s);
  if (!s.yt) return '<span class="tag">sans vidéo</span>';
  if (s.check === 'ok') return '<span class="tag ok">OK</span>';
  if (s.check === 'ko') return '<span class="tag ko">bloquée</span>';
  return '';
}
/* ---------- Durées : audio YouTube ↔ .lrc ----------
   Durée de l'audio : js/listes.js (TCLP_DUREES, relevée sur YouTube pour les listes fournies) ou, sinon, celle que la TV
   mesure en jouant la chanson (s.ytDuree, gardée sur l'appareil). Durée du .lrc : balise [length:] (donnée par LRCLIB…),
   sinon on vérifie seulement que la dernière ligne ne tombe pas après la fin de l'audio. */
const TOL_DUREE = 3;                   // secondes d'écart tolérées
function dureeAudio(s) { return (s.yt && typeof TCLP_DUREES !== 'undefined' && TCLP_DUREES[s.yt]) || s.ytDuree || 0; }
function ecartDuree(s) {                // null aussi quand l'animateur a validé cet écart (s.dureeOk)
  const e = ecartBrut(s);
  return e && s.dureeOk !== cleEcart(e) && s.dureeOk !== cleVue(s) ? e : null;
}
// « Vue et acceptée » : tient tant que la vidéo et les paroles restent les mêmes (même si la durée est mesurée plus tard)
function cleVue(s) {
  const p = TCLP.parseLrc(s.lrc || ''), l = p.lines;
  return 'vu:' + (s.yt || '') + '|' + (TCLP_PAROLES.dureeLrc(s.lrc || '') || (l.length ? l[l.length - 1].t : 0));
}
const cleEcart = e => e.audio + '/' + (e.lrc || e.fin);
function ecartBrut(s) {
  const audio = dureeAudio(s);
  if (!audio || !(s.lrc || '').trim() || s.media) return null;
  const lrc = TCLP_PAROLES.dureeLrc(s.lrc);
  if (lrc) return Math.abs(audio - lrc) > TOL_DUREE ? { audio, lrc, txt: 'audio ' + TCLP.fmt(audio) + ' ≠ paroles ' + TCLP.fmt(lrc) } : null;
  const p = TCLP.parseLrc(s.lrc), fin = p.timed && p.lines.length ? p.lines[p.lines.length - 1].t + (s.offset || 0) : 0;
  return fin > audio + 1 ? { audio, fin, txt: 'dernière ligne à ' + TCLP.fmt(fin) + ', audio de ' + TCLP.fmt(audio) } : null;
}
// La TV donne la durée de la vidéo en cours : on la garde pour les chansons hors listes fournies
function noteDureeTV() {
  const d = Math.round(tv.duration || 0), id = tv.videoId;
  if (!d || !id || (typeof TCLP_DUREES !== 'undefined' && TCLP_DUREES[id])) return;
  let change = false;
  ['karaoke', 'blind', 'lyrics'].forEach(g => data[g].forEach(s => { if (s.yt === id && s.ytDuree !== d) { s.ytDuree = d; change = true; } }));
  if (change) { persist(); renderList('karaoke'); renderList('lyrics'); }
}

// Pastille « paroles » sous chaque chanson (Karaoké et Paroles) : on la touche pour les ajouter ou les corriger.
function etatLrc(s) {
  if (!(s.lrc || '').trim()) return 'sans';
  return TCLP.parseLrc(s.lrc).timed ? 'ok' : 'brut';
}
function pastilleLrc(game, s, i) {
  // Nouveau lien (audio officiel) : décalage, début ou refrain réglés sur l'ancienne vidéo, à revérifier
  const regler = s.aRegler ? `<span class="tag ko" title="Le lien YouTube a changé : vérifiez le décalage des paroles, le début et le refrain">⏱ Nouveau lien : ${game === 'blind' ? 'début à revérifier' : 'décalage à re-régler'}</span>` : '';
  if (game === 'blind') return regler;
  const e = etatLrc(s);
  const texte = e === 'ok' ? '✓ Paroles' : e === 'brut' ? '⚠ Paroles sans minutage'
    : game === 'karaoke' ? '✗ Pas de texte sur la TV : ajouter les paroles' : '✗ Sans paroles : ajouter';
  const ec = ecartDuree(s);
  const duree = ec ? `<span class="tag ko" title="Les paroles ne correspondent sans doute pas à cette version : cherchez un autre .lrc ou réglez le décalage">⏱ Durée : ${esc(ec.txt)}</span>` : '';
  return `<button class="lrc-tag ${e}" data-lrc="${i}">${texte}</button>` + regler + duree;
}
function bilanLrc(game, list) {
  const maj = liensAMettreAJour().length;
  const bandeau = maj ? `<li class="lrc-bilan maj">🔄 ${maj} chanson(s) ont un nouveau lien (audio officiel) dans les listes : ⚙️ Réglages › Base de chansons › « Mettre à jour les liens »</li>` : '';
  if (game === 'blind') return bandeau;
  const n = list.filter(s => etatLrc(s) !== 'sans').length, m = list.length - n;
  const ecarts = list.filter(ecartDuree).length;
  return bandeau + `<li class="lrc-bilan">${n} avec paroles · ${m} sans paroles${ecarts ? ' · ⏱ ' + ecarts + ' durée(s) incohérente(s)' : ''}${game === 'karaoke' && m ? ' (sans texte sur la TV : les liens sont des audios, sans paroles à l\'écran)' : ''}</li>`;
}
let replis = new Set();                // sessions repliées dans les listes
try { replis = new Set(JSON.parse(localStorage.getItem('tclp-replis') || '[]')); } catch (e) {}
function renderList(game) {
  const ul = $('list-' + game), list = data[game];
  if (!list.length) { ul.innerHTML = '<li class="muted">Liste vide. Ajoutez des chansons avec ＋.</li>'; return; }
  // en mode Préparer : un bloc repliable par session (dans l'ordre d'apparition)
  const h = histo(), ses = sessions()[game], enCours = ses && ses.active && ses.name;
  const grp = s => enCours && estDans(s, ses.name) ? ses.name : s.session || '';
  const noms = [...new Set(list.map(grp))], groupes = noms.length > 1 || !!noms[0];
  const ligne = (s, i) => `
    <li class="${data.cur[game] === i ? 'cur' : ''} ${s.done || (data.cur[game] !== i && passee(s, h)) ? 'done' : ''} ${groupes && replis.has(game + '|' + grp(s)) ? 'replie' : ''}">
      <button class="btn s p" data-play="${i}">▶</button>
      <div class="t"><b>${i + 1}. ${game === 'blind' && hostHides(s) ? '🙈 Titre caché (vous jouez aussi)' : esc(songLine(s))}</b><small>${esc(s.singer ? '🎤 ' + s.singer + ' · ' : s.proposePar ? '🙋 ' + s.proposePar + ' · ' : '')}${s.catProp ? '🏷 ' + esc(s.catProp) + ' · ' : ''}${s.start ? 'début ' + TCLP.fmt(s.start) + ' · ' : ''}</small>${checkTag(s)}${pastilleLrc(game, s, i)}</div>
      ${isPending(s) || (game !== 'karaoke' && !s.yt && !s.media) ? `<a class="btn s g" target="_blank" rel="noopener" href="${esc(searchUrl(s, game))}" title="Chercher sur YouTube">🔎</a>` : ''}
      <button class="btn s" data-up="${i}" title="Monter">↑</button>
      <button class="btn s" data-edit="${i}">✎</button>
      <button class="btn s" data-del="${i}">🗑</button>
    </li>`;
  ul.innerHTML = bilanLrc(game, list) + (!groupes ? list.map(ligne).join('') : noms.map((nom, g) => {
    const n = list.filter(s => grp(s) === nom).length, ferme = replis.has(game + '|' + nom);
    return `<li class="grp"><button type="button" data-grp="${g}" aria-expanded="${!ferme}">${ferme ? '▸' : '▾'} ${esc(nom || 'Hors session')} <small>${n} chanson${n > 1 ? 's' : ''}</small></button>${nom === PROPOSITIONS ? '' : `<button type="button" class="btn s grp-del" data-grpdel="${g}" title="Supprimer ce thème de la liste" aria-label="Supprimer le thème ${esc(nom || 'Hors session')}">🗑</button>`}</li>`
      + list.map((s, i) => grp(s) === nom ? ligne(s, i) : '').join('');
  }).join(''));
  ul.querySelectorAll('[data-grp]').forEach(b => b.onclick = () => {
    const k = game + '|' + noms[Number(b.dataset.grp)];
    if (replis.has(k)) replis.delete(k); else replis.add(k);
    try { localStorage.setItem('tclp-replis', JSON.stringify([...replis])); } catch (e) {}
    renderList(game);
  });
  ul.querySelectorAll('[data-grpdel]').forEach(b => b.onclick = () => retirerTheme(game, noms[Number(b.dataset.grpdel)]));
  ul.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { setMode(game, 'anim'); play(game, Number(b.dataset.play)); });
  ul.querySelectorAll('[data-lrc]').forEach(b => b.onclick = () => openSong(game, Number(b.dataset.lrc), true));
  ul.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openSong(game, Number(b.dataset.edit)));
  ul.querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
    const i = Number(b.dataset.up);
    let j = i - 1;                                     // monte à l'intérieur de sa session
    while (j >= 0 && grp(list[j]) !== grp(list[i])) j--;
    if (j < 0) return;
    [list[j], list[i]] = [list[i], list[j]];
    if (data.cur[game] === i) data.cur[game] = j; else if (data.cur[game] === j) data.cur[game] = i;
    save(); render();
  });
  ul.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const i = Number(b.dataset.del);
    if (!confirm('Retirer « ' + songLine(list[i]) + ' » de la liste ? Elle reste dans la base (⚙️ Réglages).')) return;
    const s = list[i]; if (aGarder(game, s)) stat(s.suggestedBy, 'pr', -1);
    rangerBase(game, list.splice(i, 1));
    if (data.cur[game] === i) data.cur[game] = null; else if (data.cur[game] > i) data.cur[game]--;
    save(); render();
  });
}
// « Annuler l'ajout » : revient à la liste d'avant le dernier ajout (une chanson ou une liste chargée) de ce jeu
const undo = {};
function snapshot(game, label) {
  const prev = undo[game];
  undo[game] = { label, list: JSON.stringify(data[game]), cur: data.cur[game], sess: JSON.stringify(sessions()[game] || null) };
  return prev;
}
document.querySelectorAll('[data-undo]').forEach(b => b.onclick = () => {
  const game = b.dataset.undo, u = undo[game]; if (!u) return;
  if (!confirm('Annuler : ' + u.label + ' ?')) return;
  const before = data[game];
  data[game] = JSON.parse(u.list); data.cur[game] = u.cur;
  const sess = JSON.parse(u.sess); if (sess) sessions()[game] = sess; else delete sessions()[game];
  delete undo[game];
  before.filter(s => s.media).forEach(s => dropMedia(s.media.id));   // fichiers ajoutés par l'ajout annulé
  save(); render();
});
function renderUndo() {
  document.querySelectorAll('[data-undo]').forEach(b => { const u = undo[b.dataset.undo]; b.hidden = !u; if (u) b.textContent = '↩ Annuler : ' + u.label; });
}
/* « Vider la liste » et « 🗑 » d'un thème (demandes de LiLoo, 01/01/2027) : seules les chansons chargées partent (elles restent dans la base).
   Les propositions des joueurs pas encore jouées restent, rangées dans « 🙋 Propositions » ; elles se retirent une par une.
   s.themeAv : thème d'origine d'une chanson de l'animateur gardée comme proposition, rendu quand elle repart dans la base. */
const aGarder = (g, s) => !!s.suggestedBy && !dejaJouee(g, s);
function garderProposition(s) {
  if (s.rattachee && themeDe(s)) s.themeAv = s.session;
  s.session = PROPOSITIONS; delete s.aussi; delete s.rattachee;
}
function rangerBase(g, l) { l.forEach(s => { if (s.themeAv) { s.session = s.themeAv; delete s.themeAv; } }); synchro.ranger(g, l); }
function garderSeulement(game, reste) {                 // nouvelle liste ; la chanson en cours garde sa place, ou continue sans la liste (cours)
  const cur = data[game][data.cur[game]], i = cur ? reste.indexOf(cur) : -1;
  data[game] = reste; data.cur[game] = i < 0 ? null : i;
}
document.querySelectorAll('[data-clear]').forEach(b => b.onclick = () => {
  const game = b.dataset.clear, list = data[game];
  if (!list.length) { alert('La liste est déjà vide.'); return; }
  const gardees = list.filter(s => aGarder(game, s)), partent = list.filter(s => !gardees.includes(s)), n = gardees.length;
  if (!partent.length) { alert('Il ne reste que des propositions de joueurs : retirez-les une par une avec 🗑.'); return; }
  if (!confirm('Vider la liste « ' + SGAMES[game] + ' » ? Les ' + partent.length + ' chanson(s) chargées sont retirées de ce jeu et restent dans la base (⚙️ Réglages).' + (n ? ' Les ' + n + ' proposition(s) des joueurs sont gardées.' : '') + ' Les scores sont conservés et la chanson en cours continue.')) return;
  rangerBase(game, partent); gardees.forEach(garderProposition);
  garderSeulement(game, gardees);
  if (data.sessions) delete data.sessions[game];
  save(); render();                                    // pas de pause : la lecture en cours continue (P22)
});
// 🗑 sur le titre d'un thème (mode Préparer) : nom '' = chansons hors session. Une chanson rangée aussi dans un autre thème y reste.
function retirerTheme(game, nom) {
  const list = data[game], dedans = s => nom ? s.session === nom : !s.session, autre = s => (s.aussi || []).find(x => x !== nom);
  const partent = list.filter(s => dedans(s) && !autre(s) && !aGarder(game, s)), gardees = list.filter(s => dedans(s) && !autre(s) && aGarder(game, s));
  const ailleurs = list.filter(s => dedans(s) && autre(s)).length, c = sessions()[game], titre = nom || 'Hors session';
  if (!confirm('Supprimer le thème « ' + titre + ' » de ce jeu ? ' + partent.length + ' chanson(s) retirée(s), elles restent dans la base (⚙️ Réglages).'
    + (ailleurs ? ' ' + ailleurs + ' autre(s) restent dans un autre thème.' : '') + (gardees.length ? ' ' + gardees.length + ' proposition(s) de joueurs gardée(s).' : '') + (c && c.active && c.name === nom && nom ? ' La session en cours de ce thème s\'arrête.' : ''))) return;
  snapshot(game, 'suppression du thème « ' + titre + ' »');
  list.forEach(s => {
    if (dedans(s) && autre(s)) { s.session = autre(s); s.aussi = s.aussi.filter(x => x !== s.session && x !== nom); } else if (nom && s.aussi) s.aussi = s.aussi.filter(x => x !== nom);
    if (s.aussi && !s.aussi.length) delete s.aussi;
  });
  rangerBase(game, partent); gardees.forEach(garderProposition);
  garderSeulement(game, list.filter(s => !partent.includes(s)));
  if (nom && c && c.name === nom) delete data.sessions[game];
  save(); render();
}
function dropMedia(id, except) {            // supprime le fichier si plus aucune chanson ne l'utilise
  if (allMedia().some(x => x !== except && x.media.id === id)) return;
  M.del(id).catch(() => {}); localHas.delete(id); tvHas.delete(id); send({ t: 'mediaDel', id });
}
function play(game, i) { if (!confirmerRepetition(game, data[game][i])) return; if (game === 'karaoke') playKaraoke(i); if (game === 'blind') playBlind(i); if (game === 'lyrics') selectLyrics(i, true); }

/* ---------- Édition d'une chanson ---------- */
let editing = null;
let mediaDraft = null;                 // {file?, meta?} fichier choisi dans la fenêtre d'édition
function showMediaName() { $('media-name').textContent = mediaDraft ? (mediaDraft.meta.name + ' (' + (mediaDraft.meta.size / 1048576).toFixed(1) + ' Mo)') : 'aucun fichier'; }
$('media-file').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > M.MAX) { alert('Fichier trop gros (max 300 Mo).'); return; }
  mediaDraft = { file: f, meta: { id: TCLP.uid(), name: f.name, kind: M.kindOf(f), size: f.size, mime: f.type } };
  if (!form.title.value) form.title.value = f.name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ');
  form.yt.value = ''; showMediaName();
};
$('media-clear').onclick = () => { mediaDraft = null; showMediaName(); };
const form = $('dlg-form');
const langNote = () => { form.lang.options[0].textContent = 'Automatique (' + TCLP.LANGUES[langAuto({ title: form.title.value, artist: form.artist.value })].nom + ')'; };
form.title.addEventListener('input', langNote); form.artist.addEventListener('input', langNote);
document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => openSong(b.dataset.add, null));
function openSong(game, i, parolesSeules = false, horsListe = null) {
  $('dlg').classList.toggle('paroles-seules', parolesSeules);   // fenêtre réduite aux paroles
  editing = { game, i, horsListe };
  const s = horsListe || (i == null ? {} : data[game][i]);
  $('dlg-title').textContent = (i == null && !horsListe ? 'Ajouter' : 'Modifier') + ' — ' + ({ karaoke: 'Karaoké', blind: 'Blind test', lyrics: 'Tu connais les paroles ?' })[game];
  if (parolesSeules) $('dlg-title').textContent = 'Paroles — ' + songLine(s);
  form.yt.value = s.yt ? 'https://youtu.be/' + s.yt : '';
  form.title.value = s.title || ''; form.artist.value = s.artist || '';
  form.lang.value = TCLP.LANGUES[s.lang] ? s.lang : ''; langNote();
  form.start.value = s.start ? TCLP.fmt(s.start) : '';
  form.chorus.value = s.chorus ? TCLP.fmt(s.chorus) : '';
  form.singer.value = s.singer || ''; form.duration.value = s.duration || '';
  form.lrc.value = s.lrc || '';
  form.offset.value = s.offset ? String(s.offset).replace('.', ',') : ''; editing.offset = form.offset.value;
  videResultats(); $('lrc-status').textContent = 'ou collez le texte ci-dessous';
  mediaDraft = s.media ? { meta: s.media } : null; showMediaName();
  document.querySelectorAll('#dlg [data-only]').forEach(el => el.classList.toggle('hidden', !el.dataset.only.split(' ').includes(game)));
  $('dlg').showModal();
}
// Raccourcis clavier (ordinateur) : ignorés pendant la saisie de texte ou quand une fenêtre est ouverte
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) || e.target.isContentEditable) return;
  if (e.key === ' ') { e.preventDefault(); send({ t: 'toggle' }); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); send({ t: 'rel', d: -10 }); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); send({ t: 'rel', d: 10 }); }
  else if (e.key === 'h' || e.key === 'H') $('btn-home').click();
});

/* Ajoute d'un coup les paroles des chansons « Paroles » qui n'en ont pas (gardées sur cet appareil seulement). */
let fetching = false;
async function fetchMissingLrc(game) {
  if (fetching) return;
  if (game !== 'karaoke') game = 'lyrics';
  const st = $(game === 'karaoke' ? 'k-fetch-status' : 'l-fetch-status');
  const btn = $(game === 'karaoke' ? 'k-fetch' : 'l-fetch');
  // d'abord les paroles déjà en ligne (autre appareil, autre soirée)
  if (synchro.config().token) {
    fetching = true; btn.disabled = true; st.textContent = 'Récupération des paroles en ligne…';
    synchro.setConfig(Object.assign(synchro.config(), { pause: false }));
    try { await synchro.sync(); } catch (e) {}
    fetching = false; btn.disabled = false;
  }
  const todo = data[game].filter(s => !(s.lrc || '').trim() && s.title);
  if (!todo.length) { st.textContent = 'Toutes les chansons ont déjà leurs paroles.'; return; }
  fetching = true; btn.disabled = true;
  let ok = 0, errors = 0; const missing = [];
  for (let i = 0; i < todo.length; i++) {
    const s = todo[i];
    st.textContent = `Recherche des paroles ${i + 1}/${todo.length}…`;
    try {
      const hit = await TCLP_PAROLES.meilleure(s.title, s.artist, dureeAudio(s));
      if (!hit) missing.push(s);
      else if (!(s.lrc || '').trim()) { s.lrc = TCLP_PAROLES.avecDuree(hit.lrc, hit.duration); delete s.hideIndex; ok++; save(); renderList(game); }
    } catch (e) { errors++; }
  }
  fetching = false; btn.disabled = false;
  st.textContent = `✓ ${ok} ajoutée(s)` + (errors ? ` · ${errors} erreur(s) réseau, réessayez` : '') + (missing.length ? ' · introuvables (touchez pour chercher sur Lyricsify) : ' : '');
  missing.forEach((s, i) => {
    const a = document.createElement('a');
    a.href = TCLP_PAROLES.lienLyricsify(s.title, s.artist); a.target = '_blank'; a.rel = 'noopener';
    a.textContent = s.title + ' ↗';
    st.append(i ? ', ' : '', a);
  });
  render();
}
$('l-fetch').onclick = () => fetchMissingLrc('lyrics');
$('k-fetch').onclick = () => fetchMissingLrc('karaoke');

const resultats = $('lrc-results');
let recherche = 0;                     // ignore la réponse d'une recherche périmée
function videResultats() { recherche++; resultats.textContent = ''; }
function choisir(hit) {
  form.lrc.value = TCLP_PAROLES.avecDuree(hit.lrc, hit.duration);
  if (!form.artist.value && hit.artist) form.artist.value = hit.artist;
  $('lrc-status').textContent = '✓ Paroles de ' + hit.source + ' : « ' + hit.track + ' » — ' + hit.artist + (hit.duration ? ' (durée ' + TCLP.fmt(hit.duration) + ')' : '') + '. Vérifiez que cela correspond à votre version.'
    + (() => { const d = editing && dureeAudio({ yt: TCLP.ytId(form.yt.value), ytDuree: editing.horsListe ? editing.horsListe.ytDuree : editing.i != null ? data[editing.game][editing.i].ytDuree : 0 }); return d && hit.duration ? (Math.abs(d - hit.duration) > TOL_DUREE ? ' ⚠ L\'audio dure ' + TCLP.fmt(d) + ' : écart de ' + Math.round(Math.abs(d - hit.duration)) + ' s, paroles probablement décalées.' : ' ✓ Même durée que l\'audio.') : ''; })();
  if (hit.url) {
    const l = document.createElement('a');
    l.href = hit.url; l.target = '_blank'; l.rel = 'noopener'; l.textContent = ' Fiche sur Megalobiz ↗';
    $('lrc-status').appendChild(l);
  }
}
$('lrc-search').onclick = async () => {
  const title = form.title.value.trim(), artist = form.artist.value.trim(), st = $('lrc-status');
  if (!title) { st.textContent = 'Renseignez d\'abord le titre (et l\'artiste).'; return; }
  videResultats();
  const n = recherche;
  st.textContent = 'Recherche…';
  const { resultats: liste, pannes } = await TCLP_PAROLES.toutes(title, artist);
  if (n !== recherche) return;
  st.textContent = (liste.length ? 'Touchez un résultat pour le reprendre.' : 'Rien de synchronisé trouvé : essayez Lyricsify ou importez un .lrc.')
    + (pannes.length ? ' Sans réponse : ' + pannes.join(', ') + '.' : '');
  liste.forEach(hit => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn s';
    b.textContent = hit.source + ' · ' + hit.track + ' — ' + hit.artist + (hit.duration ? ' · ' + TCLP.fmt(hit.duration) : '');
    b.onclick = () => {
      if (form.lrc.value.trim() && form.lrc.value !== hit.lrc && !confirm('Remplacer les paroles déjà saisies ?')) return;
      choisir(hit);
    };
    resultats.appendChild(b);
  });
};
$('lrc-paste').onclick = async () => {
  let t = '';
  try { t = await navigator.clipboard.readText(); } catch (e) { /* accès refusé : collage à la main */ }
  if (!t.trim()) { form.lrc.focus(); $('lrc-status').textContent = 'Collage automatique impossible : appuyez longuement dans la case, puis « Coller ».'; return; }
  if (form.lrc.value.trim() && form.lrc.value !== t && !confirm('Remplacer les paroles déjà saisies ?')) return;
  form.lrc.value = t;
  $('lrc-status').textContent = '✓ Texte collé : touchez « Enregistrer ».';
};
$('lrc-lyricsify').onclick = () => {
  const title = form.title.value.trim();
  if (!title) { $('lrc-status').textContent = 'Renseignez d\'abord le titre (et l\'artiste).'; return; }
  window.open(TCLP_PAROLES.lienLyricsify(title, form.artist.value), '_blank', 'noopener');
  $('lrc-status').textContent = 'Sur Lyricsify : ouvrez la chanson, touchez « Copy », puis collez ci-dessous.';
};
$('lrc-file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  form.lrc.value = await f.text();
  // devine titre/artiste depuis les balises [ti:] [ar:] ou le nom du fichier
  const ti = form.lrc.value.match(/\[ti:([^\]]*)\]/i), ar = form.lrc.value.match(/\[ar:([^\]]*)\]/i);
  if (!form.title.value) form.title.value = ti ? ti[1].trim() : f.name.replace(/\.(lrc|txt)$/i, '');
  if (!form.artist.value && ar) form.artist.value = ar[1].trim();
  e.target.value = '';
};
$('dlg').addEventListener('close', () => {
  if ($('dlg').returnValue !== 'ok' || !editing) return;
  const { game, i, horsListe } = editing;
  const rawYt = form.yt.value.trim();
  const yt = TCLP.ytId(rawYt);
  if (rawYt && !yt) { alert('Lien YouTube non reconnu.'); return; }
  if (!yt && !mediaDraft && !(game !== 'blind' && form.lrc.value.trim())) { alert(game === 'blind' ? 'Un lien YouTube ou un fichier audio/vidéo est nécessaire.' : 'Il faut un lien YouTube, un fichier ou des paroles.'); return; }
  const prev = horsListe || (i == null ? { id: TCLP.uid() } : data[game][i]);
  const avant = { yt: prev.yt, lrc: prev.lrc, offset: prev.offset, lang: prev.lang || '' };
  const s = Object.assign({}, prev, {
    yt, title: form.title.value.trim(), artist: form.artist.value.trim(),
    start: TCLP.parseTime(form.start.value), chorus: TCLP.parseTime(form.chorus.value), singer: form.singer.value.trim(),
    duration: Number(form.duration.value) || 0, lrc: form.lrc.value
  });
  if ((prev.singer || '') !== s.singer) { delete s.singers; delete s.tous; }      // chanteur changé à la main
  if (form.lang.value) s.lang = form.lang.value; else delete s.lang;
  const oldMedia = prev.media;
  if (mediaDraft && !yt) s.media = mediaDraft.meta; else delete s.media;
  if (oldMedia && (!s.media || s.media.id !== oldMedia.id)) dropMedia(oldMedia.id, s);
  if (prev.yt !== yt) { delete s.check; delete s.ytDuree; delete s.dureeOk; }
  if (game !== 'blind') {      // nouvelles paroles sans toucher au décalage : il repart de 0
    const saisi = form.offset.value.trim();
    s.offset = prev.lrc !== s.lrc && prev.lrc && form.offset.value === editing.offset ? 0 : Number(saisi.replace(',', '.')) || 0;
  }
  if (prev.yt !== yt || prev.start !== s.start || prev.chorus !== s.chorus) delete s.aRegler;   // revu à la main
  if (prev.lrc !== s.lrc) delete s.hideIndex;
  if (game !== 'blind') {      // paroles ou décalage choisis à la main : la correction automatique n'y touche plus
    if (!s.lrc.trim()) delete s.texteOk;
    else if ((prev.lrc || '') !== s.lrc || (prev.offset || 0) !== s.offset) s.texteOk = true;
  }
  if (prev.yt !== yt || prev.lrc !== s.lrc) delete s.verif;
  if (horsListe) majReserve(game, s);
  else if (i == null) { snapshot(game, 'ajout de « ' + (s.title || 'chanson') + ' »'); data[game].push(s); synchro.autoriser(synchro.nom(s)); } else data[game][i] = s;
  if (i != null || horsListe) {
    propager(s, avant);
    const regle = game !== 'blind' && (s.offset || 0) !== (avant.offset || 0) && !!s.offset;
    // « Enregistrer » dans la fenêtre complète = chanson vérifiée, écart de durée compris
    const complete = !$('dlg').classList.contains('paroles-seules');
    if (regle || complete) valider(s, game, true);
  }
  const newFile = mediaDraft && mediaDraft.file; mediaDraft = null;
  save(); render();
  if (newFile) M.put(s.media.id, newFile).then(() => { localHas.add(s.media.id); render(); syncMedia(s.media.id); })
    .catch(() => alert('Impossible de garder ce fichier sur le téléphone (espace plein ?).'));
  if (game === 'lyrics' && data.cur.lyrics === i) selectLyrics(i, false);
});

// Liste chargée ou collée
let bulkGame = null, bulkSession = '';
document.querySelectorAll('[data-bulk]').forEach(b => b.onclick = () => { bulkGame = b.dataset.bulk; bulkSession = ''; $('bulk-text').value = ''; bulkMode = 'court'; bulkOpen = {}; $('bulk-q').value = ''; $('bulk-more').open = false; $('dlg-bulk').dataset.zone = bulkGame; fillThemes(); $('dlg-bulk').showModal(); $('dlg-bulk').scrollTop = 0; $('dlg-bulk').returnValue = ''; });
// Thèmes prêts à l'emploi (js/listes.js, généré depuis docs/listes/)
function themeKey() { return bulkGame === 'lyrics' ? 'tclp' : bulkGame; }
// Un blind test passe vite : il faut plus de titres (TCLP_CIBLES.blind) que pour un karaoké ou un TCLP (5).
// Les thèmes sont regroupés en familles ; la famille entière donne assez de titres pour un blind test.
const dedup = lines => { const vu = new Set(); return lines.filter(l => { const p = l.split('|').map(x => x.trim().toLowerCase()), k = /^https?:/.test(p[0]) ? p[1] + '|' + p[2] : p[0] + '|' + p[1]; if (vu.has(k)) return false; vu.add(k); return true; }); };
const familyLines = (f, g) => dedup(f.ids.flatMap(id => TCLP_LISTES.find(t => t.id === id)[g]));
// Karaoké et TCLP : option « tous les titres » (sélection du jeu + titres du blind test, sans début ni refrain propres au blind test)
const allTitles = (t, g) => dedup(t[g].concat(t.blind.map(l => { const p = l.split('|').map(x => x.trim()); return p.slice(0, /^https?:/.test(p[0]) ? 3 : 2).join(' | '); })));
// Les chansons supprimées de la base ne reviennent pas avec une liste
const champsLigne = l => { const p = l.split('|').map(x => x.trim()), d = TCLP.ytId(p[0]) || /^https?:/i.test(p[0]) ? 1 : 0; return { title: p[d] || '', artist: p[d + 1] || '' }; };
const supprimee = l => { const c = champsLigne(l); return !!c.title && synchro.estBannie(c); };
const permises = lines => lines.filter(l => !supprimee(l));
/* Choix en familles repliables (demande de LiLoo, 28/12/2026 : la liste déroulante était illisible sur téléphone). Une ligne par thème ;
   le bouton « Sélection courte / Tous les titres » remplace les doubles lignes. Le <select id="bulk-theme"> (masqué) reste la valeur de référence.
   Valeurs : f<i> famille, t<id> thème, a<id> thème entier, z<i> famille entière, all / tout = tous les thèmes. */
let bulkMode = 'court', bulkOpen = {};
function bulkLines(v) {
  const g = themeKey();
  if (v === 'all') return { nom: 'Tous les thèmes', lines: dedup(TCLP_LISTES.flatMap(t => t[g])) };
  if (v === 'tout') return { nom: 'Tous les thèmes', lines: dedup(TCLP_LISTES.flatMap(t => allTitles(t, g))) };
  if (v[0] === 'f') { const f = TCLP_FAMILLES[+v.slice(1)]; return { nom: f.nom, lines: familyLines(f, g) }; }
  if (v[0] === 'z') { const f = TCLP_FAMILLES[+v.slice(1)]; return { nom: f.nom, lines: dedup(f.ids.flatMap(id => allTitles(TCLP_LISTES.find(t => t.id === id), g))) }; }
  const t = TCLP_LISTES.find(x => x.id === v.slice(1));
  return { nom: t.nom, lines: v[0] === 'a' ? allTitles(t, g) : t[g] };
}
const nbTitres = v => permises(bulkLines(v).lines).length;
function fillThemes() {
  const g = themeKey(), cible = TCLP_CIBLES[g];
  const lab = (n, nb) => `${n} (${nb}${nb < cible ? ' ⚠ court' : ''})`;
  const opt = (v, n) => `<option value="${v}">${esc(lab(n, nbTitres(v)))}</option>`;
  $('bulk-theme').innerHTML = '<option value=""></option>' + TCLP_FAMILLES.map((f, fi) =>
    opt('f' + fi, '★ Toute la famille — ' + f.nom) + (g !== 'blind' ? opt('z' + fi, f.nom + ' : toute la famille, tous les titres') : '') +
    f.ids.map(id => { const t = TCLP_LISTES.find(x => x.id === id); return !t[g].length ? '' : opt('t' + id, t.nom) + (g !== 'blind' ? opt('a' + id, t.nom + ' : tous les titres') : ''); }).join('')).join('') +
    opt('all', 'Tous les thèmes') + (g !== 'blind' ? opt('tout', 'Tous les thèmes, tous les titres') : '');
  $('bulk-mode').classList.toggle('hidden', g === 'blind');
  $('bulk-hint').textContent = g === 'blind' ? `Blind test : visez au moins ${cible} titres (≈ 20 min). Un thème court ? Prenez « Toute la famille ».` : `${SGAMES[bulkGame]} : ${cible} titres suffisent pour ≈ 20 min.`;
  renderBulk();
}
function renderBulk() {
  const g = themeKey(), tout = bulkMode === 'tout' && g !== 'blind', sel = $('bulk-theme').value, cible = TCLP_CIBLES[g];
  const simple = x => TCLP.simplify ? TCLP.simplify(x) : x.toLowerCase(), q = simple($('bulk-q').value);
  document.querySelectorAll('#bulk-mode [data-mode-bk]').forEach(b => b.setAttribute('aria-pressed', b.dataset.modeBk === bulkMode));
  const ligne = (v, nom, cls = '') => { const nb = nbTitres(v);
    return `<button type="button" class="bk-item ${cls} ${sel === v ? 'sel' : ''}" data-v="${v}" aria-pressed="${sel === v}"><span class="bk-nom">${esc(nom)}</span><span class="bk-nb">${nb < cible ? '⚠ ' : ''}${nb}</span></button>`; };
  const fams = TCLP_FAMILLES.map((f, fi) => {
    const themes = f.ids.map(id => TCLP_LISTES.find(x => x.id === id)).filter(t => t[g].length);   // les listes « (suite) » n'ont pas de blind test
    const vus = !q || simple(f.nom).includes(q) ? themes : themes.filter(t => simple(t.nom).includes(q));
    if (!vus.length) return '';
    const vals = [(tout ? 'z' : 'f') + fi, ...themes.map(t => (tout ? 'a' : 't') + t.id)];
    const ouvert = q || (bulkOpen[fi] ?? vals.includes(sel));
    return `<details data-fam="${fi}" ${ouvert ? 'open' : ''}><summary>${esc(f.nom)} <span class="muted">(${themes.length})</span></summary>
      ${ligne(vals[0], '★ Toute la famille', 'bk-fam')}${vus.map(t => ligne((tout ? 'a' : 't') + t.id, t.nom)).join('')}</details>`;
  }).join('');
  $('bulk-list').innerHTML = (fams || '<p class="muted">Aucun thème ne correspond.</p>') + (q ? '' : ligne(tout ? 'tout' : 'all', '🌍 Tous les thèmes', 'bk-fam'));
  bulkResume();
}
function bulkResume() {
  const n = $('bulk-text').value.split('\n').filter(l => l.trim()).length;
  $('bulk-choix').innerHTML = !n ? 'Touchez un thème, ou collez votre liste.' : `${bulkSession ? '✔ <b>' + esc(bulkSession) + '</b> : ' : 'Votre liste : '}${n} titre${n > 1 ? 's' : ''}`;
}
$('bulk-theme').onchange = e => {
  const v = e.target.value;
  if (v !== '') { const { nom, lines } = bulkLines(v); bulkSession = nom; $('bulk-text').value = permises(lines).join('\n'); }
  renderBulk();
};
const choisirBulk = v => { const sel = $('bulk-theme'); sel.value = v; sel.onchange({ target: sel }); };
$('bulk-list').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { choisirBulk(b.dataset.v); const n = $('bulk-list').querySelector(`[data-v="${b.dataset.v}"]`); if (n) n.focus({ preventScroll: true }); } });
$('bulk-list').addEventListener('toggle', e => { if (e.target.dataset.fam != null && !$('bulk-q').value) bulkOpen[e.target.dataset.fam] = e.target.open; }, true);
$('bulk-mode').addEventListener('click', e => {
  const b = e.target.closest('[data-mode-bk]'); if (!b) return;
  bulkMode = b.dataset.modeBk;
  const v = $('bulk-theme').value;                     // le thème déjà choisi suit le nouveau mode
  if (!v) return renderBulk();
  const paires = bulkMode === 'tout' ? { t: 'a', f: 'z', all: 'tout' } : { a: 't', z: 'f', tout: 'all' };
  choisirBulk(paires[v] || (paires[v[0]] ? paires[v[0]] + v.slice(1) : v));
});
$('bulk-q').oninput = renderBulk;
$('bulk-q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });   // Entrée ne doit pas fermer la fenêtre
$('bulk-text').addEventListener('input', bulkResume);
$('dlg-bulk').addEventListener('close', () => { if ($('dlg-bulk').returnValue === 'ok') chargerListe(); });
function chargerListe() {
  let n = 0, bad = 0, dups = 0, reprises = 0; const ecartees = [];
  const prevUndo = snapshot(bulkGame, 'chargement de la liste');
  let sname = bulkSession;
  if (!sname) {                                        // chaque liste collée a sa propre session
    const base = 'Liste collée du ' + TCLP.dateFr(Date.now()), pris = sessionNames(bulkGame);
    sname = base;
    for (let k = 2; pris.includes(sname); k++) sname = base + ' (' + k + ')';
  }
  for (const line of $('bulk-text').value.split('\n')) {
    if (!line.trim()) continue;
    const parts = line.split('|').map(x => (x || '').trim());
    let yt = TCLP.ytId(parts[0]), title, artist, start, chorus;
    if (yt) [, title, artist, start, chorus] = parts;          // lien | titre | artiste | début | refrain
    else if (parts.length >= 2 && !/^https?:/i.test(parts[0])) [title, artist, chorus] = parts;   // titre | artiste | refrain (vidéo à trouver ensuite)
    else { bad++; continue; }
    if (title && synchro.estBannie({ title, artist })) { ecartees.push(title); continue; }
    const dup = data[bulkGame].find(x => (x.title || '').toLowerCase() === (title || '').toLowerCase() && (x.artist || '').toLowerCase() === (artist || '').toLowerCase());
    if (dup) { if (!dup.yt && yt) { dup.yt = yt; dup.start = dup.start || TCLP.parseTime(start); } if (!estDans(dup, sname)) { dup.aussi = (dup.aussi || []).concat(sname); reprises++; } else dups++; continue; }   // pas de doublon : la chanson rejoint aussi ce thème
    data[bulkGame].push({ id: TCLP.uid(), yt: yt || '', title: title || '', artist: artist || '', start: TCLP.parseTime(start), chorus: TCLP.parseTime(chorus), singer: '', duration: 0, lrc: '', session: sname });
    n++;
  }
  if (!n && !reprises) { if (prevUndo) undo[bulkGame] = prevUndo; else delete undo[bulkGame]; }   // rien d'ajouté : rien à annuler
  else undo[bulkGame].label = 'chargement de « ' + sname + ' » (' + (n + reprises) + ')';
  harmoniser();                                        // les nouvelles reprennent la version déjà vérifiée
  if (bulkGame === 'blind' && (n || reprises)) espacerBlind(s => estDans(s, sname));
  save(); render();
  alert((n || reprises ? '🎬 Nouvelle session « ' + sname + ' » : touchez « ▶ Démarrer la session » pour la jouer.\n' : '') + n + ' chanson(s) ajoutée(s)' + (reprises ? ', ' + reprises + ' reprise(s) de la base' : '') + (dups ? ', ' + dups + ' déjà présente(s)' : '') + (bad ? ', ' + bad + ' ligne(s) ignorée(s) (ni lien ni « titre | artiste »)' : '') + '.'
    + (ecartees.length ? '\n🗑 Supprimée(s) de la base, non rechargée(s) : ' + ecartees.join(', ') + '. Pour les reprendre : ⚙️ Réglages › Chansons supprimées.' : ''));
  if (bulkGame === 'lyrics' || bulkGame === 'karaoke') fetchMissingLrc(bulkGame);
}

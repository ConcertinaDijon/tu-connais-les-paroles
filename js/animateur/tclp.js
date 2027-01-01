/* Télécommande de l'animateur (9/12) — Jeu « Tu connais les paroles ? » : niveaux, minuteur, candidat, mises, vérification.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
/* ---------- TU CONNAIS LES PAROLES ? ---------- */
let L = null;          // état de la manche en cours
let parsed = null;
let verdictTimer = null;
/* ---------- Niveaux « Tu connais les paroles ? » (communs à toute la partie) ----------
   data.lv = {i: niveau 0..3, played: [chansons jouées à ce niveau]} ; on monte après settings.perLevel chansons. */
// P11 : le niveau dit combien de mots sont cachés, toujours à la fin de la ligne choisie (cache = nombre de mots, null = ligne entière ;
// lignes = 2 : la ligne choisie et la suivante). Une ligne trop courte est cachée entière (TCLP.cut).
const LEVELS = [
  { nom: 'Facile', cache: 1, lignes: 1, pts: 2, mots: 'le dernier mot', quiz: true, hint: false, ini: true },
  { nom: 'Moyen', cache: 3, lignes: 1, pts: 4, mots: 'les 3 derniers mots', quiz: false, hint: true, ini: true },
  { nom: 'Difficile', cache: null, lignes: 1, pts: 10, mots: 'la ligne entière', quiz: false, hint: true, ini: true },
  { nom: 'Maîtrise', cache: null, lignes: 2, pts: 20, mots: '2 lignes entières', quiz: false, hint: false }];
const cutNow = () => L && parsed && L.hideIndex != null ? TCLP.cut(parsed.lines, L.hideIndex, L.hideWords, L.hideLines) : null;
const truthNow = () => { const c = cutNow(); return c ? c.truth : ''; };
const hintMax = () => { const c = cutNow(); return c ? c.n - 1 : 0; };     // un indice ne donne jamais toute la réponse
const lv = () => data.lv || (data.lv = { i: 0, played: [] });
const level = () => lmode() === 'mises' ? LEVELS[L && L.mises && L.mises.ordre.length ? L.mises.ordre[L.mises.k] : 0] : data.settings.levels ? LEVELS[lv().i] : null;
const songId = () => { const s = cours('lyrics'); return s ? s.id || data.cur.lyrics : null; };
function markPlayed() { const id = songId(); if (lmode() !== 'mises' && level() && id != null && !lv().played.includes(id)) { lv().played.push(id); save(); renderLevels(); } }
function advanceLevel() {          // appelé quand on choisit une nouvelle chanson
  const v = lv();
  if (lmode() === 'mises' || !data.settings.levels || v.i >= LEVELS.length - 1 || v.played.length < data.settings.perLevel || v.played.includes(songId())) return;
  v.i++; v.played = []; save(); notice('⬆ ' + levelText(LEVELS[v.i]));
}
const plur = n => n + (n > 1 ? ' points' : ' point');
const levelText = l => l.nom + ' · ' + plur(l.pts);
function renderLevels() {
  const l = level();
  document.querySelectorAll('[data-lv]').forEach(b => b.classList.toggle('ok', l ? Number(b.dataset.lv) === lv().i : b.dataset.lv === '-1'));
  $('lv-info').textContent = l ? `${plur(l.pts)} · ${l.mots} · ${lv().played.length} chanson(s) jouée(s) sur ${data.settings.perLevel}${l.quiz ? ' · quiz possible' : ''}${l.hint ? '' : l.ini ? ' · indice : les initiales' : ' · sans aide'}`
    : 'Sans niveaux : 1 point par réponse, quiz et indice toujours possibles.';
  $('lv-per').value = data.settings.perLevel;
  $('l-hint').disabled = (!!l && !l.hint) || (!!L && (L.hints || 0) >= hintMax());
  $('l-choix-lbl').classList.toggle('hidden', data.lmode !== 'mises');
  $('l-ini').disabled = (!!l && !l.ini) || !L || L.hideIndex == null || !!L.check || !!L.revealAll;
  $('l-ini').classList.toggle('ok', !!(L && L.ini)); $('l-ini').setAttribute('aria-pressed', !!(L && L.ini));
  $('q-go').disabled = !quizAllowed();
}
$('l-choix-on').checked = data.settings.lChoix !== false;
$('l-choix-on').onchange = e => { data.settings.lChoix = e.target.checked; save(); };
function setLevel(i) {
  data.settings.levels = i >= 0;
  if (i >= 0) data.lv = { i, played: [] };
  save();
  if (L && cours('lyrics')) { L = null; newRound(false); if (scene.mode === 'lyrics') pushLyrics(); }
  render();
}
document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => setLevel(Number(b.dataset.lv)));
$('lv-per').onchange = e => { data.settings.perLevel = Number(e.target.value) || 2; save(); renderLevels(); };
// Ligne proposée par défaut (l'animateur peut en toucher une autre) : assez de mots pour garder quelques mots visibles,
// une suivante non vide en Finale, plutôt au milieu de la chanson. Le niveau ne dépend plus de la longueur de la ligne.
// de, a : partie de la chanson où chercher (0 à 1) ; min : première ligne permise (mises : après la ligne du niveau précédent)
function autoPick(lines, l = level(), de = 0.3, a = 0.85, min = 0) {
  const two = !!l && l.lignes === 2, want = l && l.cache ? l.cache + 2 : 3;
  const nw = i => lines[i] ? TCLP.words(lines[i].text).filter(TCLP.norm).length : 0;
  const ok = i => nw(i) >= 2 && (!two || nw(i + 1) >= 2), mid = i => i >= lines.length * de && i <= lines.length * a;
  for (const f of [i => ok(i) && nw(i) >= want && mid(i), i => ok(i) && nw(i) >= want, i => ok(i) && mid(i), ok, i => nw(i) >= 1]) {
    const pool = lines.map((x, i) => i).filter(i => i >= min && f(i));
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  }
  return null;
}
/* ---------- Choix entre 2 chansons avant les mises (demande de LiLoo, 01/01/2027) ----------
   Mode « 🎲 Mises » : « chanson suivante » propose les 2 prochaines de la liste. Les joueurs votent sur leur téléphone ({t:'choix', key, n}), l'animateur
   peut trancher ; égalité = tirage au sort. La gagnante est lancée (mises), l'autre part à la fin de la liste. data.settings.lChoix = false : pas de choix.
   CH = {key, ids: [id, id], votes: {pid: 0 | 1}, gagne: null | 0 | 1}, gardé dans tclp-session-v1 ; scène {mode:'choix', choix: choixVue()}. */
let CH = null, choixT = null;
const choixOn = () => data.lmode === 'mises' && data.settings.lChoix !== false;
const choixChansons = () => CH ? CH.ids.map(id => data.lyrics.find(s => s.id === id)) : [];
function choixVue() {
  if (!CH) return null;
  const ids = Object.keys(CH.votes).filter(id => data.players[id]);
  return { key: CH.key, l: choixChansons().map(s => ({ title: (s || {}).title || 'Sans titre', artist: (s || {}).artist || '' })), votes: Object.fromEntries(ids.map(id => [id, CH.votes[id]])),
    n: ids.length, sur: new Set([...ids, ...joueursTel().map(p => p.id)]).size, gagne: CH.gagne };
}
function proposerChoix(ids) {
  clearTimeout(choixT); clearTimeout(miseT); chronoStop(); cancelQuiz(); L = null;
  CH = { key: TCLP.uid(), ids, votes: {}, gagne: null };
  send({ t: 'pause' }); setScene({ mode: 'choix' });
  $('now-label').textContent = 'Paroles : choix entre 2 chansons'; alertMsg(''); render();
}
function oublierChoix() { clearTimeout(choixT); CH = null; renderChoix(); }
const choixTousVote = () => { const l = joueursTel(); return !!l.length && l.every(p => CH.votes[p.id] != null); };
function choixArme() {                                  // tout le monde a voté : 1,5 s pour changer d'avis ; gagnante annoncée : 2,5 s puis les mises
  clearTimeout(choixT); if (!CH || scene.mode !== 'choix') return;
  if (CH.gagne != null) choixT = setTimeout(lancerChoix, 2500); else if (choixTousVote()) choixT = setTimeout(() => fermerChoix(), 1500);
}
function onChoix(pid, m) {
  if (!CH || CH.gagne != null || m.key !== CH.key || scene.mode !== 'choix' || ![0, 1].includes(m.n)) return;
  CH.votes[pid] = m.n; choixArme(); sendScene(); renderChoix(); renderStep();
}
function fermerChoix(n) {                               // n : chanson choisie par l'animateur ; sinon majorité, égalité = hasard
  if (!CH || CH.gagne != null) return;
  const l = choixChansons(), v = Object.values(CH.votes), d = v.filter(x => x === 1).length * 2 - v.length;
  if (n == null) n = d ? (d > 0 ? 1 : 0) : Math.random() < .5 ? 0 : 1;
  CH.gagne = l[n] ? n : 1 - n; choixArme(); sendScene(); renderChoix(); renderStep();
}
function lancerChoix() {
  if (!CH || scene.mode !== 'choix') return;
  const l = choixChansons(), g = l[CH.gagne], autre = l[1 - CH.gagne], cur = data.lyrics[data.cur.lyrics]; oublierChoix();
  if (!g) { notice('⚠ Cette chanson n\'est plus dans la liste.'); setScene({ mode: 'home' }); return; }
  const reste = data.lyrics.filter(s => s !== g && s !== autre);
  reste.splice(cur ? reste.indexOf(cur) + 1 : 0, 0, g); if (autre) reste.push(autre);
  data.lyrics = reste; data.cur.lyrics = cur ? reste.indexOf(cur) : null;
  selectLyrics(reste.indexOf(g), true);
}
function renderChoix() {
  const el = $('l-choix'), v = choixVue(); el.classList.toggle('hidden', !v); $('l-panel').classList.toggle('hidden', !!v); if (!v) return;
  const noms = n => Object.keys(v.votes).filter(id => v.votes[id] === n).map(id => data.players[id].pseudo).join(', ');
  const manque = joueursTel().filter(p => v.votes[p.id] == null).map(p => p.pseudo).join(', ');
  el.innerHTML = '<h2>🎵 Quelle chanson ?</h2><p class="muted">Les joueurs votent sur leur téléphone. Touchez une chanson pour la choisir vous-même.</p>'
    + v.l.map((s, i) => `<button type="button" class="btn choix-b ${v.gagne === i ? 'ok' : ''}" data-choix="${i}" ${v.gagne != null ? 'disabled' : ''}><b>${esc(songLine(s))}</b><small>${Object.values(v.votes).filter(x => x === i).length} vote(s)${noms(i) ? ' : ' + esc(noms(i)) : ''}</small></button>`).join('')
    + (manque && v.gagne == null ? `<p class="muted">En attente : ${esc(manque)}</p>` : '') + '<button type="button" class="btn s" data-choix="non">✖ Annuler ce choix</button>';
  el.querySelectorAll('[data-choix]').forEach(b => b.onclick = () => {
    if (scene.mode !== 'choix') { if (b.dataset.choix === 'non') return oublierChoix(), render(); setScene({ mode: 'choix' }); }
    if (b.dataset.choix === 'non') { oublierChoix(); setScene({ mode: 'home' }); render(); } else fermerChoix(Number(b.dataset.choix));
  });
}
function lyricsScene() {
  const s = cours('lyrics');
  return { mode: 'lyrics', lyrics: Object.assign({ lrc: s.lrc }, L, { multi: undefined, propDe: undefined, envoye: undefined, mises: undefined }), verdict: L.verdict || null };
}
function newRound(keepHide) {
  const s = cours('lyrics');
  const keep = L && keepHide, M = keep ? L.mises : data.lmode === 'mises' ? { open: true, bets: {}, ordre: [], plan: [], k: 0, eqs: {} } : null;
  if (!keep) clearTimeout(miseT);
  const lvl = level(), vu = !!(M && keep && L.multi && L.multi.res);      // mises : niveau déjà vérifié, jamais compté deux fois
  L = { key: TCLP.uid(), level: keep ? L.level : M ? '' : lvl ? levelText(lvl) : '', pts: keep ? L.pts : lvl ? lvl.pts : 1,
    hideIndex: keep ? L.hideIndex : lvl && !s.hideManual ? null : (s.hideIndex ?? null),
    hideWords: keep ? L.hideWords : lvl ? lvl.cache : null, hideLines: keep ? L.hideLines : lvl ? lvl.lignes : 1, hints: 0, ini: false, proposal: '', check: null, revealAll: vu,
    continued: false, started: false, stopped: false, showVideo: L ? L.showVideo : false, manualIndex: 0, offset: s.offset || 0, verdict: null, mises: M, multi: vu ? L.multi : null };
  cancelQuiz(); clearTimeout(chronoT);
  if (L.hideIndex == null || L.hideIndex >= parsed.lines.length) { L.hideIndex = autoPick(parsed.lines); if (!lvl) { s.hideIndex = L.hideIndex; save(); } }
  $('l-prop').value = ''; $('l-stop-alert').classList.add('hidden'); clearTimeout(verdictTimer); $('l-heard').classList.add('hidden');
}
function selectLyrics(i, announce) {
  const s = data.lyrics[i]; if (!s) return;
  if (CH) oublierChoix();
  data.cur.lyrics = i; lancee.lyrics = s; save();
  binomesAvant('lyrics', s);
  parsed = TCLP.parseLrc(s.lrc);
  if (!parsed.lines.length) { alert('Cette chanson n\'a pas de paroles. Modifiez-la (✎) pour en ajouter.'); return; }
  noterPassee('lyrics', s); save(); countPlayed('lyrics', s); if (s.suggestedBy && !s.joue) { s.joue = true; save(); }
  advanceLevel();
  L = null; newRound(false);
  scene = lyricsScene();
  if (announce && !L.mises) scene.banner = { title: songLine(s), sub: L.level || 'Tu connais les paroles ?' };
  sendScene();
  send({ t: 'load', video: videoOf(s, false) });
  if (announce) { clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { if (scene.mode === 'lyrics') { scene.banner = null; sendScene(); } }, 6000); }
  $('now-label').innerHTML = 'Paroles : <b>' + esc(songLine(s)) + '</b>';
  alertMsg('');
  render();
  if (s.suggestedBy && data.players[s.suggestedBy]) notice('🙈 Chanson proposée par ' + data.players[s.suggestedBy].pseudo + ' : ses points sont réduits de moitié.');
}
/* ---------- Minuteur du candidat TCLP (P14) ----------
   L.chrono = {key, rev, dur, fin, reste, done} : fin = heure de fin sur CE téléphone (en marche), reste = secondes (en pause).
   Gardé avec L dans tclp-session-v1 (reprise après rechargement). Les autres appareils ne reçoivent que chronoVue() :
   le temps restant au moment de l'envoi, qu'ils décomptent avec leur propre horloge. À zéro : un son et un message
   sur la TV, rien n'est révélé ni retiré (l'animateur reste juge). Indépendant du quiz à 4 choix. */
let chronoT = null, chronoTick = null;
const chronoDuree = () => { const d = Number(data.settings.lChrono ?? 30); return isFinite(d) ? Math.max(0, Math.min(600, d)) : 30; };
function chronoReste() { const c = L && L.chrono; if (!c) return 0; return c.fin ? Math.max(0, (c.fin - Date.now()) / 1000) : c.reste; }
function chronoVue() { const c = L && L.chrono; return c ? { key: c.key, rev: c.rev, dur: c.dur, left: Math.round(chronoReste() * 10) / 10, running: !!c.fin, done: !!c.done } : null; }
function chronoStart() {
  const d = chronoDuree(); if (!L || !d || L.check || L.continued || (L.multi && L.multi.res)) return;
  L.chrono = { key: TCLP.uid(), rev: 1, dur: d, fin: Date.now() + d * 1000, reste: d, done: false };
  J.log('info', 'Minuteur du candidat : ' + d + ' s'); chronoArme(); pushLyrics();
}
function chronoStop() { clearTimeout(chronoT); if (L && L.chrono) L.chrono = null; renderChrono(); }
function chronoArme() { clearTimeout(chronoT); const c = L && L.chrono; renderChrono(); if (!c || !c.fin) return; chronoT = setTimeout(chronoFin, Math.max(0, c.fin - Date.now())); }
function chronoFin() {
  const c = L && L.chrono; if (!c || !c.fin) return;
  if (Date.now() < c.fin - 50) return chronoArme();
  c.fin = 0; c.reste = 0; c.done = true; c.rev++;
  navigator.vibrate && navigator.vibrate([200, 100, 200]);
  pushLyrics();
}
function chronoPause() {                              // pause / relance (après zéro : repart pour toute la durée)
  const c = L && L.chrono; if (!c) return chronoStart();
  if (c.fin) { c.reste = chronoReste(); c.fin = 0; }
  else { if (c.done || c.reste <= 0) { c.reste = c.dur; c.done = false; } c.fin = Date.now() + c.reste * 1000; }
  c.rev++; chronoArme(); pushLyrics();
}
function chronoPlus(s) {
  const c = L && L.chrono; if (!c) return;
  if (c.fin) c.fin += s * 1000; else { c.reste = chronoReste() + s; if (c.done) { c.done = false; c.fin = Date.now() + c.reste * 1000; } }
  c.rev++; chronoArme(); pushLyrics();
}
function renderChrono() {
  const box = $('l-chrono-box'); if (!box) return;
  const c = L && L.chrono;
  box.classList.toggle('hidden', !c);
  clearInterval(chronoTick); chronoTick = null;
  if (!c) return;
  const maj = () => { const r = Math.ceil(chronoReste()); $('l-chrono').textContent = c.done ? '⏰ Temps écoulé' : (c.fin ? '' : '⏸ ') + r + ' s'; };
  maj(); if (c.fin) chronoTick = setInterval(maj, 250);
  $('l-chrono-pause').textContent = c.fin ? '⏸ Pause' : '▶ Relancer';
}
$('l-chrono-pause').onclick = () => { if (needSong()) chronoPause(); };
$('l-chrono-plus').onclick = () => { if (needSong()) chronoPlus(15); };
$('d-chrono').value = chronoDuree();
$('d-chrono').onchange = e => { data.settings.lChrono = Math.max(0, Math.min(600, Math.round(Number(e.target.value) || 0))); e.target.value = data.settings.lChrono; save(); };

function clearVerdict() { clearTimeout(verdictTimer); if (L) L.verdict = null; }
function pushLyrics() { if (!L) return; const b = scene.banner; scene = lyricsScene(); scene.banner = b; sendScene(); renderLyricsPanel(); }
const needSong = () => { if (!L) { alert('Choisissez d\'abord une chanson (▶ dans la liste).'); return false; } return true; };

$('l-start').onclick = () => {
  if (!needSong()) return;
  const s = cours('lyrics');
  if (L.mises && L.mises.open) {
    if (scene.mode !== 'lyrics') return selectLyrics(data.cur.lyrics ?? data.lyrics.indexOf(s), true);      // les mises se font devant la TV
    if (!fermerMises()) return;
  }
  compter('lyrics', s); markPlayed(); newRound(true); L.started = true; scene = lyricsScene(); sendScene();
  send({ t: 'load', video: withJingle('lyrics', videoOf(s, true)) });
  renderLyricsPanel();
};
$('l-back').onclick = () => send({ t: 'rel', d: -15 });
$('l-showvid').onclick = () => { if (!needSong()) return; L.showVideo = !L.showVideo; pushLyrics(); };
/* ---------- Candidat TCLP (P4) ----------
   L'animateur choisit le candidat (data.lcand). Le téléphone du candidat envoie le texte dicté ou écrit ({t:'lwords', key, text}),
   toujours en entier : on l'affiche dans « Proposition du candidat », où l'animateur corrige ou efface avant « Afficher »
   (ou tout de suite avec « Envoi direct »). Si la ligne est juste, les points du niveau vont au candidat (annulable). */
let directT = null;
// Correction mot à mot : petites fautes admises, jamais un autre mot qui existe (dictionnaires de js/dico.js)
const verifierMots = prop => TCLP.compare(prop, truthNow(), { lang: langDe(cours('lyrics')), dico: TCLP.dico.mots });
TCLP.dico.charger();
const lcandSize = () => { const c = cutNow(); return c ? { mots: c.n, lignes: c.lines, part: !!c.pre, ini: L.ini ? TCLP.tokens(c.truth).map(TCLP.initiale).join(' ') : undefined } : {}; };   // taille de la réponse, jamais son texte
const candKey = () => ((cours('lyrics') || {}).id || '') + ':' + (L ? L.hideIndex : '');   // stable pour une chanson et une ligne (pas changé par ▶ / Rejouer)
function onCandWords(pid, m) {
  const nack = reason => { toPlayer(pid, { t: 'lack', key: m.key, ok: false, reason }); J.log('info', 'Réponse du candidat refusée : ' + reason); };
  if (!L || !candIds().includes(pid)) return nack('Tu n\'es pas (ou plus) le candidat de cette chanson.');
  if (m.key !== candKey()) return nack('La chanson ou la ligne a changé : regarde la télé.');
  if (L.check || L.revealAll || L.continued) return nack('Trop tard : l\'animateur a déjà vérifié.');
  if (chacun()) {                                        // chacun pour soi : gardée, corrigée seulement à « Vérifier »
    const txt = clip(m.text, 200); if (!txt) return nack('Réponse vide.');
    const r = (L.multi || (L.multi = { rep: {}, res: null })).rep, deja = !!r[pid];
    r[pid] = { t: txt, alts: Array.isArray(m.alts) ? m.alts.slice(0, 4).map(x => clip(x, 200)) : [] };
    toPlayer(pid, { t: 'lack', key: m.key, ok: true, text: txt });
    if (!deja && candIds().every(aRepondu)) notice('✔ Tout le monde a répondu : touchez « Vérifier les réponses ».');
    sendScene(); renderMulti(); renderStep(); return;
  }
  // P20 : le candidat envoie lui-même sa réponse, corrigée sur son téléphone : elle remplace la proposition en cours.
  const dit = clip(m.text, 200), f = $('l-prop');
  // Dictée envoyée telle quelle : si une autre écoute de la reconnaissance vocale donne toute la ligne, on la prend (le téléphone n'en sait rien)
  const text = [dit, ...(Array.isArray(m.alts) ? m.alts.slice(0, 4).map(x => clip(x, 200)) : [])].find(x => verifierMots(x).win) || dit;
  f.value = text;
  const who = (data.players[pid] || {}).pseudo || 'Candidat';
  L.envoye = pid; schedulePush();                       // il a fini : il peut proposer une chanson (P39)
  if (lmode() === 'equipe') L.propDe = { pid, nom: who, txt: text };
  const h = $('l-heard'); h.textContent = '📝 ' + who + ' a envoyé : « ' + dit + ' »' + (text !== dit ? ' (dictée comprise : « ' + text + ' »)' : ''); h.classList.remove('hidden');
  toPlayer(pid, { t: 'lack', key: m.key, ok: true, text: dit });
  if (data.settings.lDirect) showProp(); else { renderStep(); notice('📝 ' + who + ' a envoyé sa réponse : touchez 📺 Afficher.'); }
}
/* ---------- Qui répond au TCLP (29/12/2026, choix de LiLoo : au choix à chaque chanson) ----------
   data.lmode : 'solo' (data.lcand), 'equipe' (data.lteam = [pid…], une seule proposition, chaque membre gagne les points du niveau)
   ou 'tous' (chacun pour soi : tous les joueurs connectés répondent sur leur téléphone, à l'écrit ou à la dictée).
   'tous' : L.multi = {rep: {pid: {t, alts}}, res: null | {pid: {win, pts}}, eqs, gain} ; rien n'est dit de juste ou faux avant « Vérifier ».
   'mises' (demande de LiLoo, 30/12/2026) : avant la chanson, chacun mise sur un niveau de difficulté ({t:'mise', key: id de la chanson, n}).
   L.mises = {open, bets: {pid: niveau 0..3}, ordre: [niveaux misés], plan: [ligne de chaque niveau], k: rang en cours, eqs}. La chanson
   s'arrête une fois par niveau misé, du plus facile au plus difficile ; seuls ceux qui ont misé dessus répondent, comme en 'tous'.
   L.mises vaut jusqu'à la fin de la chanson, même si l'animateur change de mode entre-temps. */
const lmode = () => L && L.mises ? 'mises' : data.lmode === 'mises' ? (L ? 'tous' : 'mises') : ['equipe', 'tous'].includes(data.lmode) ? data.lmode : 'solo';
const chacun = () => ['tous', 'mises'].includes(lmode());
let miseT = null;                                       // départ automatique quand tout le monde a misé
const miseurs = () => Object.keys((L && L.mises || {}).bets || {}).filter(id => data.players[id]);
const miseSuivante = () => { const M = L && L.mises; return M && !M.open && M.k + 1 < M.ordre.length ? [M.ordre[M.k + 1]] : null; };
function misesVue() {                                   // pour la TV (avant la chanson) et les téléphones : jamais la ligne à trouver
  const M = L.mises, s = cours('lyrics') || {}, ids = miseurs();
  return { key: songId(), open: M.open, title: s.title || '', artist: s.artist || '', cur: M.open ? null : M.ordre[M.k], fini: !!L.continued, bets: Object.fromEntries(ids.map(id => [id, M.bets[id]])),
    niv: LEVELS.map(l => ({ nom: l.nom, pts: l.pts, mots: l.mots })), n: ids.length, sur: new Set([...ids, ...joueursTel().map(p => p.id)]).size };
}
function onMise(pid, m) {
  const M = L && L.mises, n = m.n;
  if (!M || !M.open || scene.mode !== 'lyrics' || m.key !== songId() || !LEVELS[n]) return;
  M.bets[pid] = n; clearTimeout(miseT);
  if (joueursTel().every(p => M.bets[p.id] != null)) {
    const cle = L.key; notice('🎲 Tout le monde a misé : la chanson démarre.');
    miseT = setTimeout(() => { if (L && L.key === cle && M.open && scene.mode === 'lyrics') $('l-start').onclick(); }, 3000);
  }
  sendScene(); renderMises(); renderStep();
}
// Mises closes : une ligne par niveau misé, la première au début de la chanson, les suivantes de plus en plus loin
function fermerMises() {
  const M = L.mises, ordre = [...new Set(miseurs().map(id => M.bets[id]))].sort(), N = parsed.lines.length, pas = Math.min(0.25, 0.78 / ordre.length), plan = [];
  if (!ordre.length) { alert('Personne n\'a encore misé : chaque joueur choisit son niveau sur son téléphone.'); return false; }
  clearTimeout(miseT); let min = 1;
  ordre.forEach((n, j) => { const i = autoPick(parsed.lines, LEVELS[n], 0.1 + j * pas, 0.1 + (j + 1) * pas - 1 / N, min); plan.push(i); if (i != null) min = i + LEVELS[n].lignes + 1; });
  const garde = ordre.map((n, j) => j).filter(j => plan[j] != null);
  if (!garde.length) { alert('Cette chanson est trop courte pour les mises : choisissez un autre mode ou une autre chanson.'); return false; }
  if (garde.length < ordre.length) notice('⚠ Chanson trop courte pour tous les niveaux misés.');
  Object.assign(M, { open: false, ordre: garde.map(j => ordre[j]), plan: garde.map(j => plan[j]), eqs: eqsDe('lyrics') });
  miseurs().forEach(id => { const t = eqJoue(id, 'lyrics'); if (t) M.eqs[id] = t.id; });
  J.log('info', 'TCLP : mises closes (' + miseurs().length + ' joueurs, ' + M.ordre.length + ' niveaux)');
  miseNiveau(0); return true;
}
function miseNiveau(k) {
  const M = L.mises, l = LEVELS[M.ordre[k]]; M.k = k;
  Object.assign(L, { key: TCLP.uid(), level: levelText(l), pts: l.pts, hideIndex: M.plan[k], hideWords: l.cache, hideLines: l.lignes, hints: 0, ini: false, proposal: '', check: null, revealAll: false,
    continued: false, stopped: false, verdict: null, multi: null, propDe: null, envoye: null });
}
function renderMises() {
  const M = L && L.mises, el = $('l-mises'); $('l-panel').dataset.mise = !M ? '' : M.open ? 'open' : 'jeu';
  if (!M) { el.innerHTML = ''; return; }
  const noms = n => miseurs().filter(id => M.bets[id] === n).map(id => esc(data.players[id].pseudo)).join(', ');
  const manque = joueursTel().filter(p => M.bets[p.id] == null).map(p => esc(p.pseudo));
  el.innerHTML = LEVELS.map((l, n) => ({ l, n, q: noms(n), j: M.ordre.indexOf(n) })).filter(x => x.q || M.open).map(x => `<div class="mise ${!M.open && x.j === M.k ? 'cur' : ''}"><b>${!M.open && x.j < M.k ? '✔ ' : ''}${x.l.nom}</b><small>${plur(x.l.pts)}</small><span>${x.q || '—'}</span></div>`).join('')
    + (M.open && manque.length ? `<p class="muted">En attente : ${manque.join(', ')}</p>` : '');
}
function candIds() {
  const m = lmode();
  if (m === 'mises') return L && L.mises && !L.mises.open ? miseurs().filter(id => L.mises.bets[id] === L.mises.ordre[L.mises.k]) : [];
  if (m === 'equipe' && equipe(data.lteq)) return membres(data.lteq, 'lyrics');      // équipe des joueurs (data.lteq) : suit leurs changements
  if (m === 'tous') return joueursTel().map(p => p.id);
  return (m === 'equipe' ? data.lteam || [] : [data.lcand]).filter(id => id && data.players[id] && data.players[id].pseudo);
}
function multiVue(ids) {                                // pour la TV : les textes seulement après « Vérifier »
  const m = L.multi || { rep: {}, res: null }, rep = Object.keys(m.rep);
  return { sur: new Set([...ids, ...rep]).size, n: rep.length, rep, on: !!(L.stopped || rep.length), res: m.res ? rep.map(id => ({ id, t: m.rep[id].t, win: m.res[id].win, pts: m.res[id].pts })).sort((a, b) => b.win - a.win) : null };
}
// Points d'après L.multi.res : à chaque joueur les siens, ou la moyenne de son équipe ; seule la différence avec L.multi.gain est donnée
function multiPts() {
  const M = L.multi, m = moyennes(Object.fromEntries(Object.entries(M.res).map(([id, v]) => [id, v.win ? v.pts : 0])), M.eqs);
  regler('lyrics', m, M.gain || {}); M.gain = m;
}
const aRepondu = id => !!L.multi.rep[id];
const multiRes = () => { const M = L.multi; return M && M.res && M.gain ? Object.fromEntries(Object.keys(M.gain.j).map(x => [x, { rep: !!M.rep[x], win: !!(M.res[x] || {}).win, brut: (M.res[x] || {}).win ? M.res[x].pts : 0, pts: M.gain.j[x], eq: M.eqs[x] ? 1 : undefined }])) : null; };
function checkMulti() {
  const m = L.multi;
  if (!m || !Object.keys(m.rep).length) { alert('Aucune réponse reçue pour l\'instant : chacun écrit ou dicte sur son téléphone, puis touche « Envoyer ».'); return; }
  if (m.res) return;
  clearVerdict(); chronoStop(); TCLP.dico.charger(); m.res = {};
  m.eqs = L.mises ? L.mises.eqs : eqsDe('lyrics');
  if (!L.mises) Object.keys(m.rep).forEach(id => { const t = eqJoue(id, 'lyrics'); if (t) m.eqs[id] = t.id; });
  for (const [pid, r] of Object.entries(m.rep)) {
    const bon = [r.t, ...r.alts].find(x => verifierMots(x).win), win = bon != null;
    if (win) r.t = bon;            // une autre écoute de la dictée donnait toute la ligne
    m.res[pid] = { win, pts: win ? ptsFor(pid, L.pts || 1) : 0 };
    if (win) stat(pid, 'lj');
  }
  multiPts();
  L.revealAll = true; L.check = null; L.proposal = ''; save(); pushLyrics(); render();
  const n = Object.values(m.res).filter(r => r.win).length;
  cue(n ? 'good' : 'bad'); notice(n ? '🏆 ' + n + ' bonne' + (n > 1 ? 's' : '') + ' réponse' + (n > 1 ? 's' : '') + ' : points donnés.' : 'Personne n\'a trouvé toute la réponse.');
}
function multiCorrige(pid) {                            // l'animateur reste juge : juste ↔ faux, les points suivent
  const r = L && L.multi && L.multi.res && L.multi.res[pid]; if (!r) return;
  const pts = r.win ? 0 : ptsFor(pid, L.pts || 1);
  stat(pid, 'lj', r.win ? -1 : 1); r.win = !r.win; r.pts = pts; multiPts();
  save(); pushLyrics(); render();
}
function renderMulti() {
  const el = $('l-tous'), m = (L && L.multi) || { rep: {}, res: null }, ids = [...new Set([...candIds(), ...Object.keys(m.rep)])].filter(id => m.rep[id] || !(L && L.multi && aRepondu(id)));
  if (!chacun()) return;
  const n = Object.keys(m.rep).length;
  el.innerHTML = `<div class="muted">${!ids.length ? 'Aucun joueur connecté.' : m.res ? 'Touchez une réponse pour la compter juste ou fausse.' : n + ' réponse' + (n > 1 ? 's' : '') + ' sur ' + ids.length + '. Elles restent cachées sur la TV jusqu\'à « Vérifier ».'}</div>`
    + ids.map(id => { const p = data.players[id] || { pseudo: '?', avatar: 'patate' }, r = m.rep[id], v = m.res && m.res[id];
      return `<button type="button" class="rep ${v ? (v.win ? 'ok' : 'ko') : ''}" data-rep="${id}" ${v ? '' : 'disabled'}><img class="av s" src="${pSrc(p)}" alt=""><b>${esc(p.pseudo)}${m.res && equipe(m.eqs[id]) ? ' (' + esc(equipe(m.eqs[id]).name) + ')' : ''}</b><span>${r ? '« ' + esc(r.t) + ' »' : '⏳'}</span>${v ? `<i>${v.win ? '✔ +' + fmt(v.pts) : '✘'}</i>` : ''}</button>`; }).join('');
  el.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => multiCorrige(b.dataset.rep));
}
// Liste de joueurs à cocher (équipe TCLP, chanteurs du karaoké)
function cocheJoueurs(el, pl, ids, quand) {
  const h = pl.map(p => `<label class="coche"><input type="checkbox" value="${esc(p.id)}" ${ids.includes(p.id) ? 'checked' : ''}><img class="av s" src="${pSrc(p)}" alt="">${esc(p.pseudo)}</label>`).join('') || '<span class="muted">Aucun joueur connecté.</span>';
  if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
  el.onchange = () => { el.dataset.h = ''; quand([...el.querySelectorAll('input:checked')].map(x => x.value)); };
}
document.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => {
  const avant = lmode(), m = b.dataset.lm; if (m === (data.lmode || 'solo') && m === avant) return;
  data.lmode = m; if (L) L.propDe = null;
  if (L && (m === 'mises' || avant === 'mises')) {
    if (L.started && !L.continued) notice(m === 'mises' ? '🎲 Mises à partir de la prochaine chanson.' : 'À partir de la prochaine chanson.');
    else if (!L.started && cours('lyrics')) { L = null; newRound(false); if (scene.mode === 'lyrics') pushLyrics(); render(); }
  }
  save(); renderCand(); sendScene(); renderStep();
});
function showProp() { if (!L) return; clearVerdict(); L.proposal = $('l-prop').value.trim(); L.check = null; L.verdict = null; pushLyrics(); }
function awardCand() {
  const ids = chacun() ? [] : candIds();
  if (!L || L.award || !ids.length) return;
  L.award = { l: ids.map(pid => ({ pid, pts: ptsFor(pid, L.pts || 1) })), eq: [...new Set(lmode() === 'equipe' && equipe(data.lteq) ? [data.lteq] : ids.map(id => (eqJoue(id, 'lyrics') || {}).id).filter(Boolean))].map(id => ({ id, pts: L.pts || 1 })) };
  L.award.eq.forEach(x => addEq(x.id, 'lyrics', x.pts));
  L.award.l.forEach(x => { addPts(x.pid, 'lyrics', x.pts); stat(x.pid, 'lj'); }); save(); render();
  const own = L.award.l.find(x => x.pid === ownerOf('lyrics'));
  notice('🏆 +' + fmt(ptsFor(ids.length > 1 ? null : ids[0], L.pts || 1)) + ' pour ' + nomsDe(ids) + (own ? ' (moitié des points' + (ids.length > 1 ? ' pour ' + nomsDe([own.pid]) : '') + ' : c\'est sa chanson)' : ''));
}
function renderAward() {
  const el = $('l-award'), a = L && L.award, l = a ? a.l || [a] : [];
  el.classList.toggle('hidden', !a);
  if (!a) return;
  el.innerHTML = '✔ ' + l.map(x => `+${fmt(x.pts)} point${x.pts > 1 ? 's' : ''} donné${x.pts > 1 ? 's' : ''} à <b>${esc(nomsDe([x.pid]))}</b>${x.pid === ownerOf('lyrics') ? ' (moitié des points : c\'est sa chanson)' : ''}`).join(', ') + ` : ligne juste. <button class="btn s" id="l-award-undo">Annuler</button>`;
  $('l-award-undo').onclick = () => { if (!L || !L.award) return; l.forEach(x => { addPts(x.pid, 'lyrics', -x.pts); stat(x.pid, 'lj', -1); }); (L.award.eq || []).forEach(x => addEq(x.id, 'lyrics', -x.pts)); L.award = null; L.awardUndone = true; save(); sendScene(); render(); renderAward(); };
}
function renderCand() {
  const eqs = equipes().filter(t => membres(t.id, 'lyrics').some(id => data.players[id].online));      // équipes dont des membres jouent le TCLP en équipe
  const sel = $('l-cand'), pl = playersArr().filter(p => p.pseudo && p.id !== HOST && (p.online && !eqJoue(p.id, 'lyrics') || p.id === data.lcand));
  const html = '<option value="">— Aucun (points avec les boutons verts) —</option>' + pl.map(p => `<option value="${p.id}">${esc(p.pseudo)}${p.online ? '' : ' (hors ligne)'}</option>`).join('') + eqs.map(t => `<option value="eq:${t.id}">👥 ${esc(t.name)} (${esc(nomsDe(membres(t.id, 'lyrics')))})</option>`).join('');
  if (sel.innerHTML !== html) sel.innerHTML = html;
  sel.value = data.lcand || '';
  $('l-direct').checked = !!data.settings.lDirect;
  const m = lmode(); $('l-panel').dataset.lm = m === 'mises' ? 'tous' : m; renderMises();
  document.querySelectorAll('[data-lm-b],[data-lm]').forEach(b => { if (b.tagName === 'BUTTON') { b.classList.toggle('ok', b.dataset.lm === m); b.setAttribute('aria-pressed', b.dataset.lm === m); } });
  $('l-eqs').innerHTML = eqs.map(t => `<button type="button" class="btn s ${data.lteq === t.id ? 'ok' : ''}" data-lteq="${t.id}"><i class="eq-pt" style="--eq:${t.coul}"></i>${esc(t.name)}</button>`).join('');
  if (m === 'equipe') cocheJoueurs($('l-equipe'), playersArr().filter(p => p.pseudo && p.id !== HOST && (p.online || candIds().includes(p.id))), candIds(), ids => { data.lteam = ids; data.lteq = null; save(); renderCand(); sendScene(); renderStep(); });
  $('l-check').textContent = chacun() ? '✔ Vérifier les réponses' : '✔ Vérifier';
  renderMulti();
  const own = ownerOf('lyrics'), op = own && data.players[own], lo = $('l-own');
  lo.classList.toggle('hidden', !op);
  if (op) lo.innerHTML = `🙈 Chanson proposée par <b>${esc(op.pseudo)}</b> : comme candidat ou au quiz, ses points sont réduits de moitié (et pas de bonus du plus rapide).`;
}
function choisirEquipe(id) { data.lmode = 'equipe'; data.lteq = id; if (L) L.propDe = null; save(); renderCand(); sendScene(); renderStep(); }
$('l-eqs').onclick = e => { const b = e.target.closest('[data-lteq]'); if (b) choisirEquipe(b.dataset.lteq); };
$('l-cand').onchange = e => { if (e.target.value.startsWith('eq:')) return choisirEquipe(e.target.value.slice(3)); data.lcand = e.target.value || null; save(); schedulePush(); renderStep(); };
$('l-direct').onchange = e => { data.settings.lDirect = e.target.checked; save(); if (e.target.checked && $('l-prop').value.trim()) showProp(); };
$('l-prop').addEventListener('input', () => { if (data.settings.lDirect) { clearTimeout(directT); directT = setTimeout(showProp, 400); } });
$('l-showprop').onclick = () => { if (!needSong()) return; clearVerdict(); L.proposal = $('l-prop').value.trim(); L.check = null; L.verdict = null; pushLyrics(); };
$('l-check').onclick = () => {
  if (!needSong() || L.hideIndex == null) return;
  if (chacun()) return checkMulti();
  const prop = $('l-prop').value.trim();
  if (!prop) { alert('Tapez d\'abord la proposition du candidat.'); return; }
  chronoStop(); L.proposal = prop; L.verdict = null;
  TCLP.dico.charger();                                  // nouvel essai si le réseau avait échoué
  const cmp = verifierMots(prop); L.check = { id: TCLP.uid(), proposal: prop, words: cmp.words }; pushLyrics();
  clearTimeout(verdictTimer);
  verdictTimer = setTimeout(() => { L.verdict = cmp.win ? 'good' : 'bad'; if (cmp.win) awardCand(); pushLyrics(); cue(L.verdict); }, 700 + cmp.words.length * 900 + 300);
};
$('l-hint').onclick = () => { if (!needSong() || (L.hints || 0) >= hintMax()) return; clearVerdict(); L.hints++; L.proposal = ''; L.check = null; pushLyrics(); };
// « 🔤 Initiales » (demande de LiLoo, 01/01/2027) : la 1re lettre de chaque mot caché, sur la TV et sur le téléphone de ceux qui répondent. Pas en Maîtrise.
$('l-ini').onclick = () => { if (!needSong() || $('l-ini').disabled) return; clearVerdict(); L.ini = !L.ini; pushLyrics(); render(); };
const multiEnAttente = () => chacun() && !!L.multi && !L.multi.res && Object.keys(L.multi.rep).length > 0;      // réponses reçues, pas encore vérifiées
$('l-revealall').onclick = () => { if (!needSong()) return; if (multiEnAttente()) return checkMulti(); clearVerdict(); if (Q && Q.open) return closeQuiz(); L.revealAll = true; L.check = null; L.proposal = ''; pushLyrics(); };
$('l-continue').onclick = () => {
  if (!needSong()) return;
  if (multiEnAttente()) return checkMulti();
  if (miseSuivante()) {                                   // mises : la chanson reprend jusqu'au niveau suivant
    clearVerdict(); chronoStop(); miseNiveau(L.mises.k + 1); L.started = true;
    $('l-stop-alert').classList.add('hidden'); pushLyrics(); render(); send({ t: 'play' }); return;
  }
  clearVerdict(); if (Q && Q.open) closeQuiz(); cancelQuiz();
  chronoStop(); L.continued = true; L.revealAll = true; L.check = null; L.proposal = ''; L.verdict = null;
  $('l-stop-alert').classList.add('hidden'); pushLyrics(); send({ t: 'continue' });
};
$('l-reset').onclick = () => {
  if (!needSong()) return;
  newRound(true); L.started = true; pushLyrics();
  const line = parsed.lines[L.hideIndex];
  if (parsed.timed && line) { send({ t: 'seek', s: Math.max(0, line.t + L.offset - 15) }); send({ t: 'play' }); }
};
document.querySelectorAll('[data-off]').forEach(b => b.onclick = () => {
  if (!needSong()) return;
  // offset > 0 : les paroles s'affichent plus tard (TV : ligne de t − offset) ; l'arrêt automatique (ligne.t + offset) suit
  const d = Number(b.dataset.off);
  L.offset = d === 0 ? 0 : Math.round((L.offset + d) * 100) / 100;
  const s = cours('lyrics'), ancien = s.offset || 0; s.offset = L.offset; decalageRegle(s, 'lyrics', ancien); save(); pushLyrics();
});
$('l-prevline').onclick = () => { if (!needSong()) return; L.manualIndex = Math.max(0, L.manualIndex - 1); pushLyrics(); };
$('l-nextline').onclick = () => {
  if (!needSong()) return;
  L.started = true; laterStep();
  L.manualIndex = Math.min(parsed.lines.length - 1, L.manualIndex + 1);
  const stop = L.manualIndex === L.hideIndex; if (stop) $('l-stop-alert').classList.remove('hidden');
  pushLyrics();
  if (stop) { const deja = L.stopped; L.started = L.stopped = true; laterStep(); markPlayed(); if (!deja) chronoStart(); }
  if (stop && data.settings.quiz && !Q && quizAllowed()) startQuiz();
};

function renderLyricsPanel() {
  renderQuizPanel(); renderLevels();
  const s = cours('lyrics');
  if (!L || !s) { $('l-lines').innerHTML = ''; $('l-truth').textContent = ''; $('l-now').textContent = 'Choisissez une chanson dans la liste.'; renderCand(); return; }
  $('l-now').innerHTML = '🎵 <b>' + esc(songLine(s)) + '</b>' + (s.yt ? '' : ' <span class="tag">sans vidéo : paroles à l\'horloge</span>');
  $('l-offset').textContent = (L.offset > 0 ? '+' : '') + String(L.offset).replace('.', ',') + ' s';
  renderCand(); renderAward(); renderChrono();
  $('l-manual').classList.toggle('hidden', parsed.timed);
  $('l-showvid').textContent = L.showVideo ? '🎬 Masquer vidéo' : '🎬 Montrer vidéo';
  const c = cutNow();
  $('l-truth').innerHTML = c ? (c.pre ? `<span class="muted">${esc(c.pre)}</span> ` : '') + `<b>${c.parts.map(esc).join(' / ')}</b> <small class="muted">(${c.n} mot${c.n > 1 ? 's' : ''} caché${c.n > 1 ? 's' : ''})</small>` : '(aucune ligne choisie)';
  $('l-hint').textContent = '💡 Indice : 1 mot' + (c && hintMax() > 0 ? ` (${Math.min(L.hints || 0, hintMax())}/${hintMax()})` : '');
  $('l-lines').innerHTML = parsed.lines.map((l, i) =>
    `<div data-line="${i}" class="${c && i >= L.hideIndex && i < L.hideIndex + c.lines ? 'sel' : ''}"><small>${l.t != null ? TCLP.fmt(l.t) : '#' + (i + 1)}</small><span>${esc(l.text) || '♪'}</span></div>`).join('');
  $('l-lines').querySelectorAll('[data-line]').forEach(d => d.onclick = () => {
    const i = Number(d.dataset.line);
    if (L.mises) { if (L.mises.open || (L.multi && L.multi.res)) return; L.mises.plan[L.mises.k] = i; L.hideIndex = i; }
    else { L.hideIndex = i; s.hideIndex = i; s.hideManual = true; save(); }
    cancelQuiz(); chronoStop(); L.key = TCLP.uid(); L.stopped = false; L.hints = 0; L.ini = false; L.proposal = ''; L.check = null; L.revealAll = false; L.continued = false; L.verdict = null; L.multi = L.propDe = L.envoye = null;
    pushLyrics();
  });
  highlightLine();
}
function highlightLine() {
  if (!L || !parsed) return;
  let idx = -1;
  if (parsed.timed) { const t = tv.time - L.offset; parsed.lines.forEach((l, i) => { if (l.t <= t + 0.05) idx = i; }); }
  else idx = L.manualIndex;
  $('l-lines').querySelectorAll('[data-line]').forEach(d => d.classList.toggle('cur', Number(d.dataset.line) === idx));
}

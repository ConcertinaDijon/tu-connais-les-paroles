/* Télécommande de l'animateur (4/12) — Réponses des joueurs : blind test (points automatiques) et quiz à 4 choix.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
/* ---------- Réponses du blind test ----------
   Chaque réponse est corrigée dès son arrivée (TCLP.fuzzy / inText) ; l'animateur reste juge et corrige d'un toucher.
   Points automatiques : titre + artiste + bonus de rapidité (1er, 2e, 3e parmi ceux qui ont au moins un élément juste),
   barème dans data.settings.blindScore. Les points déjà donnés pour la manche sont dans B.applied : toute correction,
   même après la révélation, ne rajoute ou ne retire que la différence. */
const bscore = () => Object.assign({ t: 1, a: 1, b: [3, 2, 1] }, data.settings.blindScore || {});
function blindEff(pid) {
  const g = B && B.grade[pid]; if (!g) return null;
  const f = (B.fix || {})[pid] || {};
  return { t: f.t != null ? f.t : !!g.t, a: f.a != null ? f.a : !!g.a };
}
const songHasArtist = () => !!((cours('blind') || {}).artist);
const blindDone = pid => { const e = blindEff(pid); return !!e && e.t && (e.a || !songHasArtist()); };
/* Chaque joueur marque comme en solo (r.brut : titre, artiste, bonus selon son rang) ; r.pts = ce qu'il reçoit : ses points, ou la moyenne
   de son équipe (B.eq, figé au début de l'extrait ; B.on = connectés à ce moment-là). Celui qui a proposé la chanson ne compte pas.
   r.rep : il a répondu lui-même (les autres membres de l'équipe sont aussi dans le résultat). */
function blindCalcul() {
  if (!B) return { R: {}, m: { j: {}, eq: {} } };
  const sc = bscore(), own = ownerOf('blind'), R = {};
  for (const [pid, a] of Object.entries(B.answers)) {
    if (pid === own) continue;                  // sa propre chanson : jamais de points (même après une correction à la main)
    const e = blindEff(pid) || { t: false, a: false };
    R[pid] = { id: pid, rep: true, t: e.t, a: e.a, ms: a.ms != null ? a.ms : (a.pend || 0), pend: !!a.voice && a.ms == null, voice: !!a.voice, base: (e.t ? sc.t : 0) + (e.a ? sc.a : 0), bonus: 0, rank: 0 };
  }
  Object.values(R).filter(r => r.t || r.a).sort((x, y) => x.ms - y.ms).forEach((r, i) => { r.rank = i + 1; r.bonus = Number((sc.b || [])[i]) || 0; });
  const eqs = Object.fromEntries(Object.entries(B.eq || {}).filter(([x]) => x !== own && data.players[x] && (!B.on || B.on.includes(x) || B.answers[x])));
  const m = moyennes(Object.fromEntries(Object.values(R).map(r => [r.id, r.brut = r.base + r.bonus])), eqs);
  for (const pid of Object.keys(m.j)) Object.assign(R[pid] || (R[pid] = { id: pid, rep: false, t: false, a: false, ms: 0, pend: false, voice: false, base: 0, bonus: 0, rank: 0, brut: 0 }), { pts: m.j[pid], eq: eqs[pid] });
  return { R, m };
}
const blindResults = () => blindCalcul().R;
// Bulles de la TV : avatar vert (au moins un élément juste) ou rouge, avec 🎵 / 🎤 ; jamais le texte de la réponse
function blindBubbles() {
  return Object.values(blindResults()).filter(r => r.rep && !r.pend).sort((x, y) => x.ms - y.ms).map(r => ({ id: r.id, coul: (equipe(r.eq) || {}).coul, ok: r.t || r.a, t: r.t, a: r.a, ms: r.ms, rank: r.rank, pts: r.brut }));
}
function applyBlind() {                       // met les scores des joueurs et des équipes à jour (différence avec ce qui est déjà donné)
  if (!B) return;
  const m = blindCalcul().m;
  regler('blind', m, { j: B.applied, eq: B.apEq }); B.applied = m.j; B.apEq = m.eq;
  save();
}
function onBlindAnswer(pid) {
  const wasDone = (B.doneIds || (B.doneIds = [])).includes(pid);
  applyBlind();
  if (!wasDone && blindDone(pid)) { B.doneIds.push(pid); cue('good'); notice('🎯 ' + ((data.players[pid] || {}).pseudo || '?') + ' a tout trouvé en ' + ((B.answers[pid].ms || 0) / 1000).toFixed(1) + ' s'); }
  renderBlindPanel(); sendScene(); render();
  checkAutoReveal();
}
/* Le temps d'écrire (demande de LiLoo, 01/01/2027) : quand la révélation automatique arrive (limite, ou réponses suffisantes) et qu'un joueur a commencé
   à écrire sans envoyer (ou tient le micro), elle attend SAISIE_MAX au plus. Le téléphone le signale ({t:'saisie', key, on}) et envoie son texte tout seul
   à zéro. Plus personne n'écrit : révélation tout de suite. Une dictée est corrigée dès qu'elle est entendue. « Révéler » (animateur) n'attend jamais.
   B.saisie = {pid: true}, B.sursis = heure de fin sur ce téléphone ; scene.blind.sursis et pstate.blind.sursis = temps restant (ms). */
const SAISIE_MAX = 15000, SAISIE_RESEAU = 800;
let sursisT = null, hostEnvoye = '';
const hostTexte = () => hostOn() && !hostOnglet() ? [$('b-host-t').value.trim(), $('b-host-a').value.trim()].join('|') : '|';
const hostEcrit = () => { const x = hostTexte(), e = blindEff(HOST); return x !== '|' && x !== hostEnvoye && !(e && (e.t || e.a)); };
const enSaisie = () => !B || buzzOn() ? [] : Object.keys(B.saisie || {}).filter(id => data.players[id] && data.players[id].online && id !== ownerOf('blind')).concat(hostEcrit() && ownerOf('blind') !== HOST ? [HOST] : []);
const sursisVue = () => B && B.open && B.sursis && !buzzOn() ? Math.max(0, B.sursis - Date.now()) : null;
function revelerAuto() {
  clearTimeout(sursisT); if (!B || !B.open || scene.mode !== 'blind') return;
  const l = enSaisie(), now = Date.now();
  if (!l.length || (B.sursis && now >= B.sursis + SAISIE_RESEAU)) { revealBlind(true); return; }
  if (!B.sursis) {
    B.sursis = now + SAISIE_MAX;
    notice('✍️ ' + l.map(id => (data.players[id] || {}).pseudo || '?').join(', ') + (l.length > 1 ? ' écrivent' : ' écrit') + ' : révélation dans ' + SAISIE_MAX / 1000 + ' s au plus.'); sendScene();
  }
  if (now >= B.sursis && l.includes(HOST)) hostGo();
  sursisT = setTimeout(revelerAuto, now < B.sursis ? B.sursis - now : B.sursis + SAISIE_RESEAU - now);
}
function onSaisie(pid, on) {
  if (!B || !B.open) return;
  const s = B.saisie || (B.saisie = {}); if (on) s[pid] = true; else delete s[pid];
  suiteSaisie();
}
function suiteSaisie() {                       // plus personne n'écrit : 1,2 s pour la dernière réponse, puis révélation
  if (!B || !B.open || !B.sursis) return;
  clearTimeout(sursisT); sursisT = setTimeout(revelerAuto, enSaisie().length ? Math.max(0, B.sursis - Date.now()) : 1200);
}
/* Révélation automatique : 3 joueurs ont tout trouvé, ou tous les joueurs connectés ont une réponse validée
   (2,5 s pour laisser les derniers), ou fin de l'extrait (blindEnd), ou l'animateur. */
function checkAutoReveal() {
  if (!B || !B.open || scene.mode !== 'blind' || B.revealTimer || buzzOn()) return;     // buzzer : l'animateur révèle
  const own = ownerOf('blind'), online = playersArr().filter(p => p.online && p.pseudo && p.id !== own).map(p => p.id);
  // « fini » : tout trouvé, ou réponse écrite validée (un joueur au micro peut encore compléter)
  const done = Object.keys(B.answers).filter(id => id !== own && blindDone(id)).length, fini = online.filter(id => { const e = blindEff(id); return blindDone(id) || (e && (e.t || e.a) && !B.answers[id].voice); }).length;
  if (done >= 3 || (online.length && fini === online.length)) B.revealTimer = setTimeout(revelerAuto, 2500);
}
function renderBlindPanel() {
  const el = $('b-answers'); if (!el) return;
  saveSession();
  const card = $('b-answers-card');
  const online = playersArr().filter(p => p.online);
  if (!B || (!online.length && !Object.keys(B.answers).length)) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  const R = blindResults(), list = Object.values(R).sort((x, y) => (x.pend - y.pend) || (x.ms - y.ms));
  const own = ownerOf('blind'), ownP = own && data.players[own];
  const waiting = online.filter(p => p.id !== own && (!B.answers[p.id] || (R[p.id] || {}).pend));
  const eqTag = r => r.eq && equipe(r.eq) ? `<span class="eq-tag" style="--eq:${equipe(r.eq).coul}">${esc(equipe(r.eq).name)}</span>` : '';
  const av = pid => { const p = data.players[pid] || { pseudo: '?', avatar: 'patate' }; return `<img class="av" src="${pSrc(p)}" alt=""><b>${esc(p.pseudo)}</b>`; };
  let h = ownP ? `<div class="alert">🙈 Chanson proposée par <b>${esc(ownP.pseudo)}</b> : pas de points pour lui ou elle sur ce titre (les bonus vont aux autres).</div>` : '';
  h += `<div class="muted">📱 ${list.filter(r => !r.pend && r.rep).length} réponse(s) · ${online.length} joueur(s) connecté(s). Corrigées automatiquement : touchez 🎵 ou 🎤 pour corriger, les points suivent${B.open ? '' : ' (même après la révélation)'}.</div>`;
  const cache = hostOn() && B.open;             // animateur joueur : pas de texte des réponses avant la révélation
  h += list.filter(r => r.rep).map(r => {
    const a = B.answers[r.id];
    const pts = r.brut ? `<b class="pts">+${fmt(r.brut)}</b>${r.bonus ? `<small> (dont ${r.bonus} rapidité)</small>` : ''}` : '<b class="pts ko">0</b>';
    if (cache && r.id !== HOST) return `<div class="ans ${r.t || r.a ? 'good' : 'bad'}"><div class="who">${r.rank ? `<span class="rk">${r.rank}</span>` : ''}${av(r.id)}${eqTag(r)}<span class="muted">${(r.ms / 1000).toFixed(1)} s</span>${pts}</div><div class="muted">${r.t ? '🎵 ✔' : '🎵 ✘'} · ${r.a ? '🎤 ✔' : '🎤 ✘'} · 🙈 réponse cachée jusqu'à la révélation</div></div>`;
    return `<div class="ans ${r.t || r.a ? 'good' : 'bad'}"><div class="who">${r.rank ? `<span class="rk">${r.rank}</span>` : ''}${av(r.id)}${eqTag(r)}<span class="muted">${(r.ms / 1000).toFixed(1)} s${r.pend ? ' · 🎙 en cours' : a.voice ? ' · 🎙' : ''}</span>${pts}</div><div class="two">
      <button class="chk ${r.t ? 'on' : ''}" data-pid="${r.id}" data-k="t">🎵 ${esc(a.title) || '—'}</button>
      <button class="chk ${r.a ? 'on' : ''}" data-pid="${r.id}" data-k="a">🎤 ${a.voice ? (r.a ? 'artiste trouvé' : 'artiste ?') : esc(a.artist) || '—'}</button></div></div>`;
  }).join('');
  const moy = B.eq ? Object.entries(blindCalcul().m.eq).filter(([id, n]) => n && equipe(id)) : [];
  if (moy.length) h += '<div class="muted" style="margin-top:6px">👥 Chaque membre reçoit la moyenne : ' + moy.map(([id, n]) => esc(equipe(id).name) + ' +' + fmt(n)).join(', ') + '</div>';
  if (B.open && waiting.length) h += `<div class="row" style="margin-top:6px"><span class="muted">En attente :</span>` + waiting.map(p => `<span class="chip"><img class="av s" src="${pSrc(p)}" alt="">${esc(p.pseudo)}</span>`).join('') + '</div>';
  el.innerHTML = h;
  el.querySelectorAll('.chk').forEach(b => b.onclick = () => {
    const pid = b.dataset.pid, k = b.dataset.k, e = blindEff(pid);
    ((B.fix || (B.fix = {}))[pid] || (B.fix[pid] = {}))[k] = !e[k];
    if (buzzOn() && B.open) { const f = bzOf().found; if (!e[k]) f[k] = f[k] || pid; else if (f[k] === pid) f[k] = null; }   // retiré : l'élément est de nouveau à trouver
    applyBlind(); renderBlindPanel(); sendScene(); render();
  });
}

/* ---------- Quiz à 4 choix sur les téléphones (« complète les paroles ») ----------
   La bonne réponse (Q.answer) n'est envoyée à personne avant la clôture. */
const quizAllowed = () => lmode() !== 'mises' && (!level() || level().quiz);      // mises : chacun écrit ou dicte sa réponse
let Q = null;                      // {key, open, choices, answer, answers{pid:{c,ms}}, t0, dur, results, resultsArr}
let quizTimer = null;
const quizLeft = () => Q && Q.open ? Math.max(0, Math.round(Q.dur - (Date.now() - Q.t0) / 1000)) : 0;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// P11 : les choix sont la partie cachée (dernier mot, 3 derniers mots, ligne, 2 lignes) ; leurres = la même partie d'autres lignes,
// de même longueur (nombre de mots, puis lettres), d'abord dans la même chanson, sinon dans les autres.
function quizChoices(truth) {
  const key = t => TCLP.words(t).map(TCLP.norm).join('');
  const n = TCLP.tokens(truth).length, len = key(truth).length, seen = new Set([key(truth)]), pool = [];
  const add = (lines, malus, skip) => lines.forEach((l, i) => {
    if (skip && i >= skip[0] && i < skip[1]) return;
    const c = TCLP.cut(lines, i, L.hideWords, L.hideLines), k = c && key(c.truth);
    if (!k || seen.has(k)) return; seen.add(k);
    pool.push({ text: c.truth, d: Math.abs(c.n - n) * 2 + Math.abs(k.length - len) * .15 + malus + Math.random() * .5 });
  });
  const c = cutNow();
  add(parsed.lines, 0, [L.hideIndex, L.hideIndex + (c ? c.lines : 1)]);
  data.lyrics.forEach((s, i) => { if (i !== data.cur.lyrics) add(TCLP.parseLrc(s.lrc).lines, 3); });
  const wrong = pool.sort((a, b) => a.d - b.d).slice(0, 3).map(x => x.text);
  return wrong.length ? shuffle([truth, ...wrong]) : null;
}
function startQuiz() {
  if (scene.mode !== 'lyrics' || !L || L.hideIndex == null) { alert('Choisissez d\'abord une chanson (▶) et lancez la manche.'); return; }
  const truth = truthNow(), choices = quizChoices(truth);
  if (!choices) { alert('Pas assez de lignes différentes pour proposer des choix.'); return; }
  clearTimeout(quizTimer);
  Q = { key: TCLP.uid(), open: true, choices, answer: choices.indexOf(truth), answers: {}, t0: Date.now(), dur: data.settings.quizTime || 20, results: null, resultsArr: null };
  armQuiz(); L.proposal = ''; L.check = null; L.revealAll = false; L.continued = false; clearVerdict(); pushLyrics();
}
function armQuiz() { clearTimeout(quizTimer); if (Q && Q.open) quizTimer = setTimeout(closeQuiz, Math.max(0, Q.t0 + Q.dur * 1000 - Date.now())); }
function cancelQuiz() { clearTimeout(quizTimer); Q = null; }
function closeQuiz() {             // points du niveau (1 sans niveaux), bonus de moitié pour la plus rapide (+1 sans niveaux)
  if (!Q || !Q.open) return;
  clearTimeout(quizTimer); Q.open = false; Q.results = {};
  const good = Object.entries(Q.answers).filter(([, a]) => a.c === Q.answer).sort((a, b) => a[1].ms - b[1].ms);
  for (const [pid, a] of Object.entries(Q.answers)) Q.results[pid] = { c: a.c, pts: 0 };
  // le bonus va au plus rapide des autres : celui qui a proposé la chanson a la moitié des points, sans bonus
  // En équipe, chacun répond pour soi et chaque membre reçoit la moyenne
  const base = (L && L.pts) || 1, own = ownerOf('lyrics'), plus = base + Math.max(1, Math.round(base / 2)), brut = {}; let bonus = false;
  good.forEach(([pid]) => {
    if (pid === own) brut[pid] = base / 2; else { brut[pid] = bonus ? base : plus; bonus = true; }
    stat(pid, 'lj');
  });
  const eqs = eqsDe('lyrics'), m = moyennes(brut, eqs); regler('lyrics', m, {});
  for (const pid of new Set([...Object.keys(Q.results), ...Object.keys(m.j)])) Object.assign(Q.results[pid] || (Q.results[pid] = {}), { pts: m.j[pid] || 0, brut: brut[pid] || 0, eq: eqs[pid] ? 1 : undefined });
  Q.resultsArr = Object.entries(Q.results).map(([id, r]) => ({ id, pts: r.pts }));
  L.revealAll = true; save(); pushLyrics(); render();
  cue(good.length ? 'good' : 'bad');
}
function onQuizMsg(p, m) {
  const nak = reason => toPlayer(p.id, { t: 'ackQuiz', ok: false, key: m.key, reason });
  if (!Q || !Q.open || m.key !== Q.key) return nak('Le temps est écoulé.');
  const mine = Q.answers[p.id];
  if (mine) return toPlayer(p.id, { t: 'ackQuiz', ok: true, key: Q.key, c: mine.c });      // premier choix définitif
  if (m.t === 'joker') {                                // chaque aide sert une fois par soirée et par joueur
    const used = p.jokers || (p.jokers = {});
    if (!['fifty', 'hint'].includes(m.k) || used[m.k]) return nak('Aide déjà utilisée.');
    used[m.k] = true; save();
    const r = { t: 'joker', key: Q.key, k: m.k };
    if (m.k === 'fifty') r.remove = shuffle(Q.choices.map((c, i) => i).filter(i => i !== Q.answer)).slice(0, Math.max(0, Q.choices.length - 2));
    else { const t = TCLP.tokens(Q.choices[Q.answer]); r.word = t.length > 1 ? t[0] : t[0].slice(0, 1) + '…'; }   // un seul mot caché : sa 1re lettre
    return toPlayer(p.id, r);
  }
  const c = Number(m.c);
  if (!Number.isInteger(c) || c < 0 || c >= Q.choices.length) return;
  Q.answers[p.id] = { c, ms: Date.now() - Q.t0 };
  toPlayer(p.id, { t: 'ackQuiz', ok: true, key: Q.key, c });
  const online = playersArr().filter(x => x.online && x.id !== HOST);
  if (online.length && online.every(x => Q.answers[x.id])) closeQuiz(); else { sendScene(); renderQuizPanel(); }
}
function renderQuizPanel() {
  $('q-auto').textContent = data.settings.quiz ? '📱 Quiz à l\'arrêt : activé' : '📱 Quiz à l\'arrêt : désactivé';
  $('q-auto').classList.toggle('ok', !!data.settings.quiz);
  $('q-go').textContent = Q && Q.open ? '⏹ Clore et révéler' : '🅰 Lancer le quiz';
  const online = playersArr().filter(p => p.online && p.id !== HOST).length;
  $('q-state').textContent = !Q ? '' : Q.open ? `${Object.keys(Q.answers).length} réponse(s) sur ${online} joueur(s)`
    : `Bonne réponse : ${'ABCD'[Q.answer]} · ${Object.values(Q.results || {}).filter(r => r.brut).length} joueur(s) ont trouvé`;
}
$('q-auto').onclick = () => { data.settings.quiz = !data.settings.quiz; save(); renderQuizPanel(); };
$('q-go').onclick = () => { if (needTv()) return; if (Q && Q.open) closeQuiz(); else { send({ t: 'pause' }); startQuiz(); } };
$('q-time').value = data.settings.quizTime;
$('q-time').onchange = e => { data.settings.quizTime = Math.min(90, Math.max(5, Number(e.target.value) || 20)); e.target.value = data.settings.quizTime; save(); };

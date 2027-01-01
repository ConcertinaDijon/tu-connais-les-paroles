/* Télécommande de l'animateur (2/12) — Liaison avec la TV : connexion, journal, relais, fichiers audio, scène affichée.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
/* ---------- Connexion à la TV ---------- */
let conn = null, room = '';
let tv = { time: 0, playing: false, videoId: null };
const params = new URLSearchParams(location.search);
room = (params.get('room') || localStorage.getItem('tclp-room') || '').toUpperCase();

function setDot(on) { $('dot').classList.toggle('on', on); $('room-text').textContent = on ? 'TV' : 'Connecter la TV'; }
function alertMsg(txt, err) {
  const a = $('global-alert');
  if (!txt) return a.classList.add('hidden');
  a.textContent = txt; a.className = 'alert' + (err ? ' err' : ''); 
}

// 🎮 Jouer : l'onglet joueur, toujours le même (target nommé), sur la salle en cours
function lienJoueur() { $('btn-joueur').href = 'player.html' + (room ? '?room=' + encodeURIComponent(room) : ''); }
lienJoueur();
/* Liaison robuste (délai limite, nouvel essai automatique, battement de cœur) : voir TCLP.link dans common.js */
const lk = TCLP.link({
  room: () => room,
  onConn: c => { conn = c; },
  onOpen: () => { setDot(true); alertMsg(''); lk.send({ t: 'hi', role: 'host' }); if (TCLP.ownTurn().length) sendTurn(); envoyerSons(); sendScene(); askTvMedia(); if (resume) { resume(); resume = null; } if (scene.mode === 'home') themesAuto(); },
  onData: m => onTv(m),
  onState: s => {
    if (s.kind === 'noroom') { $('connect-box').classList.remove('hidden'); return; }
    setDot(s.online);
    if (!s.online && s.kind !== 'connecting') alertMsg(s.msg + ' Nouvel essai automatique… (touchez ici pour réessayer tout de suite)', true);
  }
});
// Toucher l'alerte : nouvel essai, après avoir autorisé le micro sur Chrome (voir TCLP.iceUnmask dans common.js)
$('global-alert').addEventListener('click', async () => { if (lk.online()) return; if (await TCLP.iceUnmask.needed()) await TCLP.iceUnmask.ask(); lk.retry(); });

/* ---------- Journal des problèmes (voir js/journal.js) ----------
   L'animateur garde ses entrées et celles reçues de la TV ({t:'log'}) et des joueurs (relayées par la TV). */
const J = TCLP.journal;
J.init({ role: 'host', room: () => room });
const PB = new Set(['js', 'video', 'peer', 'ice']);
const isPb = e => PB.has(e.k) || (e.k === 'conn' && /perdu|lente|introuvable|Problème|répond plus|coupé|déconnecté/.test(e.m));
function renderJournal() {
  if (tab !== 'data') return;
  const f = $('j-filter').value, all = J.list();
  const l = all.filter(e => !f || (f === 'pb' ? isPb(e) : e.r === f)).slice(-200).reverse();
  $('j-count').textContent = all.length + ' entrée' + (all.length > 1 ? 's' : '') + (f ? ' · ' + l.length + ' affichée' + (l.length > 1 ? 's' : '') : '') + (l.length === 200 ? ' (200 plus récentes)' : '');
  $('j-list').innerHTML = l.length ? l.map(e => '<div class="j ' + (isPb(e) ? 'pb' : '') + '">' + esc(J.text([e])) + '</div>').join('') : '<p class="muted">Aucune entrée.</p>';
}
J.onAdd(() => renderJournal());
const rapport = TCLP_RAPPORT({ synchro, journal: J, status: t => { $('j-send-status').textContent = t; } });
async function envoyerJournal() {
  J.log('info', '⚑ Envoi du journal demandé par l\'animateur');
  notice('Envoi du journal…');
  notice((await rapport.envoyer()).msg);
}
$('j-send').onclick = envoyerJournal;
$('btn-rapport').onclick = envoyerJournal;
// Demande venue de la TV (pid absent) ou d'un joueur : on envoie, puis on répond à l'appareil
async function demandeJournal(pid) {
  const res = await rapport.envoyer(), rep = { t: 'rapportAck', ok: res.ok };
  if (pid) toPlayer(pid, rep); else lk.send(rep);
  notice(res.msg);
}
$('j-filter').onchange = renderJournal;
// Copier : seulement les 150 entrées les plus récentes (du filtre choisi). Un long texte collé est souvent coupé à la fin,
// ce qui faisait perdre justement les dernières lignes (25/12). Pour tout le journal : « Exporter ».
$('j-copy').onclick = async () => {
  const f = $('j-filter').value, l = J.list().filter(e => !f || (f === 'pb' ? isPb(e) : e.r === f)).slice(-150);
  const ok = await J.copy(J.text(l));
  $('j-count').textContent = ok ? '✓ ' + l.length + ' dernières entrées copiées : collez-les dans un message. Pour tout le journal : « Exporter ».' : 'Copie impossible : utilisez « Exporter ».';
};
$('j-export').onclick = () => J.exporter();

/* ---------- Relais de connexion (TURN), voir TCLP.turn dans common.js ---------- */
const sendTurn = () => lk.send({ t: 'turn', list: TCLP.ownTurn() });
$('t-turn').value = localStorage.getItem('tclp-turn-url') || (TCLP.ownTurn().length ? JSON.stringify(TCLP.ownTurn()) : '');
$('t-save').onclick = async () => {
  const st = $('t-status'); st.textContent = 'Enregistrement…';
  try {
    const l = await TCLP.turn.save($('t-turn').value);
    st.textContent = l.length ? '✓ Relais enregistré (' + l.length + ' serveur' + (l.length > 1 ? 's' : '') + '). ' + (sendTurn() ? 'Envoyé à la TV.' : 'Il sera envoyé à la TV à la connexion.') + ' Rechargez la page pour l\'utiliser ici.' : 'Relais personnel retiré.';
    if (!l.length) sendTurn();
    if (synchro.config().token) synchro.sync().catch(() => {});             // envoie le relais aux autres appareils
  } catch (e) { st.textContent = '✗ ' + (e.message || e); }
};
$('t-test').onclick = async () => {
  const st = $('t-status'); st.textContent = 'Test en cours (8 s)…';
  const own = TCLP.ownTurn().filter(x => [].concat(x.urls || []).some(u => /^turns?:/.test(u)));
  const free = TCLP.openRelay();                                       // testé même s'il est écarté au profit du relais personnel
  const [a, b] = await Promise.all([own.length ? TCLP.turn.test(own) : Promise.resolve(null), TCLP.turn.test(free)]);
  st.textContent = (a === null ? 'Relais personnel : aucun. ' : 'Relais personnel : ' + (a ? '✓ joignable' : '✗ injoignable (lien ou identifiants ?)') + '. ') + 'Relais gratuit : ' + (b ? '✓ joignable' : '✗ injoignable') + '.';
  J.log('info', 'Test des relais : personnel ' + (a === null ? 'aucun' : a ? 'OK' : 'injoignable') + ', gratuit ' + (b ? 'OK' : 'injoignable'));
};
$('j-clear').onclick = () => { if (confirm('Vider le journal des problèmes de ce téléphone ?')) { J.clear(); renderJournal(); } };
function connect() {
  if (!room) { $('connect-box').classList.remove('hidden'); return; }
  $('connect-box').classList.add('hidden');
  $('room-label').textContent = room;
  localStorage.setItem('tclp-room', room);
  lk.start();
}
/* ---------- Fichiers audio/vidéo importés : copie locale + envoi à la TV ---------- */
const M = TCLP.media;
let tvHas = new Set(), localHas = new Set(), mediaProg = {}, mediaBusy = false;
const videoOf = (s, autoplay, start) => s.media ? { media: s.media.id, kind: s.media.kind, start: start == null ? (s.start || 0) : start, autoplay }
  : s.yt ? { id: s.yt, start: start == null ? (s.start || 0) : start, autoplay } : { start: start == null ? (s.start || 0) : start, autoplay };
const allMedia = () => ['karaoke', 'blind', 'lyrics'].flatMap(g => data[g].concat(Object.values((data.reserve || {})[g] || {}).map(e => e.s || {}))).filter(x => x.media);
M.keys().then(k => { localHas = new Set(k); render(); }).catch(() => {});
function askTvMedia() { send({ t: 'mediaList' }); }
async function syncMedia(only) {            // envoie à la TV les fichiers qu'elle n'a pas encore
  if (mediaBusy || !conn || !conn.open) return;
  mediaBusy = true;
  try {
    for (const x of allMedia()) {
      const id = x.media.id;
      if ((only && only !== id) || tvHas.has(id) || !localHas.has(id)) continue;
      const blob = await M.get(id); if (!blob) continue;
      mediaProg[id] = 0; render();
      try { await M.sendBlob(conn, id, blob, x.media, n => { mediaProg[id] = n / blob.size; if (n === blob.size || Math.random() < 0.2) render(); }); }
      catch (e) { delete mediaProg[id]; alertMsg('Envoi interrompu : ' + e.message, true); break; }
      // on attend l'accusé de réception de la TV (mediaDone / mediaErr)
      await new Promise(r => { const t = setTimeout(r, 60000); mediaWait = () => { clearTimeout(t); r(); }; });
      delete mediaProg[id];
    }
  } finally { mediaBusy = false; render(); }
}
let mediaWait = () => {};
function onMediaTv(m) {
  if (m.t === 'mediaLocal') {                  // fichiers ajoutés directement sur la TV : on crée une chanson karaoké à compléter
    const seen = new Set(JSON.parse(localStorage.getItem('tclp-media-seen') || '[]'));
    let n = 0;
    for (const f of m.list || []) {
      tvHas.add(f.id);
      if (seen.has(f.id) || allMedia().some(x => x.media.id === f.id)) continue;
      seen.add(f.id); n++;
      data.karaoke.push({ id: TCLP.uid(), yt: '', title: String(f.name).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_+/g, ' '), artist: '', start: 0, singer: '', duration: 0, lrc: '', media: { id: f.id, name: f.name, kind: f.kind, size: f.size, mime: f.mime } });
    }
    localStorage.setItem('tclp-media-seen', JSON.stringify([...seen]));
    if (n) { save(); notice('📂 ' + n + ' fichier(s) ajouté(s) sur la TV : ajoutés au karaoké (✎ pour les déplacer ou y joindre un .lrc)'); }
    render();
  }
  if (m.t === 'mediaHave') { tvHas = new Set(m.ids || []); render(); syncMedia(); }
  if (m.t === 'mediaDone') { tvHas.add(m.id); mediaWait(); notice('✅ Fichier reçu par la TV'); render(); }
  if (m.t === 'mediaErr') { alertMsg('La TV a refusé le fichier : ' + m.msg, true); mediaWait(); }
  if (m.t === 'mediaMissing') { tvHas.delete(m.id); alertMsg('La TV n\'a pas ce fichier : envoi en cours…'); syncMedia(m.id); }
}
function mediaTag(s) {
  if (!s.media) return '';
  const id = s.media.id, ic = s.media.kind === 'video' ? '🎬' : '🎵';
  if (id in mediaProg) return `<span class="tag">${ic} envoi à la TV ${Math.round(mediaProg[id] * 100)} %</span>`;
  if (tvHas.has(id)) return `<span class="tag ok">${ic} sur la TV</span>`;
  if (localHas.has(id)) return `<span class="tag">${ic} à envoyer (TV non connectée ?)</span>`;
  return '<span class="tag ko">fichier à ré-importer (✎)</span>';
}

const ordres = new Set();                    // heures d'envoi des sauts et lancements de CE téléphone (mesure du trajet, P23)
function send(m) {
  if (m.t === 'rel' || m.t === 'load') { m = Object.assign({ at: Date.now() }, m); ordres.add(m.at); if (ordres.size > 20) ordres.delete(ordres.values().next().value); }
  lk.send(m);
}
// La TV annonce que la musique est repartie : on ne note que les trajets lents (la durée côté TV est déjà dans son journal)
function onReprise(m) {
  if (!ordres.delete(m.at)) return;
  const trajet = Date.now() - m.at - m.ms;
  if (trajet > 1000) J.log('info', 'Trajet téléphone ↔ TV : ' + (trajet / 1000).toFixed(1).replace('.', ',') + ' s en plus de l\'attente sur la TV');
}
/* Préchargement (P23) : après PRECHARGE_MS de lecture sans coupure, la TV prépare la chanson que « Suivant » lancerait.
   tv.precharge = ce que la TV prépare déjà (absent : ancienne version ; 'non' : elle y a renoncé). */
const PRECHARGE_MS = 6000;
let joueDepuis = 0, joueId = null, demandee = null;   // demandee : évite que deux télécommandes se contredisent sans fin
function suivante() {
  const g = scene.mode, c = data.cur[g], l = data[g];
  if (!l || !['karaoke', 'blind', 'lyrics'].includes(g)) return null;
  let s = null;
  if (g === 'karaoke') { const i = indexKaraoke(); s = l[i]; }
  if (g === 'lyrics') s = l[indexLyrics()];
  if (g === 'blind') {
    s = l.find((x, j) => suiteBlind(x, j, c ?? -1));
    const a = (cours('blind') || {}).artist;
    if (s && a && TCLP.memeArtiste(a, s.artist)) return null;      // nextBlind changera l'ordre
  }
  return s && s.yt && !s.media ? { id: s.yt, start: g === 'karaoke' ? 0 : s.start || 0 } : null;
}
function preparerSuivante() {
  if (!('precharge' in tv) || tv.precharge === 'non') return;
  if (data.settings.precharge === false) { if (tv.precharge) send({ t: 'precharge', video: null }); return; }
  // la TV joue bien la chanson lancée ici (juste après « Suivant », son état parle encore de la précédente)
  const s = cours(scene.mode); if (!s || s.yt !== tv.videoId) { joueId = null; return; }
  if (!tv.playing || tv.videoId !== joueId) { joueId = tv.videoId; joueDepuis = Date.now(); return; }
  if (Date.now() - joueDepuis < PRECHARGE_MS) return;
  const v = suivante();
  if (v && v.id !== tv.precharge && v.id !== tv.videoId && !(tv.precharge && demandee === v.id)) { demandee = tv.precharge = v.id; send({ t: 'precharge', video: v }); }
}
// La page de la TV reste souvent ouverte des heures : après une mise à jour de l'appli, elle garde l'ancien code.
let tvVersionWarned = '';
function checkTvVersion(st) {
  const v = st.version || 'ancienne';
  if (v === TCLP.VERSION || tvVersionWarned === v) return;
  tvVersionWarned = v;
  J.log('conn', 'TV en version ' + v + ', animateur en ' + TCLP.VERSION);
  alertMsg('📺 La TV utilise une autre version de l\'appli que ce téléphone : rechargez la page de la TV (puis « Démarrer l\'écran TV ») et rechargez aussi celle-ci, sinon certaines nouveautés (jingle…) ne marchent pas.', true);
}
// Avertit si la télécommande n'est pas reliée à la TV (sinon les boutons d'écran semblent « ne rien faire »)
function needTv() { if (conn && conn.open) return false; alert('La télécommande n\'est pas reliée à la TV (pastille rouge en haut). Entrez le code affiché sur la TV, puis réessayez.'); return true; }

function onTv(m) {
  if (!m) return;
  if (m.status) { tv = m.status; onStatus(); checkTvVersion(m.status); }
  if (m.t === 'hello' && m.status && m.status.stopped != null && !m.status.playing && L && !L.stopped) m = { t: 'stopped', index: m.status.stopped };   // arrêt survenu pendant une coupure
  if (m.t && m.t.startsWith('media')) onMediaTv(m);
  if (m.t === 'reprise') onReprise(m);
  if (m.t === 'roster') applyRoster(m.list || []);
  if (m.t === 'themePick' || m.t === 'themeCancel') onTvTheme(m);
  if (m.t === 'tvRelay') { const el = $('t-tv'); if (el) el.textContent = '📺 TV : ' + (!m.own ? 'aucun relais (joueurs en 4G/5G : connexion souvent impossible).' : m.n ? '✓ relais joignable.' : '✗ relais injoignable depuis la TV.'); }
  if (m.t === 'log') { J.merge(m.list); if (m.envoyer) demandeJournal(); }
  if (m.t === 'player') onPlayer(m.pid, m.msg || {});
  if (m.t === 'error') {
    alertMsg('La TV ne peut pas lire cette vidéo : ' + m.error.msg + '. Passez à la suivante ou changez de lien.', true);
    markVideo(m.error.videoId, 'ko');
  }
  if (m.t === 'stopped') { if (L) { const deja = L.stopped; L.started = L.stopped = true; laterStep(); if (!deja) chronoStart(); } markPlayed(); $('l-stop-alert').classList.remove('hidden'); navigator.vibrate && navigator.vibrate(200); if (data.settings.quiz && !Q && quizAllowed()) startQuiz(); }
  if (m.t === 'blindEnd') {
    // P21 : la musique continue ; la révélation vient des réponses, de l'animateur ou de la limite (blindLimit)
    if (B && B.open && scene.mode === 'blind') { $('b-now').innerHTML = '⏱ Fin de l\'extrait : la musique continue' + (blindMax() ? ' (révélation au plus tard à ' + blindMax() + ' s)' : '') + '. ' + blindLabel(); navigator.vibrate && navigator.vibrate(100); }
  }
  if (m.t === 'blindLimit' && B && B.open && scene.mode === 'blind' && scene.blind && !scene.blind.revealed) {
    J.log('info', 'blind test : limite atteinte (' + (m.why || 'temps') + '), révélation');
    notice('⏱ Temps écoulé : révélation.'); revealBlind(true);
  }
}

function onStatus() {
  $('time').textContent = TCLP.fmt(tv.time) + (tv.duration ? ' / ' + TCLP.fmt(tv.duration) : '');
  noteDureeTV();
  preparerSuivante();
  if (tab === 'lyrics') highlightLine();
}

/* ---------- Scène envoyée à la TV ---------- */
let scene = { mode: 'home' };
function scenePlayers() {
  return playersArr().filter(p => p.pseudo && (p.online || p.score > 0)).map(p => ({ id: p.id, pseudo: p.pseudo, avatar: p.avatar, score: p.score, sc: scOf(p), eq: (eqJoue(p.id, gameNow()) || {}).coul }));
}
function sendScene() {
  if (!kvChanson()) closeKVote(true);                    // on quitte la chanson chantée pendant la notation : les notes reçues comptent
  laterStep(); renderHideBtn();
  scene.teams = equipesVue();
  scene.players = scenePlayers(); prepAvant();
  if (scene.mode === 'blind' && scene.blind && B) { const R = blindResults(); scene.blind.found = []; scene.blind.answered = Object.keys(B.answers); scene.blind.bubbles = blindBubbles(R); scene.blind.results = Object.values(R).map(r => ({ id: r.id, pts: r.pts })); scene.blind.buzz = buzzVue(); }
  // Candidat TCLP sur la TV (demande de LiLoo, 28/12/2026) : son avatar, entouré de vert (bonne réponse) ou de rouge (mauvaise) après « Vérifier »
  const cands = scene.mode === 'lyrics' && L && L.hideIndex != null ? candIds() : [];
  scene.cand = cands.length && !chacun() ? { id: cands[0], ids: cands, eq: lmode() === 'equipe' && (equipe(data.lteq) || {}).name || '', v: L.verdict || null } : null;
  scene.multi = cands.length && chacun() ? multiVue(cands) : null;
  scene.mises = scene.mode === 'lyrics' && L && L.mises && L.mises.open ? misesVue() : null;
  if (scene.mode === 'choix') scene.choix = choixVue();
  if (scene.mode !== 'lyrics') cancelQuiz();
  if (scene.mode === 'lyrics' && scene.lyrics) scene.lyrics.chrono = chronoVue();
  scene.kvote = kvVue();
  scene.quiz = Q ? { key: Q.key, choices: Q.choices, open: Q.open, left: quizLeft(), dur: Q.dur, answer: Q.open ? null : Q.answer, answered: Object.keys(Q.answers), results: Q.resultsArr } : null;
  schedulePush();
  const pa = scene.partie = partieVue();
  if (scene.mode === 'home') { scene.title = scene.title || (pa && pa.nom ? '🎉 ' + pa.nom : data.settings.title); scene.sub = scene.sub || (pa ? TCLP.dateFr(pa.date) : data.settings.sub); }
  send({ t: 'scene', scene });
  saveSession(); renderPrep(); renderChant();
}
const cue = kind => send({ t: 'cue', kind });            // son + lumière verte (good) ou rouge (bad) sur la TV
function setScene(s) { scene = Object.assign({ showScores: false }, s); sendScene(); }
let bannerTimer = null;
function flashBanner(title, sub, ms = 7000, avatar, pid) {
  scene.banner = { title, sub, avatar, pid }; sendScene();
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { scene.banner = null; sendScene(); }, ms);
}

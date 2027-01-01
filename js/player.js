/* Page du joueur (smartphone) : pseudo + avatar, réponses au blind test, propositions de karaoké.
   Elle ne reçoit jamais la réponse avant la révélation : l'animateur n'envoie que ce qui est public. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = TCLP.esc;
  const KEY = 'tclp-player';
  let me = null;
  try { me = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  let room = (new URLSearchParams(location.search).get('room') || localStorage.getItem('tclp-player-room') || '').toUpperCase();
  let state = null, joined = false, wantJoin = false;
  let selAvatar = me && me.avatar || null, selPhoto = me && me.photo || '';
  const photos = {};                 // photos des autres joueurs (reçues de la télé)
  const srcOf = (id, av) => avatarSrc(av, id === (me && me.id) ? (me && me.photo) : photos[id]);
  let lastKey = null, usedVoice = false, tab = 'jeu', lastMode = null;
  const PHASES = { karaoke: '🎤 Phase en cours : Karaoké', blind: '🎧 Phase en cours : Blind test', lyrics: '📝 Phase en cours : Tu connais les paroles ?', choix: '📝 Phase en cours : Tu connais les paroles ?' };

  /* ---------- Écran « rejoindre » ---------- */
  function buildAvatars() {
    // Un thème = un volet ; ouvert au départ : celui de l'avatar choisi, sinon le premier
    const choisi = (TCLP_AVATARS.find(a => a.id === selAvatar) || {}).cat || TCLP_AVATAR_CATS[0];
    $('avatars').innerHTML = TCLP_AVATAR_CATS.map(c => { const l = TCLP_AVATARS.filter(a => a.cat === c); return `<details class="av-cat" ${c === choisi ? 'open' : ''}><summary><b>${esc(c)}</b><span class="av-mini">${l.slice(0, 3).map(a => `<img src="${avatarUrl(a.id)}" alt="">`).join('')}</span><small>${l.length}</small></summary><div class="agrid">` +
      l.map(a => `<button type="button" class="av-btn ${a.id === selAvatar ? 'sel' : ''}" data-id="${a.id}" aria-label="${esc(a.name)}">
        <img src="${avatarUrl(a.id)}" alt=""><span>${esc(a.name)}</span></button>`).join('') + '</div></details>'; }).join('');
    $('avatars').querySelectorAll('.av-btn').forEach(b => b.onclick = () => {
      selAvatar = b.dataset.id; selPhoto = ''; $('ph-edit').classList.add('hidden');
      $('avatars').querySelectorAll('.av-btn').forEach(x => x.classList.toggle('sel', x === b));
    });
  }
  function joinMsg(t) { const m = $('join-msg'); m.textContent = t || ''; m.classList.toggle('hidden', !t); $('diag-join').classList.toggle('hidden', !t); }
  function showJoin() {
    if (me && me.avatar === 'photo' && me.photo && !img) { selAvatar = 'photo'; selPhoto = me.photo; const i = new Image(); i.onload = () => { img = i; $('ph-zoom').value = 1; $('ph-x').value = .5; $('ph-y').value = .5; $('ph-edit').classList.remove('hidden'); drawCrop(cv, 200); }; i.src = me.photo; }
    $('s-join').classList.remove('hidden'); $('s-game').classList.add('hidden'); $('room-box').classList.toggle('hidden', !!room); $('pseudo').value = me ? me.pseudo : ''; buildAvatars(); }
  function showGame() { $('s-join').classList.add('hidden'); $('s-game').classList.remove('hidden'); render(); }

  $('join-btn').onclick = () => {
    const pseudo = $('pseudo').value.trim().replace(/\s+/g, ' ');
    if (!room || !$('room-box').classList.contains('hidden')) { room = $('room-input').value.trim().toUpperCase(); }
    if (!room) return joinMsg('Entre le code affiché sur la télé.');
    if (!pseudo) return joinMsg('Choisis un pseudo.');
    if (!selAvatar || (selAvatar === 'photo' && !selPhoto)) return joinMsg('Choisis une photo ou un avatar.');
    joinMsg('');
    me = { id: me && me.id || TCLP.newId(12), pseudo: pseudo.slice(0, 16), avatar: selAvatar };
    if (selAvatar === 'photo') me.photo = selPhoto;
    localStorage.setItem(KEY, JSON.stringify(me)); localStorage.setItem('tclp-player-room', room);
    wantJoin = true; $('join-btn').disabled = true; $('join-btn').textContent = 'Connexion…';
    TCLP.iceUnmask.needed().then(async need => {
      if (need) { joinMsg('Autorise le micro : il sert aux réponses à voix haute et permet à Chrome de se connecter à la télé.'); await TCLP.iceUnmask.ask(); joinMsg(''); }
      if (wantJoin) lk.retry();
    });
  };
  $('change-me').onclick = () => { wantJoin = false; joined = false; lk.stop(); showJoin(); };

  /* ---------- Photo (appareil photo ou galerie) ---------- */
  const cv = $('ph-cv');
  let img = null;
  function drawCrop(c, size) {
    const z = Number($('ph-zoom').value), fx = Number($('ph-x').value), fy = Number($('ph-y').value);
    const s = Math.max(size / img.width, size / img.height) * z, w = img.width * s, h = img.height * s;
    const x = -(w - size) * fx, y = -(h - size) * fy;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); g.drawImage(img, x, y, w, h);
  }
  function previewPhoto() { if (img) drawCrop(cv, 200); selPhoto = ''; if (img) { const o = document.createElement('canvas'); o.width = o.height = 128; drawCrop(o, 128); selPhoto = o.toDataURL('image/jpeg', 0.82); } }
  function loadPhoto(file) {
    if (!file) return;
    const url = URL.createObjectURL(file), i = new Image();
    i.onload = () => {
      URL.revokeObjectURL(url); img = i;
      $('ph-zoom').value = 1; $('ph-x').value = 0.5; $('ph-y').value = 0.5;
      $('ph-edit').classList.remove('hidden'); selAvatar = 'photo'; previewPhoto();
      $('avatars').querySelectorAll('.av-btn').forEach(x => x.classList.remove('sel'));
      if (selPhoto.length > 55000) { img = null; selPhoto = ''; $('ph-edit').classList.add('hidden'); joinMsg('Photo trop lourde, essaie-en une autre.'); }
    };
    i.onerror = () => { URL.revokeObjectURL(url); joinMsg('Cette image ne peut pas être lue. Essaie une photo JPEG ou PNG.'); };
    i.src = url;
  }
  ['ph-cam', 'ph-gal'].forEach(id => $(id).onchange = e => { joinMsg(''); loadPhoto(e.target.files[0]); e.target.value = ''; });
  ['ph-zoom', 'ph-x', 'ph-y'].forEach(id => $(id).oninput = previewPhoto);
  $('ph-del').onclick = () => { img = null; selPhoto = ''; if (selAvatar === 'photo') selAvatar = null; $('ph-edit').classList.add('hidden'); };

  /* ---------- Journal des problèmes (voir js/journal.js) : envoyé à l'animateur une fois la partie rejointe ---------- */
  const J = TCLP.journal;
  let lastState = '';
  J.init({ role: 'player', room: () => room, pseudo: () => me && me.pseudo });
  const ownLogs = l => l.filter(e => e.r === 'player');
  J.onAdd(add => { if (joined) { const l = ownLogs(add); if (l.length) send({ t: 'log', list: l }); } });
  async function copyDiag(btn) {
    const ok = await J.copy(J.diagnostic(lastState));
    btn.textContent = ok ? '✓ Diagnostic copié : colle-le dans un message à l\'animateur' : 'Copie impossible';
    setTimeout(() => { btn.textContent = '📋 Copier le diagnostic'; }, 4000);
  }
  $('diag-join').onclick = () => copyDiag($('diag-join'));
  $('diag-game').onclick = () => copyDiag($('diag-game'));

  /* Bouton 🐞 : le journal part à l'animateur, qui le dépose sur GitHub. Sans liaison, la demande attend la prochaine connexion. */
  const RAP = 'tclp-player-rapport';
  const rapAttend = () => localStorage.getItem(RAP) === '1';
  function rapStatut(t) { $('rap-join-status').textContent = t; $('rap-game-status').textContent = t; }
  const rapEnvoi = () => send({ t: 'log', list: ownLogs(J.recent(150)), envoyer: true });
  async function signaler() {
    J.log('info', '⚑ Problème signalé par le joueur' + (lastState ? ' (' + lastState + ')' : ''));
    localStorage.setItem(RAP, '1');
    if (joined && rapEnvoi()) return rapStatut('📮 Envoyé à l\'animateur…');
    const ok = await J.copy(J.diagnostic(lastState));
    rapStatut('Pas de liaison : le journal partira à la prochaine connexion.' + (ok ? ' Il est aussi copié : tu peux le coller dans un message à l\'animateur.' : ''));
  }
  $('rap-join').onclick = signaler;
  $('rap-game').onclick = signaler;

  /* ---------- Connexion ---------- */
  /* Liaison robuste (délai limite, nouvel essai automatique, battement de cœur) : voir TCLP.link dans common.js.
     Au retour de veille, la liaison est testée et refaite seule ; le joueur n'a rien à ressaisir (même id, score gardé par l'animateur). */
  const TAB = Math.random().toString(36).slice(2, 10);   // identifie cet onglet (2 onglets ou 2 appareils = même joueur)
  const lk = TCLP.link({
    room: () => room,
    onOpen: c => { c.send({ t: 'hi', role: 'player' }); c.send({ t: 'join', tab: TAB, id: me.id, pseudo: me.pseudo, avatar: me.avatar, photo: me.avatar === 'photo' ? me.photo : undefined }); },
    onData: m => onData(m),
    onState: s => {
      lastState = s.kind + (s.msg ? ' · ' + s.msg : '') + ' · essai ' + s.tries;
      if (s.kind === 'ok') return;                      // « joined » (réponse de la TV) confirme l'arrivée
      if (s.kind === 'connecting') { if (!joined && s.tries > 1) { $('join-btn').disabled = true; $('join-btn').textContent = 'Connexion… (essai ' + s.tries + ')'; } return; }
      setDot(false);
      if (!joined) {
        let conseil = s.kind === 'notfound' ? ' Vérifie le code et que la télé est allumée.' : ' Nouvel essai automatique… Si ça dure : touche « Réessayer » et autorise le micro (Chrome), sinon même Wi-Fi que la télé, ou passe en 4G (ou l\'inverse).';
        // La télé a répondu mais n'annonce aucune adresse joignable de l'extérieur (pas de relais) : en 4G/5G, impossible (iPhone 5G, 25/12)
        if (s.far && s.far.answered && !s.far.reach) conseil = ' La télé n\'est joignable que depuis son Wi-Fi : connecte-toi au Wi-Fi de la maison (si tu es en 4G/5G), puis touche « Réessayer ».';
        if (s.kind === 'notfound') { $('room-box').classList.remove('hidden'); $('room-input').value = room; }
        failJoin(s.msg + conseil);
      }
      $('offline').textContent = 'Connexion perdue… reconnexion en cours. Touche ici pour réessayer tout de suite.';
    }
  });
  // Chrome : le micro autorisé rend la liaison directe possible (voir TCLP.iceUnmask). Aussi au retour automatique d'un joueur déjà inscrit.
  const unmask = async () => { if (await TCLP.iceUnmask.needed()) await TCLP.iceUnmask.ask(); };
  $('offline').addEventListener('click', async () => { wantJoin = true; await unmask(); lk.retry(); });
  function connect() { unmask().then(() => lk.start()); }
  function failJoin(t) { joinMsg(t); $('join-btn').disabled = false; $('join-btn').textContent = 'Réessayer'; }
  const send = m => lk.send(m);
  function setDot(on) { const h = on || $('s-game').classList.contains('hidden'); $('dot').classList.toggle('on', on); $('offline').classList.toggle('hidden', h); $('diag-game').classList.toggle('hidden', h); }

  function onData(m) {
    if (!m) return;
    if (m.t === 'joinNack') { wantJoin = false; lk.stop(); failJoin(m.reason || 'Impossible de rejoindre.'); $('join-btn').textContent = 'Rejoindre la partie'; return; }
    if (m.t === 'replaced') {                  // la partie a été reprise ailleurs (autre onglet ou appareil) avec ce joueur
      wantJoin = false; lk.stop(); J.log('conn', 'Partie reprise sur un autre onglet ou appareil : arrêt ici');
      setDot(false); $('offline').textContent = 'Ta partie est ouverte ailleurs (autre onglet ou téléphone). Touche ici pour la reprendre ici.';
      return;
    }
    if (m.t === 'photos') { Object.assign(photos, m.map || {}); render(); }
    if (m.t === 'joined') { joined = true; setTimeout(() => send({ t: 'mesProps' }), 300); joinMsg(''); send({ t: 'log', list: ownLogs(J.recent(150)), envoyer: rapAttend() }); me.pseudo = m.pseudo; me.avatar = m.avatar; if (me.avatar !== 'photo') delete me.photo; localStorage.setItem(KEY, JSON.stringify(me)); setDot(true); showGame(); }
    if (m.t === 'pstate') { state = m.state; verrouFin = Date.now() + ((state && state.verrous || {})[me.id] || 0); if (state && state.kvote) kvFin = Date.now() + (state.kvote.left || 0); sursisAt = state && state.blind && state.blind.sursis != null ? Date.now() + state.blind.sursis : 0; render(); }
    if (m.t === 'lack') onLack(m);
    if (m.t === 'rapportAck') {
      if (m.ok) localStorage.removeItem(RAP);
      rapStatut(m.ok ? '✓ Journal envoyé, merci !' : '⚠ L\'animateur a bien reçu ton journal, mais l\'envoi sur GitHub a échoué.');
      setTimeout(() => rapStatut(''), 6000);
    }
    if (m.t === 'ackAnswer') {
      $('a-status').textContent = !m.ok ? '⚠ ' + (m.reason || 'Réponse refusée.')
        : m.good ? '✔ Bonne réponse (' + (m.vt ? '🎵 titre' : '') + (m.vt && m.va ? ' + ' : '') + (m.va ? '🎤 artiste' : '') + ') ! Regarde l\'écran.'
        : '✘ Pas encore… Tu peux retenter !';
      if (m.ok && !m.good) navigator.vibrate && navigator.vibrate([60, 60, 60]);
    }
    if (m.t === 'ackBuzz') {
      if (!m.ok) { bzMsg = { txt: '⚠ ' + (m.reason || 'Buzz refusé.'), at: Date.now() }; $('bz-status').textContent = bzMsg.txt; }
      else navigator.vibrate && navigator.vibrate([120, 60, 120]);
    }
    if (m.t === 'voiceAck') {
      usedVoice = true;
      $('a-heard').textContent = '🗣 « ' + m.text + ' »';
      $('c-t').classList.toggle('ok', !!m.vt); $('c-a').classList.toggle('ok', !!m.va);
      if (m.vt && m.va) { $('a-status').textContent = '🎯 Bravo, tu as tout trouvé !'; micWanted = false; stopMic(); }
    }
    if (m.t === 'ackQuiz' && m.key === quizKey) {
      if (m.ok) myChoice = m.c;
      $('qz-status').textContent = m.ok && m.par ? '✓ ' + m.par + ' a répondu pour ton équipe. Regarde l\'écran !' : m.ok ? '✓ Réponse enregistrée. Regarde l\'écran !' : '⚠ ' + m.reason;
      renderQuiz();
    }
    if (m.t === 'joker' && m.key === quizKey) {
      jokers[m.k] = true; saveJokers();
      if (m.k === 'fifty') removed = m.remove; else $('qz-status').textContent = '💡 La réponse commence par « ' + m.word + ' »';
      renderQuiz();
    }
    if (m.t === 'ackEquipe' && prepEcran.recu(m.ok, m.reason)) { if (m.ok) localStorage.setItem(EQ_VU, eqVuCle()); return; }
    if (m.t === 'ackEquipe') { if (m.ok) { if (eqAtt) { eqAtt = false; eqOuvert = false; $('eq-nom').value = ''; } } else { eqAtt = false; $('eq-status').textContent = '⚠ ' + m.reason; } renderEquipe(); }
    if (m.t === 'ackReact') { reactUntil = m.ok ? Date.now() + 10000 : 0; reactOkAt = m.ok ? Date.now() : 0; reactFait = m.to ? '📱 Envoyé à ' + m.to + ' !' : '🔊 Joué sur la télé !'; if (m.ok) $('react-to').value = ''; $('react-status').textContent = m.ok ? reactFait : '⚠ ' + m.reason; renderReact(); }
    if (m.t === 'reaction') recevoir(m);
    if (m.t === 'ackKvote') onAckKvote(m);
    if (m.t === 'cat') onCat(m);
    if (m.t === 'sgInfo') sgSay(m.msg);
    if (m.t === 'mesProps') renderMesProps(m.l || []);
    if (m.t === 'ackSuggestDel') $('mp-status').textContent = m.ok ? '✓ « ' + m.title + ' » est retirée.' : '⚠ Cette proposition ne peut plus être retirée.';
    if (m.t === 'ackSuggest') {
      sgSay(!m.ok ? '⚠ ' + (m.reason || 'Proposition refusée.')
        : m.discret ? `✓ Proposition envoyée à l'animateur (${m.jeu}).`
        : m.cat ? `✓ Toute la catégorie « ${m.cat} » est proposée (${m.jeu}) : l'animateur est prévenu.`
        : m.theme ? (m.aLancer ? `✓ Elle est déjà dans la thématique « ${m.theme} » (${m.jeu}) : l'animateur est prévenu, il lancera cette thématique.` : `✓ Elle est déjà dans la thématique « ${m.theme} », en cours (${m.jeu}) : elle passera bientôt !`)
        : `✓ Ajoutée (${m.jeu}). Recherche de la vidéo et des paroles…`);
      if (m.ok) { chante = null; renderChante(); }              // la prochaine proposition repart sur « Moi »
      if (sgAtt) { if (m.ok) catFaits.add(sgAtt); sgAtt = null; renderCat(); }
      else if (m.ok) { $('sg-title').value = ''; $('sg-artist').value = ''; $('sg-yt').value = ''; }
    }
    if (m.t === 'kicked') { localStorage.removeItem(KEY); me = null; selAvatar = null; wantJoin = false; joined = false; lk.stop(); showJoin(); joinMsg('Tu as été retiré de la partie. Tu peux te réinscrire.'); }
  }

  /* ---------- Note du karaoké sur 20 (P26) ----------
     state.kvote = {key, open, singer, pseudo, left (ms), dur, n, sur, result{avg, n}}. Un toucher envoie la note ; un autre la change. */
  let kvKey = null, myVote = {}, kvQui = null, kvFin = 0;  // myVote = {chanteur: note} ; kvQui = chanteur que je suis en train de noter
  const KV_MEM = 'tclp-kvote';                            // mes notes, retrouvées si la page est rechargée pendant la notation
  function renderKvote() {
    const k = state && state.kvote, box = $('kv-box');
    box.classList.toggle('hidden', !k);
    if (!k) { kvKey = null; return; }
    const S = k.singers || [k.singer], mine = S.includes(me.id), nom = id => (k.noms || {})[id] || k.pseudo;
    if (k.key !== kvKey) {
      kvKey = k.key; myVote = {}; $('kv-status').textContent = '';
      try { const v = JSON.parse(sessionStorage.getItem(KV_MEM) || 'null'); if (v && v.key === k.key && v.v) myVote = v.v; } catch (e) {}
      kvQui = S.find(x => myVote[x] == null) || S[0];
      if (k.open && !mine) { setTab('jeu'); enHaut('kv-box'); navigator.vibrate && navigator.vibrate(120); }
    }
    const r = k.result, par = (r && r.par) || {}, moi = par[me.id], nn = r && r.n ? ' (' + r.n + ' note' + (r.n > 1 ? 's' : '') + ')' : '';
    const res = Object.keys(par).map(x => (S.length > 1 ? nom(x) + ' ' : '') + TCLP.fmtPts(par[x].avg)).join(' · ');
    $('kv-title').textContent = mine ? (S.length > 1 ? '🎤 C\'est vous qui chantez !' : '🎤 C\'est toi qui chantes !') : S.length > 1 ? '⭐ Note chacun sur 20' : '⭐ Note ' + k.pseudo + ' sur 20';
    if (mine) {
      const sc = moiBoard().sc || {};
      $('kv-status').textContent = k.open ? 'Les autres te notent… (' + k.n + ' sur ' + k.sur + ')' : moi ? '⭐ Ta note : ' + TCLP.fmtPts(moi.avg) + ' / 20' + nn + '. Ton karaoké : ' + TCLP.fmtPts(sc.karaoke) + ' / 100.' : 'Aucune note reçue.';
    } else if (!k.open) $('kv-status').textContent = res ? '⭐ ' + res + ' / 20' + nn : 'Notation terminée.';
    else if (!$('kv-status').textContent) $('kv-status').textContent = Object.keys(myVote).length ? noteOk() : S.length > 1 ? 'Choisis un chanteur, puis touche sa note.' : 'Touche ta note.';
    $('kv-notes').classList.toggle('hidden', mine || !k.open);
    $('kv-alerte').textContent = TCLP.ALERTE_NOTE; $('kv-alerte').classList.toggle('hidden', mine || !k.open);
    tickKvote();
  }
  const noteOk = () => { const S = state.kvote.singers || [], reste = S.filter(x => myVote[x] == null).length;
    return S.length < 2 ? '✓ Ta note : ' + Object.values(myVote)[0] + ' / 20. Tu peux la changer jusqu\'à la fin.' : reste ? '✓ Encore ' + reste + ' chanteur' + (reste > 1 ? 's' : '') + ' à noter.' : '✓ Tout est noté. Tu peux changer tes notes jusqu\'à la fin.'; };
  function tickKvote() {
    const k = state && state.kvote; if (!k || !me) return;
    const left = k.open ? Math.max(0, kvFin - Date.now()) : 0, S = k.singers || [k.singer], mine = S.includes(me.id);
    $('kv-time').textContent = k.open ? Math.ceil(left / 1000) + ' s' : '';
    TCLP.chanteurs20($('kv-qui'), S.length > 1 && !mine && k.open ? S.map(id => ({ id, nom: (k.noms || {})[id] || '?', n: myVote[id] })) : [], kvQui, id => { kvQui = id; tickKvote(); });
    TCLP.notes20($('kv-notes'), myVote[kvQui], left > 0, n => { if (!send({ t: 'kvote', key: k.key, qui: kvQui, n })) $('kv-status').textContent = '⚠ Pas de connexion, réessaie.'; });
  }
  setInterval(tickKvote, 250);
  function onAckKvote(m) {
    if (m.key !== kvKey) return;
    if (m.ok) {
      const neuf = myVote[kvQui] == null; myVote = m.v || {};
      if (neuf && myVote[kvQui] != null) kvQui = (state.kvote.singers || []).find(x => myVote[x] == null) || kvQui;      // première note : chanteur suivant
      try { sessionStorage.setItem(KV_MEM, JSON.stringify({ key: m.key, v: myVote })); } catch (e) {}
    }
    $('kv-status').textContent = m.ok ? noteOk() : '⚠ ' + m.reason;
    tickKvote();
  }

  /* ---------- Quiz à 4 choix ---------- */
  let quizKey = null, myChoice = null, removed = [], quizEnd = 0;
  let jokers = {};                  // aides utilisées (pour griser les boutons ; l'animateur fait foi)
  try { jokers = JSON.parse(sessionStorage.getItem('tclp-jokers') || '{}'); } catch (e) {}
  const saveJokers = () => { try { sessionStorage.setItem('tclp-jokers', JSON.stringify(jokers)); } catch (e) {} };
  const points = n => TCLP.fmtPts(n) + ' point' + (n > 1 ? 's' : '');
  const moyEq = r => r && r.eq ? ' 👥 Moyenne de ton équipe : +' + points(r.pts) + ' pour chacun.' : '';
  function renderQuiz() {
    const q = state && state.quiz;
    $('quiz-box').classList.toggle('hidden', !q);
    if (!q) return;
    if (q.key !== quizKey) {
      quizKey = q.key; myChoice = null; removed = []; quizEnd = Date.now() + q.left * 1000;
      $('qz-status').textContent = state.lown === me.id ? 'C\'est ta chanson : moitié des points, sans bonus du plus rapide. Un seul essai !' : 'Les points du niveau par bonne réponse, et un bonus pour le plus rapide. Un seul essai !';
      setTab('jeu'); navigator.vibrate && navigator.vibrate(120);
    }
    const r = q.results && q.results[me.id];
    if (r && r.c != null) myChoice = r.c;
    $('qz-choices').innerHTML = q.choices.map((c, i) => {
      const cls = [myChoice === i ? 'mine' : '', !q.open && i === q.answer ? 'good' : '', removed.includes(i) ? 'gone' : ''].join(' ');
      return `<button class="qz ${cls}" data-c="${i}" ${!q.open || myChoice != null || removed.includes(i) ? 'disabled' : ''}><b>${'ABCD'[i]}</b><span>${esc(c)}</span></button>`;
    }).join('');
    $('qz-choices').querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      if (!send({ t: 'quiz', key: q.key, c: Number(b.dataset.c) })) $('qz-status').textContent = '⚠ Pas de connexion, réessaie.';
    });
    $('qz-fifty').disabled = !q.open || myChoice != null || !!jokers.fifty;
    $('qz-hint').disabled = !q.open || myChoice != null || !!jokers.hint;
    if (!q.open) $('qz-status').textContent = (r && r.c != null ? (r.brut ? '🎉 Bravo ! +' + points(r.brut) : '😬 Raté !') : 'Tu n\'as pas répondu à temps.') + moyEq(r);
    tickQuiz();
  }
  function tickQuiz() { const q = state && state.quiz; $('qz-time').textContent = q && q.open ? Math.max(0, Math.ceil((quizEnd - Date.now()) / 1000)) + ' s' : ''; }
  setInterval(tickQuiz, 500);
  $('qz-fifty').onclick = () => { if (state && state.quiz) send({ t: 'joker', key: state.quiz.key, k: 'fifty' }); };
  $('qz-hint').onclick = () => { if (state && state.quiz) send({ t: 'joker', key: state.quiz.key, k: 'hint' }); };

  /* ---------- Envois ---------- */
  /* J'écris (ou je tiens le micro) : signalé à l'animateur, qui retarde alors la révélation automatique de 15 s au plus (state.blind.sursis = ms restantes).
     À zéro, le texte pas encore envoyé part tout seul. */
  let ecrisDit = '', ecrisEnvoye = '', sursisAt = 0;
  const monTexte = () => $('a-title').value.trim() + '|' + $('a-artist').value.trim();
  function direSaisie() {
    const b = state && state.blind; if (!b || !b.open || b.buzz) { ecrisDit = ''; return; }
    const on = !$('blind-form').classList.contains('hidden') && (micWanted || (monTexte() !== '|' && monTexte() !== ecrisEnvoye)), cle = b.key + on;
    if (cle !== ecrisDit && (on || ecrisDit === b.key + true) && send({ t: 'saisie', key: b.key, on })) ecrisDit = cle;
  }
  [$('a-title'), $('a-artist')].forEach(i => i.addEventListener('input', direSaisie));
  setInterval(() => {
    direSaisie(); const b = state && state.blind, form = b && b.open && sursisAt && !$('blind-form').classList.contains('hidden'); $('a-sursis').classList.toggle('hidden', !form); if (!form) return;
    const r = Math.max(0, sursisAt - Date.now()); $('a-sursis').textContent = '⏱ Plus que ' + Math.ceil(r / 1000) + ' s pour envoyer ta réponse !';
    if (!r && monTexte() !== '|' && monTexte() !== ecrisEnvoye) $('a-send').click();
  }, 250);
  $('a-send').onclick = () => {
    const b = state && state.blind; if (!b || !b.open) return;
    const t = $('a-title').value.trim(), a = $('a-artist').value.trim();
    if (!t && !a) { $('a-status').textContent = 'Écris au moins le titre ou l\'artiste.'; return; }
    ecrisEnvoye = t + '|' + a;
    $('a-status').textContent = send({ t: 'answer', key: b.key, title: t, artist: a }) ? 'Envoi…' : '⚠ Pas de connexion, réessaie dans un instant.';
  };
  /* Réponse au micro (reconnaissance vocale du navigateur : Chrome Android, Safari récent ; nécessite Internet) */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  /* Langue de la dictée (P25) : celle de la chanson, envoyée par l'animateur ; un toucher sur FR / EN / PT la change jusqu'à la chanson suivante */
  let langCle = null, langChoisie = null;
  const suisCand = lc => !!lc && (lc.ids ? lc.ids.includes(me.id) : lc.pid === me.id);      // candidat, membre de l'équipe ou chacun pour soi
  const manche = () => state && (suisCand(state.lcand) ? state.lcand : state.blind);
  function langue() {
    const m = manche(), cle = m ? m.key : null;
    if (cle !== langCle) { langCle = cle; langChoisie = null; }
    return langChoisie || (m && TCLP.LANGUES[m.lang] ? m.lang : 'fr');
  }
  function renderLangues() {
    const l = langue();
    document.querySelectorAll('[data-langues]').forEach(d => {
      d.classList.toggle('hidden', !SR);
      if (d.dataset.v === l) return;
      d.dataset.v = l;
      d.innerHTML = '<span class="muted">🗣 Dictée en</span>' + Object.keys(TCLP.LANGUES).map(k => `<button type="button" class="btn s${k === l ? ' on' : ''}" data-l="${k}" aria-pressed="${k === l}" aria-label="${TCLP.LANGUES[k].nom}">${k.toUpperCase()}</button>`).join('');
      d.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
        langue(); langChoisie = b.dataset.l; renderLangues();
        stopMic(); if (lcRec) { try { lcRec.stop(); } catch (e) {} }          // une dictée en cours repart dans la nouvelle langue si le bouton est encore tenu
      });
    });
  }
  let rec = null, micWanted = false;
  function stopMic() { if (rec) { try { rec.stop(); } catch (e) {} } }
  if (!SR) { $('a-mic').classList.add('hidden'); $('a-chips').classList.add('hidden'); $('a-manual').open = true; $('a-heard').textContent = 'Dictée vocale indisponible sur ce navigateur : écris ta réponse.'; }
  function startMic() {
    const b = state && state.blind; if (!b || !b.open || rec || !SR) return;
    rec = new SR(); rec.lang = TCLP.LANGUES[langue()].voix; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 3;
    rec.onresult = e => {
      // une phrase par écoute possible (maxAlternatives) : l'animateur les compare une par une
      const alts = [0, 1, 2].map(k => Array.from(e.results).map(r => (r[k] || r[0]).transcript.trim()).join(' ').trim());
      const bb = state && state.blind;
      if (bb && bb.open) send({ t: 'voice', key: bb.key, text: alts[0], alts: [...new Set(alts.slice(1))].filter(x => x !== alts[0]) });
    };
    rec.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { micWanted = false; $('a-manual').open = true; }
      $('a-status').textContent = e.error === 'not-allowed' ? '⚠ Autorise le micro dans ton navigateur (ou écris ta réponse ci-dessous).' : e.error === 'no-speech' ? '' : e.error === 'language-not-supported' ? '⚠ ' + pasDeLangue() : '⚠ Micro : ' + e.error;
    };
    rec.onend = () => {
      rec = null; $('a-mic').textContent = '🎤 Maintiens appuyé pour répondre'; $('a-mic').classList.remove('on');
      const bb = state && state.blind;
      if (micWanted && bb && bb.open) setTimeout(startMic, 250);     // le navigateur coupe après un silence : on relance tant que la manche est ouverte
    };
    try { rec.start(); sessionStorage.setItem('tclp-mic', '1'); $('a-mic').textContent = '🎙 J\'écoute… (relâche quand tu as fini)'; $('a-mic').classList.add('on'); } catch (e) { rec = null; }
  }
  /* Push-to-talk : on maintient le bouton pendant qu'on répond, on relâche pour arrêter */
  const mic = $('a-mic');
  const micDown = e => { e.preventDefault(); try { mic.setPointerCapture(e.pointerId); } catch (er) {} micWanted = true; startMic(); };
  const micUp = () => { micWanted = false; stopMic(); };
  mic.addEventListener('pointerdown', micDown);
  ['pointerup', 'pointercancel'].forEach(ev => mic.addEventListener(ev, micUp));
  mic.addEventListener('contextmenu', e => e.preventDefault());
  mic.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) micDown(e); });
  mic.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') micUp(); });
  /* ---------- Candidat « Tu connais les paroles ? » (P4, revu en P20) ----------
     La dictée (bouton maintenu) remplit le champ #lc-text ; le candidat corrige à la main (ou écrit directement), puis
     « Envoyer » transmet le texte entier : {t:'lwords', key, text}. L'animateur répond {t:'lack', key, ok, reason}.
     Le téléphone ne reçoit jamais la ligne à trouver. */
  let lcAlts = null;               // autres écoutes de la dictée, tant que le candidat n'a rien corrigé à la main
  let lcKey = null, lcBase = '', lcRec = null, lcWanted = false, lcSent = null, lcAckT = null, lcMicKo = '';
  const lcTxt = $('lc-text'), lm = $('lc-mic');
  const lcJoin = (a, b) => (a + ' ' + b).replace(/\s+/g, ' ').trim();
  const lcSay = (t, err) => { const st = $('lc-status'); st.textContent = t; st.classList.toggle('err', !!err); };
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const LC_ERR = {
    'not-allowed': '🎤 Micro refusé. Autorise-le (cadenas à côté de l\'adresse › Micro), puis réessaie. En attendant, écris ta réponse.',
    'service-not-allowed': IOS ? '🎤 Dictée refusée par l\'iPhone (Réglages › Siri et Dictée doivent être activés). Écris ta réponse.' : '🎤 Dictée refusée par le navigateur. Écris ta réponse.',
    'audio-capture': '🎤 Aucun micro trouvé sur cet appareil. Écris ta réponse.',
    'network': '🎤 La dictée a besoin d\'Internet et n\'a pas pu le joindre. Réessaie ou écris ta réponse.',
    'no-speech': '🎤 Je n\'ai rien entendu : garde le doigt appuyé et chante plus près du téléphone.'
  };
  const pasDeLangue = () => 'Dictée en ' + TCLP.LANGUES[langue()].nom + ' indisponible sur ce navigateur : choisis une autre langue ou écris ta réponse.';
  const lcNoSR = !SR ? (window.isSecureContext === false ? '🎤 Dictée impossible : la page n\'est pas en https. Écris ta réponse ci-dessous.'
    : IOS ? '🎤 La dictée n\'est pas disponible sur ce navigateur d\'iPhone : écris ta réponse ci-dessous (le micro du clavier marche aussi).'
    : '🎤 La dictée n\'est pas disponible sur ce navigateur (Firefox…) : écris ta réponse ci-dessous, ou ouvre la page dans Chrome.') : '';
  function lcMicInfo() {
    const ko = lcNoSR || lcMicKo;
    lm.classList.toggle('hidden', !!lcNoSR);
    lm.disabled = !!lcMicKo && !lcNoSR;
    $('lc-micinfo').textContent = ko || 'Maintiens le bouton pendant que tu chantes : le texte s\'écrit dans le champ ci-dessous.';
  }
  lcMicInfo();
  function lcDirty() {
    const t = lcTxt.value.replace(/\s+/g, ' ').trim();
    if (lcSent !== null && t !== lcSent) lcSay('✏️ Modifiée : touche « Envoyer » pour envoyer cette version.');
  }
  function lcStart() {
    const lc = state && state.lcand; if (!lc || !lc.open || lcRec || !SR || lcMicKo) return;
    lcBase = lcTxt.value.replace(/\s+/g, ' ').trim();
    try { lcRec = new SR(); } catch (e) { lcMicKo = LC_ERR['service-not-allowed']; lcMicInfo(); return; }
    // continuous = false : sur Chrome Android, le mode continu répète les mots déjà dits ; on relance tant que le doigt est posé.
    lcRec.lang = TCLP.LANGUES[langue()].voix; lcRec.maxAlternatives = 3; lcRec.interimResults = true; lcRec.continuous = false;
    lcRec.onresult = e => {
      let fin = '', inter = '';
      const autres = lcAlts || [lcBase, lcBase]; let fini = false;
      for (let i = e.resultIndex || 0; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) { fin += ' ' + r[0].transcript; fini = true; [1, 2].forEach(k => { autres[k - 1] = lcJoin(autres[k - 1], (r[k] || r[0]).transcript); }); } else inter += ' ' + r[0].transcript; }
      if (fini) { lcBase = lcJoin(lcBase, fin); lcAlts = autres; }
      lcTxt.value = lcJoin(lcBase, inter); lcDirty();
    };
    lcRec.onerror = e => {
      J.log('warn', 'Dictée du candidat : erreur ' + e.error);
      if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) { lcWanted = false; lcMicKo = LC_ERR[e.error]; lcMicInfo(); }
      if (e.error === 'language-not-supported') { lcWanted = false; lcSay('🎤 ' + pasDeLangue(), true); }
      if (LC_ERR[e.error] && (e.error !== 'no-speech' || !lcTxt.value.trim())) lcSay(LC_ERR[e.error], true);
    };
    lcRec.onend = () => {
      lcRec = null; lcBase = lcTxt.value.replace(/\s+/g, ' ').trim();
      if (lcWanted) { setTimeout(lcStart, 200); return; }
      lm.textContent = '🎤 Maintiens appuyé et chante'; lm.classList.remove('on');
      if (lcBase && lcSent !== lcBase) lcSay('👀 Relis, corrige si besoin, puis touche « Envoyer ».');
    };
    try { lcRec.start(); lm.textContent = '🎙 J\'écoute… (relâche quand tu as fini)'; lm.classList.add('on'); }
    catch (e) { lcRec = null; J.log('warn', 'Dictée du candidat : démarrage impossible (' + e.message + ')'); }
  }
  const lcStop = () => { lcWanted = false; if (lcRec) { try { lcRec.stop(); } catch (e) {} } else { lm.textContent = '🎤 Maintiens appuyé et chante'; lm.classList.remove('on'); } };
  lm.addEventListener('pointerdown', e => { e.preventDefault(); try { lm.setPointerCapture(e.pointerId); } catch (er) {} lcWanted = true; lcStart(); });
  ['pointerup', 'pointercancel'].forEach(ev => lm.addEventListener(ev, lcStop));
  lm.addEventListener('contextmenu', e => e.preventDefault());
  lm.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); lcWanted = true; lcStart(); } });
  lm.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') lcStop(); });
  lcTxt.addEventListener('input', () => { lcAlts = null; if (!lcRec) lcBase = lcTxt.value; lcDirty(); });
  lcTxt.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('lc-send').click(); } });
  $('lc-clear').onclick = () => { lcStop(); lcAlts = null; lcBase = ''; lcTxt.value = ''; lcSay(''); lcTxt.focus(); };
  $('lc-send').onclick = () => {
    const lc = state && state.lcand; if (!suisCand(lc) || !lc.open) { lcSay('⚠ Ce n\'est plus le moment de répondre : regarde la télé.', true); return; }
    lcStop();
    const t = lcTxt.value.replace(/\s+/g, ' ').trim();
    if (!t) { lcSay('Dicte ou écris d\'abord ta réponse.', true); return; }
    if (!send({ t: 'lwords', key: lc.key, text: t, alts: [...new Set(lcAlts || [])].filter(x => x !== t) })) { lcSay('⚠ Pas de connexion, réessaie dans un instant.', true); return; }
    lcSent = t; lcSay('📤 Envoi…'); J.log('info', 'Candidat : réponse envoyée (' + t.split(' ').length + ' mots)');
    clearTimeout(lcAckT); lcAckT = setTimeout(() => { if ($('lc-status').textContent === '📤 Envoi…') lcSay('⚠ L\'animateur n\'a pas répondu : touche « Envoyer » à nouveau.', true); }, 6000);
  };
  function onLack(m) {
    if (m.key !== lcKey) return;
    clearTimeout(lcAckT);
    if (m.ok) { lcSay('✔ Reçue par l\'animateur : « ' + (m.text || lcSent || '') + ' ». Tu peux encore la corriger et la renvoyer.'); navigator.vibrate && navigator.vibrate(60); }
    else lcSay('⚠ ' + (m.reason || 'Réponse refusée.'), true);
  }
  /* Minuteur du candidat (P14) : temps restant envoyé par l'animateur, décompté ici avec l'horloge du téléphone */
  let lcSig = '', lcFin = 0, lcT = null, lcC = null;
  function lcChrono(c) {
    lcC = c || null; clearInterval(lcT);
    if (!lcC) { $('lc-chrono').classList.add('hidden'); lcSig = ''; return; }
    const sig = c.key + ':' + c.rev; if (sig !== lcSig) { lcSig = sig; lcFin = Date.now() + (c.left || 0) * 1000; }
    const maj = () => { const r = lcC.done ? 0 : Math.ceil(lcC.running ? Math.max(0, lcFin - Date.now()) / 1000 : lcC.left);
      $('lc-chrono').textContent = lcC.done ? '⏰ Temps écoulé !' : (lcC.running ? '⏱ ' : '⏸ ') + 'Il te reste ' + r + ' s'; };
    $('lc-chrono').classList.remove('hidden'); maj(); if (lcC.running && !lcC.done) lcT = setInterval(maj, 250);
  }
  function renderCand() {
    const lc = state && state.lcand, mine = suisCand(lc) && lc.open;
    const r = lc && lc.res && lc.res[me.id];                 // chacun pour soi : mon résultat après « Vérifier »
    $('lc-res').classList.toggle('hidden', !(lc && lc.res && suisCand(lc)));
    if (lc && lc.res) $('lc-res').textContent = (!r || !r.rep ? 'Tu n\'as pas répondu cette fois.' : r.win ? '🎉 Bravo ! +' + points(r.brut) + '.' : '😬 Raté ! Regarde la bonne réponse sur la télé.') + moyEq(r);
    $('lc-box').classList.toggle('hidden', !mine);
    if (!mine) { lcStop(); lcChrono(null); return !!(lc && lc.res && suisCand(lc)); }
    const monEq = lc.mode === 'tous' && enEquipe('lyrics');    // chacun répond, puis les membres reçoivent la moyenne
    const eq = lc.mode === 'equipe' && (lc.ids.length > 1 || lc.eq), noms = eq ? lc.ids.filter(x => x !== me.id).map(x => ((state.board || []).find(p => p.id === x) || {}).pseudo).filter(Boolean).join(', ') : '';
    $('lc-title').textContent = eq ? '👥 À votre équipe ! Chantez la suite' : lc.mise ? '🎲 Ta mise : ' + lc.mise : lc.mode === 'tous' ? '⚔️ Chacun pour soi ! Donne la suite' : '🎤 C\'est à toi ! Chante la suite';
    $('lc-aide').textContent = eq ? (noms ? 'Avec ' + noms + '. ' : '') + 'Une seule réponse pour l\'équipe : la dernière envoyée compte.' : lc.mode === 'tous' ? 'Personne ne voit ta réponse avant la vérification. Tu peux la corriger et la renvoyer jusque-là.' + (monEq ? ' Ton équipe reçoit la moyenne des points de ses membres.' : '') : 'L\'animateur reçoit ta réponse et l\'affiche sur la télé. Tu peux la corriger et la renvoyer tant qu\'il n\'a pas vérifié.';
    $('lc-equipe').textContent = eq && lc.prop ? '📝 ' + (lc.prop.pid === me.id ? 'Ta réponse' : 'Réponse de ' + lc.prop.nom) + ' pour l\'équipe : « ' + lc.prop.txt + ' »' : '';
    // P11 : combien de mots chercher (jamais les mots eux-mêmes)
    const n = lc.mots || 0, pl = n > 1 ? 's' : '';
    $('lc-size').textContent = !n ? '' : lc.lignes > 1 ? `À trouver : 2 lignes entières (${n} mots)` : lc.part ? (n > 1 ? `À trouver : les ${n} derniers mots de la ligne` : 'À trouver : le dernier mot de la ligne') : `À trouver : toute la ligne (${n} mot${pl})`;
    $('lc-ini').classList.toggle('hidden', !lc.ini); $('lc-ini').textContent = lc.ini ? '🔤 Initiales : ' + lc.ini : '';
    lcChrono(lc.chrono);
    if (lc.key !== lcKey) { lcKey = lc.key; lcAlts = null; lcBase = ''; lcSent = null; lcTxt.value = ''; lcSay(''); clearTimeout(lcAckT); setTab('jeu'); J.log('info', 'Candidat TCLP : à toi de répondre (dictée ' + (lcNoSR ? 'indisponible' : 'disponible') + ')'); navigator.vibrate && navigator.vibrate([100, 50, 100]); }
    return true;
  }
  /* Choix entre 2 chansons avant les mises : state.choix = {key, l: [{title, artist} × 2], votes: {pid: 0 | 1}, n, sur, gagne} */
  let choixCle = null;
  function renderChoix() {
    const c = state && state.choix; $('choix-box').classList.toggle('hidden', !c); if (!c) return false;
    if (choixCle !== c.key) { choixCle = c.key; $('choix-status').textContent = ''; setTab('jeu'); enHaut('choix-box'); navigator.vibrate && navigator.vibrate([100, 50, 100]); }
    const v = c.votes[me.id], h = c.l.map((s, i) => `<button type="button" class="btn mise-n ${(c.gagne == null ? v : c.gagne) === i ? 'ok' : ''}" data-choix="${i}" aria-pressed="${v === i}" ${c.gagne != null ? 'disabled' : ''}><b>${esc(s.title)}</b><small>${esc(s.artist)}</small><em>${v === i ? '✓' : ''}</em></button>`).join('');
    if ($('choix-l').dataset.h !== h) { $('choix-l').innerHTML = h; $('choix-l').dataset.h = h; }
    if (c.gagne != null) $('choix-status').textContent = '🎵 C\'est « ' + c.l[c.gagne].title + ' » ! Prépare ta mise.';
    else if (v != null) $('choix-status').textContent = `✓ Ton vote est compté (${c.n} sur ${c.sur}). Tu peux encore changer.`;
    return true;
  }
  $('choix-l').onclick = e => { const b = e.target.closest('[data-choix]'); if (b && state.choix) $('choix-status').textContent = send({ t: 'choix', key: state.choix.key, n: Number(b.dataset.choix) }) ? 'Envoi…' : '⚠ Pas de connexion, réessaie.'; };
  /* Mises (TCLP) : state.mises = {key, open, title, artist, cur, bets: {pid: niveau}, niv: [{nom, pts, mots}]} ; je peux changer jusqu'au départ */
  let miseCle = null;
  function renderMise() {
    const m = state && state.mises, on = !!(m && m.open); $('mise-box').classList.toggle('hidden', !on);
    if (!on) { if (!m) miseCle = null; return false; }
    if (miseCle !== m.key) { miseCle = m.key; $('mise-status').textContent = ''; setTab('jeu'); navigator.vibrate && navigator.vibrate([100, 50, 100]); }
    const b = m.bets[me.id];
    $('mise-titre').innerHTML = `<b>${esc(m.title)}</b>${m.artist ? '<br>' + esc(m.artist) : ''}`;
    const h = m.niv.map((l, i) => `<button type="button" class="btn mise-n ${b === i ? 'ok' : ''}" data-mise="${i}" aria-pressed="${b === i}"><b>${esc(l.nom)}</b><small>${esc(l.mots)}</small><em>${points(state.lown === me.id ? l.pts / 2 : l.pts)}</em></button>`).join('');
    if ($('mise-choix').dataset.h !== h) { $('mise-choix').innerHTML = h; $('mise-choix').dataset.h = h; }
    if (b != null) $('mise-status').textContent = `✓ Tu mises sur « ${m.niv[b].nom} » (${m.n} sur ${m.sur}). Tu peux changer jusqu'au départ.`;
    return true;
  }
  $('mise-choix').onclick = e => { const b = e.target.closest('[data-mise]'); if (b && state.mises) $('mise-status').textContent = send({ t: 'mise', key: state.mises.key, n: Number(b.dataset.mise) }) ? 'Envoi…' : '⚠ Pas de connexion, réessaie.'; };
  const miseTxt = () => {                                   // pendant la chanson : rappel de ma mise en attendant mon tour
    const m = state && state.mises; if (!m || m.open || m.fini) return '';
    const b = m.bets[me.id]; return b == null ? '🎲 Tu n\'as pas misé sur cette chanson : écoute et profite !' : `🎲 Ta mise : ${m.niv[b].nom} (${points(m.niv[b].pts)}). ` + (b > m.cur ? 'Ton tour arrive, écoute bien !' : b === m.cur ? 'C\'est bientôt à toi, écoute bien !' : 'Tu as déjà joué.');
  };
  /* ---------- Réactions (P6) : le son est joué par la TV, l'animateur filtre (10 s, pas de cascade, interrupteur) ---------- */
  let reactUntil = 0, reactT = null, reactOkAt = 0, reactFait = '', verrouFin = 0;
  function renderReactTo() {                                // à qui : la TV (par défaut) ou un joueur ; candidat et chanteur d'abord (P36)
    const sel = $('react-to'), st = state || {}, scene = new Set([...(st.singing || []), ...((st.lcand && st.lcand.ids) || [])]);
    const l = (st.board || []).filter(p => p.on && p.id !== me.id).sort((a, b) => scene.has(b.id) - scene.has(a.id) || a.pseudo.localeCompare(b.pseudo, 'fr'));
    const h = '<option value="">📺 Sur la télé</option>' + l.map(p => `<option value="${TCLP.esc(p.id)}">${scene.has(p.id) ? '🎤' : '📱'} À ${TCLP.esc(p.pseudo)}</option>`).join('');
    if (sel.dataset.h === h) return;
    const v = sel.value; sel.dataset.h = h; sel.innerHTML = h; sel.value = l.some(p => p.id === v) ? v : '';
  }
  /* Réaction reçue sur ce téléphone (P36). Le son n'est permis qu'après un geste sur la page (règle des navigateurs, surtout iPhone) :
     le contexte audio est donc ouvert au premier toucher ; sans lui, seule l'animation s'affiche. */
  let actx = null, recuT = null;
  const ouvrirSon = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state !== 'running') actx.resume().catch(() => {}); } catch (e) {} };
  ['touchend', 'click', 'keydown'].forEach(e => document.addEventListener(e, ouvrirSon, { passive: true }));
  function recevoir(m) {
    const el = $('react-in'), muet = !actx || actx.state !== 'running';
    el.innerHTML = `<i>${TCLP.esc(String(m.emo || '').slice(0, 4))}</i><b>${TCLP.esc(m.de || '')}</b>` + (muet ? '<small>🔇 Touche l\'écran pour avoir le son la prochaine fois</small>' : '');
    el.className = ''; void el.offsetWidth; el.className = 'on'; clearTimeout(recuT); recuT = setTimeout(() => { el.className = 'hidden'; }, 3500);
    if (m.kind === 'paillettes') TCLP.paillettes(45);
    if (!muet && !micWanted && !lcRec) TCLP.sons.jouerSeul(m.kind, actx, m.son).catch(() => {});
    navigator.vibrate && navigator.vibrate(80);
  }
  function renderReact() {
    const r = (state && state.react) || { ok: true }, wait = Math.ceil((reactUntil - Date.now()) / 1000), verrou = Math.ceil((verrouFin - Date.now()) / 1000);
    renderReactTo();
    document.querySelectorAll('[data-react]').forEach(b => b.disabled = !r.ok || wait > 0 || verrou > 0);
    const st = $('react-status'); st.classList.toggle('verrou', verrou > 0);
    if (verrou > 0) { st.textContent = '🔇 L\'animateur a verrouillé tes réactions : encore ' + TCLP.fmt(verrou) + '. Tu peux toujours répondre et proposer.'; clearTimeout(reactT); reactT = setTimeout(renderReact, 1000); return; }
    if (!r.ok) st.textContent = r.reason; else if (wait > 0) { if (reactOkAt) st.textContent = Date.now() - reactOkAt < 1900 ? reactFait : '🚫 N\'abusez pas des Wizz ! Prochaine réaction dans ' + wait + ' s'; } else if (/Prochaine|Chut|coupés|verrouillé/.test(st.textContent)) st.textContent = '';
    clearTimeout(reactT); if (wait > 0) reactT = setTimeout(renderReact, 1000);
  }
  document.querySelectorAll('[data-react]').forEach(b => b.onclick = () => {
    if (!send(Object.assign({ t: 'react', k: b.dataset.react }, $('react-to').value ? { to: $('react-to').value } : {}))) { $('react-status').textContent = '⚠ Pas de connexion.'; return; }
    reactUntil = Date.now() + 1500; reactOkAt = 0; $('react-status').textContent = 'Envoi…'; renderReact();         // en attendant la réponse de l'animateur
  });
  /* ---------- Catalogue (P27) : demandé à l'animateur morceau par morceau (voir js/animateur/joueurs.js), jamais de lien ni de paroles ---------- */
  let sgOu = 'sg-status', sgAtt = null;                     // où écrire la réponse de l'animateur ; clé de la proposition du catalogue en attente
  const sgSay = t => { $(sgOu).textContent = t; };
  const catFaits = new Set();                               // déjà proposées depuis ce téléphone
  let cat = { game: '', fams: null, at: 0, fam: null, theme: null, l: null, total: 0, q: '' }, catN = 0, catT = null, catAttend = false, catQT = null, catPret = true;
  const catCle = (t, a) => cat.game + '|' + t + '|' + (a || '');
  function catAsk(o) {
    clearTimeout(catT); catAttend = false;
    if (!send(Object.assign({ t: 'cat', n: ++catN, game: cat.game }, o))) { sgOu = 'cat-status'; sgSay('⚠ Pas de connexion, réessaie dans un instant.'); return; }
    catAttend = true;
    catT = setTimeout(() => { catAttend = false; sgOu = 'cat-status'; sgSay('⚠ Le catalogue ne répond pas. Réessaie, ou écris ta chanson plus bas.'); cat.at = 0; }, 7000);
  }
  function loadCat() {
    const game = $('sg-game').value;
    if (cat.game === game && (catAttend || (cat.fams && Date.now() - cat.at < 60000))) return;
    if (cat.game !== game) { cat = { game, fams: null, at: 0, fam: null, theme: null, l: null, total: 0, q: '' }; $('cat-q').value = ''; renderCat(); }
    catAsk({});
  }
  function onCat(m) {
    if (m.n !== catN || m.game !== cat.game) return;         // réponse à une ancienne demande
    clearTimeout(catT); catAttend = false;
    if (/^⚠ (Le catalogue|Pas de connexion)/.test($('cat-status').textContent)) $('cat-status').textContent = '';
    if (m.closed) { cat.at = 0; return; }
    if (m.fams) {
      cat.fams = m.fams; cat.at = Date.now();
      const choix = $('sg-cat').value;
      $('sg-cat').innerHTML = '<option value="">Aucune</option>' + m.fams.map(f => `<optgroup label="${esc(f.nom)}">` + f.l.map(([n]) => `<option value="${esc(n)}">${esc(n)}</option>`).join('') + '</optgroup>').join('');
      $('sg-cat').value = choix; if ($('sg-cat').selectedIndex < 0) $('sg-cat').value = '';
    } else if (m.q != null) { if (m.q !== cat.q) return; cat.l = m.l; cat.total = m.total; }
    else if (m.theme === cat.theme && m.de === (cat.l || []).length) { cat.l = (cat.l || []).concat(m.l); cat.total = m.total; }
    renderCat(); if (!cat.fams) loadCat();
  }
  function renderCat() {
    const pill = (n, on, nb) => `<button type="button" class="pill${on ? ' on' : ''}" data-n="${esc(n)}" aria-pressed="${on}">${esc(n)}${nb ? ` <small>${nb}</small>` : ''}</button>`;
    const f = cat.fams && cat.fams.find(x => x.nom === cat.fam);
    $('cat-nav').classList.toggle('hidden', !!cat.q);
    $('cat-fams').innerHTML = cat.fams ? (f ? [f] : cat.fams).map(x => pill(x.nom, x === f)).join('') + (f ? '<button type="button" class="pill retour" data-retour>↩ Toutes les familles</button>' : '') : '<p class="muted">⏳ Chargement du catalogue…</p>';
    $('cat-themes').innerHTML = f ? (cat.theme ? f.l.filter(([n]) => n === cat.theme) : f.l).map(([n, nb]) => pill(n, n === cat.theme, nb)).join('') + (cat.theme && f.l.length > 1 ? '<button type="button" class="pill retour" data-retour>↩ Autres catégories</button>' : '') : '';
    let h = '';
    if (cat.theme || cat.q) {
      const toute = cat.theme && !cat.q && !/^Autres chansons/.test(cat.theme);
      if (toute) h += `<button type="button" class="btn g big" data-toute ${!catPret || catFaits.has(catCle('', cat.theme)) ? 'disabled' : ''}>${catFaits.has(catCle('', cat.theme)) ? '✓ Catégorie proposée' : '🙋 Proposer toute la catégorie'}</button><p class="muted">…ou une seule chanson :</p>`;
      if (!cat.l) h += '<p class="muted">⏳ Chargement…</p>';
      else if (!cat.l.length) h += '<p class="muted">Pas dans le catalogue.</p>' + (cat.q ? '<button type="button" class="btn" data-libre>✍️ La proposer quand même</button>' : '');
      else h += '<ul class="list">' + cat.l.map(([t, a, n], i) => { const fait = catFaits.has(catCle(t, a));
        return `<li><span class="t"><b>${esc(t)}</b><small>${esc(a)}${n ? ' · 🏷 ' + esc(n) : ''}</small></span><button type="button" class="btn s${fait ? '' : ' p'}" data-i="${i}" ${fait || !catPret ? 'disabled' : ''} aria-label="Proposer ${esc(t)}">${fait ? '✓' : 'Proposer'}</button></li>`; }).join('') + '</ul>'
        + (cat.q ? (cat.total > cat.l.length ? `<p class="muted">${cat.total} chansons trouvées : précise ta recherche.</p>` : '') : cat.total > cat.l.length ? `<button type="button" class="btn" data-suite>Voir la suite (${cat.total - cat.l.length})</button>` : '');
    }
    $('cat-songs').innerHTML = h;
  }
  /* Mes propositions pas encore jouées (01/01/2027) : liste envoyée par l'animateur à ce joueur seulement ; 🗑 en retire une ({t:'suggestDel', id}) */
  let mesProps = [];
  function renderMesProps(l) {
    for (const x of mesProps) if (!l.some(y => y.title === x.title && !y.cat === !x.cat)) for (const k of [...catFaits]) if (x.cat ? k.endsWith('||' + x.title) : k.split('|')[1] === x.title) catFaits.delete(k);      // retirée ou jouée : proposable à nouveau
    mesProps = l; $('mp-box').classList.toggle('hidden', !l.length && !$('mp-status').textContent); renderCat();
    $('mp-liste').innerHTML = l.map(x => `<li><span class="t"><b>${x.cat ? '📚 ' : ''}${esc(x.title)}</b><small>${esc([x.artist, x.jeu, x.cat ? 'toute la catégorie' : x.etat].filter(Boolean).join(' · '))}</small></span><button type="button" class="btn s" data-mp="${esc(x.id)}" aria-label="Retirer ${esc(x.title)}">🗑</button></li>`).join('');
  }
  $('mp-liste').onclick = e => {
    const b = e.target.closest('[data-mp]'), x = b && mesProps.find(y => y.id === b.dataset.mp); if (!x || !confirm('Retirer ta proposition « ' + x.title + ' » ?')) return;
    b.disabled = true; if (!send({ t: 'suggestDel', id: x.id })) { b.disabled = false; $('mp-status').textContent = '⚠ Pas de connexion, réessaie dans un instant.'; }
  };
  /* Qui va chanter (karaoké seulement) : moi par défaut, d'autres joueurs à cocher, ou tout le monde. Envoyé avec la proposition : sing = 'tous' ou [ids]. */
  let chante = null;                                        // null = moi ; 'tous' ; ou [ids]
  const quiChante = () => $('sg-game').value !== 'karaoke' ? undefined : chante || [me.id];
  function renderChante() {
    $('sg-chante').classList.toggle('hidden', $('sg-game').value !== 'karaoke');
    const l = ((state && state.board) || []).filter(p => p.id !== me.id && p.on !== false), ids = chante === 'tous' ? [] : chante || [me.id];
    const b = (v, on, t) => `<button type="button" class="pill${on ? ' on' : ''}" data-ch="${esc(v)}" aria-pressed="${on}">${t}</button>`;
    const h = b(me.id, ids.includes(me.id), '🎤 Moi') + l.map(p => b(p.id, ids.includes(p.id), `<img class="av s" src="${srcOf(p.id, p.avatar)}" alt="">${esc(p.pseudo)}`)).join('') + b('tous', chante === 'tous', '👥 Tout le monde');
    if ($('sg-qui').dataset.h !== h) { $('sg-qui').innerHTML = h; $('sg-qui').dataset.h = h; }
  }
  $('sg-qui').onclick = e => {
    const b = e.target.closest('[data-ch]'); if (!b) return;
    const v = b.dataset.ch;
    if (v === 'tous') chante = chante === 'tous' ? null : 'tous';
    else { const l = chante === 'tous' ? [] : (chante || [me.id]).slice(), i = l.indexOf(v); if (i < 0) l.push(v); else l.splice(i, 1); chante = l.length ? l : null; }
    renderChante();
  };
  $('sg-game').addEventListener('change', renderChante);
  $('sg-game').addEventListener('change', loadCat);
  $('cat-fams').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    cat.theme = null; cat.l = null; cat.fam = 'retour' in b.dataset || b.dataset.n === cat.fam ? null : b.dataset.n; renderCat();
  };
  $('cat-themes').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    cat.l = null; cat.theme = 'retour' in b.dataset || b.dataset.n === cat.theme ? null : b.dataset.n; renderCat();
    if (cat.theme) { $('sg-cat').value = cat.theme; $('cat-status').textContent = ''; catAsk({ theme: cat.theme, de: 0 }); $('cat-nav').scrollIntoView(); }
  };
  $('cat-q').oninput = () => {
    clearTimeout(catQT);
    catQT = setTimeout(() => {
      const q = $('cat-q').value.trim();
      if (q === cat.q) return;
      $('cat-status').textContent = '';
      cat.q = q.length > 1 ? q : ''; cat.l = null; renderCat();
      if (cat.q) catAsk({ q: cat.q }); else if (cat.theme) catAsk({ theme: cat.theme, de: 0 });
    }, 350);
  };
  $('cat-q').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('cat-songs').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('suite' in b.dataset) { b.disabled = true; catAsk({ theme: cat.theme, de: cat.l.length }); return; }
    if ('libre' in b.dataset) { $('sg-title').value = cat.q; $('sg-libre').scrollIntoView(); $('sg-title').focus(); return; }
    const s = 'toute' in b.dataset ? null : cat.l[Number(b.dataset.i)];
    const env = s ? { t: 'suggest', title: s[0], artist: s[1], yt: '', game: cat.game, cat: s[2] || cat.theme, sing: quiChante() } : { t: 'suggestCat', theme: cat.theme, game: cat.game };
    sgOu = 'cat-status'; b.disabled = true; sgAtt = s ? catCle(s[0], s[1]) : catCle('', cat.theme);
    if (send(env)) { sgSay('Envoi…'); setTimeout(() => { if ($('cat-status').textContent === 'Envoi…') { sgAtt = null; sgSay('⚠ Pas de réponse, réessaie.'); renderCat(); } }, 6000); }
    else { sgAtt = null; b.disabled = false; sgSay('⚠ Pas de connexion, réessaie dans un instant.'); }
  };
  $('sg-send').onclick = () => {
    sgOu = 'sg-status'; sgAtt = null;
    const title = $('sg-title').value.trim();
    if (!title) { $('sg-status').textContent = 'Il faut au moins un titre.'; return; }
    $('sg-status').textContent = send({ t: 'suggest', title, artist: $('sg-artist').value.trim(), yt: $('sg-yt').value.trim(), game: $('sg-game').value, cat: $('sg-cat').value, sing: quiChante() }) ? 'Envoi…' : '⚠ Pas de connexion, réessaie dans un instant.';
  };
  [$('a-title'), $('a-artist')].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') $('a-send').click(); }));

  /* Proposer dès qu'on a fini de jouer (P39) : state.suggest = {ok, reason, manche, par: {pid: raison ou ''}} */
  let sgFerme = '', sgFini = false, sgT = null, sgTouche = false;
  ['input', 'click'].forEach(x => $('tab-kara').addEventListener(x, () => { sgTouche = true; }));
  const sgRegle = () => { const s = (state && state.suggest) || { ok: true }, r = s.par && s.par[me.id]; return r == null ? s : { ok: !r, reason: r, manche: s.manche }; };
  /* ---------- Onglets ---------- */
  const enHaut = id => setTimeout(() => { const r = $(id).getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * .6) scrollTo(0, Math.max(0, scrollY + r.top - 80)); }, 60);      // un vote s'ouvre : il doit se voir, même si la page était plus bas
  function setTab(t) {
    tab = t;
    document.querySelectorAll('.player nav button').forEach(b => b.classList.toggle('act', b.dataset.tab === t));
    for (const x of ['jeu', 'kara', 'board']) $('tab-' + x).classList.toggle('hidden', x !== t);
    setZone(); if (t === 'kara' && catPret) loadCat();
  }
  // Couleur de la zone (css/appli.css) : suit l'onglet, et le jeu lancé par l'animateur sur l'onglet « Jeu »
  function setZone() {
    const game = state && ['karaoke', 'blind', 'lyrics'].includes(state.mode) ? state.mode : state && state.mode === 'choix' ? 'lyrics' : 'home';
    document.body.dataset.game = game;
    document.body.dataset.zone = tab === 'kara' ? 'karaoke' : tab === 'board' ? 'scores' : game;
  }
  document.querySelectorAll('.player nav button').forEach(b => b.onclick = () => setTab(b.dataset.tab));

  /* ---------- Affichage ---------- */
  const MODES = { fin: '🎉 Merci d\'avoir joué ! Ton tableau souvenir est dans l\'onglet Scores.', lobby: 'La partie va commencer…', home: 'La partie va commencer…', recap: '🏁 La session est terminée : regarde les scores sur l\'écran !', karaoke: '🎤 Karaoké en cours : chante, ou propose ta chanson dans l\'onglet Proposer !',
    lyrics: '📝 Tu connais les paroles ? Regarde l\'écran !', blind: '🎧 Blind test' };
  function render() {
    if (!me || !joined) return;
    $('me-av').src = avatarSrc(me.avatar, me.photo); $('me-name').textContent = me.pseudo;
    if (state && state.mode !== lastMode) {                        // l'animateur change de jeu : le téléphone suit
      const first = lastMode === null; lastMode = state.mode;
      setTab(state.mode === 'fin' ? 'board' : 'jeu'); if (!first) navigator.vibrate && navigator.vibrate(120);
    }
    setZone();
    const ph = $('phase'), PH = PHASES[state ? state.mode : 'lobby'];
    ph.classList.toggle('hidden', !PH); if (PH) ph.textContent = PH;
    const board = (state && state.board) || [];
    const idx = board.findIndex(p => p.id === me.id);
    $('me-score').textContent = idx >= 0 ? TCLP.fmtPts(board[idx].score) : 0;
    $('me-rank').textContent = idx >= 0 ? `${idx + 1}${idx === 0 ? 'er' : 'e'} sur ${board.length}` : '';
    $('board').innerHTML = board.length ? board.map((p, i) => `<li class="${p.id === me.id ? 'cur' : ''}"><b class="rk">${i + 1}</b><img class="av" src="${srcOf(p.id, p.avatar)}" alt=""><span class="t"><b>${esc(p.pseudo)}</b><small>${p.sc ? `🎧${TCLP.fmtPts(p.sc.blind)} 📝${TCLP.fmtPts(p.sc.lyrics)} 🎤${TCLP.fmtPts(p.sc.karaoke)}` : ''}</small></span><b class="pt">${TCLP.fmtPts(p.score)}</b></li>`).join('') : '<li class="muted">Pas encore de score.</li>';

    const b = state && state.blind;
    const moi = board.find(p => p.id === me.id);
    if (moi && moi.jokers) jokers = moi.jokers;
    renderChante(); renderSouvenir();
    renderLangues(); renderQuiz(); renderKvote(); renderReact(); const cand = [renderCand() || renderMise(), renderChoix()].some(Boolean);
    $('own-lyrics').classList.toggle('hidden', !(state && state.mode === 'lyrics' && state.lown === me.id));
    $('idle').classList.toggle('hidden', !!b || !!(state && (state.quiz || (state.kvote && state.kvote.open))) || cand);
    const pa = state && state.partie;                       // partie lancée par l'animateur : son nom sur l'écran d'attente
    $('idle-txt').textContent = pa && /^(home|lobby)$/.test(state.mode) ? '🎉 ' + (pa.nom || 'La partie') + (pa.nom ? ' : la partie est lancée !' : ' est lancée !') + ' Regarde l\'écran.' : miseTxt() || MODES[state ? state.mode : 'lobby'] || 'Regarde l\'écran de la télé !';
    $('blind-box').classList.toggle('hidden', !b);
    if (b) {
      $('blind-title').textContent = '🎧 Blind test — titre n°' + b.n;
      if (b.key !== lastKey) {                                    // nouvelle manche
        micWanted = false; stopMic(); $('a-heard').textContent = 'Garde le doigt sur le bouton en disant le titre et/ou l\'artiste : l\'appli reconnaît ce qui est juste.';
        $('c-t').classList.remove('ok'); $('c-a').classList.remove('ok');
        lastKey = b.key; $('a-title').value = ''; $('a-artist').value = ''; ecrisEnvoye = ''; usedVoice = false;
        $('a-status').textContent = 'Titre et artiste rapportent des points, et les 3 plus rapides ont un bonus. Tu peux retenter tant que ta réponse est fausse.'; $('a-manual').open = !SR;
        setTab('jeu'); navigator.vibrate && navigator.vibrate(120);
      }
      if (!b.open) { micWanted = false; stopMic(); }
      const mine = b.results && b.results[me.id], green = !!(mine && (mine.t || mine.a)), own = b.own === me.id;
      if (own) { micWanted = false; stopMic(); }
      const bzShow = !!b.buzz && !own && b.open;                 // mode buzzer (P17) : un gros bouton à la place des réponses
      if (b.buzz) { micWanted = false; stopMic(); }
      const form = !b.buzz && !own && b.open && (!green || (usedVoice && !(mine.t && mine.a)));     // réponse validée : plus de nouvel essai (sauf au micro pour compléter)
      $('blind-form').classList.toggle('hidden', !form);
      $('blind-buzz').classList.toggle('hidden', !bzShow);
      $('blind-closed').classList.toggle('hidden', form || bzShow);
      if (bzShow) renderBuzz(b);
      else if (!form) {
        let h = '';
        if (b.revealed) {
          h += `<p class="reveal"><b>${esc(b.title)}</b><br>${esc(b.artist)}</p>`;
          const r = mine;
          if (own) h += '<p class="res">🙈 C\'était ta chanson : pas de points pour toi.</p>';
          else if (r && r.rep) h += `<p class="res">🎵 Titre ${r.t ? '✔' : '✘'} · 🎤 Artiste ${r.a ? '✔' : '✘'}${r.bonus ? `<br>⚡ ${r.rank}${r.rank === 1 ? 'er' : 'e'} plus rapide : +${r.bonus}` : ''}<br><b>${r.brut ? '+' + points(r.brut) : 'Aucun point'}</b></p>`;
          else h += '<p class="res">Tu n\'as pas répondu à cette manche.</p>';
          if (!own && r && r.eq) h += `<p class="res">${moyEq(r).trim()}</p>`;
        } else if (own) h = '<p class="res">🙈 C\'est ta chanson : pas de points pour toi</p><p class="muted">Laisse les autres chercher… et ne souffle rien !</p>';
        else if (b.open && green) h = `<p class="res">✔ Réponse validée : ${mine.t ? '🎵 titre' : ''}${mine.t && mine.a ? ' + ' : ''}${mine.a ? '🎤 artiste' : ''}${mine.rank ? `<br>⚡ ${mine.rank}${mine.rank === 1 ? 'er' : 'e'} à trouver` : ''}</p><p class="muted">Attends la révélation sur l'écran !</p>`;
        else h = '<p class="muted">Les réponses sont closes. Regarde l\'écran !</p>';
        $('blind-closed').innerHTML = h;
      }
    }
    renderEquipe(); renderPrep();
    const rule = sgRegle();
    if (rule.manche && rule.ok && sgFerme && sgFerme === state.mode && state.suggestOpen !== false) { clearTimeout(sgT); sgT = setTimeout(() => { if (sgRegle().manche && sgRegle().ok && tab === 'jeu') { sgFini = true; sgTouche = false; setTab('kara'); render(); } }, 1800); }      // le temps de lire « Réponse validée »
    if (!rule.manche && sgFini && !sgTouche && tab === 'kara') setTab('jeu');       // révélation : on montre le résultat, sauf s'il est en train de proposer
    if (!rule.manche || !rule.ok) sgFini = false;
    sgFerme = rule.manche && !rule.ok ? state.mode : '';
    $('sg-fini').classList.toggle('hidden', !sgFini);
    const singing = !!(state && [].concat(state.singing || []).includes(me.id));
    const open = (!state || state.suggestOpen !== false) && rule.ok && !singing;
    $('sg-closed').textContent = singing ? 'Tu es en train de chanter : laisse les autres proposer !' : (state && state.suggestOpen === false) ? 'Les propositions sont fermées pour le moment.' : (rule.reason || 'Les propositions sont fermées pour le moment.');
    $('sg-closed').classList.toggle('hidden', open);
    $('sg-send').disabled = !open;
    $('cat-box').classList.toggle('hidden', !open);           // fermé (blind test en cours…) : les titres sont cachés aussi
    if (open !== catPret) { catPret = open; renderCat(); }
    if (open && joined && tab === 'kara') loadCat();
    const q = (state && state.queue) || [];
    $('queue').innerHTML = q.length ? q.map((s, i) => `<li class="${s.pid === me.id || (s.avec || []).includes(me.id) ? 'cur' : ''}"><b class="rk">${s.cur ? '▶' : s.n || i + 1}</b><span class="t"><b>${esc(s.title)}</b><small>${esc(s.artist)}${s.by ? ' · 🎤 ' + esc(s.by) : ''}</small></span>${s.pending ? '<span class="tag">en préparation</span>' : ''}</li>`).join('') + (state.queueN > q.length ? `<li class="muted">… et ${state.queueN - q.length} autre${state.queueN - q.length > 1 ? 's' : ''}</li>` : '')
      : '<li class="muted">Personne n\'a encore proposé de chanson. Lance-toi !</li>';
  }

  /* ---------- Équipe (demande de LiLoo, 29/12/2026) ----------
     state.teams = [{id, name, coul, score, m: [ids]}] ; dans state.board : eq = mon équipe, em = {jeu: false} si je joue ce jeu en solo.
     Proposé à l'arrivée ; ensuite une ligne avec solo ou équipe pour le jeu en cours, reposé en plein écran à chaque session (renderPrep). */
  const EQ_JEUX = { blind: '🎧 Blind test', lyrics: '📝 TCLP', karaoke: '🎤 Karaoké' }, EQ_VU = 'tclp-equipe-vu';
  let eqOuvert = false, eqAtt = false, eqApres = null;
  const moiBoard = () => ((state && state.board) || []).find(p => p.id === me.id) || {};
  const monEquipe = () => ((state && state.teams) || []).find(t => t.id === moiBoard().eq) || null;
  const enEquipe = g => (moiBoard().em || {})[g] === false ? null : monEquipe();
  const eqVuCle = () => room + ':' + ((state && state.partie && state.partie.id) || '');
  const eqBascule = g => { const e = !!enEquipe(g); return `<span class="eq-bas" role="group" aria-label="${EQ_JEUX[g]}"><button type="button" class="btn s ${e ? '' : 'act'}" data-eqm="${g}" data-v="" aria-pressed="${!e}">Solo</button><button type="button" class="btn s ${e ? 'act' : ''}" data-eqm="${g}" data-v="1" aria-pressed="${e}">Équipe</button></span>`; };
  /* Mode de la partie (state.partie.mode) : 'solo' = pas d'équipes ; 'binomes' = tirés au sort par l'animateur, rien à choisir ici */
  let binVu = null;
  function renderBinome(box) {
    const mode = state.partie && state.partie.mode; if (mode !== 'solo' && mode !== 'binomes') { binVu = null; return false; }
    const t = mode === 'binomes' && monEquipe(), av = t ? t.m.filter(id => id !== me.id).map(id => (state.board.find(p => p.id === id) || {}).pseudo).filter(Boolean).join(' et ') : '';
    box.classList.toggle('hidden', mode === 'solo' || state.mode === 'karaoke'); $('eq-choix').classList.add('hidden'); $('eq-board').classList.add('hidden'); $('eq-status').textContent = '';
    const neuf = !!t && t.id !== binVu; if (neuf && navigator.vibrate) navigator.vibrate([120, 60, 120]); binVu = t ? t.id : binVu;
    const h = t ? `<span class="eq-nom"><i class="eq-pt" style="--eq:${esc(t.coul)}"></i>🎲 Tu joues avec <b>&nbsp;${esc(av)}</b></span>` : '<span class="muted">🎲 Ton binôme sera tiré au sort au début de la session.</span>';
    if ($('eq-moi').dataset.h !== h) { $('eq-moi').innerHTML = h; $('eq-moi').dataset.h = h; }
    return true;
  }
  function renderEquipe() {
    const box = $('eq-box'), T = state && state.teams;
    box.classList.toggle('hidden', !T || !moiBoard().id); if (!T || !moiBoard().id) return;
    if (renderBinome(box)) return;
    const t = monEquipe(), jeu = state.jeu, g = EQ_JEUX[state.mode] ? state.mode : jeu && jeu.g, b = state.blind;
    const noms = x => x.m.filter(id => id !== me.id).map(id => ((state.board || []).find(p => p.id === id) || {}).pseudo).filter(Boolean).join(', ');
    const propose = !t && localStorage.getItem(EQ_VU) !== eqVuCle(), ouvert = eqOuvert || (propose && !(b && b.open));
    const poser = (id, h) => { if ($(id).dataset.h !== h) { $(id).innerHTML = h; $(id).dataset.h = h; } };
    poser('eq-moi', !t ? (ouvert ? '<h2>👥 Solo ou en équipe ?</h2>' : '<button type="button" class="btn s" data-eqo>👥 Créer ou rejoindre une équipe</button>')
      : `<span class="eq-nom"><i class="eq-pt" style="--eq:${esc(t.coul)}"></i><b>${esc(t.name)}</b></span>${g && !ouvert ? eqBascule(g) : ''}<button type="button" class="btn s" data-eqo aria-label="Changer d'équipe ou de mode">${ouvert ? '✖' : '✎'}</button>`);
    $('eq-choix').classList.toggle('hidden', !ouvert);
    $('eq-txt').textContent = t ? (noms(t) ? 'Avec ' + noms(t) + '. ' : 'Personne d\'autre dans cette équipe pour l\'instant. ') + 'Choisis pour chaque jeu, et change quand tu veux :'
      : 'Rejoins une équipe ou crée la tienne. Tu pourras changer à tout moment, et choisir solo ou équipe pour chaque jeu.';
    poser('eq-modes', t ? Object.keys(EQ_JEUX).map(k => `<div class="eq-ligne"><span class="eq-nom">${EQ_JEUX[k]}</span>${eqBascule(k)}</div>`).join('') : '');
    poser('eq-liste', T.filter(x => x !== t).map(x => `<button type="button" class="btn eq-l" data-eqid="${esc(x.id)}"><i class="eq-pt" style="--eq:${esc(x.coul)}"></i><span><b>${esc(x.name)}</b><small>${esc(noms(x)) || 'personne pour l\'instant'}</small></span><em>${t ? 'Changer' : 'Rejoindre'}</em></button>`).join(''));
    $('eq-solo').textContent = t ? '✔ Fermer' : '🙋 Je joue en solo'; $('eq-quitter').classList.toggle('hidden', !t);
    if (eqApres && b && b.open && eqApres === b.key) $('eq-status').textContent = 'Compte à partir du prochain extrait.';
    else if (/^Compte à/.test($('eq-status').textContent)) $('eq-status').textContent = '';
    const cl = T.filter(x => x.score || x.m.length).sort((x, y) => y.score - x.score);
    $('eq-board').classList.toggle('hidden', !cl.length);
    poser('eq-rang', cl.map((x, i) => `<li class="${x === t ? 'cur' : ''}"><b class="rk">${i + 1}</b><i class="eq-pt" style="--eq:${esc(x.coul)}"></i><span class="t"><b>${esc(x.name)}</b><small>${esc(x.m.map(id => ((state.board || []).find(p => p.id === id) || {}).pseudo).filter(Boolean).join(', '))}</small></span><b class="pt">${TCLP.fmtPts(x.score)}</b></li>`).join(''));
  }
  /* « Préparez-vous ! » (P37) : au lancement de chaque session, solo ou équipe en plein écran (js/prep.js). state.prep = {at, g, theme, n, mode, ok, sur} */
  const prepEcran = TCLP.prep($('prep'), m => send(m));
  function renderPrep() {
    const P = state && state.prep, b = moiBoard();
    prepEcran.maj(joined && P && b.id ? { at: P.at, g: P.g, theme: P.theme, n: P.n, mode: P.mode, moi: me.id, teams: state.teams || [], eq: b.eq || '', solo: (b.em || {})[P.g] === false, vu: localStorage.getItem(EQ_VU) === eqVuCle(),
      ok: !!(P.ok || {})[me.id], noms: id => ((state.board || []).find(p => p.id === id) || {}).pseudo, qui: [Object.keys(P.ok || {}).length, P.sur] } : null);
  }
  const eqEnvoie = m => { $('eq-status').textContent = send(m) ? '' : '⚠ Pas de connexion, réessaie dans un instant.'; };
  const eqFerme = () => { eqOuvert = false; localStorage.setItem(EQ_VU, eqVuCle()); renderEquipe(); };
  $('eq-box').onclick = e => {
    const o = e.target.closest('[data-eqo]'), l = e.target.closest('[data-eqid]'), m = e.target.closest('[data-eqm]');
    if (o) { if ($('eq-choix').classList.contains('hidden')) { eqOuvert = true; renderEquipe(); } else eqFerme(); }
    else if (l) { eqAtt = true; eqEnvoie({ t: 'equipe', id: l.dataset.eqid }); }
    else if (m) { eqEnvoie({ t: 'eqMode', game: m.dataset.eqm, v: !!m.dataset.v }); if (m.dataset.eqm === 'blind' && state.blind && state.blind.open) eqApres = state.blind.key; }
  };
  const eqCree = () => { const nom = $('eq-nom').value.trim(); if (!nom) { $('eq-status').textContent = '⚠ Donne un nom à ton équipe.'; return; } eqAtt = true; eqEnvoie({ t: 'equipe', nom }); };
  $('eq-creer').onclick = eqCree; $('eq-nom').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); eqCree(); } };
  $('eq-solo').onclick = eqFerme;
  $('eq-quitter').onclick = () => { localStorage.setItem(EQ_VU, eqVuCle()); eqAtt = true; eqEnvoie({ t: 'equipe', id: '' }); };

  /* ---------- Buzzer du blind test (P17, revu en P21) : l'animateur décide de l'ordre (heure de réception) ----------
     b.buzz = {cur, left, sec, ft, fa, art, last, cool, nob, file} : ids seulement, jamais la solution. */
  let bzFin = 0, bzMsg = null;
  function renderBuzz(b) {
    const z = b.buzz, nom = id => ((state.board || []).find(p => p.id === id) || {}).pseudo || 'Quelqu\'un';
    const reste = [!z.ft && '🎵 le titre', z.art && !z.fa && '🎤 l\'artiste'].filter(Boolean);
    const L = z.last, file = z.file || [], rang = file.indexOf(me.id);
    const peut = reste.length && rang < 0 && z.cur !== me.id && !(z.nob || []).includes(me.id) && !(z.cool || []).includes(me.id) && !(L && L.id === me.id);      // occupé : on peut prendre place dans la file
    let txt = 'Touche le buzzer dès que tu reconnais la chanson, puis réponds à voix haute en ' + (z.sec || 8) + ' s.', libre = false;
    if (z.cur === me.id && z.fini) txt = '⏱ Temps écoulé ! L\'animateur juge ta réponse…';
    else if (z.cur === me.id) txt = '🔔 Tu as la main ! Donne ta réponse à voix haute.';
    else if (L && L.id === me.id) txt = L.v === 'ok' ? '✔ Bonne réponse !' : L.v === 'part' ? '✔ Bien joué : ' + [L.t && 'titre', L.a && 'artiste'].filter(Boolean).join(' et ') + ' trouvé !' : L.v === 'temps' ? '⏱ Temps écoulé… Tu pourras rebuzzer dans quelques secondes.' : '✘ Raté… Tu pourras rebuzzer dans quelques secondes.';
    else if (rang >= 0) txt = (rang ? '⏳ Tu es ' + (rang + 1) + 'e dans la file.' : '⏳ Tu es le prochain à répondre !') + (z.cur ? ' ' + nom(z.cur) + ' répond…' : '') + ' Prépare ta réponse.';
    else if (z.cur || L) { libre = !!peut; txt = (z.cur ? '🔔 ' + nom(z.cur) + ' a la main.' : file.length ? '⏳ Au tour de ' + nom(file[0]) + '…' : '⏳ La musique va reprendre…') + (peut ? ' Buzze pour répondre après' + (file.length ? ' (tu serais ' + (file.length + 1) + 'e dans la file).' : ' si la réponse est fausse.') : ''); }
    else if (!reste.length) txt = '✔ Tout est trouvé ! Attends la révélation sur l\'écran.';
    else if ((z.nob || []).includes(me.id)) txt = '👁 Tu as vu la réponse pour juger : pas de buzz pour toi sur ce titre.';
    else if ((z.cool || []).includes(me.id)) txt = '⏳ Attends un instant avant de rebuzzer…';
    else libre = true;
    if (libre && !z.cur && !L && (z.ft || z.fa)) txt = 'Reste à trouver : ' + reste.join(' et ') + '. Buzze !';
    $('a-buzz').disabled = !libre;
    $('a-buzz').classList.toggle('on', z.cur === me.id);
    if (bzMsg && Date.now() - bzMsg.at < 4000 && z.cur !== me.id) txt = bzMsg.txt + ' ' + txt;     // refus gardé quelques secondes
    $('bz-status').textContent = txt;
    bzFin = z.cur === me.id && z.left != null ? Date.now() + z.left : 0;
    tickBuzz();
  }
  function tickBuzz() { const c = $('bz-chrono'); if (c) c.textContent = bzFin ? '⏱ ' + Math.max(0, Math.ceil((bzFin - Date.now()) / 1000)) : ''; }
  setInterval(tickBuzz, 250);
  $('a-buzz').onclick = () => {
    const b = state && state.blind; if (!b || !b.open || !b.buzz) return;
    navigator.vibrate && navigator.vibrate(40);
    $('bz-status').textContent = send({ t: 'buzz', key: b.key }) ? '🔔 Buzz envoyé…' : '⚠ Pas de connexion, réessaie dans un instant.';
  };

  /* ---------- Tableau souvenir de la soirée (29/12/2026) ----------
     L'animateur affiche la fin de soirée : state.fin (scores, meilleurs, chiffres). L'image est dessinée ici, sur ce téléphone (js/souvenir.js), puis
     gardée dans le navigateur : on la retrouve dans l'onglet Scores même quand la télé est éteinte. Jamais envoyée sur Internet. */
  const SOUV = 'tclp-souvenir';
  let souvCle = '';
  try { if (localStorage.getItem(SOUV)) $('sv-img').src = localStorage.getItem(SOUV); } catch (e) {}
  const svMontre = () => $('sv-box').classList.toggle('hidden', !$('sv-img').getAttribute('src'));
  svMontre();
  function renderSouvenir() {
    const f = state && state.fin; if (!f) return;
    const cle = JSON.stringify(f) + Object.keys(photos).length; if (cle === souvCle) return;
    souvCle = cle;
    TCLP_SOUVENIR.creer(f, r => srcOf(r.id, r.avatar), 'url').then(u => { $('sv-img').src = u; svMontre(); try { localStorage.setItem(SOUV, u); } catch (e) {} })
      .catch(e => J.log('warn', 'Tableau souvenir impossible : ' + e.message));
  }
  const svPartage = type => TCLP_SOUVENIR.depuis($('sv-img').src, type).then(TCLP_SOUVENIR.partager).then(t => { $('sv-status').textContent = t; }).catch(e => { $('sv-status').textContent = '⚠ ' + e.message; });
  $('sv-image').onclick = () => svPartage('image'); $('sv-pdf').onclick = () => svPartage('pdf');

  /* ---------- Démarrage ---------- */
  if (me && room) { wantJoin = true; selAvatar = me.avatar; $('s-join').classList.add('hidden'); $('s-game').classList.remove('hidden'); $('me-av').src = avatarSrc(me.avatar, me.photo); $('me-name').textContent = me.pseudo; connect(); }
  else showJoin();
  TCLP.keepAwake();
})();

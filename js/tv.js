/* Écran TV : affiche ce que la télécommande demande. Toute la logique de jeu est côté télécommande,
   sauf ce qui dépend du temps de lecture (arrêt automatique sur la ligne à trouver, fin d'extrait). */
(() => {
  const $ = id => document.getElementById(id);
  const hosts = new Set();          // télécommandes de l'animateur
  const players = new Map();        // id joueur -> connexion
  const roster = new Map();         // id joueur -> {id, pseudo, avatar, online}
  let pstate = null;                // dernier état envoyé par l'animateur aux joueurs
  const HOST_CMDS = new Set(['scene', 'load', 'play', 'pause', 'toggle', 'seek', 'rel', 'volume', 'continue', 'ping', 'pstate', 'toPlayers', 'toPlayer', 'forget', 'cue', 'sfx', 'over', 'sonsPerso', 'mediaStart', 'mediaChunk', 'mediaEnd', 'mediaList', 'mediaDel', 'precharge']);
  let peer = null, player = null, playerReady = false;
  let scene = { mode: 'lobby' };
  let video = null;                // {id, start, end} chargé dans le lecteur
  let pendingLoad = null;          // chargement demandé avant que le lecteur soit prêt
  let lyricsData = null;           // {timed, lines}
  let lyricsKey = '';
  let armed = false;               // arrêt automatique sur la ligne cachée
  let stoppedAt = null;            // index de la ligne où la chanson s'est arrêtée
  let blindArmed = false, limitSent = 0, blindKeyAt = 0;     // fin d'extrait annoncée une fois ; limite de révélation (P21), répétée toutes les 3 s si l'animateur était coupé
  let lastError = null;
  let checkAnim = { id: null, step: -1, timer: null };
  // horloge interne utilisée quand il n'y a pas de vidéo (paroles seules)
  const clock = { running: false, base: 0, since: 0 };
  const clockNow = () => clock.base + (clock.running ? (performance.now() - clock.since) / 1000 : 0);

  for (const eqId of ['eq', 'eq2']) for (let i = 0; i < 9; i++) { const b = document.createElement('i'); b.style.animationDelay = (i * 0.11) + 's'; $(eqId).appendChild(b); }

  /* ---------- Code de salle et connexion ---------- */
  let code = localStorage.getItem('tclp-tv-code') || TCLP.makeCode();
  localStorage.setItem('tclp-tv-code', code);
  /* Journal des problèmes : envoyé à l'animateur à sa connexion, puis au fil de l'eau */
  const J = TCLP.journal;
  J.init({ role: 'tv', room: () => code });
  const ownLogs = () => J.recent(150).filter(e => e.r === 'tv');
  J.onAdd(add => { const l = add.filter(e => e.r === 'tv'); if (l.length && hosts.size) broadcast({ t: 'log', list: l }); });

  /* Bouton 🐞 : le journal de la TV part à l'animateur, qui le dépose sur GitHub (tout de suite, ou dès qu'il se connecte) */
  const RAP = 'tclp-tv-rapport';
  const rapAttend = () => localStorage.getItem(RAP) === '1';
  const rapLabel = t => {
    $('tv-rapport').textContent = t;
    clearTimeout(rapLabel.timer); rapLabel.timer = setTimeout(() => { $('tv-rapport').textContent = '🐞'; }, 8000);
  };
  $('tv-rapport').addEventListener('click', () => {
    J.log('info', '⚑ Problème signalé depuis la TV');
    localStorage.setItem(RAP, '1');
    if (hosts.size) broadcast({ t: 'log', list: ownLogs(), envoyer: true });
    rapLabel(hosts.size ? '📮 Envoyé à l\'animateur…' : 'Noté : partira à la connexion de l\'animateur');
  });

  function remoteUrl() {
    const u = new URL('remote.html', location.href);
    u.search = '?room=' + code;
    return u.href;
  }

  function playerUrl() {
    const u = new URL('player.html', location.href);
    u.search = '?room=' + code;
    return u.href;
  }

  function showCode() {
    $('code').textContent = code;
    $('corner-code').textContent = 'Salle ' + code;
    const url = remoteUrl();
    $('remote-url').textContent = location.protocol.startsWith('http') ? url : '⚠ Page ouverte en fichier local : hébergez le dossier sur un site web (voir LISEZMOI).';
    const mk = u => { const q = qrcode(0, 'M'); q.addData(u); q.make(); return q.createImgTag(8, 0); };
    const purl = playerUrl();
    $('qr').innerHTML = mk(purl); $('qr2').innerHTML = mk(url); $('qr3').innerHTML = mk(purl);
  }

  /* Le service de connexion (signalisation) peut tomber sans que les liaisons déjà établies ne souffrent : on ne détruit
     jamais le Peer pour une simple erreur réseau, on le reconnecte avec le même identifiant (les joueurs gardent leur code). */
  let idTries = 0;
  function startPeer() {
    if (peer) { const old = peer; peer = null; old._old = true; try { old.destroy(); } catch (e) {} }
    $('conn-state').textContent = 'Connexion au service…';
    const p = peer = new Peer(TCLP.PREFIX + code, TCLP.peerOptions());
    p.on('open', () => { if (p !== peer) return; idTries = 0; updateConnState(); J.log('peer', 'Service de connexion joint, salle ' + code); });
    p.on('connection', c => {
      c._seen = Date.now();
      const who = 'appareil ' + String(c.peer || '').slice(0, 6);
      J.watchConn(c, who);
      setTimeout(() => { if (!c.open && !c._old && !c._closed && c.peerConnection && p === peer) J.log('conn', 'Demande de ' + who + ' reçue, liaison pas ouverte après 10 s (' + J.connState(c) + ')'); }, 10000);
      c.on('data', m => { c._seen = Date.now(); onConnData(c, m); });
      c.on('close', () => { c._closed = true; dropConn(c); });
      c.on('error', () => dropConn(c));
    });
    p.on('disconnected', () => { if (p !== peer) return; J.log('peer', 'Service de connexion (signalisation) perdu'); $('conn-state').textContent = 'Service de connexion perdu, reconnexion…'; setTimeout(keepPeer, 1500); });
    p.on('close', () => { if (p === peer) setTimeout(startPeer, 1500); });
    p.on('error', e => {
      if (p !== peer) return;
      console.warn('peer error', e.type, e);
      J.log('peer', 'Erreur PeerJS ' + e.type + (e.message ? ' : ' + e.message : ''));
      if (e.type === 'unavailable-id') {
        // l'ancien enregistrement du même code n'est pas encore libéré par le serveur : on réessaie avec le MÊME code
        // (les joueurs l'ont scanné) ; nouveau code seulement après ~30 s (autre onglet TV réellement ouvert).
        if (++idTries > 8) { idTries = 0; code = TCLP.makeCode(); localStorage.setItem('tclp-tv-code', code); showCode(); }
        $('conn-state').textContent = 'Code de salle déjà utilisé, nouvel essai…';
        setTimeout(startPeer, 4000);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        $('conn-state').textContent = 'Service de connexion injoignable, nouvel essai…';
        setTimeout(keepPeer, 3000);
      }
    });
  }
  /* Relais de la TV (iPhone en 5G, 25/12 : « en face aucune adresse ») : un joueur hors du Wi-Fi de la TV ne passe que si
     la TV annonce une adresse joignable de l'extérieur, au mieux un relais TURN. On teste donc le relais personnel de la TV
     au démarrage et à chaque relais reçu ; le résultat va au journal et à l'animateur (Réglages › Relais). */
  let relay = { done: false, own: 0, n: 0 };
  async function checkRelay() {
    const own = TCLP.ownTurn().filter(x => [].concat(x.urls || []).some(u => /^turns?:/.test(u)));
    let n = 0;
    if (own.length) { try { n = await TCLP.turn.test(TCLP.compactIce(own)); } catch (e) { n = 0; } }
    relay = { done: true, own: own.length, n };
    J.log('ice', !own.length ? 'Relais de la TV : aucun relais personnel ; les joueurs en 4G/5G ou sur un autre réseau risquent de ne pas pouvoir se connecter (⚙️ Réglages › Relais sur l\'animateur)'
      : n ? 'Relais de la TV : OK (' + n + ' adresse' + (n > 1 ? 's' : '') + ' relais)' : 'Relais de la TV : injoignable depuis la TV (lien ou identifiants ? quota Metered ?)');
    broadcast(Object.assign({ t: 'tvRelay' }, relay));
  }
  setTimeout(checkRelay, 3000);

  function keepPeer() {                   // reconnecte le service sans toucher aux liaisons existantes
    if (!peer) return startPeer();
    if (peer.destroyed) return startPeer();
    if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} }
  }

  function updateConnState() {
    const n = hosts.size;
    $('conn-state').textContent = n ? `🎛 Animateur connecté` : 'En attente de l\'animateur… (QR code de droite)';
  }

  function safeSend(c, m) { try { c && c.open && c.send(m); } catch (e) {} }
  function broadcast(msg) { for (const c of hosts) safeSend(c, msg); }   // vers l'animateur uniquement
  const rosterList = () => [...roster.values()];
  const photoMap = () => Object.fromEntries(rosterList().filter(p => p.avatar === 'photo' && p.photo).map(p => [p.id, p.photo]));
  const srcOf = (avatar, id) => avatarSrc(avatar, (roster.get(id) || {}).photo);
  const broadcastRoster = () => broadcast({ t: 'roster', list: rosterList() });

  function onConnData(c, m) {
    if (!m || !m.t) return;
    if (m.t === 'ping' && c._role) { safeSend(c, { t: 'pong' }); return; }       // battement de cœur
    if (m.t === 'turn' && c._role === 'host') {                                   // relais personnel envoyé par l'animateur (Réglages › Relais)
      const before = localStorage.getItem('tclp-turn') || '';
      try { if (Array.isArray(m.list) && m.list.length) localStorage.setItem('tclp-turn', JSON.stringify(m.list.slice(0, 10))); else localStorage.removeItem('tclp-turn'); } catch (e) {}
      if (peer && peer.options && peer.options.config) peer.options.config.iceServers = TCLP.iceServers();   // pour les prochaines liaisons
      if ((localStorage.getItem('tclp-turn') || '') !== before || !relay.done) checkRelay(); else safeSend(c, Object.assign({ t: 'tvRelay' }, relay));
      J.log('info', 'Relais personnel ' + (Array.isArray(m.list) && m.list.length ? 'reçu de l\'animateur' : 'retiré'));
      return;
    }
    if (m.t === 'rapportAck' && c._role === 'host') {
      if (m.ok) localStorage.removeItem(RAP);
      rapLabel(m.ok ? '✓ Journal envoyé sur GitHub' : '⚠ Envoi sur GitHub impossible (voir le téléphone)');
      return;
    }
    if (m.t === 'log' && c._role === 'host') return;                              // l'animateur n'envoie pas son journal à la TV
    if (m.t === 'hi') {
      c._role = m.role === 'player' ? 'player' : 'host';
      if (c._role === 'host') { J.log('conn', 'Animateur connecté'); hosts.add(c); updateConnState(); safeSend(c, { t: 'log', list: ownLogs(), envoyer: rapAttend() }); safeSend(c, { t: 'hello', status: status() }); if (tvFiles().length) safeSend(c, { t: 'mediaLocal', list: tvFiles() }); safeSend(c, { t: 'roster', list: rosterList() }); if (relay.done) safeSend(c, Object.assign({ t: 'tvRelay' }, relay)); }
      return;
    }
    if (!c._role) {                       // ancienne télécommande sans « hi »
      if (HOST_CMDS.has(m.t)) { c._role = 'host'; hosts.add(c); updateConnState(); safeSend(c, { t: 'roster', list: rosterList() }); }
      else if (m.t === 'join') c._role = 'player';
      else return;
    }
    if (c._role === 'host') { m._c = c; onMsg(m); return; }
    onPlayerMsg(c, m);
  }

  function dropConn(c) {
    if (hosts.delete(c)) { updateConnState(); J.log('conn', 'Animateur déconnecté'); }
    if (c._pid && players.get(c._pid) === c) {
      players.delete(c._pid);
      J.log('conn', 'Joueur déconnecté : ' + ((roster.get(c._pid) || {}).pseudo || '?'));
      const r = roster.get(c._pid); if (r) r.online = false;
      renderRoster(); broadcastRoster();
    }
  }

  function onPlayerMsg(c, m) {
    if (m.t === 'join') {
      const id = String(m.id || ''), pseudo = String(m.pseudo || '').trim().replace(/\s+/g, ' ').slice(0, 16);
      if (!/^[a-z0-9]{4,20}$/.test(id) || !pseudo) { safeSend(c, { t: 'joinNack', reason: 'Pseudo invalide.' }); return; }
      const clash = rosterList().find(p => p.id !== id && p.pseudo.toLowerCase() === pseudo.toLowerCase());
      if (clash) { safeSend(c, { t: 'joinNack', reason: 'Ce pseudo est déjà pris, choisis-en un autre.' }); return; }
      let avatar = m.avatar === 'photo' ? 'photo' : avatarId(m.avatar), photo = '';
      if (avatar === 'photo') {                 // photo prise ou choisie par le joueur (JPEG réduit côté téléphone)
        photo = String(m.photo || '');
        if (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(photo) || photo.length > 60000) { avatar = 'patate'; photo = ''; }
      }
      const old = players.get(id);
      c._pid = id; players.set(id, c);
      // L'ancienne liaison du même joueur est fermée. On le lui dit d'abord : si c'est un 2e onglet ou un 2e appareil
      // encore ouvert, il s'arrête au lieu de se reconnecter et d'éjecter l'autre à son tour (boucle vue le 25/12).
      c._tab = String(m.tab || '');
      if (old && old !== c) {
        old._old = true;
        if (old._tab && c._tab && old._tab !== c._tab) safeSend(old, { t: 'replaced' });   // pas pour une reconnexion du même onglet
        setTimeout(() => { try { old.close(); } catch (e) {} }, 300);
      }
      roster.set(id, { id, pseudo, avatar, photo, online: true });
      J.log('conn', (old ? 'Joueur reconnecté : ' : 'Joueur connecté : ') + pseudo);
      safeSend(c, { t: 'joined', id, pseudo, avatar });
      safeSend(c, { t: 'photos', map: photoMap() });                                  // photos des autres joueurs
      if (photo) for (const [pid, pc] of players) if (pid !== id) safeSend(pc, { t: 'photos', map: { [id]: photo } });
      if (pstate) safeSend(c, { t: 'pstate', state: pstate });
      renderRoster(); broadcastRoster();
      return;
    }
    if (!c._pid) return;                  // il faut avoir rejoint avant d'envoyer quoi que ce soit
    if (m.t === 'answer' || m.t === 'saisie' || m.t === 'suggest' || m.t === 'suggestCat' || m.t === 'cat' || m.t === 'voice' || m.t === 'quiz' || m.t === 'joker' || m.t === 'kvote' || m.t === 'log' || m.t === 'lwords' || m.t === 'react' || m.t === 'buzz' || m.t === 'mise' || m.t === 'choix' || m.t === 'mesProps' || m.t === 'suggestDel' || m.t === 'equipe' || m.t === 'eqMode' || m.t === 'prep') broadcast({ t: 'player', pid: c._pid, msg: m });
  }

  function renderRoster() {
    const on = rosterList().filter(p => p.online);
    $('roster').classList.toggle('many', on.length > 10);
    $('lobby').classList.toggle('crowd', on.length > 10);
    $('roster').innerHTML = on.length
      ? `<div class="hint">${on.length} joueur${on.length > 1 ? 's' : ''} connecté${on.length > 1 ? 's' : ''}</div><div class="plist">` +
        on.map(p => `<div class="pl"><img src="${srcOf(p.avatar, p.id)}" alt=""><span>${TCLP.esc(p.pseudo)}</span></div>`).join('') + '</div>'
      : '<div class="hint">Les joueurs scannent le QR code de gauche avec leur téléphone</div>';
  }

  /* ---------- Lecteur YouTube ----------
     Deux lecteurs (P23) : « player », celui qu'on voit et qu'on entend, dans le cadre #<cadre> ; et « prep », créé seulement au premier
     préchargement, caché et muet, qui prépare la chanson suivante. Quand elle est lancée, les deux échangent leur rôle. */
  let cadre = 'ec1', charge = null;  // charge : {id, start} réellement dans le lecteur visible
  let prep = null;                   // {p, ready, cadre, id, start, etat: '' | 'charge' | 'pret' | 'ko', at}
  let retenir = null;                // lecteur à mettre en pause dès qu'il démarre (préchargement)
  let prepCoupe = false;             // préchargement abandonné jusqu'au rechargement de la page (gêne la chanson en cours)
  let volume = 100;
  function creerLecteur(id, pret) {
    return TCLP.loadYouTube().then(YT => {
      const p = new YT.Player(id, {
        width: '100%', height: '100%',
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0, modestbranding: 1 },
        events: {
          onReady: () => pret(p),
          onStateChange: e => {
            if (e && e.data === 1 && retenir === p) {           // assez chargé pour jouer : on revient au début et on attend
              retenir = null; p.pauseVideo();
              const start = prep && prep.p === p ? prep.start : (video && video.start) || 0;
              p.seekTo(start, true);
              if (prep && prep.p === p) prep.etat = 'pret';
            }
            if (p === player) sendStatus();
          },
          onError: e => {
            if (p !== player) {                                  // chanson suivante impossible à préparer : elle sera chargée normalement
              if (prep && prep.p === p) { prep.etat = 'ko'; if (retenir === p) retenir = null; }
              return;
            }
            charge = null;
            lastError = { code: e.data, msg: TCLP.YT_ERRORS[e.data] || 'erreur ' + e.data, videoId: video && video.id };
            toast('Vidéo impossible à lire : ' + lastError.msg);
            J.log('video', 'YouTube : ' + lastError.msg + ' (code ' + e.data + ')', lastError.videoId);
            broadcast({ t: 'error', error: lastError });
          }
        }
      });
      return p;
    });
  }
  function initPlayer() {
    creerLecteur('yt', p => {
      player = p; playerReady = true;
      if (pendingLoad) { const v = pendingLoad; pendingLoad = null; load(v); }
    });
  }

  /* Préchargement (P23) : {t:'precharge', video:{id, start}} ou video null. La vidéo est lancée sans le son puis mise en pause au
     début dès qu'elle démarre : c'est le seul moyen de la faire vraiment charger (cueVideoById ne charge que la vignette). */
  function precharger(v) {
    if (prepCoupe) return;
    if (!v || !v.id) { videPrep(); return; }
    if (!playerReady || (prep && prep.id === v.id)) return;
    if (!prep) {
      prep = { p: null, ready: false, cadre: 'ec2', id: v.id, start: v.start || 0, etat: '', at: 0 };
      creerLecteur('yt2', p => { prep.p = p; prep.ready = true; lancerPrep(); });
      return;
    }
    prep.id = v.id; prep.start = v.start || 0; prep.etat = '';
    lancerPrep();
  }
  function lancerPrep() {
    if (!prep.ready || !prep.id) return;
    prep.etat = 'charge'; prep.at = performance.now(); retenir = prep.p;
    muet(prep.p, true);
    prep.p.loadVideoById({ videoId: prep.id, startSeconds: prep.start });
  }
  function videPrep() {
    if (!prep) return;
    if (retenir === prep.p) retenir = null;
    prep.id = null; prep.etat = '';
    if (prep.ready) { try { prep.p.stopVideo(); } catch (e) {} }
  }
  function couperPrep(pourquoi) { prepCoupe = true; videPrep(); J.log('info', 'Préchargement de la chanson suivante arrêté : ' + pourquoi); }
  const muet = (p, oui) => { try { oui ? p.mute && p.mute() : p.unMute(); } catch (e) {} };
  // La chanson demandée est celle qui a été préparée : les deux lecteurs échangent leur rôle
  function prendrePrep(v) {
    if (!prep || !prep.ready || prep.id !== v.id || !(prep.etat === 'charge' || prep.etat === 'pret')) return false;
    const ancien = { p: player, ready: true, cadre, id: null, start: 0, etat: '', at: 0 }, pret = prep.etat === 'pret';
    const memeDebut = Math.abs(prep.start - (v.start || 0)) < 0.5;
    player = prep.p; cadre = prep.cadre; prep = ancien;
    try { ancien.p.stopVideo(); } catch (e) {}
    $(ancien.cadre).classList.add('prep'); $(cadre).classList.remove('prep', 'hidden');
    if (player.setVolume) player.setVolume(volume);
    if (!memeDebut) player.seekTo(v.start || 0, true);
    if (v.autoplay) retenir = null;
    else if (pret && !memeDebut) player.pauseVideo();
    return true;
  }
  // La chanson en cours passe avant tout : si elle se met à charger pendant un préchargement, on n'insiste pas
  let gene = 0;
  function surveillerPrep() {
    const actif = prep && prep.etat && prep.etat !== 'ko' && performance.now() - prep.at < 15000;
    if (!actif || mesure || saut || !isBuffering()) { gene = 0; return; }
    if (!gene) gene = performance.now();
    else if (performance.now() - gene > 700) { gene = 0; couperPrep('la chanson en cours a été gênée'); }
  }

  /* ---------- Fichiers audio/vidéo importés (reçus du téléphone, gardés dans IndexedDB) ---------- */
  const mv = $('mv');
  let mediaUrl = '';
  const incoming = new Map();                       // id -> {name, mime, size, parts[], got}
  const isMedia = () => !!(video && video.media);
  mv.addEventListener('play', () => sendStatus()); mv.addEventListener('pause', () => sendStatus());
  mv.addEventListener('ended', () => sendStatus());
  mv.addEventListener('error', () => {
    lastError = { code: 'media', msg: 'fichier illisible par ce navigateur', videoId: video && video.media };
    toast('Fichier impossible à lire'); J.log('video', 'Fichier audio/vidéo illisible' + (mv.error ? ' (code ' + mv.error.code + ')' : '')); broadcast({ t: 'error', error: lastError });
  });

  async function loadMedia(v) {
    video = v;
    try { player && playerReady && player.stopVideo(); } catch (e) {}
    charge = null; $(cadre).classList.add('hidden');
    let blob = null;
    try { blob = await TCLP.media.get(v.media); } catch (e) {}
    if (video !== v) return;                        // un autre chargement est arrivé entre-temps
    if (!blob) { video = null; toast('Fichier absent de la TV : renvoi demandé…'); broadcast({ t: 'mediaMissing', id: v.media }); return; }
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    mediaUrl = URL.createObjectURL(blob);
    const isVid = v.kind === 'video' || /^video\//.test(blob.type);
    mv.classList.toggle('hidden', !isVid); $('audioart').classList.toggle('hidden', isVid);
    mv.src = mediaUrl;
    mv.onloadedmetadata = () => { mv.currentTime = v.start || 0; sendStatus(); };
    if (v.autoplay) { try { await mv.play(); } catch (e) { toast('Lecture bloquée : appuyez sur OK sur la TV'); } }
    sendStatus();
  }
  function stopMedia() {
    if (!mv.getAttribute('src') && !mediaUrl) return;
    mv.pause(); mv.removeAttribute('src'); mv.load();
    if (mediaUrl) { URL.revokeObjectURL(mediaUrl); mediaUrl = ''; }
    mv.classList.add('hidden'); $('audioart').classList.add('hidden');
  }

  async function onMediaMsg(c, m) {
    if (m.t === 'mediaList') {
      let ids = []; try { ids = await TCLP.media.keys(); } catch (e) {}
      safeSend(c, { t: 'mediaHave', ids }); return;
    }
    if (m.t === 'mediaDel') { try { await TCLP.media.del(String(m.id)); } catch (e) {} return; }
    const id = String(m.id || '');
    if (!/^[a-z0-9]{4,24}$/i.test(id)) return;
    if (m.t === 'mediaStart') {
      if (!(m.size > 0) || m.size > TCLP.media.MAX) { safeSend(c, { t: 'mediaErr', id, msg: 'fichier trop gros (max 300 Mo)' }); return; }
      incoming.set(id, { name: String(m.name || ''), mime: String(m.mime || ''), size: m.size, parts: [], got: 0 });
      toast('📥 Réception de « ' + String(m.name || '').slice(0, 40) + ' »…');
    } else if (m.t === 'mediaChunk') {
      const f = incoming.get(id); if (!f || !m.buf) return;
      f.parts.push(m.buf); f.got += m.buf.byteLength || 0;
      if (f.parts.length % 40 === 0) safeSend(c, { t: 'mediaProg', id, got: f.got });
    } else if (m.t === 'mediaEnd') {
      const f = incoming.get(id); incoming.delete(id); if (!f) return;
      if (f.got !== f.size) { safeSend(c, { t: 'mediaErr', id, msg: 'réception incomplète' }); return; }
      try {
        await TCLP.media.put(id, new Blob(f.parts, { type: f.mime || 'application/octet-stream' }));
        safeSend(c, { t: 'mediaDone', id }); toast('✅ « ' + f.name.slice(0, 40) + ' » reçu');
      } catch (e) { safeSend(c, { t: 'mediaErr', id, msg: 'stockage impossible sur la TV (espace plein ?)' }); }
    }
  }

  /* Fichiers ajoutés directement sur la TV (PC / Chromebook) : gardés ici, annoncés à l'animateur */
  const tvFiles = () => { try { return JSON.parse(localStorage.getItem('tclp-tv-files') || '[]'); } catch (e) { return []; } };
  $('addfile').onkeydown = e => { if (e.key === 'Enter') $('tv-file').click(); };
  $('tv-file').onchange = async e => {
    const list = tvFiles();
    for (const f of e.target.files) {
      if (f.size > TCLP.media.MAX) { toast('« ' + f.name + ' » dépasse 300 Mo'); continue; }
      const id = TCLP.uid();
      try { await TCLP.media.put(id, f); } catch (err) { toast('Stockage impossible : ' + f.name); continue; }
      list.push({ id, name: f.name, kind: TCLP.media.kindOf(f), size: f.size, mime: f.type });
      toast('✅ « ' + f.name.slice(0, 40) + ' » ajouté sur la TV');
    }
    localStorage.setItem('tclp-tv-files', JSON.stringify(list)); e.target.value = '';
    broadcast({ t: 'mediaLocal', list });
  };

  /* Jingle de lancement de session : v.jingle = premier morceau d'une session. La TV joue sons/jingle.mp3, prépare la vidéo
     sans la lancer, puis la démarre après JINGLE_MS (sauf si un autre chargement ou une pause arrive entre-temps). */
  const JINGLE_MS = 3200;
  let jingleTimer = null;
  let jingleHide = null;
  /* j : {title, sub} (ou true), ou annonce de session {game, theme, n, title, sub} (« Démarrer la session ») :
     le jeu arrive avec les toms, le thème éclate sur le grand accord, puis le nombre de chansons.
     Animation CSS (css/appli.css, #jingle), aux couleurs du jeu, retirée après JINGLE_MS. */
  function showJingle(j) {
    const el = $('jingle'); if (!el) return;
    const o = j && typeof j === 'object' ? j : {};
    const cut = x => TCLP.esc(String(x).slice(0, 60));
    const sparks = Array.from({ length: 14 }, (_, i) => `<i class="spark" style="--a:${Math.round(i * 360 / 14)}deg"></i>`).join('');
    const fx = '<i class="bar"></i><i class="bar"></i><i class="bar"></i><i class="ring"></i><i class="ring r2"></i>' + sparks;
    const game = o.game && ZONES[o.game] && o.game !== 'scores' ? o.game : '';
    if (game) el.dataset.zone = game; else delete el.dataset.zone;
    el.classList.toggle('annonce', !!game);
    el.innerHTML = fx + (game
      ? '<div class="jg-logo">Tu connais les paroles ?</div>'
        + `<div class="jg-game">${cut(ZONES[game])}</div>`
        + `<div class="jg-theme-lbl">${o.theme ? 'Thème' : 'Session'}</div>`
        + `<div class="jg-title">${cut(o.theme || 'Toutes les chansons')}</div>`
        + '<div class="jg-sub">Préparez-vous !</div>'
      : '<div class="jg-logo">🎤 Tu connais les paroles ?</div>'
        + `<div class="jg-title">${cut(o.title || 'C\'est parti !')}</div>`
        + (o.sub ? `<div class="jg-sub">${cut(o.sub)}</div>` : ''));
    el.classList.add('hidden'); void el.offsetWidth; el.classList.remove('hidden');
    clearTimeout(jingleHide); jingleHide = setTimeout(hideJingle, JINGLE_MS);
  }
  function playJingleSound() {      // attend la fin du chargement des sons (sinon le 1er jingle après l'ouverture de la TV serait muet)
    const c = audioCtx(); if (!c) { J.log('sound', 'Jingle : son impossible (pas de contexte audio)'); return; }
    TCLP.sons.preload(c).then(() => {
      if (!TCLP.sons.loaded('jingle')) J.log('sound', 'Jingle : sons/jingle.mp3 non chargé, synthèse de secours');
      TCLP.sons.play('jingle', c);
    });
  }
  function hideJingle() { clearTimeout(jingleHide); const el = $('jingle'); if (el) { el.classList.add('hidden'); el.innerHTML = ''; } }
  function load(v, at) {
    // v : {id, start, end, autoplay, jingle?} (YouTube), {media, kind, start, autoplay, jingle?} (fichier importé) ou null (horloge interne)
    clearTimeout(jingleTimer); jingleTimer = null;
    if (v && v.jingle && v.autoplay) {
      playJingleSound();
      const w = Object.assign({}, v, { autoplay: false }); delete w.jingle;
      load(w);
      showJingle(v.jingle);
      jingleTimer = setTimeout(() => { jingleTimer = null; if (video === w || (!video && !w.id && !w.media)) { suivre('Lancement après le jingle', w.start || 0); play(); } }, JINGLE_MS);
      return;
    }
    const enErreur = !!lastError;
    lastError = null; mesure = null; cacherSaut();
    const mes = m => { if (v.autoplay) suivre('Lancement', v.start || 0, m, at); };
    if (v && v.media) { mes('fichier'); loadMedia(v); return; }
    stopMedia(); $(cadre).classList.remove('hidden');
    if (!v || !v.id) {
      video = null; charge = null;
      if (playerReady) { try { player.stopVideo(); } catch (e) {} }
      clock.base = v && v.start ? v.start : 0; clock.running = false;
      if (v && v.autoplay) play();
      return;
    }
    if (!playerReady) { pendingLoad = v; video = v; return; }
    video = v;
    const start = v.start || 0, dedans = charge && charge.id === v.id && !enErreur && !v.end ? charge : null;
    charge = { id: v.id, start };
    // 1. Déjà dans le lecteur (TCLP : préparée puis « Lancer », ou même chanson relancée) : on se replace, sans tout recharger
    const etat = dedans && player.getPlayerState ? player.getPlayerState() : -1;
    if (dedans && (etat === 5 ? dedans.start === start : etat >= 0)) {
      mes('déjà chargée');
      if (etat !== 5 && Math.abs(now() - start) > 0.3) player.seekTo(start, true);
      if (v.autoplay) play(); else if (etat !== 5) player.pauseVideo();
      return;
    }
    // 2. Préparée dans le lecteur caché : on échange les lecteurs
    if (!v.end && prendrePrep(v)) { mes('préchargée'); if (v.autoplay) play(); return; }
    // 3. Chargement complet
    const opts = { videoId: v.id, startSeconds: start };
    if (v.end) opts.endSeconds = v.end;
    if (retenir === player) retenir = null;
    mes('chargement complet');
    if (v.autoplay) player.loadVideoById(opts); else player.cueVideoById(opts);
    muet(player, false);
  }

  /* Mesure (P23) : temps entre l'ordre reçu par la TV et la musique qui avance vraiment, noté dans le journal pour comparer.
     La position lue sur YouTube est rafraîchie environ 5 fois par seconde : précision ≈ 0,2 s. */
  let mesure = null;                 // {quoi, cible, methode, t0, at, ref}
  function suivre(quoi, cible, methode, at, t0) { mesure = { quoi, cible, methode, at, t0: t0 || performance.now(), ref: null }; }
  const sec = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
  function tickMesure() {
    const m = mesure; if (!m) return;
    const ms = performance.now() - m.t0, t = now();
    if (isPlaying() && ((t > m.cible - 1 && t < m.cible + ms / 1000 + 1.5) || ms > 5000)) {
      if (m.ref == null) m.ref = t;
      else if (t > m.ref + 0.05) {
        mesure = null; finAttente();
        J.log('info', m.quoi + ' : musique repartie en ' + sec(ms), m.methode);
        broadcast({ t: 'reprise', at: m.at, ms: Math.round(ms) });
        return;
      }
    }
    if (ms > 4000 && m.methode === 'préchargée' && !isPlaying() && !isBuffering()) {       // l'échange n'a pas marché : chargement normal, et on n'y revient plus
      couperPrep('la chanson préparée n\'a pas démarré');
      m.methode = 'préchargement raté, chargement complet';
      player.loadVideoById({ videoId: charge.id, startSeconds: charge.start }); muet(player, false);
      return;
    }
    if (ms > 700 && $('saut').classList.contains('hidden')) montrerSaut('⏳ Chargement…', true);
    if (ms > 20000) { mesure = null; finAttente(); J.log('video', m.quoi + ' : la musique n\'est pas repartie après 20 s', m.methode); }
  }
  let sautTimer = null, attente = false;       // attente : « ⏳ » affiché, à retirer dès que la musique repart
  function montrerSaut(txt, reste) {
    attente = !!reste; $('saut').textContent = txt; show('saut');
    clearTimeout(sautTimer); if (!reste) sautTimer = setTimeout(cacherSaut, 1200);
  }
  function finAttente() { if (attente) cacherSaut(); }
  function cacherSaut() { attente = false; clearTimeout(sautTimer); if ($('saut')) hide('saut'); }

  function play() {
    hideJingle();
    if (video && !isMedia() && playerReady) { if (retenir === player) retenir = null; muet(player, false); }
    if (isMedia()) { mv.play().catch(() => {}); }
    else if (video) { playerReady && player.playVideo(); }
    else if (!clock.running) { clock.since = performance.now(); clock.running = true; }
  }
  function pause() {
    clearTimeout(jingleTimer); jingleTimer = null; hideJingle();
    if (mesure) { mesure = null; finAttente(); }
    if (isMedia()) { mv.pause(); }
    else if (video) { playerReady && player.pauseVideo(); }
    else if (clock.running) { clock.base = clockNow(); clock.running = false; }
  }
  let lastSeek = { at: -1e9, s: 0 };
  function seek(s, info) {          // info : {quoi, at, t0} pour un saut ⏪ / ⏩
    s = Math.max(0, s);
    // on note AVANT de sauter si la lecture doit continuer (en mémoire tampon, YouTube ne se dit pas « en lecture »)
    const resume = isPlaying() || isBuffering() || endedByUs(s);
    lastSeek = { at: performance.now(), s };
    if (isMedia()) { mv.currentTime = s; }
    else if (video) { playerReady && player.seekTo(s, true); }
    else { clock.base = s; clock.since = performance.now(); }
    rearm(s);
    if (resume) { play(); suivre(info ? info.quoi : 'Saut dans la chanson', s, null, info && info.at, info && info.t0); }
  }
  /* ⏪ / ⏩ : les appuis rapprochés (moins de SAUT_MS entre deux) ne font qu'un seul saut, car chaque saut oblige YouTube à recharger.
     Le total s'affiche tout de suite. La position lue est en retard juste après un saut : on part alors de lastSeek. Une avance
     ne saute jamais par-dessus la ligne à trouver : on arrive quelques secondes avant, l'arrêt se fait normalement. */
  const SAUT_MS = 300;
  let saut = null;                   // saut en attente : {de, s, d, n, t0, at, timer}
  function seekRel(d, at) {
    const t = saut ? saut.s : mesure || performance.now() - lastSeek.at < 1000 ? lastSeekOuCible() : now();
    let s = Math.max(0, t + d);
    const tStop = stopTime();
    if (d > 0 && armed && tStop != null && s > tStop - 3) s = Math.max(t, tStop - 3);
    if (!saut) saut = { de: t, d: 0, n: 0, t0: performance.now(), at };
    saut.s = s; saut.d += d; saut.n++;
    montrerSaut(libelleSaut(saut.d));
    clearTimeout(saut.timer); saut.timer = setTimeout(faireSaut, SAUT_MS);
  }
  const lastSeekOuCible = () => mesure ? mesure.cible : lastSeek.s;
  const libelleSaut = d => (d < 0 ? '⏪ −' : '⏩ +') + Math.abs(d) + ' s';
  function faireSaut() {
    const x = saut; if (!x) return;
    annulerSaut();
    if (Math.abs(x.s - x.de) < 0.5) return;                        // ⏩ puis ⏪, ou ligne à trouver toute proche : on n'a pas bougé
    seek(x.s, { quoi: libelleSaut(x.d) + (x.n > 1 ? ' (' + x.n + ' appuis)' : ''), at: x.at, t0: x.t0 });
  }
  function annulerSaut() { if (saut) clearTimeout(saut.timer); saut = null; }
  const isBuffering = () => !isMedia() && !!video && !!(playerReady && player.getPlayerState && player.getPlayerState() === 3);
  function stopTime() {           // moment de l'arrêt automatique TCLP, ou null s'il n'y en a pas
    const ly = scene.lyrics;
    if (scene.mode !== 'lyrics' || !ly || ly.hideIndex == null || !lyricsData || !lyricsData.timed || ly.continued) return null;
    return lyricsData.lines[ly.hideIndex].t + (ly.offset || 0);
  }
  const blindEndTime = () => { const b = scene.mode === 'blind' && scene.blind; return b && !b.revealed && b.duration ? (b.start || 0) + b.duration : null; };
  // lecture arrêtée par l'appli (ligne à trouver, fin d'extrait) et on revient avant cet arrêt : elle doit repartir
  function endedByUs(s) {
    const tStop = stopTime();
    return stoppedAt != null && tStop != null && s < tStop - 0.2;     // P21 : la fin d'extrait n'arrête plus la musique
  }
  function now() {
    if (isMedia()) return mv.currentTime || 0;
    if (video) return playerReady && player.getCurrentTime ? (player.getCurrentTime() || 0) : 0;
    return clockNow();
  }
  function isPlaying() {
    if (isMedia()) return !mv.paused && !mv.ended;
    if (video) return playerReady && player.getPlayerState && player.getPlayerState() === 1;
    return clock.running;
  }

  /* ---------- Messages de la télécommande ---------- */
  function onMsg(m) {
    if (!m || !m.t) return;
    if (m.t === 'load' || m.t === 'seek') annulerSaut();                                            // remplacé par le nouvel ordre
    else if (m.t === 'play' || m.t === 'pause' || m.t === 'toggle' || m.t === 'continue') faireSaut();   // dans l'ordre des appuis
    switch (m.t) {
      case 'scene': setScene(m.scene); break;
      case 'load': hideJingle(); load(m.video, m.at); updateStill(); break;
      case 'precharge': precharger(m.video); break;
      case 'cue': playCue(m.kind); break;
      // jingle:false = son seul, sans animation (scores de fin de session, P24)
      case 'sfx': if (m.kind === 'jingle') { playJingleSound(); if (m.jingle === false) hideJingle(); else showJingle(m.jingle || true); } else playSfx(m); break;
      case 'over': showOver(m.over); break;
      case 'sonsPerso': TCLP.sons.setPerso(m.map); break;                          // voix enregistrées par LiLoo (P35)
      case 'play': play(); break;
      case 'pause': pause(); break;
      case 'toggle': isPlaying() ? pause() : play(); break;
      case 'seek': seek(m.s); break;
      case 'rel': seekRel(m.d, m.at); break;
      case 'volume': mv.volume = Math.min(1, Math.max(0, m.v / 100)); volume = m.v; if (playerReady) player.setVolume(m.v); break;
      case 'continue': armed = false; hide('stopflash'); play(); break;
      case 'ping': break;
      case 'mediaStart': case 'mediaChunk': case 'mediaEnd': case 'mediaList': case 'mediaDel': return void onMediaMsg(m._c, m);
      case 'pstate': pstate = m.state; for (const c of players.values()) safeSend(c, { t: 'pstate', state: pstate }); break;
      case 'toPlayers': for (const c of players.values()) safeSend(c, m.msg); break;
      case 'toPlayer': safeSend(players.get(m.pid), m.msg); break;
      case 'forget': {
        const pc = players.get(m.pid); roster.delete(m.pid);
        if (pc) { safeSend(pc, { t: 'kicked' }); players.delete(m.pid); setTimeout(() => { try { pc.close(); } catch (e) {} }, 400); }
        renderRoster(); broadcastRoster(); break;
      }
    }
    sendStatus();
  }

  function status() {
    return {
      version: TCLP.VERSION, time: now(), playing: isPlaying(), videoId: video ? (video.media || video.id) : null,
      duration: isMedia() ? (mv.duration || 0) : (video && playerReady && player.getDuration ? player.getDuration() : 0),
      stopped: stoppedAt,
      precharge: prepCoupe ? 'non' : (prep && prep.id) || null,      // chanson suivante préparée ('non' : plus de préchargement)
      error: lastError
    };
  }
  function sendStatus() { broadcast({ t: 'status', status: status() }); }

  /* ---------- Affichage ---------- */
  const show = id => $(id).classList.remove('hidden');
  const hide = id => $(id).classList.add('hidden');
  let toastTimer = null;
  function toast(txt) { $('toast').textContent = txt; show('toast'); clearTimeout(toastTimer); toastTimer = setTimeout(() => hide('toast'), 6000); }

  function setBanner(title, sub, avatar, pid) {
    if (!title && !sub) { $('banner').classList.add('out'); return; }
    $('bn-title').textContent = title || ''; $('bn-sub').textContent = sub || '';
    $('bn-av').src = avatar ? srcOf(avatar, pid) : ''; $('bn-av').classList.toggle('hidden', !avatar);
    $('banner').classList.remove('out');
  }

  function setScene(s) {
    const prev = scene;
    scene = s || { mode: 'home' };
    const mode = scene.mode;
    hide('lobby'); hide('titlecard'); hide('lyrics'); hide('verdict'); hide('themes');
    show('corner-code');
    const pw = $('player-wrap');
    pw.classList.remove('off', 'dim');
    // Blind test pas révélé : image de la vidéo coupée net (et pas seulement sous le masque), avant que l'extrait ne soit chargé
    pw.classList.toggle('cache', mode === 'blind' && !(scene.blind || {}).revealed);

    // Écran d'accueil / carte titre
    $('joinqr').classList.toggle('hidden', mode !== 'home' && mode !== 'themes');
    if (mode === 'home' || mode === 'lobby') {
      pw.classList.add('off');
      if (mode === 'lobby') { show('lobby'); hide('corner-code'); document.querySelector('#lobby h1.logo').textContent = scene.partie && scene.partie.nom ? '🎉 ' + scene.partie.nom : '🎤 Tu connais les paroles ?'; }
      else if (scene.prep && !scene.showScores) hide('titlecard'); else { show('titlecard'); $('tc-title').textContent = scene.title || '🎤 Tu connais les paroles ?'; $('tc-sub').textContent = scene.sub || ''; }
    }

    if (mode === 'recap' || mode === 'fin' || mode === 'choix') pw.classList.add('off');
    renderChoix();
    renderFin();
    if (mode === 'themes') { pw.classList.add('off'); renderThemes(prev); }
    // Blind test : masque tant que la réponse n'est pas révélée
    const blind = mode === 'blind' ? (scene.blind || {}) : null;
    $('mask').classList.toggle('gone', !(blind && !blind.revealed));
    if (blind) {
      $('mask-label').textContent = 'Blind test';
      $('mask-num').textContent = blind.label || '';
      if (!prev.blind || prev.blind.key !== blind.key || prev.blind.duration !== blind.duration) blindArmed = !!blind.duration;
      if (!prev.blind || prev.blind.key !== blind.key || prev.blind.limit !== blind.limit) { limitSent = 0; blindKeyAt = performance.now(); }
    }

    // Karaoké
    const chant = !!(blind && blind.revealed && blind.chant);           // P38 : on chante la suite du titre révélé, paroles comme au karaoké
    if (chant || (mode === 'karaoke' && scene.karaoke && scene.karaoke.lyricsOn)) pw.classList.add('dim');
    $('stage').classList.toggle('chant', chant);
    // Sans .lrc, l'audio officiel n'a pas de texte : on le dit plutôt que de laisser croire à une panne
    $('nolyrics').classList.toggle('hidden', !(mode === 'karaoke' && scene.karaoke && scene.karaoke.noLyrics));

    // Paroles
    const ly = (mode === 'lyrics' || chant || (mode === 'karaoke' && scene.karaoke && scene.karaoke.lyricsOn)) ? scene.lyrics : null;
    if (ly) {
      show('lyrics');
      if (mode === 'lyrics' && !ly.showVideo) pw.classList.add('off');      // la vidéo continue (son) mais ne se voit pas : image fixe à la place
      if (ly.key !== lyricsKey) {
        lyricsKey = ly.key;
        lyricsData = TCLP.parseLrc(ly.lrc || '');
        armed = mode === 'lyrics' && ly.hideIndex != null && lyricsData.timed && !ly.continued;
        stoppedAt = null;
        hide('stopflash');
        stopCheckAnim();
      }
      if (ly.check && ly.check.id !== checkAnim.id) startCheckAnim(ly.check.id);
      if (!ly.check) stopCheckAnim();
    } else { lyricsData = null; lyricsKey = ''; hide('stopflash'); stopCheckAnim(); }

    if (scene.verdict) { $('verdict').textContent = scene.verdict === 'good' ? '🎉 BRAVO !' : '😬 PERDU…'; $('verdict').className = 'layer ' + scene.verdict; }

    setBanner(scene.banner && scene.banner.title, scene.banner && scene.banner.sub, scene.banner && scene.banner.avatar, scene.banner && scene.banner.pid);
    updateStill();
    setZone();
    renderQuiz();
    renderChrono();
    renderKNote();
    renderScores();
    renderBuzz();
    renderLyrics();
  }

  /* Image fixe pendant « Tu connais les paroles ? » : la vidéo reste cachée (même floutée, on lirait les paroles incrustées) */
  function updateStill() {
    const el = $('still');
    const on = scene.mode === 'lyrics' && !(scene.lyrics && scene.lyrics.showVideo) && video && video.id;
    if (!on) { el.classList.add('hidden'); return; }
    const src = 'https://i.ytimg.com/vi/' + video.id + '/mqdefault.jpg';       // vignette officielle de la vidéo (16:9), pas une image du film
    if (el.getAttribute('src') !== src) { el.dataset.bad = ''; el.onerror = () => { el.dataset.bad = '1'; el.classList.add('hidden'); }; el.src = src; }
    el.classList.toggle('hidden', !!el.dataset.bad);
  }

  /* Sons et lumières des réponses : harpe, « wow » et applaudissements + lumière verte (bonne), buzzer grave en deux temps + lumière rouge (mauvaise). Synthétisés, aucun fichier. */
  let actx = null;
  function audioCtx() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); TCLP.sons.preload(actx); } catch (e) {} }
    if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }
  function playCue(kind) {
    const c = audioCtx();
    if (c) TCLP.sons.play(kind === 'good' ? 'good' : 'bad', c);
    const el = $('cue'); el.className = ''; void el.offsetWidth; el.className = kind === 'good' ? 'good' : 'bad';
  }

  /* Sons d'ambiance (P6) : js/sons.js (enregistrements CC0 de sons/, synthèse en secours). {t:'sfx', kind, pid?, emo?} : l'animateur décide (anti-abus,
     interrupteur) ; la TV joue le son et, pour un joueur, montre son petit avatar avec l'emoji. */
  function playSfx(m) {
    const c = audioCtx(); if (!c || !TCLP.sons.has(m.kind)) return;
    TCLP.sons.play(m.kind, c, m.vol == null ? undefined : m.vol * volume / 100);      // réactions : réglées par l'animateur, et suivent le volume des chansons
    if (m.kind === 'paillettes') TCLP.paillettes(80);
    if (m.pid || m.emo) showReact(m);
  }
  function showReact(m) {                                 // petit avatar du joueur (ou seulement l'emoji) qui monte en bas à gauche
    const r = roster.get(m.pid), box = $('reacts'); if (!box) return;
    const d = document.createElement('div'); d.className = 'react';
    d.innerHTML = (r ? `<img src="${srcOf(r.avatar, r.id)}" alt="">` : '') + `<span>${TCLP.esc(String(m.emo || '').slice(0, 4))}</span>` + (r ? `<b>${TCLP.esc(r.pseudo)}</b>` : '');
    box.appendChild(d); setTimeout(() => d.remove(), 3200);
    while (box.children.length > 4) box.firstChild.remove();
  }

  /* Par-dessus la scène (demande de LiLoo, 01/01/2027) : {t:'over', over: null | {type:'stats', rows:[{id, pseudo, avatar, n, l:[[emoji, fois]]}], ms}
     | {type:'msg', ico, titre, txt, qui:{id, pseudo, avatar} | null, ms}}. Envoyé à part, pour rester affiché quand la scène change ; s'efface seul. */
  let overT = null;
  function showOver(o) {
    const el = $('over'), e = TCLP.esc; clearTimeout(overT); el.className = 'hidden'; el.innerHTML = ''; if (!o) return;
    if (o.type === 'stats') { const l = o.rows || []; el.innerHTML = `<h2>📊 Qui réagit le plus ?</h2><div class="ov-l ${l.length > 6 ? 'deux' : ''}">` + l.map((p, i) => `<div class="ov-r"><img src="${srcOf(p.avatar, p.id)}" alt=""><b>${i === 0 ? '🏆 ' : ''}${e(p.pseudo)}</b><span>${p.l.slice(0, 6).map(([x, n]) => `<i>${e(x)} ${n}</i>`).join('')}</span><em>${p.n}</em></div>`).join('') + '</div>'; }
    else el.innerHTML = `<div class="ov-i">${e(o.ico || '📣')}</div>${o.titre ? `<h2>${e(o.titre)}</h2>` : ''}${o.qui ? `<div class="ov-q"><img src="${srcOf(o.qui.avatar, o.qui.id)}" alt=""><b>${e(o.qui.pseudo)}</b></div>` : ''}<p>${e(o.txt)}</p>`;
    el.className = o.type === 'stats' ? 'ov stats' : 'ov msg';
    overT = setTimeout(() => showOver(null), Math.max(3000, o.ms || 15000));
  }

  /* Buzzer du blind test (P17, revu en P21) : scene.blind.buzz = {cur, left, sec, ft, fa, art, last, cool, nob} décidé par l'animateur.
     Grand avatar au centre : or + compte à rebours (a buzzé, left ms pour répondre), puis verdict 1,5 s : vert (tout trouvé),
     vert clair (titre ou artiste), rouge (faux ou temps écoulé). Dès que la musique reprend, l'avatar disparaît. Rien après la révélation.
     Pastilles « 🎵 Titre ✔ / 🎤 Artiste à trouver » en bas quand un élément est déjà trouvé.
     Candidat TCLP : scene.cand = {id, v} → avatar en haut à gauche, vert / rouge selon le verdict. */
  let bzFin = 0, bzSig = '';
  let sursisFin = 0;                                      // un joueur écrit encore : la révélation attend (15 s au plus)
  function renderBuzz() {
    const b = scene.mode === 'blind' && scene.blind, z = b && !b.revealed && b.buzz, el = $('buzz');
    const L = z && z.last, id = z && (z.cur || (L && L.id)), st = !z ? '' : z.cur ? 'wait' : L ? (L.v === 'ok' ? 'ok' : L.v === 'part' ? 'ok part' : 'ko') : '';
    const who = x => roster.get(x) || (scene.players || []).find(q => q.id === x);   // TV rechargée : joueurs pas encore revenus
    const p = id && who(id);
    sursisFin = b && !b.revealed && b.sursis != null ? performance.now() + b.sursis : 0;
    if (z && z.cur && z.left != null) bzFin = performance.now() + z.left; else bzFin = 0;
    if (!p) { el.className = 'hidden'; el.dataset.sig = ''; }
    else {
      const quoi = L ? [L.t && '🎵 titre', L.a && '🎤 artiste'].filter(Boolean).join(' + ') : '';
      const txt = st === 'wait' ? z.fini ? '⏱ Temps écoulé : l\'animateur juge…' : '🔔 a buzzé !' : L.v === 'ok' ? '✔ Bonne réponse !' : L.v === 'part' ? '✔ ' + quoi + ' trouvé !' : L.v === 'temps' ? '⏱ Temps écoulé' : '✘ Mauvaise réponse';
      const sig = id + ':' + st + ':' + txt;
      if (el.dataset.sig !== sig) {
        el.dataset.sig = sig; el.className = st;
        el.innerHTML = `<img src="${srcOf(p.avatar, id)}" alt=""><b>${TCLP.esc(p.pseudo)}</b><span>${txt}</span><i class="bz-chrono"></i><p class="bz-file"></p>`;
      }
      const f = (z.file || []).map(who).filter(Boolean), fh = f.length ? '⏳ Ensuite : ' + f.slice(0, 4).map((q, i) => `<span class="qui">${i + 1}. <img src="${srcOf(q.avatar, q.id)}" alt="">${TCLP.esc(q.pseudo)}</span>`).join('') + (f.length > 4 ? ' + ' + (f.length - 4) : '') : '';
      const fe = el.querySelector('.bz-file'); if (fe.dataset.h !== fh) { fe.dataset.h = fh; fe.innerHTML = fh; }
    }
    tickBuzz();
    const re = $('buzz-reste'), une = z && (z.ft || z.fa);
    const sig2 = une ? [z.ft, z.fa, z.art].join(':') : '';
    if (sig2 !== bzSig) {
      bzSig = sig2;
      re.className = une ? '' : 'hidden';
      if (une) {
        const nom = x => { const q = who(x); return q ? TCLP.esc(q.pseudo) : '?'; };
        re.innerHTML = `<span class="${z.ft ? 'ok' : ''}">🎵 Titre ${z.ft ? '✔ ' + nom(z.ft) : 'à trouver'}</span>` + (z.art ? `<span class="${z.fa ? 'ok' : ''}">🎤 Artiste ${z.fa ? '✔ ' + nom(z.fa) : 'à trouver'}</span>` : '');
      }
    }
    const c = scene.mode === 'lyrics' && scene.cand, ce = $('cand'), cp = c && who(c.id);
    renderMulti(); renderMises(); renderBinomes(); renderPrep();
    if (!cp) { ce.className = 'hidden'; return; }
    const eq = (c.ids || [c.id]).map(who).filter(Boolean);        // équipe : tous les avatars, une seule réponse
    ce.className = c.v === 'good' ? 'ok' : c.v === 'bad' ? 'ko' : '';
    ce.innerHTML = eq.map(p => `<img src="${srcOf(p.avatar, p.id)}" alt="">`).join('') + `<span><b>${TCLP.esc(c.eq || eq.length > 3 ? c.eq || 'Équipe de ' + eq.length : eq.map(p => p.pseudo).join(' + '))}</b><small>${c.v === 'good' ? '✔ Bonne réponse !' : c.v === 'bad' ? '✘ Mauvaise réponse' : eq.length > 1 || c.eq ? '👥 Équipe' : '🎤 Candidat'}</small></span>`;
  }
  /* TCLP « chacun pour soi » : scene.multi = {sur, rep: [ids], on, res: null | [{id, t, win, pts}]}. Avant « Vérifier » : seulement le nombre de
     réponses (✓ sur les pastilles du bas) ; après : la réponse de chacun, verte ou rouge. */
  const imgDe = id => { const p = roster.get(id) || (scene.players || []).find(q => q.id === id); return p ? `<span class="qui"><img src="${srcOf(p.avatar, id)}" alt="">${TCLP.esc(p.pseudo)}</span>` : ''; };
  // TCLP, avant les mises : scene.choix = {l: [{title, artist} × 2], votes: {pid: 0 | 1}, n, sur, gagne}
  function renderChoix() {
    const c = scene.mode === 'choix' && scene.choix, el = $('choix'), e = TCLP.esc; el.classList.toggle('hidden', !c); if (!c) { el.innerHTML = ''; return; }
    el.innerHTML = `<h2>🎵 ${c.gagne != null ? 'C\'est choisi !' : 'Quelle chanson ?'}</h2><div class="cg">` + c.l.map((s, i) => { const q = Object.keys(c.votes).filter(id => c.votes[id] === i);
      return (i ? '<i class="ou">ou</i>' : '') + `<div class="cc c${i} ${c.gagne == null ? '' : c.gagne === i ? 'gagne' : 'perdu'}"><b>${e(s.title)}</b><em>${e(s.artist)}</em><div class="mq ${q.length > 4 ? 'many' : ''}">${q.map(imgDe).join('')}</div></div>`; }).join('')
      + `</div><p class="mf">${c.gagne != null ? '🎲 Préparez vos mises…' : `📱 Votez sur votre téléphone : ${c.n} vote${c.n > 1 ? 's' : ''} sur ${c.sur}`}</p>`;
  }
  // TCLP, avant la chanson : scene.mises = {title, artist, niv: [{nom, pts, mots}], bets: {pid: niveau}, n, sur}
  function renderMises() {
    const m = scene.mode === 'lyrics' && scene.mises, el = $('mises'), e = TCLP.esc;
    $('stage').classList.toggle('miseon', !!m); el.classList.toggle('hidden', !m); if (!m) { el.innerHTML = ''; return; }
    el.innerHTML = `<h2>🎲 Faites vos mises !</h2><p class="mt"><b>${e(m.title)}</b>${m.artist ? ' · ' + e(m.artist) : ''}</p><div class="mg">` + m.niv.map((l, i) => { const q = Object.keys(m.bets).filter(id => m.bets[id] === i);
      return `<div class="mn n${i}"><b>${e(l.nom)}</b><em>${l.pts} points</em><small>${e(l.mots)}</small><div class="mq ${q.length > 4 ? 'many' : ''}">${q.map(imgDe).join('')}</div></div>`; }).join('') + `</div><p class="mf">📱 ${m.n} mise${m.n > 1 ? 's' : ''} sur ${m.sur}</p>`;
  }
  // « Préparez-vous ! » (P37) : jeu, thème, et le choix de chacun (scene.prep.j = [{id, ok, eq, coul}])
  function renderPrep() {
    const P = scene.mode === 'home' && !scene.showScores && scene.prep, el = $('prep'), e = TCLP.esc;
    el.classList.toggle('hidden', !P); if (!P) { el.innerHTML = ''; return; }
    const J = P.j || [], n = J.filter(x => x.ok).length, av = id => { const p = roster.get(id) || (scene.players || []).find(q => q.id === id); return p ? `<img src="${srcOf(p.avatar, id)}" alt=""><b>${e(p.pseudo)}</b>` : ''; };
    el.dataset.zone = P.g;
    el.innerHTML = `<h2>Préparez-vous !</h2><p class="pj">${e(ZONES[P.g])}</p><p class="pt">${e(P.theme || 'Toutes les chansons')}</p><p class="ps">${P.n} chanson${P.n > 1 ? 's' : ''}</p>`
      + (P.mode === 'binomes' ? '' : P.mode === 'solo' ? '<p class="pc">🙋 Chacun joue en solo</p>' : `<p class="pc">📱 Sur votre téléphone : <b>solo</b> ou <b>équipe</b> ?${J.length ? ` · ${n} sur ${J.length}` : ''}</p><div class="pl2 ${J.length > 8 ? 'many' : ''}">`
        + J.map(x => `<div class="${x.ok ? 'ok' : ''}" ${x.ok && x.coul ? `style="--eq:${x.coul}"` : ''}>${av(x.id)}<em>${x.ok ? (x.eq ? '👥 ' + e(x.eq) : '🙋 Solo') : '…'}</em></div>`).join('') + '</div>');
  }
  // Début de session en binômes : scene.binomes = [{coul, ids}]
  function renderBinomes() {
    const l = scene.mode === 'home' && !scene.showScores && scene.binomes, el = $('binomes');
    $('stage').classList.toggle('binon', !!(l && l.length)); el.classList.toggle('hidden', !(l && l.length));
    el.innerHTML = l ? l.map(b => `<div style="--eq:${b.coul}">${b.ids.map(imgDe).join('<i>+</i>')}</div>`).join('') : '';
  }
  function renderMulti() {
    const m = scene.mode === 'lyrics' && scene.multi, el = $('multi'), who = x => roster.get(x) || (scene.players || []).find(q => q.id === x);
    const res = m && m.res && !(scene.lyrics || {}).continued;       // la chanson reprend : on rend la place aux paroles
    $('stage').classList.toggle('multires', !!res);
    if (!m || (!res && (!m.on || m.res))) { el.className = 'hidden'; el.innerHTML = ''; return; }
    el.className = res ? 'res' + (m.res.length > 6 ? ' many' : '') : '';
    el.innerHTML = !res ? `📱 ${m.n} réponse${m.n > 1 ? 's' : ''} sur ${m.sur}` : m.res.map(r => { const p = who(r.id) || { pseudo: '?', avatar: 'patate' };
      return `<div class="mr ${r.win ? 'ok' : 'ko'}"><img src="${srcOf(p.avatar, r.id)}" alt=""><span><b>${TCLP.esc(p.pseudo)}</b><q>${TCLP.esc(r.t)}</q></span><i>${r.win ? '+' + TCLP.fmtPts(r.pts) : '✘'}</i></div>`; }).join('');
  }

  /* Fin de soirée : scene.fin = {at, nom, date, sub, rows, prix, chiffres} (voir finVue dans js/animateur/sessions.js) */
  function renderFin() {
    const f = scene.mode === 'fin' && scene.fin, el = $('fin');
    if (!f) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    const e = TCLP.esc, img = r => `<img src="${srcOf(r.avatar, r.id)}" alt="">`, top = f.rows.slice(0, 3), reste = f.rows.slice(3), med = ['🥇', '🥈', '🥉'];
    const conf = Array.from({ length: 40 }, (_, i) => `<i class="cf" style="left:${(i * 37) % 100}%;background:${['#ff5cae', '#2fd8f5', '#ffb627', '#a98bff', '#2ee88f'][i % 5]};animation-delay:${-(i * 0.73 % 7).toFixed(2)}s;animation-duration:${5 + i % 5}s"></i>`).join('');
    el.innerHTML = conf + `<h2>🎉 Merci à toutes et à tous !</h2><div class="fsub">${top[0] ? 'Bravo ' + e(f.rows.filter(r => r.rang === 1).map(r => r.pseudo).join(', ')) + ' ! ' : ''}${e([f.nom || f.sub, f.date && TCLP.dateFr(f.date)].filter(Boolean).join(' · '))}</div>
      <div class="fgrid"><div class="fg"><div class="podium">${top.map((r, i) => `<div class="pod p${i + 1}">${img(r)}<b>${med[r.rang - 1] || ''} ${e(r.pseudo)}</b><span>${TCLP.fmtPts(r.score)}</span></div>`).join('')}</div>
      ${reste.length ? `<div class="freste ${reste.length > 9 ? 'serre' : ''}">${reste.map(r => `<div>${r.rang}. ${img(r)}<span>${e(r.pseudo)}</span><b>${TCLP.fmtPts(r.score)}</b></div>`).join('')}</div>` : ''}</div>
      ${f.prix.length ? `<div class="fprix${f.prix.length + ((f.equipes || []).length > 1 ? 1 : 0) > 6 ? ' serre' : ''}">${f.prix.map(p => `<div><i>${p.ico}</i><span><small>${e(p.t)}</small><b>${e(p.qui)}</b><em>${e(p.v)}</em></span></div>`).join('')}</div>` : ''}</div>
      <div class="fpied">${(f.equipes || []).length > 1 ? '👥 ' + f.equipes.map(t => e(t.nom) + ' ' + TCLP.fmtPts(t.score)).join(' · ') + '<br>' : ''}${e(f.chiffres.join(' · '))}<br>📱 Gardez le tableau souvenir : il est sur votre téléphone</div>`;
    el.classList.remove('hidden');
  }

  /* Minuteur du candidat TCLP (P14) : l'animateur envoie le temps restant (scene.lyrics.chrono), la TV le décompte avec sa propre
     horloge et ne recale qu'à chaque changement (rev). À zéro (done) : un son et « Temps écoulé », une seule fois par minuteur. */
  let chronoSig = '', chronoFin = 0, chronoSonne = '';
  function renderChrono() {
    const c = scene.mode === 'lyrics' && scene.lyrics && scene.lyrics.chrono, el = $('chrono');
    if (!c) { el.className = 'hidden'; chronoSig = ''; return; }
    const sig = c.key + ':' + c.rev;
    if (sig !== chronoSig) { chronoSig = sig; chronoFin = performance.now() + (c.left || 0) * 1000; }
    if (c.done && chronoSonne !== sig) { chronoSonne = sig; const a = audioCtx(); if (a) TCLP.sons.play('temps', a); }
    tickChrono();
  }
  function tickChrono() {
    const c = scene.mode === 'lyrics' && scene.lyrics && scene.lyrics.chrono, el = $('chrono');
    if (!c || !el) return;
    const r = c.done ? 0 : Math.ceil(c.running ? Math.max(0, chronoFin - performance.now()) / 1000 : c.left);
    const txt = c.done ? '⏰ Temps écoulé !' : (c.running ? '⏱ ' : '⏸ ') + r + ' s';
    if (el.textContent !== txt) el.textContent = txt;
    el.className = c.done ? 'fini' : r <= 10 && c.running ? 'urgent' : '';
  }

  /* « Tic, tac » pendant les 5 dernières secondes pour répondre (demande de LiLoo, 01/01/2027) : minuteur et quiz du TCLP, joueur qui a la main
     au buzzer, et limite de révélation du blind test. Un battement toutes les demi-secondes ; rien en pause. */
  let ticN = 0;
  function resteRepondre() {
    const t = performance.now(), l = [];
    const c = scene.mode === 'lyrics' && scene.lyrics && scene.lyrics.chrono; if (c && c.running && !c.done) l.push((chronoFin - t) / 1000);
    if (scene.quiz && scene.quiz.open) l.push((quizEnd - t) / 1000);
    const b = scene.mode === 'blind' && scene.blind;
    if (b && !b.revealed) { if (bzFin) l.push((bzFin - t) / 1000); else if (sursisFin) l.push((sursisFin - t) / 1000); else if (b.limit && isPlaying() && t - blindKeyAt > 3000) l.push((b.start || 0) + Math.max(b.limit, b.duration || 0) - now()); }
    return l.length ? Math.min(...l) : null;
  }
  function tickTac() {
    const r = resteRepondre(), n = r != null && r > 0 && r <= 5 ? Math.ceil(r * 2) : 0;
    if (n === ticN) return; ticN = n; if (!n) return;
    const a = audioCtx(); if (a) TCLP.sons.play(n % 2 ? 'tac' : 'tic', a);
  }

  /* Note du karaoké (P26) : scene.kvote = {open, singer, pseudo, left (ms), n, sur}. Temps restant et nombre de notes, jamais les notes
     elles-mêmes ; la moyenne arrive ensuite dans le bandeau. Le temps est recalé à chaque scène reçue. */
  let knFin = 0;
  function renderKNote() {
    const k = scene.kvote, el = $('knote');
    if (!k || !k.open) { el.className = 'hidden'; el.innerHTML = ''; return; }
    knFin = performance.now() + (k.left || 0);
    const p = roster.get(k.singer) || (scene.players || []).find(q => q.id === k.singer);
    el.innerHTML = (p ? `<img src="${srcOf(p.avatar, k.singer)}" alt="">` : '') + `<div><b>⭐ Notez ${TCLP.esc(k.pseudo)} !</b><span>${k.n} note${k.n > 1 ? 's' : ''} sur ${k.sur}</span></div><i></i>`;
    el.className = ''; tickKNote();
  }
  function tickKNote() {
    const c = document.querySelector('#knote i'); if (!c) return;
    const r = Math.ceil(Math.max(0, knFin - performance.now()) / 1000), txt = r + ' s';
    if (c.textContent !== txt) c.textContent = txt;
    $('knote').classList.toggle('urgent', r <= 5);
  }

  /* Quiz à 4 choix : les réponses possibles et le temps restant (l'animateur décide de la clôture) */
  let quizKey = '', quizEnd = 0;
  function levelTag() {             // niveau en cours à côté de l'étiquette du jeu
    const l = scene.mode === 'lyrics' && scene.lyrics && scene.lyrics.level;
    if (l) $('zonetag').textContent += ' · ' + l;
  }
  function renderQuiz() {
    const q = scene.mode === 'lyrics' ? scene.quiz : null, el = $('quiz');
    $('stage').classList.toggle('quizon', !!q);
    if (!q) { el.classList.add('hidden'); quizKey = ''; return; }
    if (q.key !== quizKey) { quizKey = q.key; quizEnd = performance.now() + q.left * 1000; hide('stopflash'); }
    el.innerHTML = '<div id="quiz-time"></div><div class="choices">' + q.choices.map((c, i) =>
      `<div class="ch ${q.open ? '' : i === q.answer ? 'good' : 'off'}"><b>${'ABCD'[i]}</b><span>${TCLP.esc(c)}</span></div>`).join('') + '</div>';
    el.classList.remove('hidden'); tickQuiz();
  }
  function tickQuiz() {
    const el = $('quiz-time'), q = scene.quiz;
    if (el && q) el.textContent = q.open ? Math.max(0, Math.ceil((quizEnd - performance.now()) / 1000)) + ' s' : '';
  }

  /* ---------- P19 : choix du thème sur la TV ----------
     Scène {mode:'themes', themes:{game, label, sel, hasard, fams:[{titre, l:[{n, total, played, cur, at, num, ask, all}]}]}} envoyée par
     l'animateur. Flèches (télécommande de la Freebox, clavier) : déplacement vers la tuile la plus proche dans cette direction ;
     OK / Entrée : {t:'themePick', game, name} vers l'animateur, qui démarre la session (annonce + jingle) ; Retour / Échap : {t:'themeCancel'}.
     Clic ou toucher possibles aussi (pointeur). Le focus reste sur la même tuile quand la scène est renvoyée (sel, avancement…). */
  let themeFocus = null;
  function renderThemes(prev) {
    const T = scene.themes || { fams: [] }, el = $('themes');
    const keep = prev && prev.mode === 'themes' && prev.themes && prev.themes.game === T.game ? themeFocus : null;
    const date = TCLP.dateFr;
    const tile = x => `<button type="button" class="th-tile ${x.n === T.sel ? 'sel' : ''} ${x.cur ? 'cur' : ''}" data-t="${TCLP.esc(x.n)}">`
      + (x.num ? `<span class="th-num">${x.num}</span>` : '') + `<b>${x.ask ? '🙋 ' : ''}${TCLP.esc(x.all ? 'Toutes les chansons' : x.n)}</b>`
      + `<span class="th-meta">${x.total} chanson${x.total > 1 ? 's' : ''}${x.all ? '' : ' · ' + (x.cur ? '▶ en cours' : x.at ? '✔ joué le ' + date(x.at) : '✨ neuf')}</span>`
      + (x.played ? `<span class="th-prog"><i style="width:${Math.round(100 * x.played / (x.total || 1))}%"></i></span>` : '') + '</button>';
    el.innerHTML = `<h2>${TCLP.esc(T.label || 'Choisissez un thème')} · choisissez le thème</h2>`
      + `<div class="th-help">⬅ ➡ ⬆ ⬇ pour choisir · OK pour lancer · Retour pour annuler</div><div class="th-scroll">`
      + T.fams.map((f, i) => `<div class="th-fam"><h3>${TCLP.esc(f.titre)}</h3><div class="th-grid">`
        + (i === 0 && T.hasard ? '<button type="button" class="th-tile th-rnd" data-t="__hasard__"><b>🎲 Au hasard</b><span class="th-meta">un thème pas encore joué</span></button>' : '')   // 🎲 en tête de la 1re famille
        + `${f.l.map(tile).join('')}</div></div>`).join('') + '</div>';
    show('themes');
    el.querySelectorAll('.th-tile').forEach(b => {
      b.onclick = () => pickTheme(b.dataset.t);
      b.onfocus = () => { themeFocus = b.dataset.t; b.scrollIntoView({ block: 'nearest' }); };
    });
    const tiles = [...el.querySelectorAll('.th-tile')];
    const cible = tiles.find(b => b.dataset.t === keep) || tiles.find(b => b.classList.contains('sel')) || tiles[0];
    if (cible) setTimeout(() => cible.focus({ preventScroll: false }), 0);
  }
  function pickTheme(n) {
    if (scene.mode !== 'themes' || !scene.themes) return;
    const b = $('themes').querySelector(`.th-tile[data-t="${CSS.escape(n)}"]`); if (b) b.classList.add('go');
    broadcast({ t: 'themePick', game: scene.themes.game, name: n });
    J.log('info', 'thème choisi sur la TV : ' + (n || 'toutes les chansons'));
  }
  function moveTheme(dir) {
    const tiles = [...$('themes').querySelectorAll('.th-tile')]; if (!tiles.length) return;
    const cur = tiles.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) { tiles[0].focus(); return; }
    const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bd = Infinity;
    for (const t of tiles) {
      if (t === cur) continue;
      const q = t.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy;
      const main = { left: -x, right: x, up: -y, down: y }[dir], side = dir === 'left' || dir === 'right' ? Math.abs(y) : Math.abs(x);
      if (main <= 4) continue;
      const d = main + side * 2.5;                          // privilégie l'alignement (même ligne / même colonne)
      if (d < bd) { bd = d; best = t; }
    }
    if (!best && (dir === 'right' || dir === 'left')) best = tiles[tiles.indexOf(cur) + (dir === 'right' ? 1 : -1)];   // bout de ligne : tuile suivante / précédente
    if (best) best.focus();
  }

  /* Couleur et étiquette du jeu affiché (css/appli.css) */
  const ZONES = { karaoke: '🎤 Karaoké', blind: '🎧 Blind test', lyrics: '📝 Tu connais les paroles ?', scores: '🏆 Scores' };
  function setZone() {
    let z = scene.showScores ? 'scores' : scene.mode;
    if (scene.mode === 'choix') z = 'lyrics';
    if (scene.mode === 'themes') z = (scene.themes || {}).game;
    if (scene.mode === 'recap') z = { 'Karaoké': 'karaoke', 'Blind test': 'blind', 'Paroles': 'lyrics' }[(scene.recap || {}).game] || 'scores';
    $('stage').dataset.zone = ZONES[z] ? z : 'home';
    $('zonetag').textContent = ZONES[z] || '';
    levelTag();
  }

  const signe = n => (n < 0 ? '−' : '+') + TCLP.fmtPts(Math.abs(n));
  function renderScores() {
    const pl = scene.players || [], teams = scene.teams || [];
    const entries = pl.length ? pl : teams.map(t => ({ pseudo: t.name, score: t.score }));
    const b = scene.mode === 'blind' ? (scene.blind || {}) : {};
    const q = scene.mode === 'lyrics' && scene.quiz;
    const answered = new Set(q ? (q.open ? q.answered : []) : scene.multi && !scene.multi.res && scene.mode === 'lyrics' ? scene.multi.rep : b.revealed ? [] : (b.answered || []));
    const pts = new Map(((q ? q.results : b.results) || []).map(r => [r.id, r.pts]));
    const cell = p => `<div class="pc${p.eq ? ' equipier' : ''}"${p.eq ? ` style="--eq:${p.eq}"` : ''}>${p.avatar ? `<img src="${srcOf(p.avatar, p.id)}" alt="">` : ''}<span>${TCLP.esc(p.pseudo)}</span><b>${TCLP.fmtPts(p.score)}</b>` +
      (answered.has(p.id) ? '<i class="ck">✓</i>' : '') + (pts.has(p.id) && pts.get(p.id) > 0 ? `<i class="pts">+${TCLP.fmtPts(pts.get(p.id))}</i>` : '') + '</div>';
    // Bulles du blind test : avatar vert (au moins un élément juste) ou rouge, 🎵 titre / 🎤 artiste trouvés ; jamais le texte.
    // Après la révélation : rang, temps et points.
    const bub = scene.mode === 'blind' ? (b.bubbles || []) : [];
    $('found').innerHTML = bub.map(f => { const p = pl.find(x => x.id === f.id); if (!p) return '';
      return `<div class="fd ${f.ok ? 'ok' : 'ko'}">${b.revealed && f.rank ? `<i class="rk">${f.rank}</i>` : ''}<img src="${srcOf(p.avatar, p.id)}" alt=""><b>${TCLP.esc(p.pseudo)}</b>` +
        `<span class="ic">${f.t ? '🎵' : ''}${f.a ? '🎤' : ''}${f.ok ? '' : '✘'}</span>` +
        (b.revealed ? `<span class="tm">${(f.ms / 1000).toFixed(1)} s${f.pts ? ' · +' + f.pts : ''}</span>` : '') + '</div>'; }).join('');
    $('found').classList.toggle('hidden', !bub.length);
    $('found').classList.toggle('many', bub.length > 6);
    const sb = $('scorebar');
    if (entries.length && (scene.mode === 'blind' || scene.mode === 'lyrics') && !scene.showScores) {
      sb.innerHTML = entries.map(cell).join(''); sb.classList.toggle('many', entries.length > 6); sb.style.setProperty('--nb', entries.length > 14 ? Math.ceil(entries.length / 2) : entries.length); show('scorebar');      // jusqu'à 14 joueurs : une seule ligne
    } else hide('scorebar');
    // hauteur prise par la barre : paroles, bandeau et messages se placent au-dessus
    $('stage').style.setProperty('--sbh', sb.offsetHeight + 'px');
    if (scene.mode === 'recap' && scene.recap) {                       // écran de fin de session : points gagnés pendant la session + total
      const rc = scene.recap, rows = rc.rows || [], cols = rows.length > 16 ? 3 : rows.length > 6 ? 2 : 1;
      $('scores').className = 'layer cols' + cols;
      $('scores').innerHTML = `<h2>${rc.pause ? '⏸ Bilan provisoire' : '🏁 Fin de la session'}</h2><div class="rsub">${TCLP.esc(rc.name)}</div>` + (rows.length ? `<div class="board" style="grid-template-rows:repeat(${Math.ceil(rows.length / cols)},auto)">` + rows.map((t, i) =>
        `<div class="row">${rc.pause && t.rang ? `<em class="rg">${t.rang}</em>` : ''}${t.avatar ? `<img src="${srcOf(t.avatar, t.id)}" alt="">` : ''}<span>${i === 0 && (rc.pause && t.rang ? t.score : t.delta) > 0 ? '👑 ' : ''}${TCLP.esc(t.pseudo)}</span>` + (rc.pause && t.rang
          ? `<u class="mv ${t.mv > 0 ? 'up' : t.mv < 0 ? 'dn' : ''}">${t.mv > 0 ? '▲ ' + t.mv : t.mv < 0 ? '▼ ' + -t.mv : t.mv === 0 ? '=' : ''}</u><b>${TCLP.fmtPts(t.score)}</b><i class="tot">${signe(t.delta)}</i></div>`
          : `<b>${signe(t.delta)}</b><i class="tot">${TCLP.fmtPts(t.score)}</i></div>`)).join('') + `</div><p class="rleg">${rc.pause ? 'Classement de la soirée · points de la session en gris' + (rows.some(t => t.mv) ? ' · <span class="up">▲ places gagnées</span> · <span class="dn">▼ places perdues</span>' : '') : '+ points de la session · total de la soirée en gris'}</p>` : '<p>Aucun joueur</p>');
      show('scores');
    } else if (scene.showScores) {
      const sorted = [...entries].sort((a, b) => b.score - a.score);
      const cols = sorted.length > 16 ? 3 : sorted.length > 6 ? 2 : 1;      // tout le monde doit tenir à l'écran
      $('scores').className = 'layer cols' + cols;
      const best = (k, ico) => { const m = Math.max(0, ...sorted.map(p => (p.sc || {})[k] || 0)); return m > 0 ? `<span>${ico} ${sorted.filter(p => ((p.sc || {})[k] || 0) === m).map(p => TCLP.esc(p.pseudo)).join(', ')} <small>(${m})</small></span>` : ''; };
      $('scores').innerHTML = '<h2>🏆 Scores</h2>' + `<div class="best">${best('blind', '🎧')}${best('lyrics', '📝')}${best('karaoke', '🎤')}</div>` + (pl.length && teams.some(t => !t.bin && (t.score || t.m.length)) ? '<div class="eqs">' + [...teams].filter(t => !t.bin && (t.score || t.m.length)).sort((a, b) => b.score - a.score).map(t => `<span style="--eq:${t.coul}">👥 ${TCLP.esc(t.name)} <b>${TCLP.fmtPts(t.score)}</b></span>`).join('') + '</div>' : '') + (sorted.length ? `<div class="board" style="grid-template-rows:repeat(${Math.ceil(sorted.length / cols)},auto)">` + sorted.map((t, i) =>
        `<div class="row">${t.avatar ? `<img src="${srcOf(t.avatar, t.id)}" alt="">` : ''}<span>${i === 0 ? '👑 ' : ''}${TCLP.esc(t.pseudo)}</span><b>${TCLP.fmtPts(t.score)}</b>${t.sc ? `<small class="gs">🎧${TCLP.fmtPts(t.sc.blind)} 📝${TCLP.fmtPts(t.sc.lyrics)} 🎤${TCLP.fmtPts(t.sc.karaoke)}</small>` : ''}</div>`).join('') + '</div>' : '<p>Aucun joueur</p>');
      show('scores');
    } else hide('scores');
  }

  /* Partie cachée (P11) : selon le niveau, les derniers mots de la ligne, la ligne entière ou 2 lignes (TCLP.cut).
     Renvoie une liste de cases par ligne cachée : blancs, indices, proposition ou vérification animée. */
  const cutOf = ly => lyricsData && ly && ly.hideIndex != null ? TCLP.cut(lyricsData.lines, ly.hideIndex, ly.hideWords, ly.hideLines) : null;
  // Correction mot à mot faite par l'animateur (il a les dictionnaires, P25) ; à défaut (vieille télécommande), comparaison stricte
  const motsVerifies = (ly, c) => ly.check.words || TCLP.compare(ly.check.proposal, c.truth).words;
  function hiddenRows(c) {
    const ly = scene.lyrics || {};
    const truth = TCLP.tokens(c.truth);  // même découpage que TCLP.compare (apostrophes, traits d'union)
    const glue = (arr, i) => i > 0 && /['’-]$/.test(arr[i - 1]) ? ' cont' : '';     // « n' » + « ai » collés
    let cells;
    if (ly.check) {
      const mots = motsVerifies(ly, c);
      cells = mots.map((r, i) => {
        const g = glue(mots.map(x => x.truth || x.said), i);
        if (i > checkAnim.step) return `<span class="w pending${g}">${TCLP.esc(r.said || '…')}<em>&nbsp;</em></span>`;
        if (r.ok) return `<span class="w good${g}">${TCLP.esc(r.truth)}<em>&nbsp;</em></span>`;
        if (!r.truth) return `<span class="w bad extra"><s>${TCLP.esc(r.said)}</s><em>en trop</em></span>`;
        return `<span class="w bad${g}"><s>${TCLP.esc(r.said || '∅')}</s><em>${TCLP.esc(r.truth || '∅')}</em></span>`;
      });
    } else if (ly.revealAll) cells = truth.map((w, i) => `<span class="w good${glue(truth, i)}">${TCLP.esc(w)}</span>`);
    else {
      // Proposition : chaque mot prend sa place dans les blancs, les blancs restants restent visibles, les mots en trop sont signalés
      const prop = TCLP.tokens(ly.proposal || ''), n = Math.min(ly.hints || 0, truth.length - 1);   // jamais toute la réponse en indice
      cells = truth.map((w, i) => prop[i] ? `<span class="w prop${glue(prop, i)}">${TCLP.esc(prop[i])}</span>`
        : i < n ? `<span class="w good${glue(truth, i)}">${TCLP.esc(w)}</span>`
        : `<span class="w blank${ly.ini ? ' ini' + glue(truth, i) : ''}" style="width:${Math.max(2, w.length * 1.6)}vw">${ly.ini ? TCLP.esc(TCLP.initiale(w)) : ''}</span>`);
      for (let i = truth.length; i < prop.length; i++) cells.push(`<span class="w extra">${TCLP.esc(prop[i])}</span>`);
    }
    // Finale : les cases de la 1re ligne, puis celles de la 2e (les mots en trop vont à la fin de la dernière)
    const n0 = TCLP.tokens(c.parts[0]).length;
    const rows = c.lines > 1 ? [cells.slice(0, n0), cells.slice(n0)] : [cells];
    return rows.map((r, i) => (i === 0 && c.pre ? `<span class="w vis">${TCLP.esc(c.pre)}</span> ` : '') + r.join(''));
  }

  function currentIndex(t) {
    const ly = scene.lyrics || {};
    if (!lyricsData) return -1;
    if (!lyricsData.timed) return ly.manualIndex ?? 0;
    const tt = t - (ly.offset || 0);
    let idx = -1;
    for (let i = 0; i < lyricsData.lines.length; i++) { if (lyricsData.lines[i].t <= tt + 0.05) idx = i; else break; }
    if (armed === false && scene.mode === 'lyrics' && ly.hideIndex != null && stoppedAt != null) idx = Math.max(idx, stoppedAt);
    return idx;
  }

  let lastLyricsHtml = '';
  function renderLyrics() {
    if (!lyricsData) { if (lastLyricsHtml) { $('lyrics').innerHTML = ''; lastLyricsHtml = ''; } return; }
    const ly = scene.lyrics || {};
    const L = lyricsData.lines;
    let idx = currentIndex(now());
    const hideIdx = scene.mode === 'lyrics' ? ly.hideIndex : null;
    const c = hideIdx != null ? cutOf(ly) : null, hl = c ? c.lines : 1, hid = c ? hiddenRows(c) : [];
    if (hideIdx != null && (ly.check || ly.proposal || ly.revealAll || ly.hints || stoppedAt === hideIdx) && idx < hideIdx) idx = hideIdx;
    if (scene.quiz && hideIdx != null) idx = hideIdx;          // pendant le quiz, la ligne à trouver reste à l'écran
    const rows = [];
    for (let k = -1; k <= 2; k++) {
      const i = idx + k;
      let cls = k < 0 ? 'past' : (k === 0 ? 'cur' : '');
      if (i < 0 || i >= L.length) { rows.push(`<div class="l ${cls}">&nbsp;</div>`); continue; }
      let html;
      if (c && i >= hideIdx && i < hideIdx + hl && !(ly.revealAll && ly.continued && i < idx)) html = hid[i - hideIdx];
      else html = TCLP.esc(L[i].text) || '♪';
      // ne pas montrer les lignes qui suivent la partie cachée avant la révélation
      if (hideIdx != null && i >= hideIdx + hl && !ly.revealAll && !ly.continued) html = '&nbsp;';
      rows.push(`<div class="l ${cls}">${html}</div>`);
    }
    const out = rows.join('');
    if (out !== lastLyricsHtml) { $('lyrics').innerHTML = out; lastLyricsHtml = out; }
  }

  function startCheckAnim(id) {
    stopCheckAnim();
    checkAnim.id = id; checkAnim.step = -1;
    const ly = scene.lyrics; const L = lyricsData && lyricsData.lines;
    if (!L || ly.hideIndex == null) return;
    const c = cutOf(ly); if (!c) return;
    const mots = motsVerifies(ly, c), total = mots.length;
    const tick = () => {
      checkAnim.step++;
      lastLyricsHtml = ''; renderLyrics();
      if (mots[checkAnim.step] && mots[checkAnim.step].ok) { const a = audioCtx(); if (a) TCLP.sons.play('ding', a); }      // mot juste : clochette, avec la couleur (P24)
      if (checkAnim.step < total - 1) checkAnim.timer = setTimeout(tick, 900);
      else broadcast({ t: 'checkDone', id });
    };
    checkAnim.timer = setTimeout(tick, 700);
  }
  function tickBuzz() {                 // compte à rebours du joueur qui a la main (horloge de la TV, recalée à chaque scène)
    const c = document.querySelector('#buzz .bz-chrono'); if (!c) return;
    c.textContent = bzFin ? Math.max(0, Math.ceil((bzFin - performance.now()) / 1000)) : '';
  }
  function stopCheckAnim() { clearTimeout(checkAnim.timer); checkAnim = { id: null, step: -1, timer: null }; }

  function rearm(s) {
    const tStop = stopTime(), end = blindEndTime();
    if (tStop != null && s < tStop - 0.2) { armed = true; stoppedAt = null; hide('stopflash'); }
    if (end != null && s < end - 0.2) blindArmed = true;
  }

  /* ---------- Boucle : arrêts automatiques, compte à rebours, statut ---------- */
  let lastStatus = 0;
  setInterval(tickMesure, 50);
  setInterval(() => {
    surveillerPrep();
    const t = now();
    const ly = scene.lyrics;
    if (scene.mode === 'lyrics' && armed && ly && ly.hideIndex != null && lyricsData && lyricsData.timed) {
      const tStop = lyricsData.lines[ly.hideIndex].t + (ly.offset || 0);
      if (t >= tStop - 0.15 && isPlaying()) {
        pause(); armed = false; stoppedAt = ly.hideIndex;
        show('stopflash');
        broadcast({ t: 'stopped', index: ly.hideIndex });
      }
    }
    if (scene.mode === 'blind' && scene.blind) {
      const b = scene.blind;
      const end = (b.start || 0) + (b.duration || 0);
      const left = b.duration ? Math.max(0, end - t) : null;
      // P21 : à la fin de l'extrait, la musique continue ; le décompte passe à la limite de révélation (b.limit, depuis le début)
      const lim = b.limit ? (b.start || 0) + Math.max(b.limit, b.duration || 0) : null;
      const apres = left === 0 && lim != null;
      $('countdown').textContent = b.revealed ? '' : sursisFin ? '✍️ Réponses écrites : ' + Math.ceil(Math.max(0, sursisFin - performance.now()) / 1000) : apres ? '⏳ ' + Math.ceil(Math.max(0, lim - t)) : left != null ? Math.ceil(left) : '';
      $('countdown').classList.toggle('limite', apres || !!sursisFin);
      $('eq').classList.toggle('paused', !isPlaying());
      if (blindArmed && !b.revealed && b.duration && t >= end && isPlaying()) {
        blindArmed = false; broadcast({ t: 'blindEnd' });
      }
      const fini = isMedia() ? mv.ended : !!(video && playerReady && player.getPlayerState && player.getPlayerState() === 0);
      if (performance.now() - limitSent > 3000 && !b.revealed && performance.now() - blindKeyAt > 3000 && ((lim != null && t >= lim && isPlaying()) || fini)) {
        limitSent = performance.now(); broadcast({ t: 'blindLimit', why: fini ? 'fin de la chanson' : 'limite' });
      }
    }
    renderLyrics();
    tickQuiz();
    tickChrono();
    tickTac();
    tickKNote();
    tickBuzz();
    if (performance.now() - lastStatus > 500) { lastStatus = performance.now(); sendStatus(); }
  }, 100);


  /* ---------- Démarrage ---------- */
  $('start-btn').addEventListener('click', () => {
    hide('start');
    initPlayer();
    audioCtx();
    TCLP.keepAwake();
    // essaie de passer en plein écran (ignoré si le navigateur refuse)
    try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
  });
  document.addEventListener('keydown', e => {
    if (scene.mode === 'themes' && $('start').classList.contains('hidden')) {     // écran « Démarrer » passé
      const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
      if (dir) { e.preventDefault(); moveTheme(dir); return; }
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Select' || e.keyCode === 23) {   // 23 = touche centrale (DPAD_CENTER) d'Android TV
        const a = document.activeElement; if (a && a.classList && a.classList.contains('th-tile')) { e.preventDefault(); pickTheme(a.dataset.t); }
        return;
      }
      if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack' || e.key === 'Backspace') { e.preventDefault(); broadcast({ t: 'themeCancel' }); return; }
    }
    if (e.key === 'f' || e.key === 'F') { try { document.documentElement.requestFullscreen(); } catch (er) {} }
  });

  showCode();
  renderRoster();
  startPeer();
  setScene({ mode: 'lobby' });
  setInterval(keepPeer, 5000);
  // liaison muette (téléphone endormi, réseau coupé sans fermeture) : on la ferme au bout de 20 s sans aucun message
  setInterval(() => {
    const t = Date.now(), all = new Set([...hosts, ...players.values()]);
    for (const c of all) if (t - (c._seen || t) > 20000) { try { c.close(); } catch (e) {} dropConn(c); }
  }, 5000);
})();

/* Écran TV : affiche ce que la télécommande demande. Toute la logique de jeu est côté télécommande,
   sauf ce qui dépend du temps de lecture (arrêt automatique sur la ligne à trouver, fin d'extrait). */
(() => {
  const $ = id => document.getElementById(id);
  const hosts = new Set();          // télécommandes de l'animateur
  const players = new Map();        // id joueur -> connexion
  const roster = new Map();         // id joueur -> {id, pseudo, avatar, online}
  let pstate = null;                // dernier état envoyé par l'animateur aux joueurs
  const HOST_CMDS = new Set(['scene', 'load', 'play', 'pause', 'toggle', 'seek', 'rel', 'volume', 'continue', 'ping', 'pstate', 'toPlayers', 'toPlayer', 'forget', 'cue', 'sfx', 'mediaStart', 'mediaChunk', 'mediaEnd', 'mediaList', 'mediaDel']);
  let peer = null, player = null, playerReady = false;
  let scene = { mode: 'lobby' };
  let video = null;                // {id, start, end} chargé dans le lecteur
  let pendingLoad = null;          // chargement demandé avant que le lecteur soit prêt
  let lyricsData = null;           // {timed, lines}
  let lyricsKey = '';
  let armed = false;               // arrêt automatique sur la ligne cachée
  let stoppedAt = null;            // index de la ligne où la chanson s'est arrêtée
  let blindArmed = false;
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
      c.on('open', () => J.watchConn(c, 'appareil ' + String(c.peer || '').slice(0, 6)));
      c.on('data', m => { c._seen = Date.now(); onConnData(c, m); });
      c.on('close', () => dropConn(c));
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
    if (m.t === 'log' && c._role === 'host') return;                              // l'animateur n'envoie pas son journal à la TV
    if (m.t === 'hi') {
      c._role = m.role === 'player' ? 'player' : 'host';
      if (c._role === 'host') { J.log('conn', 'Animateur connecté'); hosts.add(c); updateConnState(); safeSend(c, { t: 'log', list: ownLogs() }); safeSend(c, { t: 'hello', status: status() }); if (tvFiles().length) safeSend(c, { t: 'mediaLocal', list: tvFiles() }); safeSend(c, { t: 'roster', list: rosterList() }); }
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
      if (old && old !== c) { try { old.close(); } catch (e) {} }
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
    if (m.t === 'answer' || m.t === 'suggest' || m.t === 'voice' || m.t === 'quiz' || m.t === 'joker' || m.t === 'kvote' || m.t === 'log' || m.t === 'lwords' || m.t === 'react') broadcast({ t: 'player', pid: c._pid, msg: m });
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

  /* ---------- Lecteur YouTube ---------- */
  function initPlayer() {
    TCLP.loadYouTube().then(YT => {
      player = new YT.Player('yt', {
        width: '100%', height: '100%',
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0, modestbranding: 1 },
        events: {
          onReady: () => {
            playerReady = true;
            if (pendingLoad) { const p = pendingLoad; pendingLoad = null; load(p); }
          },
          onStateChange: () => sendStatus(),
          onError: e => {
            lastError = { code: e.data, msg: TCLP.YT_ERRORS[e.data] || 'erreur ' + e.data, videoId: video && video.id };
            toast('Vidéo impossible à lire : ' + lastError.msg);
            J.log('video', 'YouTube : ' + lastError.msg + ' (code ' + e.data + ')', lastError.videoId);
            broadcast({ t: 'error', error: lastError });
          }
        }
      });
    });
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
    $('yt').classList.add('hidden');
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

  function load(v) {
    // v : {id, start, end, autoplay} (YouTube), {media, kind, start, autoplay} (fichier importé) ou null (horloge interne)
    lastError = null;
    if (v && v.media) { loadMedia(v); return; }
    stopMedia(); $('yt').classList.remove('hidden');
    if (!v || !v.id) {
      video = null;
      if (playerReady) { try { player.stopVideo(); } catch (e) {} }
      clock.base = v && v.start ? v.start : 0; clock.running = false;
      if (v && v.autoplay) play();
      return;
    }
    if (!playerReady) { pendingLoad = v; video = v; return; }
    video = v;
    const opts = { videoId: v.id, startSeconds: v.start || 0 };
    if (v.end) opts.endSeconds = v.end;
    if (v.autoplay) player.loadVideoById(opts); else player.cueVideoById(opts);
    player.unMute();
  }

  function play() {
    if (isMedia()) { mv.play().catch(() => {}); }
    else if (video) { playerReady && player.playVideo(); }
    else if (!clock.running) { clock.since = performance.now(); clock.running = true; }
  }
  function pause() {
    if (isMedia()) { mv.pause(); }
    else if (video) { playerReady && player.pauseVideo(); }
    else if (clock.running) { clock.base = clockNow(); clock.running = false; }
  }
  function seek(s) {
    s = Math.max(0, s);
    if (isMedia()) { mv.currentTime = s; }
    else if (video) { playerReady && player.seekTo(s, true); }
    else { clock.base = s; clock.since = performance.now(); }
    rearm(s);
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
    switch (m.t) {
      case 'scene': setScene(m.scene); break;
      case 'load': load(m.video); updateStill(); break;
      case 'cue': playCue(m.kind); break;
      case 'sfx': playSfx(m); break;
      case 'play': play(); break;
      case 'pause': pause(); break;
      case 'toggle': isPlaying() ? pause() : play(); break;
      case 'seek': seek(m.s); break;
      case 'rel': seek(now() + m.d); break;
      case 'volume': mv.volume = Math.min(1, Math.max(0, m.v / 100)); if (playerReady) player.setVolume(m.v); break;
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
      time: now(), playing: isPlaying(), videoId: video ? (video.media || video.id) : null,
      duration: isMedia() ? (mv.duration || 0) : (video && playerReady && player.getDuration ? player.getDuration() : 0),
      stopped: stoppedAt,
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
    hide('lobby'); hide('titlecard'); hide('lyrics'); hide('verdict');
    show('corner-code');
    const pw = $('player-wrap');
    pw.classList.remove('off', 'dim');

    // Écran d'accueil / carte titre
    $('joinqr').classList.toggle('hidden', mode !== 'home');
    if (mode === 'home' || mode === 'lobby') {
      pw.classList.add('off');
      if (mode === 'lobby') { show('lobby'); hide('corner-code'); }
      else { show('titlecard'); $('tc-title').textContent = scene.title || '🎤 Viens on chante'; $('tc-sub').textContent = scene.sub || ''; }
    }

    if (mode === 'recap') pw.classList.add('off');
    // Blind test : masque tant que la réponse n'est pas révélée
    const blind = mode === 'blind' ? (scene.blind || {}) : null;
    $('mask').classList.toggle('gone', !(blind && !blind.revealed));
    if (blind) {
      $('mask-label').textContent = 'Blind test';
      $('mask-num').textContent = blind.label || '';
      if (!prev.blind || prev.blind.key !== blind.key || prev.blind.duration !== blind.duration) blindArmed = !!blind.duration;
    }

    // Karaoké
    if (mode === 'karaoke' && scene.karaoke && scene.karaoke.lyricsOn) pw.classList.add('dim');

    // Paroles
    const ly = (mode === 'lyrics' || (mode === 'karaoke' && scene.karaoke && scene.karaoke.lyricsOn)) ? scene.lyrics : null;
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
    renderScores();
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
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }
  // Buzzer de mauvaise réponse : très grave (74 Hz) et rugueux, un coup bref puis un long qui faiblit.
  // BUZZ = force de chaque harmonique, mesurée sur le son modèle choisi par LiLoo (aucun fichier audio dans le dépôt).
  const BUZZ = [100,53,69,23,98,26,7,44,88,56,57,96,84,35,20,70,76,53,21,46,29,22,18,46,54,21,15,47,6,30,35,66,53,51,47,23,34,34,25,50,
    19,30,53,15,18,48,50,24,73,16,19,16,19,14,69,20,19,5,8,28,8,24,28,4,28,13,14,34,15,17,56,40,19,13,11,28,9,11,16,16];
  let buzzWave = null;
  function buzz(t0, dur, vol, fin) {          // fin = volume à la fin, par rapport au début (0 à 1)
    const c = audioCtx(); if (!c) return;
    if (!buzzWave) {
      const re = new Float32Array(BUZZ.length + 1), im = new Float32Array(BUZZ.length + 1);
      BUZZ.forEach((a, i) => { const ph = Math.PI * i * i / BUZZ.length; re[i + 1] = a * Math.cos(ph); im[i + 1] = a * Math.sin(ph); });
      buzzWave = c.createPeriodicWave(re, im);
    }
    const o = c.createOscillator(), g = c.createGain();
    o.setPeriodicWave(buzzWave); o.frequency.value = 74;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(vol * fin, t0 + dur - 0.025); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // Bonne réponse : une montée de harpe, un « wow ! » de public et quelques applaudissements (tout est synthétisé)
  function wow(t0) {
    const c = audioCtx(); if (!c) return;
    const sortie = c.createGain();
    sortie.gain.setValueAtTime(0.0001, t0); sortie.gain.linearRampToValueAtTime(1.7, t0 + 0.16);
    sortie.gain.setValueAtTime(1.7, t0 + 0.55); sortie.gain.exponentialRampToValueAtTime(0.001, t0 + 1.05);
    sortie.connect(c.destination);
    // deux « formants » qui glissent ou → a → ou : c'est ce qui fait entendre « wow » [début, milieu, fin, volume]
    const voix = c.createGain();
    [[320, 800, 380, 1.5], [650, 1250, 720, 1.1]].forEach(([a, b, z, vol]) => {
      const f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.Q.value = 5; g.gain.value = vol;
      f.frequency.setValueAtTime(a, t0); f.frequency.exponentialRampToValueAtTime(b, t0 + 0.38);
      f.frequency.exponentialRampToValueAtTime(z, t0 + 1.0);
      voix.connect(f); f.connect(g); g.connect(sortie);
    });
    [131, 156, 196, 233, 262, 311, 349].forEach((freq, i) => {      // sept personnes, pas tout à fait ensemble
      const o = c.createOscillator(), g = c.createGain(), d = t0 + (i % 3) * 0.03;
      o.type = 'sawtooth'; g.gain.value = 0.09; o.detune.value = (i % 2 ? 1 : -1) * 4 * i;
      o.frequency.setValueAtTime(freq * 0.88, d); o.frequency.exponentialRampToValueAtTime(freq * 1.18, d + 0.4);
      o.frequency.exponentialRampToValueAtTime(freq * 0.92, d + 1.0);
      o.connect(g); g.connect(voix); o.start(d); o.stop(t0 + 1.1);
    });
  }
  // Harpe : montée rapide de cordes pincées qui résonnent ensemble (calculée une fois)
  let harpe = null;
  function harp(t0) {
    const c = audioCtx(); if (!c) return;
    if (!harpe) {
      const sr = c.sampleRate, dur = 1.9;
      harpe = c.createBuffer(1, Math.round(sr * dur), sr);
      const x = harpe.getChannelData(0);
      [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5].forEach((f, n) => {       // do mi sol do mi sol do
        const d = Math.round(sr * n * 0.06);
        for (let k = 1; k <= 7; k++) {            // les harmoniques aiguës s'éteignent plus vite : timbre de corde pincée
          const a = Math.sin(k * Math.PI / 5) / Math.pow(k, 1.5), tau = 0.65 / Math.pow(k, 0.9), w = 2 * Math.PI * f * k / sr;
          for (let i = 0; d + i < x.length; i++) x[d + i] += a * Math.sin(w * i) * Math.exp(-i / (sr * tau)) * Math.min(1, i / (sr * 0.003));
        }
      });
      normaliser(x, 0.9, sr);
    }
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = harpe; g.gain.value = 0.6; s.connect(g); g.connect(c.destination); s.start(t0);
  }
  function normaliser(x, pic, sr) {               // volume maximal fixé, fin adoucie
    let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
    const fin = sr * 0.25;
    for (let i = 0; i < x.length; i++) x[i] *= (pic / (m || 1)) * Math.min(1, (x.length - i) / fin);
  }
  // Applaudissements : une trentaine de personnes, chacune avec le timbre de ses mains et son rythme, dans une salle
  let claps = null;
  function applause(t0) {
    const c = audioCtx(); if (!c) return;
    if (!claps) {
      const sr = c.sampleRate, dur = 1.9;
      claps = c.createBuffer(1, Math.round(sr * dur), sr);
      const x = claps.getChannelData(0);
      for (let p = 0; p < 32; p++) {
        const f = 700 + Math.random() * 1800, r = Math.exp(-Math.PI * f / (1.6 * sr)), a1 = 2 * r * Math.cos(2 * Math.PI * f / sr);
        const loin = 0.25 + Math.random() * 0.75, rythme = 0.19 + Math.random() * 0.09;
        for (let t = Math.random() * 0.25; t < dur - 0.3; t += rythme * (0.9 + Math.random() * 0.2)) {
          const force = loin * (0.7 + Math.random() * 0.3) * Math.min(1, t / 0.3 + 0.35) * Math.min(1, (dur - t) / 0.8);
          const i0 = Math.round(t * sr), tau = sr * (0.002 + Math.random() * 0.003);
          let y1 = 0, y2 = 0;                     // un claquement = souffle très bref qui résonne (la paume des mains)
          for (let i = 0; i < sr * 0.04 && i0 + i < x.length; i++) {
            const y = (Math.random() * 2 - 1) * Math.exp(-i / tau) + a1 * y1 - r * r * y2;
            y2 = y1; y1 = y;
            x[i0 + i] += y * force * (1 - r);
          }
        }
      }
      // l'écho de la salle : quelques réflexions qui lient les claquements entre eux
      for (const [ms, k] of [[17, .35], [29, .3], [43, .25], [61, .2], [89, .15]]) {
        const d = Math.round(sr * ms / 1000);
        for (let i = x.length - 1; i >= d; i--) x[i] += x[i - d] * k;
      }
      normaliser(x, 0.9, sr);
    }
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = claps; g.gain.value = 0.75; s.connect(g); g.connect(c.destination); s.start(t0);
  }
  function victoire(t0) {
    harp(t0); wow(t0 + .45); applause(t0 + .7);
  }
  function playCue(kind) {
    const c = audioCtx(), t = c ? c.currentTime + 0.05 : 0;
    if (c && kind === 'good') {
      victoire(t);
    } else if (c) {
      buzz(t, .135, .6, .9); buzz(t + .17, .53, .65, .45);     // bê ... bêêêê
    }
    const el = $('cue'); el.className = ''; void el.offsetWidth; el.className = kind === 'good' ? 'good' : 'bad';
  }

  /* ---------- Sons d'ambiance (P6) : tous synthétisés en WebAudio, aucun fichier audio ----------
     {t:'sfx', kind, pid?, emo?} : l'animateur décide (anti-abus, interrupteur) ; la TV joue le son et, pour un joueur,
     montre son petit avatar avec l'emoji. */
  let noiseBuf = null;
  function noise(c) {
    if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const x = noiseBuf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  // Foule de voix : n oscillateurs « gorge » passés dans des formants (voyelle), avec glissement de hauteur
  // form = [[fréquence début, fréquence fin, Q, gain]], pitch = [rapport début, milieu, fin], env(g, t0, i) = enveloppe d'une voix
  function crowd(c, t0, dur, { n, f0, spread, form, pitch, amp, env, wave }) {
    const out = c.createGain(); out.gain.value = amp; out.connect(c.destination);
    const bus = c.createGain();
    for (const [fa, fb, q, g] of form) {
      const bp = c.createBiquadFilter(), gg = c.createGain(); bp.type = 'bandpass'; bp.Q.value = q; gg.gain.value = g;
      bp.frequency.setValueAtTime(fa, t0); bp.frequency.exponentialRampToValueAtTime(fb, t0 + dur * .8);
      bus.connect(bp); bp.connect(gg); gg.connect(out);
    }
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), f = f0 * (1 + rnd(-spread, spread)), d = t0 + rnd(0, .12);
      o.type = wave || 'sawtooth';
      o.frequency.setValueAtTime(f * pitch[0], d); o.frequency.exponentialRampToValueAtTime(f * pitch[1], d + dur * .4); o.frequency.exponentialRampToValueAtTime(f * pitch[2], t0 + dur);
      g.gain.value = 0; env(g, d, i);
      o.connect(g); g.connect(bus); o.start(d); o.stop(t0 + dur + .1);
    }
  }
  const swell = (a, s, r, dur, peak = .12) => (g, d) => { g.gain.setValueAtTime(0.0001, d); g.gain.linearRampToValueAtTime(peak, d + a); g.gain.setValueAtTime(peak, d + a + s); g.gain.linearRampToValueAtTime(0.0001, d + Math.min(dur, a + s + r)); };
  const SFX = {
    applause: (c, t) => { applause(t); applause(t + .9); },
    rires: (c, t) => crowd(c, t, 2.2, { n: 9, f0: 210, spread: .45, form: [[800, 700, 5, 1.3], [1250, 1100, 6, .8]], pitch: [1.1, 1, .85], amp: 1.6,
      env: g => { const d0 = t + rnd(0, .25), step = rnd(.15, .21); for (let k = 0, tt = d0; tt < t + 2; k++, tt += step * rnd(.9, 1.1)) { const p = .14 * Math.max(.25, 1 - k * .07); g.gain.setTargetAtTime(p, tt, .008); g.gain.setTargetAtTime(0.0001, tt + .07, .025); } } }),
    huees: (c, t) => crowd(c, t, 2.1, { n: 12, f0: 115, spread: .35, form: [[300, 280, 4, 1.6], [750, 650, 6, .6]], pitch: [1, 1.03, .82], amp: 1.8, env: swell(.35, 1.1, .6, 2.1) }),
    ohnon: (c, t) => crowd(c, t, 1.7, { n: 10, f0: 190, spread: .4, form: [[500, 400, 5, 1.4], [850, 750, 6, .7]], pitch: [1.18, 1.05, .72], amp: 1.8, env: swell(.12, .7, .8, 1.7) }),
    aww: (c, t) => crowd(c, t, 1.7, { n: 8, f0: 250, spread: .3, form: [[850, 320, 5, 1.3], [1300, 800, 6, .6]], pitch: [1, 1.12, .9], amp: 1.6, env: swell(.15, .6, .8, 1.7) }),
    tambour: (c, t) => {                                    // roulement de caisse claire qui monte, puis cymbale + grosse caisse
      const out = c.createGain(); out.gain.value = .9; out.connect(c.destination);
      const n = noise(c), bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = .8;
      n.connect(bp); bp.connect(g); g.connect(out); g.gain.value = 0;
      for (let tt = 0, k = 0; tt < 2.1; tt += .045, k++) { const p = .12 + .55 * (tt / 2.1); g.gain.setValueAtTime(p * rnd(.8, 1), t + tt); g.gain.setTargetAtTime(p * .15, t + tt + .005, .012); }
      g.gain.setValueAtTime(0, t + 2.12); n.start(t); n.stop(t + 3.6);
      const cy = noise(c), hp = c.createBiquadFilter(), cg = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 5000;
      cy.connect(hp); hp.connect(cg); cg.connect(out); cg.gain.setValueAtTime(0.0001, t); cg.gain.setValueAtTime(.7, t + 2.15); cg.gain.exponentialRampToValueAtTime(0.001, t + 3.5); cy.start(t); cy.stop(t + 3.6);
      const k = c.createOscillator(), kg = c.createGain(); k.frequency.setValueAtTime(110, t + 2.15); k.frequency.exponentialRampToValueAtTime(45, t + 2.5);
      kg.gain.setValueAtTime(0.0001, t); kg.gain.setValueAtTime(1, t + 2.15); kg.gain.exponentialRampToValueAtTime(0.001, t + 2.8); k.connect(kg); kg.connect(out); k.start(t); k.stop(t + 2.9);
    },
    suspense: (c, t) => {                                   // cordes graves dissonantes, trémolo, crescendo
      const out = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1600, t + 2.8);
      out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(.5, t + 2.6); out.gain.linearRampToValueAtTime(0.0001, t + 3.1);
      const trem = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 9; lg.gain.value = .5; trem.gain.value = .5;
      lfo.connect(lg); lg.connect(trem.gain); lfo.start(t); lfo.stop(t + 3.2);
      out.connect(lp); lp.connect(trem); trem.connect(c.destination);
      [55, 58.27, 82.41, 87.31, 116.54].forEach(f => [-7, 0, 7].forEach(dt => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; g.gain.value = .06; o.connect(g); g.connect(out); o.start(t); o.stop(t + 3.2); }));
    },
    fanfare: (c, t) => {                                    // cuivres : ta-ta-ta-taaa (sol sol sol do)
      const out = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; out.gain.value = .5; out.connect(lp); lp.connect(c.destination);
      [[0, .13, 392], [.17, .13, 392], [.34, .13, 392], [.51, 1, 523.25]].forEach(([d, len, f]) => [1, 1.26, 1.5].forEach(r => {
        const o = c.createOscillator(), g = c.createGain(), s0 = t + d; o.type = 'sawtooth'; o.frequency.value = f * r;
        g.gain.setValueAtTime(0.0001, s0); g.gain.linearRampToValueAtTime(.16, s0 + .025); g.gain.setValueAtTime(.13, s0 + len - .03); g.gain.linearRampToValueAtTime(0.0001, s0 + len + .06);
        o.connect(g); g.connect(out); o.start(s0); o.stop(s0 + len + .1);
      }));
    },
    trombone: (c, t) => {                                   // trombone triste : wah wah wah waaah
      const out = c.createGain(); out.gain.value = .55; out.connect(c.destination);
      [[0, .45, 233.08], [.5, .45, 220], [1, .45, 207.65], [1.5, 1.1, 196]].forEach(([d, len, f], i) => {
        const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(), s0 = t + d; o.type = 'sawtooth'; o.frequency.value = f;
        lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(350, s0); lp.frequency.linearRampToValueAtTime(1400, s0 + .12); lp.frequency.linearRampToValueAtTime(500, s0 + len);
        if (i === 3) { const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 6; vg.gain.value = 6; v.connect(vg); vg.connect(o.frequency); v.start(s0 + .3); v.stop(s0 + len); }
        g.gain.setValueAtTime(0.0001, s0); g.gain.linearRampToValueAtTime(.5, s0 + .05); g.gain.linearRampToValueAtTime(0.0001, s0 + len);
        o.connect(lp); lp.connect(g); g.connect(out); o.start(s0); o.stop(s0 + len + .05);
      });
    }
  };
  function playSfx(m) {
    const c = audioCtx(), f = SFX[m.kind]; if (!c || !f) return;
    try { f(c, c.currentTime + .05); } catch (e) { console.warn(e); }
    if (m.pid || m.emo) showReact(m);
  }
  function showReact(m) {                                 // petit avatar du joueur (ou seulement l'emoji) qui monte en bas à gauche
    const r = roster.get(m.pid), box = $('reacts'); if (!box) return;
    const d = document.createElement('div'); d.className = 'react';
    d.innerHTML = (r ? `<img src="${srcOf(r.avatar, r.id)}" alt="">` : '') + `<span>${TCLP.esc(String(m.emo || '').slice(0, 4))}</span>` + (r ? `<b>${TCLP.esc(r.pseudo)}</b>` : '');
    box.appendChild(d); setTimeout(() => d.remove(), 3200);
    while (box.children.length > 4) box.firstChild.remove();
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

  /* Couleur et étiquette du jeu affiché (css/theme.css) */
  const ZONES = { karaoke: '🎤 Karaoké', blind: '🎧 Blind test', lyrics: '📝 Tu connais les paroles ?', scores: '🏆 Scores' };
  function setZone() {
    let z = scene.showScores ? 'scores' : scene.mode;
    if (scene.mode === 'recap') z = { 'Karaoké': 'karaoke', 'Blind test': 'blind', 'Paroles': 'lyrics' }[(scene.recap || {}).game] || 'scores';
    $('stage').dataset.zone = ZONES[z] ? z : 'home';
    $('zonetag').textContent = ZONES[z] || '';
    levelTag();
  }

  function renderScores() {
    const pl = scene.players || [], teams = scene.teams || [];
    const entries = pl.length ? pl : teams.map(t => ({ pseudo: t.name, score: t.score }));
    const b = scene.mode === 'blind' ? (scene.blind || {}) : {};
    const q = scene.mode === 'lyrics' && scene.quiz;
    const answered = new Set(q ? (q.open ? q.answered : []) : b.revealed ? [] : (b.answered || []));
    const pts = new Map(((q ? q.results : b.results) || []).map(r => [r.id, r.pts]));
    const cell = p => `<div class="pc">${p.avatar ? `<img src="${srcOf(p.avatar, p.id)}" alt="">` : ''}<span>${TCLP.esc(p.pseudo)}</span><b>${p.score}</b>` +
      (answered.has(p.id) ? '<i class="ck">✓</i>' : '') + (pts.has(p.id) && pts.get(p.id) > 0 ? `<i class="pts">+${pts.get(p.id)}</i>` : '') + '</div>';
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
      sb.innerHTML = entries.map(cell).join(''); sb.classList.toggle('many', entries.length > 6); show('scorebar');
    } else hide('scorebar');
    // hauteur prise par la barre : paroles, bandeau et messages se placent au-dessus
    $('stage').style.setProperty('--sbh', sb.offsetHeight + 'px');
    if (scene.mode === 'recap' && scene.recap) {                       // écran de fin de session : points gagnés pendant la session + total
      const rc = scene.recap, rows = rc.rows || [], cols = rows.length > 16 ? 3 : rows.length > 6 ? 2 : 1;
      $('scores').className = 'layer cols' + cols;
      $('scores').innerHTML = `<h2>${rc.pause ? '⏸ Bilan provisoire' : '🏁 Fin de la session'}</h2><div class="rsub">${TCLP.esc(rc.name)}</div>` + (rows.length ? `<div class="board" style="grid-template-rows:repeat(${Math.ceil(rows.length / cols)},auto)">` + rows.map((t, i) =>
        `<div class="row">${t.avatar ? `<img src="${srcOf(t.avatar, t.id)}" alt="">` : ''}<span>${i === 0 && t.delta > 0 ? '👑 ' : ''}${TCLP.esc(t.pseudo)}</span><b>+${t.delta}</b><i class="tot">${t.score}</i></div>`).join('') + '</div><p class="rleg">+ points de la session · total de la soirée en gris</p>' : '<p>Aucun joueur</p>');
      show('scores');
    } else if (scene.showScores) {
      const sorted = [...entries].sort((a, b) => b.score - a.score);
      const cols = sorted.length > 16 ? 3 : sorted.length > 6 ? 2 : 1;      // tout le monde doit tenir à l'écran
      $('scores').className = 'layer cols' + cols;
      const best = (k, ico) => { const m = Math.max(0, ...sorted.map(p => (p.sc || {})[k] || 0)); return m > 0 ? `<span>${ico} ${sorted.filter(p => ((p.sc || {})[k] || 0) === m).map(p => TCLP.esc(p.pseudo)).join(', ')} <small>(${m})</small></span>` : ''; };
      $('scores').innerHTML = '<h2>🏆 Scores</h2>' + `<div class="best">${best('blind', '🎧')}${best('lyrics', '📝')}${best('karaoke', '🎤')}</div>` + (sorted.length ? `<div class="board" style="grid-template-rows:repeat(${Math.ceil(sorted.length / cols)},auto)">` + sorted.map((t, i) =>
        `<div class="row">${t.avatar ? `<img src="${srcOf(t.avatar, t.id)}" alt="">` : ''}<span>${i === 0 ? '👑 ' : ''}${TCLP.esc(t.pseudo)}</span><b>${t.score}</b>${t.sc ? `<small class="gs">🎧${t.sc.blind || 0} 📝${t.sc.lyrics || 0} 🎤${t.sc.karaoke || 0}</small>` : ''}</div>`).join('') + '</div>' : '<p>Aucun joueur</p>');
      show('scores');
    } else hide('scores');
  }

  /* Ligne cachée : blancs, indices, proposition ou vérification animée */
  function hiddenLineHtml(text) {
    const ly = scene.lyrics || {};
    const truth = TCLP.tokens(text);                  // même découpage que TCLP.compare (apostrophes, traits d'union)
    const glue = (arr, i) => i > 0 && /['’-]$/.test(arr[i - 1]) ? ' cont' : '';     // « n' » + « ai » collés
    if (ly.check) {
      const cmp = TCLP.compare(ly.check.proposal, text);
      return cmp.words.map((r, i) => {
        const c = glue(cmp.words.map(x => x.truth || x.said), i);
        if (i > checkAnim.step) return `<span class="w pending${c}">${TCLP.esc(r.said || '…')}<em>&nbsp;</em></span>`;
        if (r.ok) return `<span class="w good${c}">${TCLP.esc(r.truth)}<em>&nbsp;</em></span>`;
        if (!r.truth) return `<span class="w bad extra"><s>${TCLP.esc(r.said)}</s><em>en trop</em></span>`;
        return `<span class="w bad${c}"><s>${TCLP.esc(r.said || '∅')}</s><em>${TCLP.esc(r.truth || '∅')}</em></span>`;
      }).join('');
    }
    if (ly.revealAll) return truth.map((w, i) => `<span class="w good${glue(truth, i)}">${TCLP.esc(w)}</span>`).join('');
    // Proposition : chaque mot prend sa place dans les blancs, les blancs restants restent visibles, les mots en trop sont signalés
    const prop = TCLP.tokens(ly.proposal || ''), n = ly.hints || 0;
    const cells = truth.map((w, i) => prop[i] ? `<span class="w prop${glue(prop, i)}">${TCLP.esc(prop[i])}</span>`
      : i < n ? `<span class="w good${glue(truth, i)}">${TCLP.esc(w)}</span>`
      : `<span class="w blank" style="width:${Math.max(2, w.length * 1.6)}vw"></span>`);
    for (let i = truth.length; i < prop.length; i++) cells.push(`<span class="w extra">${TCLP.esc(prop[i])}</span>`);
    return cells.join('');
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
    if (hideIdx != null && (ly.check || ly.proposal || ly.revealAll || ly.hints || stoppedAt === hideIdx) && idx < hideIdx) idx = hideIdx;
    if (scene.quiz && hideIdx != null) idx = hideIdx;          // pendant le quiz, la ligne à trouver reste à l'écran
    const rows = [];
    for (let k = -1; k <= 2; k++) {
      const i = idx + k;
      let cls = k < 0 ? 'past' : (k === 0 ? 'cur' : '');
      if (i < 0 || i >= L.length) { rows.push(`<div class="l ${cls}">&nbsp;</div>`); continue; }
      let html;
      if (i === hideIdx && !(ly.revealAll && ly.continued && i < idx)) html = hiddenLineHtml(L[i].text);
      else html = TCLP.esc(L[i].text) || '♪';
      // ne pas montrer les lignes qui suivent la ligne cachée avant la révélation
      if (hideIdx != null && i > hideIdx && !ly.revealAll && !ly.continued) html = '&nbsp;';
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
    const total = TCLP.compare(ly.check.proposal, L[ly.hideIndex].text).words.length;
    const tick = () => {
      checkAnim.step++;
      lastLyricsHtml = ''; renderLyrics();
      if (checkAnim.step < total - 1) checkAnim.timer = setTimeout(tick, 900);
      else broadcast({ t: 'checkDone', id });
    };
    checkAnim.timer = setTimeout(tick, 700);
  }
  function stopCheckAnim() { clearTimeout(checkAnim.timer); checkAnim = { id: null, step: -1, timer: null }; }

  function rearm(s) {
    const ly = scene.lyrics;
    if (scene.mode === 'lyrics' && ly && ly.hideIndex != null && lyricsData && lyricsData.timed && !ly.continued) {
      const tStop = lyricsData.lines[ly.hideIndex].t + (ly.offset || 0);
      if (s < tStop - 0.2) { armed = true; stoppedAt = null; hide('stopflash'); }
    }
  }

  /* ---------- Boucle : arrêts automatiques, compte à rebours, statut ---------- */
  let lastStatus = 0;
  setInterval(() => {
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
      $('countdown').textContent = left != null && !b.revealed ? Math.ceil(left) : '';
      $('eq').classList.toggle('paused', !isPlaying());
      if (blindArmed && !b.revealed && b.duration && t >= end && isPlaying()) {
        pause(); blindArmed = false; broadcast({ t: 'blindEnd' });
      }
    }
    renderLyrics();
    tickQuiz();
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

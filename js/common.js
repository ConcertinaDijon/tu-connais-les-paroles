/* Outils partagés entre l'écran TV et la télécommande. */
const TCLP = (() => {
  const PREFIX = 'tclp-v1-';           // préfixe des identifiants PeerJS
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  function makeCode(n = 4) {
    let s = '';
    for (let i = 0; i < n; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
    return s;
  }

  // Extrait l'identifiant d'une vidéo YouTube depuis une URL ou un ID brut.
  function ytId(s) {
    if (!s) return '';
    s = String(s).trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
    return m ? m[1] : '';
  }

  // Lit "1:23", "83", "1:23.5" -> secondes
  function parseTime(s) {
    if (s === undefined || s === null || s === '') return 0;
    s = String(s).trim();
    if (s.includes(':')) {
      const p = s.split(':').map(Number);
      return p.reduce((a, b) => a * 60 + b, 0) || 0;
    }
    return Number(s.replace(',', '.')) || 0;
  }

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  /* Analyse un texte .lrc (ou du texte brut).
     Retour : { timed: bool, lines: [{t: secondes|null, text}] }  */
  function parseLrc(text) {
    const out = [];
    let offset = 0, timedCount = 0;
    const tagRe = /\[(\d{1,3}):(\d{1,2}(?:[.,]\d{1,3})?)\]/g;
    for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
      const off = raw.match(/^\[offset:\s*([+-]?\d+)\]/i);
      if (off) { offset = Number(off[1]) / 1000; continue; }
      if (/^\[[a-z]+:.*\]\s*$/i.test(raw)) continue;          // [ti:], [ar:] ...
      const times = [];
      let m; tagRe.lastIndex = 0;
      while ((m = tagRe.exec(raw))) times.push(Number(m[1]) * 60 + Number(m[2].replace(',', '.')));
      // retire aussi les balises mot à mot <mm:ss.xx> (format A2/Enhanced LRC)
      const txt = raw.replace(tagRe, '').replace(/<\d{1,3}:\d{1,2}(?:[.,]\d{1,3})?>/g, '').trim();
      if (times.length) {
        timedCount++;
        for (const t of times) out.push({ t: Math.max(0, t - offset), text: txt });
      } else if (txt) {
        out.push({ t: null, text: txt });
      }
    }
    const timed = timedCount > 0;
    let lines = timed ? out.filter(l => l.t !== null) : out;
    if (timed) lines.sort((a, b) => a.t - b.t);
    return { timed, lines };
  }

  // Mots d'une ligne (en conservant la ponctuation pour l'affichage)
  function words(s) { return String(s || '').split(/\s+/).filter(Boolean); }

  // Normalisation pour comparer une proposition aux vraies paroles
  function norm(w) {
    if (w === '&') return 'et';
    return String(w || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
      .replace(/[^a-z0-9]/g, '');
  }
  // Découpage en mots commun aux blancs de la TV, au remplissage et à la vérification :
  // on coupe aussi après les apostrophes et traits d'union (« n'ai » = « n' » + « ai ») ; la ponctuation seule est ignorée.
  function tokens(x) { return String(x || '').split(/\s+|(?<=['’-])/).filter(w => norm(w)); }
  // Indice « initiales » : première lettre (ou premier chiffre) du mot, en majuscule
  const initiale = w => ((String(w).match(/[\p{L}\p{N}]/u) || ['?'])[0]).toUpperCase();
  /* Partie cachée en TCLP (P11) : les `cache` derniers mots de la ligne i (null ou 0 = la ligne entière),
     sur `lignes` lignes (2 en Finale : la ligne i entière et la suivante). Si la ligne a moins de mots que prévu, elle est cachée entière.
     Un « mot » = séparé par des espaces et pas seulement de la ponctuation (« t'aime » compte pour un).
     → {pre (texte visible avant les blancs), parts (texte caché de chaque ligne), truth (tout le texte caché), n (nombre de tokens cachés), lines} */
  function cut(lines, i, cache, lignes) {
    const l = lines && lines[i]; if (!l) return null;
    const w = words(l.text);
    let k = 0;
    if (cache > 0) {
      let c = 0; k = w.length;
      while (k > 0 && c < cache) { k--; if (norm(w[k])) c++; }
      if (c < cache || !w.slice(0, k).some(norm)) k = 0;      // trop court : ligne entière
    }
    const parts = [w.slice(k).join(' ')];
    if (lignes === 2 && lines[i + 1] && tokens(lines[i + 1].text).length) parts.push(lines[i + 1].text);
    const truth = parts.join(' ');
    return { pre: w.slice(0, k).join(' '), parts, truth, n: tokens(truth).length, lines: parts.length };
  }
  /* Options PeerJS. Par défaut : serveur public gratuit de PeerJS (0.peerjs.com).
     Pour utiliser votre propre serveur : localStorage.setItem('tclp-peer', '{"host":"...","port":443,"path":"/","secure":true}')
     Relais réseau (WebRTC) : STUN Google/Twilio ; relais TURN gratuit « Open Relay » de Metered (identifiants calculés
     ici à partir de son secret public, valables 48 h) ; TURN de PeerJS ; et le relais personnel collé dans
     ⚙️ Réglages › Relais (localStorage 'tclp-turn', transmis à la TV par l'animateur). Voir TCLP.turn plus bas. */
  // SHA-1 et HMAC-SHA1 (synchrones : les options PeerJS sont lues sans attendre) pour l'authentification TURN « REST ».
  function sha1(bytes) {
    const l = bytes.length, n = ((l + 8) >> 6) + 1, w = new Uint32Array(n * 16);
    for (let i = 0; i < l; i++) w[i >> 2] |= bytes[i] << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); w[n * 16 - 1] = l * 8;
    let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0; const x = new Uint32Array(80);
    for (let b = 0; b < w.length; b += 16) {
      for (let t = 0; t < 80; t++) x[t] = t < 16 ? w[b + t] : ((v => (v << 1) | (v >>> 31))(x[t - 3] ^ x[t - 8] ^ x[t - 14] ^ x[t - 16]));
      let a = h0, bb = h1, c = h2, d = h3, e = h4;
      for (let t = 0; t < 80; t++) {
        const f = t < 20 ? (bb & c) | (~bb & d) : t < 40 ? bb ^ c ^ d : t < 60 ? (bb & c) | (bb & d) | (c & d) : bb ^ c ^ d;
        const k = t < 20 ? 0x5A827999 : t < 40 ? 0x6ED9EBA1 : t < 60 ? 0x8F1BBCDC : 0xCA62C1D6;
        const tmp = (((a << 5) | (a >>> 27)) + f + e + k + x[t]) >>> 0;
        e = d; d = c; c = (bb << 30) | (bb >>> 2); bb = a; a = tmp;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + bb) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
    }
    const out = new Uint8Array(20); [h0, h1, h2, h3, h4].forEach((v, i) => { out[i * 4] = v >>> 24; out[i * 4 + 1] = (v >>> 16) & 255; out[i * 4 + 2] = (v >>> 8) & 255; out[i * 4 + 3] = v & 255; });
    return out;
  }
  function hmacSha1B64(key, msg) {
    const enc = t => new TextEncoder().encode(t);
    let k = enc(key); if (k.length > 64) k = sha1(k);
    const kp = new Uint8Array(64); kp.set(k);
    const ipad = kp.map(v => v ^ 0x36), opad = kp.map(v => v ^ 0x5c), m = enc(msg);
    const inner = new Uint8Array(64 + m.length); inner.set(ipad); inner.set(m, 64);
    const outer = new Uint8Array(84); outer.set(opad); outer.set(sha1(inner), 64);
    return btoa(String.fromCharCode(...sha1(outer)));
  }
  // Open Relay (Metered) : relais gratuit dont le secret est public (« staticauth », prévu pour Nextcloud Talk).
  function openRelay() {
    if (localStorage.getItem('tclp-openrelay') === '0') return [];
    const user = String(Math.floor(Date.now() / 1000) + 48 * 3600) + ':tclp';
    const h = 'staticauth.openrelay.metered.ca';
    return [{ urls: ['turn:' + h + ':80', 'turn:' + h + ':80?transport=tcp', 'turn:' + h + ':443', 'turn:' + h + ':443?transport=tcp'], username: user, credential: hmacSha1B64('openrelayprojectsecret', user) }];
  }
  function ownTurn() { try { const x = JSON.parse(localStorage.getItem('tclp-turn') || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } }
  /* Liste courte (iPhone en 5G, 25/12) : Firefox signale qu'au-delà de 2 serveurs la découverte ralentit et qu'à 5 ou plus
     « ça pose problème » ; le relais Metered seul en compte 5. On regroupe donc les entrées qui ont les mêmes identifiants
     (une entrée, plusieurs adresses), et quand un relais personnel est réglé on retire les relais gratuits, qui ne
     répondaient plus le 25/12 (Open Relay et PeerJS). */
  function compactIce(list) {
    const out = [];
    for (const x of list) {
      if (!x || !x.urls) continue;
      const urls = [].concat(x.urls).filter(u => typeof u === 'string' && /^(stun|turns?):/.test(u));
      if (!urls.length || (urls.some(u => /^turns?:/.test(u)) && !(x.username && x.credential))) continue;   // TURN sans identifiants : refusé par le navigateur
      const same = out.find(y => (y.username || '') === (x.username || '') && (y.credential || '') === (x.credential || ''));
      if (same) urls.forEach(u => { if (!same.urls.includes(u)) same.urls.push(u); });
      else out.push(Object.assign({ urls: urls.slice() }, x.username ? { username: x.username } : {}, x.credential ? { credential: x.credential } : {}));
    }
    return out;
  }
  const hasTurn = l => l.some(x => [].concat(x.urls || []).some(u => /^turns?:/.test(u)));
  function iceServers() {
    const own = ownTurn();
    return compactIce([
      { urls: ['stun:stun.l.google.com:19302', 'stun:global.stun.twilio.com:3478'] },
      ...own,
      ...(hasTurn(own) ? [] : [...openRelay(),
        { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478', 'turn:eu-0.turn.peerjs.com:3478?transport=tcp', 'turn:us-0.turn.peerjs.com:3478?transport=tcp'], username: 'peerjs', credential: 'peerjsp' }])
    ]);
  }
  function peerOptions() {
    let o = {};
    try { o = JSON.parse(localStorage.getItem('tclp-peer') || '{}') || {}; } catch (e) {}
    return Object.assign({ debug: 1, config: { iceServers: iceServers(), sdpSemantics: 'unified-plan' } }, o);
  }

  /* Liaison robuste vers la TV (animateur et joueurs) : délai limite à chaque essai, nouvel essai automatique avec
     attente croissante, battement de cœur (ping/pong toutes les 4 s, coupure si 14 s de silence) et reprise immédiate
     au retour de veille / d'arrière-plan / du réseau. Une connexion remplacée n'en relance jamais une autre (pas de boucle).
     o = { room(), onOpen(conn), onData(msg), onConn(conn|null), onState({online, kind, msg, tries}) }
     kind : connecting | ok | timeout | notfound | error | lost | silence | noroom
     far (délai dépassé seulement) : ce que la TV a annoncé, voir TCLP.journal.farInfo (null si inconnu) */
  function link(o) {
    const HB = 4000, SILENT = 14000, TIMEOUT = 12000, DELAYS = [1000, 2000, 3000, 5000, 8000, 10000];
    /* TV introuvable (pas encore allumée) : attente croissante jusqu'à 30 s, pause quand la page est cachée,
       et seulement quelques lignes au journal (journal du 24/12 : une nuit d'essais toutes les 6 s le remplissait). */
    const NF_DELAYS = [6000, 6000, 10000, 15000, 20000, 30000];
    let far = null, peer = null, conn = null, online = false, stopped = true, tries = 0, lastRx = 0, notFound = false, nf = 0, timer = null, dog = null, hb = null, leaving = false;
    const noisy = () => nf > 3 && nf % 10 !== 0;           // essais « introuvable » répétés : on n'en note qu'un sur 10
    const J = (k, m) => { if (leaving) return; try { TCLP.journal && TCLP.journal.log(k, m); } catch (e) {} };
    const st = (kind, msg) => {
      if (kind === 'ok') J('conn', 'Connecté à la TV' + (tries > 1 ? ' (essai ' + tries + ')' : ''));
      else if (kind === 'notfound') { if (!noisy()) J('conn', (msg || kind) + ' [notfound, essai ' + tries + (nf > 1 ? ', ' + nf + 'e fois' : '') + ']'); }
      else if (kind !== 'connecting' && kind !== 'noroom') J('conn', (msg || kind) + ' [' + kind + ', essai ' + tries + ']');
      try { o.onState && o.onState({ online, kind, msg: msg || '', tries, far: kind === 'timeout' ? far : null }); } catch (e) { console.warn(e); }
    };
    const delay = () => notFound ? NF_DELAYS[Math.min(Math.max(nf, 1) - 1, NF_DELAYS.length - 1)] : DELAYS[Math.min(Math.max(tries, 1) - 1, DELAYS.length - 1)];
    function killConn() { if (!conn) return; const c = conn; conn = null; c._old = true; try { c.close(); } catch (e) {} o.onConn && o.onConn(null); }
    function killPeer() { if (!peer) return; const p = peer; peer = null; p._old = true; try { p.destroy(); } catch (e) {} }
    function down(kind, msg, rebuild) {
      clearTimeout(dog); online = false; killConn(); if (rebuild) killPeer();
      st(kind, msg);
      clearTimeout(timer);
      if (stopped || (notFound && document.visibilityState === 'hidden')) return;   // page cachée : on reprend au retour (wake)
      timer = setTimeout(attempt, delay());
    }
    let micState = '';                                  // état du micro (Chrome), noté avec les connexions lentes
    function readMic() { try { navigator.permissions.query({ name: 'microphone' }).then(st => { micState = ', micro ' + ({ granted: 'autorisé', denied: 'refusé', prompt: 'pas demandé' }[st.state] || st.state); }, () => {}); } catch (e) {} }
    function attempt() {
      if (stopped || online) return;            // déjà relié entre-temps (« pageshow » juste après l'ouverture) : ne pas couper pour recommencer
      readMic();
      clearTimeout(timer); clearTimeout(dog); tries++;
      if (!o.room()) { st('noroom'); return; }
      st('connecting', 'Connexion à la TV…');
      dog = setTimeout(() => {
        if (online || stopped) return;
        // Où ça bloque ? service de connexion (0.peerjs.com) pas joint, ou liaison directe (WebRTC) qui n'aboutit pas.
        const svc = !peer ? 'service ?' : peer.open ? 'service joint' : peer.disconnected ? 'service perdu' : 'service pas encore joint';
        let wr = 'pas de demande à la TV'; try { if (conn) wr = TCLP.journal ? TCLP.journal.connState(conn) : 'liaison en cours'; } catch (e) {}
        try { far = conn && TCLP.journal && TCLP.journal.farInfo ? TCLP.journal.farInfo(conn) : null; } catch (e) { far = null; }
        notFound = false; down('timeout', 'La connexion à la TV est lente (' + svc + ', ' + wr + micState + ').', tries % 2 === 0);
      }, TIMEOUT);
      if (!peer || peer.destroyed) {
        const p = peer = new Peer(TCLP.peerOptions());
        p.on('open', () => { if (p === peer && !online) openConn(); });
        p.on('disconnected', () => J('peer', 'Service de connexion (signalisation) perdu'));
        p.on('disconnected', () => setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) { try { p.reconnect(); } catch (e) {} } }, 1500));
        p.on('error', e => {
          if (p !== peer) return;
          console.warn('peer error', e.type);
          if (e.type === 'peer-unavailable') nf++;
          if (e.type !== 'peer-unavailable' || !noisy()) J('peer', 'Erreur PeerJS ' + e.type + (e.message ? ' : ' + e.message : ''));
          if (online && conn && conn.open) return;                       // la liaison directe marche : on ignore l'erreur de signalisation
          /* « webrtc » : PeerJS signale ainsi une seule adresse de la TV illisible (ex. nom .local reçu en 4G/5G) ; les autres
             peuvent marcher, on laisse donc la liaison continuer (le délai limite s'en charge) au lieu de tout recommencer. */
          if (e.type === 'webrtc' && conn && !conn._old) return;
          if (e.type === 'peer-unavailable') { notFound = true; down('notfound', 'Écran TV « ' + o.room() + ' » introuvable : la page TV est-elle ouverte avec ce code ?', false); }
          else down('error', 'Problème de connexion (' + e.type + ').', true);
        });
      } else if (peer.open) openConn();
      else if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} }
    }
    function openConn() {
      killConn();
      const c = conn = peer.connect(TCLP.PREFIX + o.room(), { reliable: true });
      try { TCLP.journal && TCLP.journal.watchConn(c, 'TV'); } catch (e) {}
      c.on('open', () => {
        if (c !== conn) return;
        clearTimeout(dog); online = true; tries = 0; notFound = false; nf = 0; lastRx = Date.now();
        o.onConn && o.onConn(c); startHb(); st('ok');
        o.onOpen && o.onOpen(c);
      });
      c.on('data', m => { if (c !== conn) return; lastRx = Date.now(); if (m && m.t === 'pong') return; o.onData && o.onData(m); });
      c.on('close', () => { if (c === conn) down('lost', 'Connexion à la TV perdue.', false); });
      c.on('error', () => { if (c === conn) down('lost', 'Connexion à la TV perdue.', false); });
    }
    function startHb() {
      clearInterval(hb);
      hb = setInterval(() => {
        if (!online || !conn) return;
        if (Date.now() - lastRx > SILENT) { down('silence', 'La TV ne répond plus.', true); return; }
        try { conn.send({ t: 'ping' }); } catch (e) {}
      }, HB);
    }
    function probe() {                                  // retour de veille : la liaison répond-elle encore ?
      if (!online || !conn) return;
      const t0 = Date.now();
      try { conn.send({ t: 'ping' }); } catch (e) { return down('lost', 'Connexion à la TV perdue.', true); }
      setTimeout(() => { if (online && lastRx < t0) down('silence', 'La TV ne répond plus.', true); }, 5000);
    }
    function wake() {
      if (stopped) return;
      if (online) probe();
      else { tries = 0; clearTimeout(timer); timer = setTimeout(attempt, 300); }
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
    window.addEventListener('online', wake); window.addEventListener('pageshow', () => { leaving = false; wake(); }); window.addEventListener('focus', wake);
    window.addEventListener('pagehide', () => { leaving = true; });   // rechargement / fermeture : la coupure qui suit n'est pas une panne
    return {
      start() { stopped = false; tries = 0; notFound = false; nf = 0; if (!online) attempt(); },
      retry() { stopped = false; tries = 0; notFound = false; nf = 0; clearTimeout(timer); clearTimeout(dog); online = false; killConn(); killPeer(); attempt(); },
      stop() { stopped = true; online = false; clearTimeout(timer); clearTimeout(dog); clearInterval(hb); killConn(); },
      send(m) { if (conn && conn.open) { try { conn.send(m); return true; } catch (e) {} } return false; },
      conn: () => conn,
      online: () => online
    };
  }

  // Titre ou artiste sans accents, majuscules, articles ni parenthèses : clé des listes et de la synchro
  function simplify(s) {
    return String(s || '').toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\b(feat|ft|featuring)\b.*$/, ' ')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' et ').replace(/œ/g, 'oe')
      .replace(/[^a-z0-9 ]/g, ' ').replace(/\b(le|la|les|l|un|une|the|a|de|du|des|d)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* ---------- Orthographe souple (P25) ----------
     Blind test : fuzzy (réponse écrite) et inText (texte dicté) ; TCLP : compare (mot à mot).
     simplify sert aussi de clé pour la synchro et les listes : ne pas la changer, tout le reste passe par « formes ». */
  const LANGUES = { fr: { nom: 'français', voix: 'fr-FR' }, en: { nom: 'anglais', voix: 'en-US' }, pt: { nom: 'portugais', voix: 'pt-PT' } };
  // Nombre (0 à 9999) → façons de le dire, sans espaces ni accents : [français…, anglais…, portugais…]
  function nombre(chiffres) {
    const n = Number(chiffres); if (!/^\d{1,4}$/.test(chiffres)) return [];
    const U = { fr: 'zero un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dixsept dixhuit dixneuf'.split(' '),
      en: 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '),
      pt: 'zero um dois tres quatro cinco seis sete oito nove dez onze doze treze catorze quinze dezasseis dezassete dezoito dezanove'.split(' ') };
    const D = { fr: ',,vingt,trente,quarante,cinquante,soixante,soixante,quatrevingt,quatrevingt'.split(','),
      en: ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(','), pt: ',,vinte,trinta,quarenta,cinquenta,sessenta,setenta,oitenta,noventa'.split(',') };
    const CP = ',cento,duzentos,trezentos,quatrocentos,quinhentos,seiscentos,setecentos,oitocentos,novecentos'.split(',');
    const fr = x => { if (x < 20) return U.fr[x];
      if (x < 100) { const d = Math.floor(x / 10), base = d === 7 || d === 9 ? d - 1 : d, r = x - base * 10;
        return D.fr[d] + (!r ? (d === 8 ? 's' : '') : ((r === 1 || r === 11) && d < 8 ? 'et' : '') + U.fr[r]); }
      const g = x < 1000 ? 100 : 1000, q = Math.floor(x / g), r = x % g;
      return (q > 1 ? fr(q) : '') + (g === 100 ? 'cent' + (q > 1 && !r ? 's' : '') : 'mille') + (r ? fr(r) : ''); };
    const en = x => { if (x < 20) return U.en[x]; if (x < 100) return D.en[Math.floor(x / 10)] + (x % 10 ? U.en[x % 10] : '');
      const g = x < 1000 ? 100 : 1000, r = x % g; return en(Math.floor(x / g)) + (g === 100 ? 'hundred' : 'thousand') + (r ? en(r) : ''); };
    const pt = x => { if (x < 20) return U.pt[x]; if (x < 100) return D.pt[Math.floor(x / 10)] + (x % 10 ? 'e' + U.pt[x % 10] : '');
      if (x === 100) return 'cem'; if (x < 1000) return CP[Math.floor(x / 100)] + (x % 100 ? 'e' + pt(x % 100) : '');
      const q = Math.floor(x / 1000), r = x % 1000; return (q > 1 ? pt(q) : '') + 'mil' + (r ? (r < 100 || r % 100 === 0 ? 'e' : '') + pt(r) : ''); };
    const s = [fr(n), en(n), pt(n)];
    if (n >= 1100 && n < 2000) s.push(fr(Math.floor(n / 100)) + 'cent' + (n % 100 ? fr(n % 100) : 's'));                        // dix-neuf cent…
    if (n >= 1100 && n % 100 > 9) s.push(en(Math.floor(n / 100)) + en(n % 100));                                               // nineteen eighty
    s.push(...s.filter(x => /(vingt|cent)s$/.test(x)).map(x => x.slice(0, -1)));
    return s.concat({ 1: ['une', 'uma'], 2: ['duas', 'to', 'too'], 4: ['for'] }[n] || []);
  }
  const dbl = s => s.replace(/(.)\1+/g, '$1');            // lettres doublées ou oubliées : « appeler » = « apeler »
  // Distance d'édition ; deux lettres voisines inversées comptent pour une seule faute
  function lev(a, b) {
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let av = null, prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (av && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], av[j - 2] + 1);
      }
      av = prev; prev = cur;
    }
    return prev[n];
  }
  // base = longueur qui donne droit à l'erreur (1 faute par tranche de 5 lettres), celle de t par défaut
  const pres = (g, t, base) => { const l = Math.min(t.length, base === undefined ? 99 : base), max = Math.floor(l / 5);
    return g === t || (t.length > 3 && dbl(g) === dbl(t)) || lev(g, t) <= max || (l >= 8 && lev(dbl(g), dbl(t)) <= Math.floor(l / 5)); };
  /* Écritures possibles d'un titre ou d'un artiste, en listes de mots : sans les articles ni les parenthèses (simplify), avec tout, et
     sans l'article du début (« O Bicho », « Os Carrapatos »). « & » = « et » = « and » = « e » ; « n° » = « number ». */
  function formes(s) {
    const net = String(s || '').replace(/[()\[\]]/g, ' ');
    const brut = net.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' et ').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
    const ecrit = x => x.replace(/(\d)(?=[a-z])|([a-z])(?=\d)/g, '$1$2 ').replace(/\b(and|e)\b/g, 'et').replace(/\b(numero|number)\b/g, 'no');
    const l = [simplify(s), simplify(net)].map(ecrit);
    const sansArticle = x => x.replace(/^(o|os|as|um|uma|an) (?=.)/, '');
    const souples = [...new Set(l.concat(l.map(sansArticle)))].filter(Boolean), tout = ecrit(brut);
    const out = souples.map(x => { const m = x.split(' '); m.perdu = /\bune?\b/.test(tout) && !/\bune?\b/.test(x); return m; });   // « … vingt-un » privé de son « un »
    // avec tous les articles : sans droit à l'erreur (« Sur la route » n'est pas « Sur ma route »)
    if (tout && !souples.includes(tout)) { const m = tout.split(' '); m.base = 0; out.push(m); }
    return out;
  }
  // Deux suites de mots : un nombre doit être le bon (« Song 3 » n'est pas « Song 2 »), le reste tolère les petites fautes
  function memesMots(g, t, base) {
    const cg = g.filter(w => /^\d+$/.test(w)), ct = t.filter(w => /^\d+$/.test(w));
    if (!cg.length && !ct.length) return pres(g.join(''), t.join(''), base);
    if (ct.length && g.perdu) return false;
    if (cg.length && ct.length) return cg.join() === ct.join() && pres(g.join(''), t.join(''), base);
    const [ch, mots] = cg.length ? [g, t] : [t, g], n = cg.length || ct.length, autre = mots.join('');   // chiffres d'un côté, lettres de l'autre
    if (n > 2) return false;
    const reste = ch.filter(w => !/^\d+$/.test(w)).join('').length;            // le nombre lui-même doit être exact
    let essais = [''];
    for (const w of ch) {
      const noms = /^\d+$/.test(w) ? nombre(w).filter(x => autre.includes(x)) : [w];
      essais = essais.flatMap(e => noms.map(x => e + x));
    }
    return essais.some(e => cg.length ? pres(e, autre, reste) : pres(autre, e, reste));
  }
  // « a / b » : l'un, l'autre ou l'ensemble (« AC/DC »)
  const choix = truth => { const l = String(truth || '').split(/\s*[\/;]\s*/); return [...l, ...(l.length > 1 ? [truth] : [])].map(formes); };
  // Artiste : une partie du nom suffit si tous les mots donnés en font partie, dont un d'au moins 4 lettres (« Goldman », « Céline Dion »)
  const partie = (g, t) => { const m = g.filter(w => w !== 'et'); return m.some(w => w.length >= 4) && m.every(w => t.some(x => x === w || (x.length >= 4 && w.length >= 4 && pres(w, x)))); };
  // Réponse écrite d'un joueur (blind test). « a / b » dans la vérité = plusieurs réponses acceptées ; partial = true pour les artistes.
  function fuzzy(guess, truth, partial) {
    const G = formes(guess); if (!G.length) return false;
    return choix(truth).some(T => T.some(t => G.some(g => memesMots(g, t, t.base) || (partial && (partie(g, t) || partie([g.join('')], t))))));
  }
  // Le texte entendu (reconnaissance vocale) contient-il le titre / l'artiste ? Mots entiers, petites fautes tolérées.
  // partial = true (artistes) : un mot de 4+ lettres du nom suffit.
  function inText(text, truth, partial) {
    const X = formes(text); if (!X.length) return false;
    return choix(truth).some(T => T.some(t => X.some(x => {
      const plus = t.some(w => /^\d+$/.test(w)) ? 7 : 1;                   // « 1980 » peut être entendu en 5 mots
      const moins = x.some(w => /^\d+$/.test(w)) ? 6 : 1;
      for (let n = Math.max(1, t.length - moins); n <= t.length + plus; n++)
        for (let i = 0; i + n <= x.length; i++) if (memesMots(x.slice(i, i + n), t, t.base)) return true;
      return !!partial && t.some(w => w.length >= 4 && x.some(y => pres(y, w)));
    })));
  }

  /* TCLP, mot à mot : un mot presque juste compte juste, mais jamais un autre mot qui existe (« voie » pour « voix »).
     o = { lang (langue de la chanson), dico: {fr, en, pt} → fonction mot normalisé → vrai si le mot existe } (js/dico.js, chez l'animateur).
     Sans dictionnaire : accents, majuscules, ponctuation, apostrophes, « & » et nombres seulement.
     Retour : words = une entrée par mot à trouver (même découpage que les blancs de la TV), puis les mots en trop. */
  function compare(proposal, truth, o) {
    const { lang = 'fr', dico = {} } = o || {}, P = tokens(proposal), T = tokens(truth), res = [];
    const existe = (p, t) => {                             // mot inconnu de la langue de la chanson (ex. anglais dans une chanson française) : on cherche dans les trois
      const d = dico[lang]; if (!d) return true;
      return d(p) || (!d(t) && Object.keys(dico).some(k => dico[k](p)));
    };
    const et = w => w === 'and' || (w === 'e' && lang === 'pt') ? 'et' : w;
    const chiffres = (a, b) => /^\d+$/.test(a) && nombre(a).includes(b);
    const exact = (a, b) => a === b || et(a) === et(b) || chiffres(a, b) || chiffres(b, a);
    const faute = (p, t, colles) => {
      if (t.length < 4 || p.length < 3 || /\d/.test(p + t)) return false;
      const max = t.length < 8 ? 1 : t.length < 13 ? 2 : 3;
      return (dbl(p) === dbl(t) || lev(p, t) <= max) && !(colles ? !dico[lang] || dico[lang](p) : existe(p, t));
    };
    const colle = (l, i, n) => l.slice(i, i + n).map(norm).join('');
    const lie = (l, i, n) => l.slice(i, i + n - 1).some(w => /['’-]$/.test(w));       // apostrophe ou trait d'union à l'intérieur
    // Mots collés ou coupés autrement : « jai » = « j'ai », « aujour d'hui » = « aujourd'hui », « 22 » = « vingt-deux » → [mots dits, mots de la ligne]
    const groupe = (i, j) => {
      for (let n = 1; n <= 8; n++) for (let m = 1; m <= 8; m++) {
        if ((n === 1 && m === 1) || i + n > P.length || j + m > T.length) continue;
        const a = colle(P, i, n), b = colle(T, j, m);
        if ((n === 1 && chiffres(a, b)) || (m === 1 && chiffres(b, a))) return [n, m];
        if (n > 3 || m > 3) continue;
        const coupe = P.slice(i, i + n).some(w => !existe(norm(w), norm(w)));
        if (a === b && (n === 1 ? lie(T, j, m) || coupe : lie(P, i, n) || coupe)) return [n, m];
        if (n === 1 && lie(T, j, m) && faute(a, b, true)) return [n, m];
      }
      return null;
    };
    let i = 0, j = 0;
    while (j < T.length) {
      const p = P[i], t = T[j], a = norm(p), b = norm(t);
      let g = null;
      if (p && !exact(a, b) && !(g = groupe(i, j)) && !faute(a, b)) { res.push({ said: p, truth: t, ok: false }); i++; j++; continue; }
      if (!p) { res.push({ said: '', truth: t, ok: false }); j++; continue; }
      const [n, m] = g || [1, 1];
      for (let k = 0; k < m; k++) res.push({ said: k ? '' : P.slice(i, i + n).join(' '), truth: T[j + k], ok: true });
      i += n; j += m;
    }
    for (; i < P.length; i++) res.push({ said: P[i], truth: '', ok: false });
    return { words: res, win: res.length > 0 && res.every(r => r.ok) };
  }
  function newId(n = 12) {
    const a = 'abcdefghijklmnopqrstuvwxyz0123456789'; let s = '';
    for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)];
    return s;
  }

  function uid() { return Math.random().toString(36).slice(2, 10); }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Charge l'API YouTube IFrame une seule fois
  let ytPromise = null;
  function loadYouTube() {
    if (ytPromise) return ytPromise;
    ytPromise = new Promise(resolve => {
      if (window.YT && window.YT.Player) return resolve(window.YT);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev && prev(); resolve(window.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    });
    return ytPromise;
  }

  const YT_ERRORS = {
    2: 'identifiant de vidéo invalide',
    5: 'erreur du lecteur HTML5',
    100: 'vidéo introuvable ou privée',
    101: 'intégration interdite par le propriétaire',
    150: 'intégration interdite par le propriétaire',
    153: 'lecteur refusé (page ouverte sans adresse web, ou référent manquant)'
  };

  // Version des fichiers de l'appli : à changer quand la TV doit être rechargée pour profiter d'une nouveauté.
  // La TV l'envoie dans son statut ; l'animateur prévient si la TV a une version différente (page restée ouverte).
  /* ---------- Blind test : jamais deux titres de suite du même artiste (P22) ----------
     « Rihanna feat. Jay-Z » et « Jay-Z », ou « Maître Gims » et « Gims », comptent comme le même artiste.
     Même règle dans tools/make_listes.py : garder les deux d'accord. */
  const artistes = a => { const l = String(a || '').toLowerCase().replace(/[()\[\]]/g, ' ')
    .split(/\s*[\/;&+,]\s*|\s+(?:et|and|avec|with|feat|ft|featuring|vs|x)\b\.?\s*/).map(x => simplify(x)).filter(Boolean); return l.length ? l : [simplify(a)].filter(Boolean); };
  const memeNom = (a, b) => { if (a === b) return true;
    const x = a.split(' '), y = b.split(' '), [c, l] = x.length <= y.length ? [x, y] : [y, x];
    return c.some(m => m.length >= 4) && c.every(m => l.includes(m)); };
  const memeArtiste = (a, b) => { const y = artistes(b); return artistes(a).some(n => y.some(m => memeNom(n, m))); };
  /* Réordonne une liste en la changeant le moins possible. nom(x) = artiste ; avant = artiste du titre qui précède la liste.
     Un artiste trop présent (thème « Spécial … ») peut encore se suivre : il n'y a alors pas d'autre ordre possible. */
  function espacer(liste, nom, avant) {
    const noms = [...new Set(liste.map(x => nom(x) || ''))], ix = new Map(noms.map((n, i) => [n, i]));
    const decoupe = noms.map(artistes), pareil = noms.map((_, i) => decoupe.map(b => decoupe[i].some(n => b.some(m => memeNom(n, m)))));
    const reste = liste.map(x => ({ x, k: ix.get(nom(x) || '') })), sortie = [];
    const compte = noms.map((_, i) => reste.reduce((n, e) => n + (pareil[i][e.k] ? 1 : 0), 0));      // titres restants du même artiste
    const suit = (a, b) => !!a && pareil[a.k][b.k];
    const debut = e => avant != null && memeArtiste(avant, nom(e.x));
    while (reste.length) {
      const der = sortie[sortie.length - 1], libre = e => der ? !suit(der, e) : !debut(e);
      let i = reste.findIndex(e => libre(e) && compte[e.k] * 2 > reste.length);      // artiste à placer maintenant, sinon il en restera trop
      if (i < 0) i = reste.findIndex(libre);
      if (i < 0) i = 0;
      const [e] = reste.splice(i, 1); sortie.push(e);
      noms.forEach((_, j) => { if (pareil[j][e.k]) compte[j]--; });
    }
    for (let i = 1; i < sortie.length; i++) {            // reste un voisinage : chercher une autre place
      if (!suit(sortie[i - 1], sortie[i])) continue;
      const e = sortie[i], sans = sortie.filter((_, j) => j !== i);
      if (i < sans.length && suit(sans[i - 1], sans[i])) continue;
      for (let j = 0; j <= sans.length; j++) {
        if ((j ? suit(sans[j - 1], e) : debut(e)) || (j < sans.length && suit(e, sans[j]))) continue;
        sans.splice(j, 0, e); sortie.splice(0, sortie.length, ...sans); break;
      }
    }
    return sortie.map(e => e.x);
  }
  const VERSION = '2027-01-01c';
  // Pluie de paillettes (P35) sur la TV ou sur un téléphone : n petits carrés animés en CSS, retirés tout seuls
  function paillettes(n) {
    const d = document.createElement('div'); d.className = 'paillettes'; const C = ['#ffd166', '#ff5fa2', '#2fd8f5', '#fff', '#b388ff', '#2ee88f'];
    for (let i = 0; i < (n || 70); i++) { const e = document.createElement('i'), t = .6 + Math.random() * 1.1; e.style.cssText = `left:${Math.random() * 100}%;background:${C[i % C.length]};transform:scale(${t});animation-delay:${Math.random() * 1.3}s;animation-duration:${1.6 + Math.random() * 1.2}s`; d.appendChild(e); }
    document.body.appendChild(d); setTimeout(() => d.remove(), 4300);
  }
  /* Date ('2026-12-31', ou un instant) au format JJ/MM/AAAA, partout dans l'appli (demande de LiLoo) ; ne dépend pas de la langue du téléphone */
  const dateFr = d => { const j = new Date(/^\d{4}-\d\d-\d\d$/.test(d) ? d + 'T12:00:00' : d); return isNaN(j) ? '' : [String(j.getDate()).padStart(2, '0'), String(j.getMonth() + 1).padStart(2, '0'), j.getFullYear()].join('/'); };
  /* Saisie JJ/MM/AAAA → 'AAAA-MM-JJ', ou '' si la date n'existe pas */
  const dateIso = t => { const m = String(t).trim().match(/^(\d{1,2})\D+(\d{1,2})\D+(\d{4})$/); if (!m) return ''; const [, j, mo, a] = m.map(Number), d = new Date(a, mo - 1, j, 12); return d.getMonth() === mo - 1 && d.getDate() === j ? `${a}-${String(mo).padStart(2, '0')}-${String(j).padStart(2, '0')}` : ''; };
  /* Équipes : couleurs, dans l'ordre de création */
  const COUL_EQ = ['#ff5c5c', '#4da3ff', '#2ee88f', '#ffb627', '#c58bff', '#ff8ad1', '#2fd8f5', '#ff9f5c', '#b5e61d', '#f5f5f5', '#9aa7ff', '#d4a373'];
  return { VERSION, paillettes, dateFr, dateIso, COUL_EQ, LANGUES, memeArtiste, espacer, simplify, fuzzy, inText, newId, peerOptions, iceServers, compactIce, openRelay, ownTurn, hmacSha1B64, link, PREFIX, makeCode, ytId, parseTime, fmt, parseLrc, words, tokens, initiale, norm, cut, compare, uid, esc, loadYouTube, YT_ERRORS };
})();

/* Points affichés « à la française » : demi-points possibles (P10, TCLP : 2,5), virgule décimale, pas de ,0 inutile. */
// Alerte affichée pendant la notation, sur les téléphones seulement, jamais sur la TV (texte et choix de LiLoo, 29/12/2026)
TCLP.ALERTE_NOTE = '⚠️ Attention, la notation doit être honnête, nous ne sommes pas dans 4 mariages pour une lune de miel, en cas d\'abus vous prenez le risque d\'être éliminé (de ce monde, pas seulement du jeu !)';
/* Grille de notes 0 à 20 (karaoké, P26), commune au joueur et à la télécommande : un toucher = une note envoyée. Reconstruite
   seulement si elle n'existe pas encore, pour ne pas perdre un toucher pendant un rafraîchissement. */
TCLP.notes20 = (el, choisie, ouverte, onNote) => {
  if (!el.children.length) el.innerHTML = Array.from({ length: 21 }, (_, n) => `<button type="button" data-n="${n}" aria-label="${n} sur 20">${n}</button>`).join('');
  for (const b of el.children) {
    const n = Number(b.dataset.n), on = n === choisie;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.disabled = !ouverte; b.onclick = () => onNote(n);
  }
};
// Plusieurs chanteurs : choisir qui l'on note. l = [{id, nom, n (note déjà donnée)}], vide = rien à choisir
TCLP.chanteurs20 = (el, l, qui, onQui) => {
  const h = l.map(x => `<button type="button" class="btn s ${x.id === qui ? 'act ok' : ''}" data-q="${TCLP.esc(x.id)}" aria-pressed="${x.id === qui}">🎤 ${TCLP.esc(x.nom)}${x.n == null ? '' : ' <b>' + x.n + '</b>'}</button>`).join('');
  if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
  el.onclick = e => { const b = e.target.closest('[data-q]'); if (b) onQui(b.dataset.q); };
};
TCLP.fmtPts = n => String(Math.round((Number(n) || 0) * 10) / 10).replace('.', ',');

/* Relais personnel (TURN), collé dans ⚙️ Réglages › Relais : soit le lien de l'API Metered
   (https://xxx.metered.live/api/v1/turn/credentials?apiKey=…, relu à chaque ouverture), soit le bloc « iceServers »
   (JSON ou code JavaScript copié du tableau de bord). Stocké dans localStorage 'tclp-turn' (liste) et 'tclp-turn-url'. */
TCLP.turn = {
  parse(text) {
    const t = String(text || '').trim();
    if (!t) return { list: [] };
    const url = t.match(/https:\/\/[^\s"']+\/turn\/credentials\?apiKey=[^\s"']+/);
    if (url) return { url: url[0] };
    try { const j = JSON.parse(t); const l = Array.isArray(j) ? j : j.iceServers; if (Array.isArray(l) && l.length) return { list: l }; } catch (e) {}
    // Code JavaScript : { urls: "…", username: "…", credential: "…" }, …
    const list = [];
    for (const b of t.split(/\}\s*,?/)) {
      const urls = [...b.matchAll(/urls?\s*:\s*(\[[^\]]*\]|["'][^"']+["'])/g)].map(m => (m[1].match(/["']([^"']+)["']/g) || []).map(x => x.slice(1, -1))).flat();
      const u = (b.match(/username\s*:\s*["']([^"']+)["']/) || [])[1], c = (b.match(/credential\s*:\s*["']([^"']+)["']/) || [])[1];
      if (urls.length) list.push(Object.assign({ urls }, u ? { username: u } : {}, c ? { credential: c } : {}));
    }
    return list.length ? { list } : { error: 'Format non reconnu : collez le lien de l\'API Metered ou le bloc « iceServers ».' };
  },
  async fetchUrl(url) {
    const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
    const l = await r.json(); if (!Array.isArray(l) || !l.length) throw new Error('réponse vide');
    return l;
  },
  async save(text) {
    const p = this.parse(text);
    if (p.error) throw new Error(p.error);
    localStorage.setItem('tclp-turn-maj', String(Date.now()));              // pour la synchronisation (le plus récent gagne)
    if (p.url) { const l = await this.fetchUrl(p.url); localStorage.setItem('tclp-turn-url', p.url); localStorage.setItem('tclp-turn', JSON.stringify(l)); return l; }
    localStorage.removeItem('tclp-turn-url');
    if (p.list.length) localStorage.setItem('tclp-turn', JSON.stringify(p.list)); else localStorage.removeItem('tclp-turn');
    return p.list;
  },
  // Ce qui part dans le dépôt privé (relais.json) : le lien de l'API, sinon la liste ; et sa date
  exporter() { const url = localStorage.getItem('tclp-turn-url'); return { maj: Number(localStorage.getItem('tclp-turn-maj')) || 0, url: url || '', list: url ? [] : TCLP.ownTurn() }; },
  async importer(r) {
    if (!r || !(r.maj > 0)) return false;
    localStorage.setItem('tclp-turn-maj', String(r.maj));
    if (r.url) { localStorage.setItem('tclp-turn-url', r.url); try { localStorage.setItem('tclp-turn', JSON.stringify(await this.fetchUrl(r.url))); } catch (e) {} }
    else { localStorage.removeItem('tclp-turn-url'); if (Array.isArray(r.list) && r.list.length) localStorage.setItem('tclp-turn', JSON.stringify(r.list)); else localStorage.removeItem('tclp-turn'); }
    return true;
  },
  async refresh() { const u = localStorage.getItem('tclp-turn-url'); if (!u) return; try { localStorage.setItem('tclp-turn', JSON.stringify(await this.fetchUrl(u))); } catch (e) {} },
  // Essai réel : le navigateur obtient-il une adresse de relais avec ces serveurs ? → nombre d'adresses « relay »
  async test(servers, ms = 8000) {
    const pc = new RTCPeerConnection({ iceServers: servers, iceTransportPolicy: 'relay' }); let n = 0;
    pc.onicecandidate = e => { if (e.candidate && / typ relay/.test(e.candidate.candidate)) n++; };
    pc.createDataChannel('t'); await pc.setLocalDescription(await pc.createOffer());
    await new Promise(r => { const t = setTimeout(r, ms); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }; });
    pc.close(); return n;
  }
};
TCLP.turn.refresh();

/* Chrome (surtout sur Android) cache l'adresse locale du téléphone derrière un nom « xxxx.local » (mDNS) dans WebRTC,
   et Chrome Android ne sait pas lire ces noms : deux appareils qui les cachent tous les deux (ex. joueur Chrome + TV Firefox)
   ne trouvent pas le chemin direct, même sur le même Wi-Fi (journal du 24/12). Une fois le micro autorisé pour le site,
   Chrome donne la vraie adresse locale et la liaison directe marche. Firefox : rien à faire ici.
   needed() : vrai si ça peut aider (pas Firefox, micro pas encore autorisé) ; ask() : demande le micro et le libère aussitôt. */
TCLP.iceUnmask = {
  async needed() {
    if (/Firefox|FxiOS/.test(navigator.userAgent) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    try { const st = await navigator.permissions.query({ name: 'microphone' }); return st.state !== 'granted'; } catch (e) { return true; }
  },
  async ask() {
    const J = m => { try { TCLP.journal && TCLP.journal.log('ice', m); } catch (e) {} };
    try {
      const s = await Promise.race([navigator.mediaDevices.getUserMedia({ audio: true }), new Promise((_, no) => setTimeout(() => no({ name: 'pas de réponse' }), 20000))]);
      s.getTracks().forEach(t => t.stop());
      J('Micro autorisé : adresse locale visible pour la liaison directe'); return true;
    } catch (e) { J('Micro refusé (' + (e && e.name || e) + ') : liaison directe peut-être impossible sur Chrome'); return false; }
  }
};

/* Empêche l'écran de se mettre en veille (Wake Lock). Sans effet si le navigateur ne le permet pas.
   Le verrou est perdu quand la page passe en arrière-plan : on le redemande au retour ou au toucher suivant. */
TCLP.keepAwake = function () {
  let lock = null, pending = false;
  const ask = async () => {
    if (!navigator.wakeLock || pending || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
    pending = true;
    try { lock = await navigator.wakeLock.request('screen'); } catch (e) {}   // refusé (batterie faible…) : on réessaiera
    pending = false;
  };
  for (const ev of ['visibilitychange', 'pointerdown', 'keydown']) document.addEventListener(ev, ask);
  ask();
};

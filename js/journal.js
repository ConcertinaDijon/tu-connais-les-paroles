/* Journal des problèmes (TV, animateur, joueurs) : connexions, erreurs PeerJS / WebRTC, vidéo, JavaScript.
   Stockage local limité (500 entrées) qui survit au rechargement : localStorage['tclp-journal'].
   La TV et les joueurs envoient leurs entrées à l'animateur ({t:'log', list}) ; l'animateur les fusionne (sans doublon, par id).
   Jamais de paroles, de photo ni de clé GitHub : seuls nos propres messages courts sont notés, et ils sont nettoyés. */
(() => {
  // La page joueur a son journal à part : l'animateur peut l'ouvrir dans un 2e onglet, sans que les deux s'écrasent.
  const KEY = document.body.classList.contains('player') ? 'tclp-journal-joueur' : 'tclp-journal', MAX = 500;
  let ctx = { role: '?', room: () => '', pseudo: () => '' };
  const subs = [];
  let list = [], clearedAt = Number(localStorage.getItem(KEY + '-vide')) || 0;
  try { list = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(list)) list = []; } catch (e) { list = []; }

  function browser() {
    const u = navigator.userAgent || '';
    const os = /Android/.test(u) ? 'Android' : /iPhone|iPad|iPod/.test(u) ? 'iOS' : /CrOS/.test(u) ? 'ChromeOS' : /Windows/.test(u) ? 'Windows' : /Mac OS X/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : '?';
    const b = u.match(/(SamsungBrowser|Firefox|FxiOS|Edg|OPR|CriOS|Chrome|Version)\/(\d+)/);
    const nom = b ? ({ Version: /Safari/.test(u) ? 'Safari' : 'Navigateur', Edg: 'Edge', OPR: 'Opera', CriOS: 'Chrome', FxiOS: 'Firefox' }[b[1]] || b[1]) + ' ' + b[2] : 'Navigateur';
    return nom + ' · ' + os + (/wv\)|; wv/.test(u) ? ' (webview)' : '') + (/TV|AFT|BRAVIA|Freebox/i.test(u) ? ' · TV' : '');
  }
  const BROWSER = browser();

  // Nettoyage : pas de clé GitHub ni Google, pas d'image (photo), pas de texte long (paroles).
  function clean(s, n = 300) {
    return String(s == null ? '' : s)
      .replace(/(github_pat_|ghp_|gho_|ghu_|ghs_)[A-Za-z0-9_]+/g, '[clé masquée]')
      .replace(/Bearer\s+\S+/gi, 'Bearer [masqué]')
      .replace(/([?&]key=)[^&\s"']+/gi, '$1[masqué]')
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[clé masquée]')                 // clé Google (YouTube Data API, P10)
      .replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi, '[données masquées]')
      .replace(/\s+/g, ' ').trim().slice(0, n);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { list = list.slice(-200); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (er) {} } }
  function trim() { list.sort((a, b) => a.at - b.at); if (list.length > MAX) list = list.slice(-MAX); }
  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  /* kind : conn (connexion), peer (service PeerJS), ice (WebRTC), video, js (erreur JavaScript), info */
  function log(kind, msg, extra) {
    let room = '', pseudo = '';
    try { room = ctx.room() || ''; pseudo = ctx.pseudo() || ''; } catch (e) {}
    const e = { id: rid(), at: Date.now(), r: ctx.role, k: String(kind || 'info').slice(0, 8), m: clean(msg), room: clean(room, 8), p: clean(pseudo, 16), b: BROWSER };
    if (extra) e.x = clean(typeof extra === 'string' ? extra : JSON.stringify(extra), 200);
    list.push(e); trim(); save();
    for (const f of subs) { try { f([e]); } catch (er) {} }
    return e;
  }
  // Entrées reçues d'un autre appareil (animateur) : validées, nettoyées, dédoublonnées.
  function merge(arr, from) {
    if (!Array.isArray(arr)) return 0;
    const have = new Set(list.map(x => x.id)), add = [];
    for (const x of arr.slice(-MAX)) {
      if (!x || typeof x.id !== 'string' || have.has(x.id) || !isFinite(x.at) || x.at <= clearedAt) continue;
      const e = { id: clean(x.id, 20), at: Number(x.at), r: clean(x.r, 10), k: clean(x.k, 8), m: clean(x.m), room: clean(x.room, 8), p: clean(from && from.pseudo || x.p, 16), b: clean(x.b, 60) };
      if (x.x) e.x = clean(x.x, 200);
      have.add(e.id); add.push(e);
    }
    if (!add.length) return 0;
    list.push(...add); trim(); save();
    for (const f of subs) { try { f(add); } catch (er) {} }
    return add.length;
  }
  const ROLE = { tv: 'TV', host: 'Animateur', player: 'Joueur' };
  const pad = n => String(n).padStart(2, '0');
  function when(t) { const d = new Date(t); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function line(e) { return when(e.at) + ' · ' + (ROLE[e.r] || e.r) + (e.p ? ' « ' + e.p + ' »' : '') + ' · ' + e.k + ' · ' + e.m + (e.x ? ' (' + e.x + ')' : '') + ' · ' + e.b + (e.room ? ' · salle ' + e.room : ''); }
  function text(arr) { return (arr || list).map(line).join('\n'); }
  function diagnostic(etat) {
    let room = '', pseudo = '';
    try { room = ctx.room() || ''; pseudo = ctx.pseudo() || ''; } catch (e) {}
    return ['Diagnostic Tu connais les paroles ? · ' + when(Date.now()), 'Rôle : ' + (ROLE[ctx.role] || ctx.role) + (pseudo ? ' « ' + clean(pseudo, 16) + ' »' : ''), 'Salle : ' + (room || '?'),
      'Navigateur : ' + BROWSER, 'En ligne (réseau) : ' + (navigator.onLine ? 'oui' : 'non'), etat ? 'État : ' + clean(etat) : '', '', text(list.slice(-60))].filter(x => x !== '').join('\n');
  }
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
    const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok;
  }
  // Fichier texte à télécharger
  function exporter() {
    const blob = new Blob([text(list)], { type: 'text/plain;charset=utf-8' });
    const d = new Date(), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'journal-tclp-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  // Vider : on retient l'heure, pour que la TV ou un joueur qui renvoie son historique à la reconnexion ne le remplisse pas à nouveau.
  function clear() { list = []; clearedAt = Date.now(); try { localStorage.setItem(KEY + '-vide', String(clearedAt)); } catch (e) {} save(); for (const f of subs) { try { f([]); } catch (er) {} } }

  // Suivi WebRTC d'une liaison PeerJS : états ICE et type de chemin (direct, via STUN, via relais TURN).
  /* À appeler dès la création de la liaison (avant son ouverture) : les échecs WebRTC (failed, disconnected) sont notés
     même si elle ne s'ouvre jamais ; le chemin (direct, STUN, TURN) est noté 1,5 s après l'ouverture. */
  function watchConn(c, who) {
    const pc = c && c.peerConnection;
    if (pc && !pc._tclpWatch) {
      pc._tclpWatch = true;
      /* Adresses reçues de l'autre appareil au fil de l'eau (PeerJS les envoie une à une après l'offre/la réponse).
         Safari/iOS ne les remet pas toujours dans remoteDescription : on les compte ici, refusées comprises. */
      pc._tclpFar = { got: [], bad: 0 };
      const add = pc.addIceCandidate;
      if (typeof add === 'function') pc.addIceCandidate = function (cand, ...rest) {
        const line = cand && (cand.candidate !== undefined ? cand.candidate : '');
        if (line) pc._tclpFar.got.push(line);
        const r = add.call(pc, cand, ...rest);
        if (r && r.catch) r.catch(() => { pc._tclpFar.bad++; });
        return r;
      };
      const quiet = new Set(['new', 'checking', 'connected', 'completed']);
      pc.addEventListener('iceconnectionstatechange', () => { const s = pc.iceConnectionState; if (!quiet.has(s)) log('ice', 'WebRTC ' + (who ? who + ' : ' : '') + s); });
    }
    if (!c || c._tclpPath) return;
    c._tclpPath = true;
    const path = () => setTimeout(async () => {
      const pc = c.peerConnection; if (!pc) return;
      try {
        const st = await pc.getStats(); let pair = null; const cand = {};
        st.forEach(r => { if (r.type === 'candidate-pair' && (r.nominated || r.selected) && r.state === 'succeeded') pair = r; if (r.type === 'local-candidate' || r.type === 'remote-candidate') cand[r.id] = r; });
        if (pair && cand[pair.localCandidateId]) { const t = cand[pair.localCandidateId].candidateType; log('ice', 'Chemin ' + (who ? who + ' : ' : '') + ({ host: 'direct (même réseau)', srflx: 'direct via STUN', prflx: 'direct', relay: 'relais TURN' }[t] || t) + (cand[pair.localCandidateId].protocol ? ' ' + cand[pair.localCandidateId].protocol : '')); }
      } catch (e) {}
    }, 1500);
    if (c.open) path(); else if (c.on) c.on('open', path);
  }
  // État d'une liaison qui ne s'ouvre pas, pour le journal : « WebRTC checking », « pas de WebRTC »…
  function connState(c) {
    const pc = c && c.peerConnection;
    if (!pc) return 'WebRTC pas encore commencé';
    const f = farInfo(c);
    const sig = !pc.remoteDescription ? (pc.signalingState === 'have-local-offer' ? ', pas de réponse de l\'autre appareil' : ', offre ' + pc.signalingState) : '';
    return 'WebRTC ' + pc.iceConnectionState + sig + ', ici ' + cands(pc.localDescription) + ', en face ' + label(f.n) + (f.bad ? ' (' + f.bad + ' refusée' + (f.bad > 1 ? 's' : '') + ')' : '');
  }
  /* Adresses annoncées (sans les afficher) : « local » = adresse locale réelle, « caché » = nom xxxx.local (mDNS),
     « stun » = adresse publique, « turn » = relais. Ex. « 1 caché + 1 stun ». */
  function count(lines) {
    const n = { local: 0, 'caché': 0, stun: 0, turn: 0 }, seen = new Set();
    lines.forEach(l => {
      const m = String(l).match(/candidate:\S+ \d+ \S+ \d+ (\S+) (\d+) typ (\w+)/); if (!m) return;
      const k = m[1] + ' ' + m[2] + ' ' + m[3]; if (seen.has(k)) return; seen.add(k);
      if (m[3] === 'host') n[/\.local$/.test(m[1]) ? 'caché' : 'local']++; else if (m[3] === 'relay') n.turn++; else n.stun++;
    });
    return n;
  }
  const label = n => Object.keys(n).filter(k => n[k]).map(k => n[k] + ' ' + k).join(' + ') || 'aucune adresse';
  const cands = d => label(count(String(d && d.sdp || '').split('\n')));
  /* Ce que l'autre appareil a annoncé : réponse reçue ? combien d'adresses (dans sa réponse + reçues ensuite) ?
     « joignable » = adresses utilisables hors du même Wi-Fi (stun ou turn). */
  function farInfo(c) {
    const pc = c && c.peerConnection; if (!pc) return { answered: false, n: count([]), bad: 0, reach: 0 };
    const far = pc._tclpFar || { got: [], bad: 0 };
    const n = count(String(pc.remoteDescription && pc.remoteDescription.sdp || '').split('\n').concat(far.got));
    return { answered: !!pc.remoteDescription, n, bad: far.bad, reach: n.stun + n.turn };
  }

  // Erreurs JavaScript et promesses rejetées
  window.addEventListener('error', e => {
    if (e.target && e.target !== window && e.target.tagName) return;          // ressource (image, script) : bruit
    log('js', (e.message || 'Erreur') + (e.filename ? ' @ ' + String(e.filename).split('/').pop() + ':' + e.lineno : ''));
  });
  window.addEventListener('unhandledrejection', e => { const r = e.reason; log('js', 'Promesse rejetée : ' + (r && (r.message || r.type) || r)); });
  // Arrière-plan / veille : utile pour comprendre une coupure
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 10000) { log('info', 'Retour après ' + Math.round((Date.now() - hiddenAt) / 1000) + ' s en arrière-plan ou en veille'); hiddenAt = 0; }
  });
  window.addEventListener('offline', () => log('conn', 'Réseau du téléphone coupé'));
  window.addEventListener('online', () => log('conn', 'Réseau du téléphone revenu'));

  TCLP.journal = {
    init(o) { ctx = Object.assign(ctx, o); log('info', 'Page ouverte (' + (ROLE[ctx.role] || ctx.role) + ')'); },
    log, merge, text, diagnostic, copy, exporter, clear, watchConn, connState, farInfo,
    list: () => list.slice(),
    recent: (n = 100) => list.slice(-n),
    onAdd(f) { subs.push(f); }
  };
})();

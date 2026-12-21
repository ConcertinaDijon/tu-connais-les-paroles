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
    return String(w || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
      .replace(/[^a-z0-9]/g, '');
  }
  // Comparaison mot à mot. Les mots vides après normalisation (ponctuation seule) sont ignorés.
  function compare(proposal, truth) {
    // on coupe aussi après les apostrophes et traits d'union : « n'ai » = « n' » + « ai »
    const tok = x => String(x || '').split(/\s+|(?<=['’-])/).filter(w => norm(w));
    const P = tok(proposal), T = tok(truth);
    const n = Math.max(P.length, T.length);
    const res = [];
    for (let i = 0; i < n; i++) {
      res.push({ said: P[i] || '', truth: T[i] || '', ok: !!P[i] && !!T[i] && norm(P[i]) === norm(T[i]) });
    }
    return { words: res, win: res.length > 0 && res.every(r => r.ok) };
  }

  /* Options PeerJS. Par défaut : serveur public gratuit de PeerJS (0.peerjs.com).
     Pour utiliser votre propre serveur : localStorage.setItem('tclp-peer', '{"host":"...","port":443,"path":"/","secure":true}') */
  function peerOptions() {
    let o = {};
    try { o = JSON.parse(localStorage.getItem('tclp-peer') || '{}') || {}; } catch (e) {}
    return Object.assign({ debug: 1 }, o);
  }

  /* Comparaison souple pour les réponses des joueurs (blind test) : accents, majuscules, articles,
     parenthèses et petites fautes de frappe sont ignorés. « a / b » dans la vérité = plusieurs réponses acceptées. */
  function simplify(s) {
    return String(s || '').toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\b(feat|ft|featuring)\b.*$/, ' ')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' et ').replace(/œ/g, 'oe')
      .replace(/[^a-z0-9 ]/g, ' ').replace(/\b(le|la|les|l|un|une|the|a|de|du|des|d)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function lev(a, b) {
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  // partial = true (artistes) : le nom de famille ou un mot entier de 4+ lettres suffit
  function fuzzy(guess, truth, partial) {
    const g = simplify(guess).replace(/ /g, '');
    if (!g) return false;
    return String(truth || '').split(/\s*[\/;]\s*/).some(alt => {
      const t = simplify(alt); const tn = t.replace(/ /g, '');
      if (!tn) return false;
      if (g === tn) return true;
      if (lev(g, tn) <= Math.floor(tn.length / 5)) return true;
      if (partial && g.length >= 4) {
        return t.split(' ').some(w => w.length >= 4 && (w === g || lev(w, g) <= Math.floor(w.length / 5)));
      }
      return false;
    });
  }
  // Le texte entendu (reconnaissance vocale) contient-il le titre / l'artiste ? Mots entiers, petites fautes tolérées.
  // partial = true (artistes) : un mot de 4+ lettres du nom suffit.
  function inText(text, truth, partial) {
    const tw = simplify(text).split(' ').filter(Boolean);
    if (!tw.length) return false;
    return String(truth || '').split(/\s*[\/;]\s*/).some(alt => {
      const aw = simplify(alt).split(' ').filter(Boolean); if (!aw.length) return false;
      const an = aw.join('');
      for (let n = Math.max(1, aw.length - 1); n <= aw.length + 1; n++)
        for (let i = 0; i + n <= tw.length; i++) {
          const g = tw.slice(i, i + n).join('');
          if (g === an || lev(g, an) <= Math.floor(an.length / 5)) return true;
        }
      return !!partial && aw.some(w => w.length >= 4 && tw.some(x => x === w || lev(x, w) <= Math.floor(w.length / 5)));
    });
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

  return { simplify, fuzzy, inText, newId, peerOptions, PREFIX, makeCode, ytId, parseTime, fmt, parseLrc, words, norm, compare, uid, esc, loadYouTube, YT_ERRORS };
})();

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

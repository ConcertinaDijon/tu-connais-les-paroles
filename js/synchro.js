/* Paroles et listes synchronisées entre appareils et d'une soirée à l'autre, dans un dépôt GitHub PRIVÉ.
   « paroles.json » : { version: 1, songs: { "titre|artiste": { title, artist, lrc, offset, maj } } }.
   La version la plus récente gagne ; lrc vide = paroles effacées volontairement.
   « listes.json » : { version: 1, listes: { karaoke|blind|lyrics: { maj, songs: [] } } }, sans les paroles.
   Pour chaque jeu la dernière liste modifiée gagne ; à la première synchro d'un appareil, les deux sont réunies.
   Restent propres à l'appareil : joueurs, scores, sessions en cours, chansons jouées.
   La clé d'accès reste dans localStorage['tclp-synchro'] : jamais dans l'export JSON ni dans le dépôt. */
window.TCLP_SYNCHRO = function ({ data, persist, changed, status, skip = new Set() }) {
  const CFG = 'tclp-synchro', FILE = 'paroles.json', LISTES = 'listes.json', JEUX = ['karaoke', 'blind', 'lyrics'], DEPOT = 'ConcertinaDijon/tclp-paroles';
  const config = () => { try { return JSON.parse(localStorage.getItem(CFG) || 'null') || {}; } catch (e) { return {}; } };
  const setConfig = c => localStorage.setItem(CFG, JSON.stringify(c));
  const songs = () => JEUX.flatMap(g => data()[g]).filter(s => !skip.has(s.id));
  // Ce d'une chanson qui est partagé (les paroles voyagent à part, « done » reste sur l'appareil)
  const CHAMPS = ['id', 'yt', 'title', 'artist', 'start', 'chorus', 'singer', 'duration', 'session', 'media'];
  const partage = s => {
    const o = {};
    CHAMPS.forEach(c => { if (s[c]) o[c] = s[c]; });
    if (s.hideManual) { o.hideManual = true; o.hideIndex = s.hideIndex; }   // ligne cachée choisie à la main
    return o;
  };
  const liste = g => data()[g].filter(s => !skip.has(s.id)).map(partage);
  const sigListe = g => JSON.stringify(liste(g));
  let vuListes = {};
  const sig = s => (s.lrc || '') + '\u0000' + (s.lrc ? s.offset || 0 : 0);
  const key = s => { const t = TCLP.simplify(s.title); return t ? t + '|' + TCLP.simplify(s.artist) : ''; };
  let vu = new Map(), minuteur = null, file = Promise.resolve();
  const reinit = () => {
    vu = new Map(songs().map(s => [s.id, sig(s)]));
    JEUX.forEach(g => { vuListes[g] = sigListe(g); });
  };

  // Appelé avant chaque enregistrement : date les paroles modifiées sur cet appareil
  function note() {
    let change = false;
    for (const s of songs()) {
      const g = sig(s), avant = vu.has(s.id) ? vu.get(s.id) : sig({});
      if (g !== avant) { s.lrcMaj = Date.now(); change = true; }
      vu.set(s.id, g);
    }
    for (const g of JEUX) {
      const v = sigListe(g);
      if (v !== vuListes[g]) { (data().listMaj || (data().listMaj = {}))[g] = Date.now(); vuListes[g] = v; change = true; }
    }
    const c = config();
    if (change && c.token && !c.pause) { clearTimeout(minuteur); minuteur = setTimeout(() => sync().catch(() => {}), 5000); }
  }

  async function api(chemin, options = {}) {
    const c = config();
    const r = await fetch('https://api.github.com/repos/' + (c.repo || DEPOT) + chemin, Object.assign({ cache: 'no-store' }, options, {
      headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json' }
    }));
    if (r.status === 401) throw new Error('clé refusée ou expirée');
    return r;
  }
  const enBase64 = txt => { let b = ''; for (const o of new TextEncoder().encode(txt)) b += String.fromCharCode(o); return btoa(b); };
  const deBase64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

  async function verifier() {
    const depot = await api('');
    if (depot.status === 404) throw new Error('dépôt introuvable (nom ou droits de la clé)');
    if (!depot.ok) throw new Error('GitHub ' + depot.status);
    // garde-fou : ne jamais publier des paroles dans un dépôt public
    if ((await depot.json()).private !== true) throw new Error('ce dépôt est public : choisissez un dépôt privé');
  }
  async function lire(nom, champ) {
    const r = await api('/contents/' + nom);
    if (r.status === 404) return { sha: null, contenu: {} };
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const sha = (await r.json()).sha;
    const blob = await api('/git/blobs/' + sha);        // fonctionne aussi au-delà de 1 Mo
    if (!blob.ok) throw new Error('GitHub ' + blob.status);
    return { sha, contenu: JSON.parse(deBase64((await blob.json()).content))[champ] || {} };
  }

  function fusion(lib) {
    let envoi = false, recu = 0;
    for (const s of songs()) {                          // 1. ce que cet appareil a de plus récent
      const k = key(s); if (!k) continue;
      const r = lib[k], maj = s.lrcMaj || 0;
      if (s.lrc ? (!r || maj > r.maj) : (r && r.lrc && maj > r.maj)) {
        lib[k] = { title: s.title, artist: s.artist || '', lrc: s.lrc || '', offset: s.offset || 0, maj: maj || 1 };
        envoi = true;
      }
    }
    for (const s of songs()) {                          // 2. ce que la bibliothèque a de plus récent
      const r = lib[key(s)];
      if (!r || !(r.lrc ? !s.lrc || r.maj > (s.lrcMaj || 0) : s.lrc && r.maj > (s.lrcMaj || 0))) continue;
      if (!r.lrc && !s.lrc) continue;
      if (s.lrc !== r.lrc) { delete s.hideIndex; recu++; }
      s.lrc = r.lrc; s.offset = r.offset || 0; s.lrcMaj = r.maj; vu.set(s.id, sig(s));
    }
    return { envoi, recu };
  }

  // Vrai = écrit ; faux = un autre appareil a écrit entre-temps
  async function ecrire(nom, sha, objet) {
    const r = await api('/contents/' + nom, { method: 'PUT', body: JSON.stringify(Object.assign(
      { message: 'Synchro : ' + nom, content: enBase64(JSON.stringify(objet)) }, sha ? { sha } : {})) });
    if (r.ok) return true;
    if (r.status === 409 || r.status === 422) return false;
    throw new Error(r.status === 403 || r.status === 404 ? 'la clé n\'a pas le droit d\'écrire' : 'GitHub ' + r.status);
  }

  // Remplace la liste d'un jeu en gardant ce qui est propre à l'appareil
  function appliquer(g, recue) {
    const d = data(), avant = new Map(d[g].map(s => [s.id, s]));
    const enCours = d.cur[g] != null && d[g][d.cur[g]] ? d[g][d.cur[g]].id : null;
    const nouvelle = recue.map(r => {
      const l = avant.get(r.id) || {};
      const s = Object.assign({ yt: '', title: '', artist: '', start: 0, singer: '', duration: 0, lrc: '' }, r);
      ['lrc', 'lrcMaj', 'offset', 'done'].forEach(c => { if (l[c] !== undefined) s[c] = l[c]; });
      if (l.yt === s.yt && l.check) s.check = l.check;
      if (!r.hideManual && l.lrc && l.hideIndex !== undefined) s.hideIndex = l.hideIndex;
      vu.set(s.id, sig(s));
      return s;
    });
    d[g] = d[g].filter(s => skip.has(s.id)).concat(nouvelle);     // les chansons de démo restent
    const i = d[g].findIndex(s => s.id === enCours);
    d.cur[g] = i < 0 ? null : i;
    vuListes[g] = sigListe(g);
  }
  const reunir = (a, b) => {
    const cle = s => (s.yt || '') + '|' + (key(s) || s.id), ids = new Set(a.map(s => s.id)), pris = new Set(a.map(cle));
    return a.concat(b.filter(s => !ids.has(s.id) && !pris.has(cle(s))));
  };

  // Compare les listes de l'appareil et celles en ligne ; renvoie ce qu'il faut envoyer
  function fusionListes(distantes) {
    const d = data(), maj = d.listMaj || (d.listMaj = {}), base = d.listBase || (d.listBase = {});
    const envois = [];
    let recu = 0;
    for (const g of JEUX) {
      const r = distantes[g], local = liste(g), egales = r && sigListe(g) === JSON.stringify(r.songs.map(partage));
      if (egales) { base[g] = maj[g] = r.maj; continue; }
      let envoyer = false;
      if (!r) envoyer = local.length > 0;
      else if (base[g] === undefined) {                             // jamais synchronisé : on réunit
        const tout = reunir(r.songs, local);
        appliquer(g, tout); recu++;
        if (tout.length > r.songs.length) envoyer = true; else base[g] = maj[g] = r.maj;
      } else if ((maj[g] || 0) > base[g] && (maj[g] || 0) >= r.maj) envoyer = true;
      else if (r.maj !== base[g]) { appliquer(g, r.songs); base[g] = maj[g] = r.maj; recu++; }
      if (envoyer) {
        const m = Math.max(Date.now(), r ? r.maj + 1 : 0);
        distantes[g] = { maj: m, songs: liste(g) }; envois.push(g);
      }
    }
    return { envois, recu };
  }

  async function une() {
    await verifier();
    for (let essai = 0; essai < 3; essai++) {
      const paroles = await lire(FILE, 'songs'), listes = await lire(LISTES, 'listes');
      const lib = paroles.contenu;
      const p1 = fusion(lib);                               // d'abord mettre à l'abri les paroles d'ici
      const l = fusionListes(listes.contenu);
      const p2 = fusion(lib);                               // puis remplir les chansons arrivées
      const recu = p1.recu + p2.recu;
      persist(); if (recu || l.recu) changed();
      if ((p1.envoi || p2.envoi) && !await ecrire(FILE, paroles.sha, { version: 1, songs: lib })) continue;
      if (l.envois.length) {
        if (!await ecrire(LISTES, listes.sha, { version: 1, listes: listes.contenu })) continue;
        const d = data();
        l.envois.forEach(g => { d.listBase[g] = d.listMaj[g] = listes.contenu[g].maj; });
        persist();
      }
      return { recu, listes: l.recu, total: Object.values(lib).filter(x => x.lrc).length };
    }
    throw new Error('un autre appareil écrit en même temps, réessayez');
  }

  // Une synchronisation à la fois
  function sync() {
    if (!config().token) return Promise.resolve(null);
    clearTimeout(minuteur);
    const p = file.then(async () => {
      status('Synchronisation…');
      try {
        const res = await une();
        status('✓ Synchronisé à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) +
          ' · ' + res.total + ' paroles en ligne' + (res.recu ? ' · ' + res.recu + ' reçue(s)' : '') + (res.listes ? ' · listes mises à jour' : ''));
        return res;
      } catch (e) {
        status('⚠ Non synchronisé : ' + (e.name === 'TypeError' ? 'pas d\'Internet ?' : e.message), true);
        throw e;
      }
    });
    file = p.catch(() => {});
    return p;
  }

  // Retire les paroles de cet appareil, seulement après les avoir mises en ligne
  async function effacer() {
    await sync();
    let n = 0, gardees = 0;
    for (const s of songs()) {
      if (!s.lrc) continue;
      if (!key(s)) { gardees++; continue; }             // sans titre : pas en ligne, on la garde
      s.lrc = ''; delete s.lrcMaj; delete s.hideIndex; vu.set(s.id, sig(s)); n++;
    }
    setConfig(Object.assign(config(), { pause: true }));
    persist();
    return { n, gardees };
  }

  reinit();
  return { note, sync, effacer, reinit, config, setConfig, DEPOT };
};

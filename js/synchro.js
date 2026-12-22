/* Paroles synchronisées entre appareils et d'une soirée à l'autre, dans un dépôt GitHub PRIVÉ.
   Un seul fichier « paroles.json » : { version: 1, songs: { "titre|artiste": { title, artist, lrc, offset, maj } } }.
   La version la plus récente gagne ; lrc vide = paroles effacées volontairement.
   La clé d'accès reste dans localStorage['tclp-synchro'] : jamais dans l'export JSON ni dans le dépôt. */
window.TCLP_SYNCHRO = function ({ data, persist, changed, status, skip = new Set() }) {
  const CFG = 'tclp-synchro', FILE = 'paroles.json', DEPOT = 'ConcertinaDijon/tclp-paroles';
  const config = () => { try { return JSON.parse(localStorage.getItem(CFG) || 'null') || {}; } catch (e) { return {}; } };
  const setConfig = c => localStorage.setItem(CFG, JSON.stringify(c));
  const songs = () => ['karaoke', 'blind', 'lyrics'].flatMap(g => data()[g]).filter(s => !skip.has(s.id));
  const sig = s => (s.lrc || '') + '\u0000' + (s.lrc ? s.offset || 0 : 0);
  const key = s => { const t = TCLP.simplify(s.title); return t ? t + '|' + TCLP.simplify(s.artist) : ''; };
  let vu = new Map(), minuteur = null, file = Promise.resolve();
  const reinit = () => { vu = new Map(songs().map(s => [s.id, sig(s)])); };

  // Appelé avant chaque enregistrement : date les paroles modifiées sur cet appareil
  function note() {
    let change = false;
    for (const s of songs()) {
      const g = sig(s), avant = vu.has(s.id) ? vu.get(s.id) : sig({});
      if (g !== avant) { s.lrcMaj = Date.now(); change = true; }
      vu.set(s.id, g);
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

  async function lire() {
    const depot = await api('');
    if (depot.status === 404) throw new Error('dépôt introuvable (nom ou droits de la clé)');
    if (!depot.ok) throw new Error('GitHub ' + depot.status);
    // garde-fou : ne jamais publier des paroles dans un dépôt public
    if ((await depot.json()).private !== true) throw new Error('ce dépôt est public : choisissez un dépôt privé');
    const r = await api('/contents/' + FILE);
    if (r.status === 404) return { sha: null, lib: {} };
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const sha = (await r.json()).sha;
    const blob = await api('/git/blobs/' + sha);        // fonctionne aussi au-delà de 1 Mo
    if (!blob.ok) throw new Error('GitHub ' + blob.status);
    return { sha, lib: JSON.parse(deBase64((await blob.json()).content)).songs || {} };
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

  async function une() {
    for (let essai = 0; ; essai++) {
      const { sha, lib } = await lire();
      const { envoi, recu } = fusion(lib);
      if (recu) { persist(); changed(); }
      const total = () => Object.values(lib).filter(x => x.lrc).length;
      if (!envoi) return { recu, total: total(), envoi };
      const r = await api('/contents/' + FILE, { method: 'PUT', body: JSON.stringify(Object.assign(
        { message: 'Paroles : mise à jour', content: enBase64(JSON.stringify({ version: 1, songs: lib })) }, sha ? { sha } : {})) });
      if (r.ok) { persist(); return { recu, total: total(), envoi }; }
      // un autre appareil a écrit entre-temps : on relit et on recommence
      if ((r.status === 409 || r.status === 422) && essai < 2) continue;
      throw new Error(r.status === 403 || r.status === 404 ? 'la clé n\'a pas le droit d\'écrire' : 'GitHub ' + r.status);
    }
  }

  // Une synchronisation à la fois
  function sync() {
    if (!config().token) return Promise.resolve(null);
    clearTimeout(minuteur);
    const p = file.then(async () => {
      status('Synchronisation…');
      try {
        const res = await une();
        status('✓ Paroles synchronisées à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) +
          ' · ' + res.total + ' en ligne' + (res.recu ? ' · ' + res.recu + ' reçue(s)' : ''));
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

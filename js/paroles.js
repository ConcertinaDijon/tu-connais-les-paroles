/* Recherche de paroles synchronisées (.lrc) sur plusieurs sources. Nécessite Internet.
   - LRCLIB (lrclib.net) : source principale.
   - Megalobiz (api.megalobiz.com) : 1er secours, sans clé (30 requêtes/min, 1 000/jour), usage non commercial,
     lien vers la fiche demandé par leurs conditions (gardé dans la balise [re:…] du .lrc).
   - lrcmux (lrcmux.dev) : 2e secours, interroge plusieurs services (Deezer, KuGou, YouTube Music…).
     Limité à quelques dizaines de recherches par heure.
   - Lyricsify : pas d'API et protégé contre les robots ; on ouvre seulement sa page de recherche.
   Résultat : { source, track, artist, duration (s), lrc, url? }  */
window.TCLP_PAROLES = (function () {
  // « Titre (Remastered) - Radio Edit feat. X » → « Titre »
  function nettoie(t) {
    const s = String(t || '')
      .replace(/\(.*?\)|\[.*?\]/g, ' ')
      .replace(/\s+-\s+.*(remaster|version|edit|live|mix|mono|stereo).*$/i, ' ')
      .replace(/\s+(feat\.?|ft\.|featuring)\s.*$/i, ' ')
      .replace(/\s+/g, ' ').trim();
    return s || String(t || '').trim();
  }
  // « artiste / spectacle » ou « artiste feat. X » : on ne garde que le premier nom
  const premier = a => String(a || '').split(' / ')[0].replace(/\s+(feat\.?|ft\.|featuring)\s.*$/i, '').trim();

  async function lrclib(chemin, params) {
    const r = await fetch('https://lrclib.net/api/' + chemin + '?' + new URLSearchParams(params));
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('LRCLIB ' + r.status);
    return r.json();
  }
  const deLrclib = x => ({ source: 'LRCLIB', track: x.trackName || '', artist: x.artistName || '', duration: x.duration || 0, lrc: x.syncedLyrics });

  async function chercheLrclib(title, artist) {
    const t = nettoie(title), a = premier(artist), res = [], vus = new Set();
    const ajoute = liste => (liste || []).forEach(x => {
      if (x && x.syncedLyrics && !vus.has(x.syncedLyrics)) { vus.add(x.syncedLyrics); res.push(deLrclib(x)); }
    });
    if (a) ajoute([await lrclib('get', { track_name: title, artist_name: a })]);
    ajoute(await lrclib('search', { q: (t + ' ' + a).trim() }));
    if (!res.length && a) ajoute(await lrclib('search', { track_name: t }));
    // les résultats du bon artiste d'abord
    if (a) res.sort((x, y) => TCLP.fuzzy(a, y.artist, true) - TCLP.fuzzy(a, x.artist, true));
    return res;
  }

  let pauseMega = 0;
  async function megalobiz(chemin) {
    if (Date.now() < pauseMega) throw new Error('Megalobiz en pause');
    const r = await fetch('https://api.megalobiz.com/api/public/v1/' + chemin);
    if (r.status === 404) return null;
    if (r.status === 429) pauseMega = Date.now() + 1000 * (Number(r.headers.get('Retry-After')) || 60);
    if (!r.ok) throw new Error('Megalobiz ' + r.status);
    return r.json();
  }
  async function chercheMegalobiz(title, artist, max = 3) {
    const t = nettoie(title), a = premier(artist);
    if (!t) return [];
    const q = new URLSearchParams({ title: t, limit: 10 });
    if (a) q.set('artist', a);
    const j = await megalobiz('search?' + q);
    // bon titre seulement, bon artiste d'abord ; chaque fiche coûte une requête de plus
    const fiches = ((j && j.results) || []).filter(x => TCLP.fuzzy(t, nettoie(x.title), true));
    if (a) fiches.sort((x, y) => TCLP.fuzzy(a, y.artist, true) - TCLP.fuzzy(a, x.artist, true));
    const res = [];
    for (const x of fiches.slice(0, max)) {
      const f = await megalobiz('lrc/' + encodeURIComponent(x.id));
      if (!f || !/\[\d+:\d\d/.test(f.lrc || '')) continue;
      const url = /^https:\/\//.test(f.url || x.url || '') ? (f.url || x.url) : '';
      res.push({ source: 'Megalobiz', track: f.title || x.title || t, artist: f.artist || x.artist || '',
        duration: f.duration || x.duration || 0, url, lrc: (url ? '[re:' + url + ']\n' : '') + f.lrc });
    }
    return res;
  }

  let pause = 0;      // lrcmux a répondu « trop de demandes » : on attend
  const horo = ms => String(Math.floor(ms / 60000)).padStart(2, '0') + ':' + (ms % 60000 / 1000).toFixed(2).padStart(5, '0');
  async function chercheLrcmux(title, artist) {
    const t = nettoie(title), a = premier(artist);
    if (!t || !a) return [];                                   // lrcmux exige titre et artiste
    if (Date.now() < pause) throw new Error('lrcmux en pause');
    const r = await fetch('https://lrcmux.dev/get?' + new URLSearchParams({ title: t, artist: a, level: 'line', format: 'json' }));
    if (r.status === 404) return [];
    if (r.status === 429) pause = Date.now() + 1000 * (Number(r.headers.get('Retry-After')) || 600);
    if (!r.ok) throw new Error('lrcmux ' + r.status);
    const j = await r.json(), m = j.meta || {}, tr = j.track || {};
    const lignes = (j.lines || []).filter(l => typeof l.start === 'number');
    if (m.level === 'none' || m.instrumental || !lignes.some(l => l.text)) return [];
    return [{
      source: 'lrcmux' + (m.source && m.source.name ? ' (' + m.source.name + ')' : ''),
      track: tr.title || t, artist: tr.artist || a, duration: tr.duration || 0,
      lrc: lignes.map(l => '[' + horo(l.start) + ']' + (l.text || '')).join('\n')
    }];
  }

  // Une seule réponse (ajout automatique) : LRCLIB, puis Megalobiz, puis lrcmux ; seulement si l'artiste correspond.
  async function meilleure(title, artist) {
    const a = premier(artist), ok = h => !a || TCLP.fuzzy(a, h.artist, true);
    let erreur = null;
    for (const source of [chercheLrclib, chercheMegalobiz, chercheLrcmux]) {
      try { const hit = (await source(title, artist)).find(ok); if (hit) return hit; }
      // Megalobiz injoignable (ex. refus du navigateur) : les autres sources suffisent, pas d'erreur
      catch (e) { if (!(source === chercheMegalobiz && e instanceof TypeError)) erreur = e; }
    }
    if (erreur) throw erreur;
    return null;
  }
  // Tous les résultats à proposer au choix
  async function toutes(title, artist) {
    const noms = ['LRCLIB', 'Megalobiz', 'lrcmux'];
    const r = await Promise.allSettled([chercheLrclib, chercheMegalobiz, chercheLrcmux].map(f => f(title, artist)));
    return {
      resultats: r.flatMap(x => x.status === 'fulfilled' ? x.value.slice(0, 5) : []),
      pannes: noms.filter((n, i) => r[i].status === 'rejected')
    };
  }
  const lienLyricsify = (title, artist) =>
    'https://www.lyricsify.com/search?q=' + encodeURIComponent((premier(artist) + ' ' + nettoie(title)).trim()).replace(/%20/g, '+');

  return { nettoie, meilleure, toutes, lienLyricsify };
})();

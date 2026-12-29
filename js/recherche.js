/* Audio officiel d'une chanson sur YouTube, avec l'API officielle « YouTube Data » (clé gratuite de LiLoo,
   gardée dans ce navigateur seulement). Quota gratuit : environ 100 recherches par jour (1 ou 2 par chanson).
   Règle (CLAUDE.md) : chaîne « - Topic » (Art Track) ou, à défaut, « audio » sur la chaîne de l'artiste ;
   jamais de clip, vidéo à paroles, reprise, karaoké ni live. Dans le doute, rien : la chanson est à trouver à la main.
   Résultat de chercher() : { yt, duree (s), chaine } ou null. */
window.TCLP_YT = (function () {
  const CFG = 'tclp-ytcle';
  const cle = () => { try { return localStorage.getItem(CFG) || ''; } catch (e) { return ''; } };
  const setCle = k => { try { if (k) localStorage.setItem(CFG, k); else localStorage.removeItem(CFG); } catch (e) {} };
  const simple = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&amp;|&/g, ' et ').replace(/&#39;|['’]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const nu = t => simple(String(t || '').replace(/\(.*?\)|\[.*?\]/g, ' ')) || simple(t);
  const INTERDITS = /\b(karaoke|instrumentale?|playback|paroles|lyrics?|clip|video|live|en concert|cover|reprise|remix|sped up|slowed|nightcore|8d|acoustique|acoustic|tribute|parodie)\b/;
  const secondes = iso => { const m = String(iso || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };

  // Note d'une vidéo : 0 = refusée, 3 = Art Track, 2 = « audio » sur la chaîne de l'artiste
  function note(v, title, artist) {
    const t = simple(v.snippet.title), chaine = v.snippet.channelTitle || '', c = simple(chaine), voulu = nu(title);
    const a = nu(String(artist || '').split(' / ')[0].replace(/\s+(feat\.?|ft\.|featuring)\s.*$/i, ''));
    const d = secondes(v.contentDetails && v.contentDetails.duration);
    if (!voulu || !(' ' + t + ' ').includes(' ' + voulu + ' ') || d < 60 || d > 600) return 0;
    if (v.status && v.status.embeddable === false) return 0;
    // les mots interdits présents dans le titre demandé ne comptent pas (« Vidéo Killed… », « Clip »…)
    if (INTERDITS.test(t.replace(voulu, ' '))) return 0;
    const colle = x => x.replace(/ /g, '');
    const topic = / - Topic$/.test(chaine);
    const deLArtiste = !a || colle(c).includes(colle(a));
    if (topic) return deLArtiste || (' ' + t + ' ').includes(' ' + a + ' ') ? 3 : 0;
    return deLArtiste && /\baudio\b/.test(t) ? 2 : 0;
  }

  async function api(chemin, params) {
    const r = await fetch('https://www.googleapis.com/youtube/v3/' + chemin + '?' + new URLSearchParams(Object.assign({ key: cle() }, params)));
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const raison = j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason || '';
      throw new Error(/quota|rateLimit/i.test(raison) ? 'quota YouTube du jour épuisé' : r.status === 400 || r.status === 403 ? 'clé YouTube refusée' : 'YouTube ' + r.status);
    }
    return j;
  }

  async function chercher(title, artist) {
    if (!cle()) return null;
    for (const suite of ['audio', 'topic']) {
      const s = await api('search', { part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '20', regionCode: 'FR', q: [artist, title, suite].filter(Boolean).join(' ') });
      const ids = (s.items || []).map(x => x.id && x.id.videoId).filter(Boolean);
      if (!ids.length) continue;
      const v = await api('videos', { part: 'snippet,contentDetails,status', id: ids.join(',') });
      const bons = (v.items || []).map(x => ({ x, n: note(x, title, artist) })).filter(y => y.n).sort((p, q) => q.n - p.n);
      if (bons.length) { const x = bons[0].x; return { yt: x.id, duree: secondes(x.contentDetails.duration), chaine: x.snippet.channelTitle }; }
    }
    return null;
  }
  // Choix à la main (propositions des joueurs) : les 5 vidéos les plus plausibles, audio officiel d'abord. Ni clip, ni paroles, ni reprise, ni live.
  async function liste(title, artist) {
    const s = await api('search', { part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '20', regionCode: 'FR', q: [artist, title, 'audio'].filter(Boolean).join(' ') });
    const ids = (s.items || []).map(x => x.id && x.id.videoId).filter(Boolean);
    if (!ids.length) return [];
    const v = await api('videos', { part: 'snippet,contentDetails,status', id: ids.join(',') });
    return (v.items || []).map(x => ({ yt: x.id, titre: x.snippet.title || '', chaine: x.snippet.channelTitle || '', duree: secondes(x.contentDetails && x.contentDetails.duration), n: note(x, title, artist), ko: x.status && x.status.embeddable === false }))
      .filter(x => x.n || (!x.ko && x.duree >= 60 && x.duree <= 600 && !INTERDITS.test(simple(x.titre).replace(nu(title), ' '))))
      .sort((p, q) => q.n - p.n).slice(0, 5).map(x => ({ yt: x.yt, titre: x.titre, chaine: x.chaine, duree: x.duree, officiel: x.n > 0 }));
  }
  return { cle, setCle, chercher, liste, note };
})();

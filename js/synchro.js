/* Paroles et listes synchronisées entre appareils et d'une soirée à l'autre, dans un dépôt GitHub PRIVÉ.
   « paroles.json » : { version: 1, songs: { "titre|artiste": { title, artist, lrc, offset, maj } } }.
   La version la plus récente gagne ; lrc vide = paroles effacées volontairement.
   « listes.json » : { version: 1, listes: { karaoke|blind|lyrics: { maj, songs: [] } } }, sans les paroles.
   Pour chaque jeu la dernière liste modifiée gagne ; à la première synchro d'un appareil, les deux sont réunies.
   Restent propres à l'appareil : joueurs, scores, sessions en cours, chansons jouées.
   La « base » (data().reserve, et « base » dans listes.json) garde les chansons retirées des listes :
   { karaoke|blind|lyrics: { id: { maj, s } ou { maj, suppr: true } } }, la date la plus récente gagne par chanson.
   « relais.json » : { version: 1, relais: { maj, url, list } } = relais de connexion (TURN) des Réglages, le plus récent gagne.
   La clé d'accès reste dans localStorage['tclp-synchro'] : jamais dans l'export JSON ni dans le dépôt. */
window.TCLP_SYNCHRO = function ({ data, persist, changed, status, skip = new Set(), relaisRecu = () => {}, pret = () => true }) {
  const CFG = 'tclp-synchro', FILE = 'paroles.json', LISTES = 'listes.json', JEUX = ['karaoke', 'blind', 'lyrics'], DEPOT = 'ConcertinaDijon/tclp-paroles';
  const config = () => { try { return JSON.parse(localStorage.getItem(CFG) || 'null') || {}; } catch (e) { return {}; } };
  const setConfig = c => localStorage.setItem(CFG, JSON.stringify(c));
  const songs = () => JEUX.flatMap(g => data()[g]).filter(s => !skip.has(s.id));
  // Ce d'une chanson qui est partagé (les paroles voyagent à part, « done » reste sur l'appareil)
  const CHAMPS = ['id', 'yt', 'title', 'artist', 'start', 'chorus', 'singer', 'duration', 'session', 'aussi', 'media', 'aRegler', 'dureeOk', 'ytDuree', 'verif', 'lienOk', 'dureeVue', 'lang', 'texteOk'];
  const partage = s => {
    const o = {};
    CHAMPS.forEach(c => { if (s[c]) o[c] = s[c]; });
    if (s.hideManual) { o.hideManual = true; o.hideIndex = s.hideIndex; }   // ligne cachée choisie à la main
    return o;
  };
  const liste = g => data()[g].filter(s => !skip.has(s.id)).map(partage);
  const sigListe = g => JSON.stringify(liste(g));
  // Contenu d'une liste sans ses détails : quelles chansons, dans quel ordre, dans quels thèmes
  const sigOrdre = g => JSON.stringify(liste(g).map(s => [s.id, s.session || '', s.aussi || []]));
  let vuListes = {}, vuOrdre = {};
  const sig = s => (s.lrc || '') + '\u0000' + (s.lrc ? s.offset || 0 : 0);
  const key = s => { const t = TCLP.simplify(s.title); return t ? t + '|' + TCLP.simplify(s.artist) : ''; };
  let vu = new Map(), minuteur = null, file = Promise.resolve();
  const reinit = () => {
    vu = new Map(songs().map(s => [s.id, sig(s)]));
    JEUX.forEach(g => {
      vuListes[g] = sigListe(g); vuOrdre[g] = sigOrdre(g);
      const d = data(), o = d.listOrdre || (d.listOrdre = {});
      if (o[g] === undefined) o[g] = (d.listMaj || {})[g] || 0;
    });
  };

  /* ---------- Base : chansons retirées des listes ---------- */
  const reserve = g => { const d = data(), r = d.reserve || (d.reserve = {}); return r[g] || (r[g] = {}); };
  const cle = s => (s.yt || '') + '|' + (key(s) || s.id);
  const rangees = () => JEUX.flatMap(g => Object.values(reserve(g))).filter(e => e.s).map(e => e.s);
  const programmer = () => { const c = config(); if (c.token && !c.pause) { clearTimeout(minuteur); minuteur = setTimeout(() => sync().catch(() => {}), 5000); } };
  // Garde dans la base les chansons qu'on retire d'une liste (sauf la démo)
  function ranger(g, retirees) {
    const r = reserve(g);
    for (const s of retirees) {
      if (skip.has(s.id)) continue;
      for (const [id, e] of Object.entries(r)) if (id !== s.id && e.s && cle(e.s) === cle(s)) r[id] = { maj: Date.now(), suppr: true };
      const copie = Object.assign({}, s); delete copie.done; delete copie.check;
      r[s.id] = { maj: Date.now(), s: copie };
    }
    programmer();
  }
  // Chansons de la base qui ne sont plus dans la liste du jeu
  function retirees(g) {
    const ids = new Set(data()[g].map(s => s.id)), pris = new Set(data()[g].map(cle));
    return Object.values(reserve(g)).filter(e => e.s && !ids.has(e.s.id) && !pris.has(cle(e.s))).map(e => e.s);
  }
  function reprendre(g, id) {
    const e = reserve(g)[id]; if (!e || !e.s || data()[g].some(s => s.id === id)) return;
    const s = Object.assign({ yt: '', title: '', artist: '', start: 0, singer: '', duration: 0, lrc: '' }, e.s);
    vu.set(s.id, sig(s)); data()[g].push(s);
  }
  // Une même chanson d'un jeu à l'autre : même titre et même artiste
  const nom = s => key(s) || s.id;
  // Toute la base d'un jeu : les chansons de sa liste et celles qui en ont été retirées (sans la démo)
  const toutes = g => data()[g].filter(s => !skip.has(s.id)).concat(retirees(g));
  const jeuxDe = s => JEUX.filter(g => data()[g].some(x => nom(x) === nom(s)));
  /* Chansons supprimées : retenues (titre + artiste) pour que le chargement d'une liste ne les ramène pas.
     { nom: {title, artist, on, maj} } ; on = false quand l'animateur l'a de nouveau autorisée. */
  const bannies = () => data().bannies || (data().bannies = {});
  const estBannie = s => !!(bannies()[nom(s)] || {}).on;
  const supprimees = () => Object.entries(bannies()).filter(([, b]) => b.on).map(([k, b]) => Object.assign({ k }, b));
  function autoriser(k) {
    const b = bannies()[k];
    if (b && b.on) { bannies()[k] = Object.assign({}, b, { on: false, maj: Date.now() }); programmer(); }
  }
  // La version la plus récente gagne ; nouvelles = suppressions faites sur un autre appareil
  function fusionBannies(distantes) {
    const ici = bannies(), nouvelles = []; let envoi = false;
    for (const k of new Set(Object.keys(ici).concat(Object.keys(distantes)))) {
      const a = ici[k], b = distantes[k];
      if (a && (!b || a.maj > b.maj)) { distantes[k] = a; envoi = true; }
      else if (b && (!a || b.maj > a.maj)) { ici[k] = b; if (b.on) nouvelles.push(k); }
    }
    return { envoi, nouvelles };
  }
  // Suppression définitive : de la base et de toutes les listes où la chanson se trouve, paroles comprises
  function supprimer(noms) {
    const vises = new Set(noms), d = data(), parties = [], jeux = [];
    for (const g of JEUX) {
      const dedans = d[g].filter(s => !skip.has(s.id) && vises.has(nom(s)));
      if (dedans.length) {
        const enCours = d.cur[g] != null && d[g][d.cur[g]] ? d[g][d.cur[g]] : null;
        ranger(g, dedans);
        d[g] = d[g].filter(s => !dedans.includes(s));
        const i = d[g].indexOf(enCours);
        d.cur[g] = i < 0 ? null : i;
        jeux.push({ g, enCours: !!enCours && i < 0 });
      }
      for (const [id, e] of Object.entries(reserve(g))) {
        if (!e.s || !vises.has(nom(e.s))) continue;
        parties.push(e.s);
        reserve(g)[id] = { maj: Date.now(), suppr: true, def: true };     // def : à retirer aussi d'une liste en ligne
      }
    }
    for (const s of parties) if (key(s) && !estBannie(s)) bannies()[key(s)] = { title: s.title, artist: s.artist || '', on: true, maj: Date.now() };
    const restent = new Set(songs().concat(rangees()).map(key));
    for (const s of parties) {
      const k = key(s);
      if (k && !restent.has(k)) (d.oublis || (d.oublis = {}))[k] = { title: s.title, artist: s.artist || '', maj: Date.now() };
    }
    programmer();
    return { parties, jeux };
  }
  function appliquerOublis(lib) {
    let envoi = false;
    const utiles = new Set(songs().concat(rangees()).map(key));
    for (const [k, o] of Object.entries(data().oublis || {})) {
      if (utiles.has(k) || !lib[k] || !lib[k].lrc || lib[k].maj >= o.maj) continue;
      lib[k] = { title: o.title, artist: o.artist, lrc: '', offset: 0, maj: o.maj }; envoi = true;
    }
    return envoi;
  }
  // Réunit la base de l'appareil et celle en ligne (envoi : il faut écrire ; recu : l'appareil a changé)
  function fusionBase(distante) {
    let envoi = false, recu = false;
    for (const g of JEUX) {
      const l = reserve(g), r = distante[g] || (distante[g] = {});
      for (const id of new Set(Object.keys(l).concat(Object.keys(r)))) {
        const a = l[id], b = r[id];
        if (a && (!b || a.maj > b.maj)) { r[id] = a.suppr ? Object.assign({}, a) : { maj: a.maj, s: partage(a.s) }; envoi = true; }
        else if (b && (!a || b.maj > a.maj)) { l[id] = b.suppr ? Object.assign({}, b) : { maj: b.maj, s: Object.assign({}, a && a.s, b.s) };
          if (l[id].s && !b.s.aRegler) delete l[id].s.aRegler;   // vérifiée sur l'autre appareil
          recu = true; }
      }
    }
    return { envoi, recu };
  }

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
      const o = sigOrdre(g);
      if (o !== vuOrdre[g]) { (data().listOrdre || (data().listOrdre = {}))[g] = Date.now(); vuOrdre[g] = o; }
    }
    if (change) programmer();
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
    const tout = JSON.parse(deBase64((await blob.json()).content));
    return { sha, contenu: tout[champ] || {}, tout };
  }

  function fusion(lib) {
    let envoi = false, recu = 0;
    for (const s of songs().concat(rangees())) {        // 1. ce que cet appareil a de plus récent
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
      if (l.yt === s.yt) ['dureeOk', 'ytDuree'].forEach(c => { if (l[c] && !s[c]) s[c] = l[c]; });
      if (!r.hideManual && l.lrc && l.hideIndex !== undefined) s.hideIndex = l.hideIndex;
      vu.set(s.id, sig(s));
      return s;
    });
    d[g] = d[g].filter(s => skip.has(s.id)).concat(nouvelle);     // les chansons de démo restent
    const i = d[g].findIndex(s => s.id === enCours);
    d.cur[g] = i < 0 ? null : i;
    vuListes[g] = sigListe(g); vuOrdre[g] = sigOrdre(g);
  }
  // Liste d'un jeu reprise d'un autre onglet (déjà datée là-bas) : ce n'est pas une modification faite ici
  function adopter(g) { data()[g].forEach(s => vu.set(s.id, sig(s))); vuListes[g] = sigListe(g); vuOrdre[g] = sigOrdre(g); }
  const reunir = (a, b) => {
    const cle = s => (s.yt || '') + '|' + (key(s) || s.id), ids = new Set(a.map(s => s.id)), pris = new Set(a.map(cle));
    return a.concat(b.filter(s => !ids.has(s.id) && !pris.has(cle(s))));
  };

  // Compare les listes de l'appareil et celles en ligne ; renvoie ce qu'il faut envoyer
  function fusionListes(distantes) {
    const d = data(), maj = d.listMaj || (d.listMaj = {}), base = d.listBase || (d.listBase = {}), ordre = d.listOrdre || (d.listOrdre = {});
    const envois = [];
    let recu = 0;
    for (const g of JEUX) {
      const r = distantes[g], local = liste(g);
      // une liste en ligne plus ancienne qu'une suppression définitive ne doit pas la faire revenir
      const gardees = r && r.songs.filter(s => !(reserve(g)[s.id] || {}).def);
      const purge = !!r && gardees.length < r.songs.length;
      if (purge) r.songs = gardees;
      const egales = r && sigListe(g) === JSON.stringify(r.songs.map(partage));
      if (egales && !purge) { base[g] = maj[g] = r.maj; continue; }
      let envoyer = false;
      if (egales) envoyer = true;
      else if (!r) envoyer = local.length > 0;
      else if (base[g] === undefined) {                             // jamais synchronisé : on réunit
        const tout = reunir(r.songs, local.filter(s => !(reserve(g)[s.id] || {}).suppr));
        appliquer(g, tout); recu++;
        if (tout.length > r.songs.length) envoyer = true; else base[g] = maj[g] = r.maj;
      } else if (r.maj !== base[g] && (maj[g] || 0) > base[g] && (ordre[g] || 0) <= base[g]) {
        /* Ici, seuls des détails ont changé (durée mesurée, lien ou vérification recopiés d'un autre jeu), alors que la liste a été
           chargée, vidée ou rangée sur un autre appareil : on garde sa composition, sinon une action sur un jeu annulerait celle-là. */
        const ici = new Map(maj[g] >= r.maj ? local.map(s => [s.id, s]) : []);
        appliquer(g, r.songs.map(s => ici.has(s.id) ? Object.assign({}, ici.get(s.id), { session: s.session, aussi: s.aussi }) : s)); recu++;
        if (sigListe(g) === JSON.stringify(r.songs.map(partage))) base[g] = maj[g] = r.maj; else envoyer = true;
      } else if ((maj[g] || 0) > base[g] && (maj[g] || 0) >= r.maj) envoyer = true;
      else if (r.maj !== base[g]) { appliquer(g, r.songs); base[g] = maj[g] = r.maj; recu++; }
      if (envoyer || purge) {
        const m = Math.max(Date.now(), r ? r.maj + 1 : 0);
        distantes[g] = { maj: m, songs: liste(g) }; envois.push(g);
      }
    }
    return { envois, recu };
  }

  async function une() {
    if (!pret()) throw new Error('les paroles de cet appareil ne sont pas encore lues, rechargez la page');   // sinon elles passeraient pour effacées
    await verifier();
    for (let essai = 0; essai < 3; essai++) {
      const paroles = await lire(FILE, 'songs'), listes = await lire(LISTES, 'listes');
      const lib = paroles.contenu, base = (listes.tout && listes.tout.base) || {};
      const bl = (listes.tout && listes.tout.bannies) || {}, ban = fusionBannies(bl);
      if (ban.nouvelles.length) { supprimer(ban.nouvelles); note(); }
      const b = fusionBase(base);
      const p1 = fusion(lib);                               // d'abord mettre à l'abri les paroles d'ici
      const l = fusionListes(listes.contenu);
      const p2 = fusion(lib);                               // puis remplir les chansons arrivées
      const oubli = appliquerOublis(lib);
      const recu = p1.recu + p2.recu;
      persist(); if (recu || l.recu || b.recu || ban.nouvelles.length) changed();
      if ((p1.envoi || p2.envoi || oubli) && !await ecrire(FILE, paroles.sha, { version: 1, songs: lib })) continue;
      delete data().oublis; persist();
      if (l.envois.length || b.envoi || ban.envoi) {
        if (!await ecrire(LISTES, listes.sha, { version: 1, listes: listes.contenu, base, bannies: bl })) continue;
        const d = data();
        l.envois.forEach(g => { d.listBase[g] = d.listMaj[g] = listes.contenu[g].maj; });
        persist();
      }
      await relais().catch(e => console.warn('relais', e));             // à part : une panne ici n'empêche pas la synchro
      return { recu, listes: l.recu, total: Object.values(lib).filter(x => x.lrc).length };
    }
    throw new Error('un autre appareil écrit en même temps, réessayez');
  }

  /* Journal des problèmes (voir js/rapport.js) : ajoute des lignes à un fichier texte du dépôt privé, sans doublon.
     Les lignes commencent par « JJ/MM HH:MM:SS » et un fichier ne couvre qu'un jour : le tri alphabétique est chronologique. */
  async function ajouterLignes(nom, lignes) {
    await verifier();                                   // jamais dans un dépôt public (pseudos)
    for (let essai = 0; essai < 3; essai++) {
      const r = await api('/contents/' + nom);
      let sha = null, avant = '';
      if (r.ok) {
        sha = (await r.json()).sha;
        const blob = await api('/git/blobs/' + sha);
        if (!blob.ok) throw new Error('GitHub ' + blob.status);
        avant = deBase64((await blob.json()).content);
      } else if (r.status !== 404) throw new Error('GitHub ' + r.status);
      const tout = [...new Set(avant.split('\n').concat(lignes).filter(Boolean))].sort().join('\n') + '\n';
      if (tout === avant) return;
      const w = await api('/contents/' + nom, { method: 'PUT', body: JSON.stringify(Object.assign({ message: 'Journal : ' + nom, content: enBase64(tout) }, sha ? { sha } : {})) });
      if (w.ok) return;
      if (w.status !== 409 && w.status !== 422) throw new Error(w.status === 403 || w.status === 404 ? 'la clé n\'a pas le droit d\'écrire' : 'GitHub ' + w.status);
    }
    throw new Error('un autre appareil écrit en même temps, réessayez');
  }

  // Relais de connexion (TCLP.turn) : la version la plus récente gagne, entre cet appareil et relais.json
  async function relais() {
    if (!TCLP.turn) return;
    const en = await lire('relais.json', 'relais'), ici = TCLP.turn.exporter(), la = en.contenu || {};
    if ((la.maj || 0) > ici.maj) { if (await TCLP.turn.importer(la)) relaisRecu(); }
    else if (ici.maj > (la.maj || 0)) await ecrire('relais.json', en.sha, { version: 1, relais: ici });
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
    for (const s of songs().concat(rangees())) {
      if (!s.lrc) continue;
      if (!key(s)) { gardees++; continue; }             // sans titre : pas en ligne, on la garde
      s.lrc = ''; delete s.texteOk; delete s.lrcMaj; delete s.hideIndex; vu.set(s.id, sig(s)); n++;
    }
    setConfig(Object.assign(config(), { pause: true }));
    persist();
    return { n, gardees };
  }

  reinit();
  /* Liens YouTube des listes fournies (P7, 23/12/2026 : vidéos « paroles » → audio officiel).
     anciens : { ancien id YouTube: nouvel id } ; table : Map « titre|artiste » simplifiés → id (pour les chansons sans lien).
     Ne touche ni aux paroles, ni au décalage, ni aux scores : seulement s.yt (et l'état « testée »).
     Une chanson qui avait des paroles, un début ou un refrain réglés sur l'ancienne vidéo est marquée aRegler.
     appliquer = false : compte seulement. */
  function majLiens(anciens, table, appliquer) {
    const faits = [], vus = new Set();
    const voir = (s, g, e) => {
      if (skip.has(s.id) || s.media) return;
      const n = s.yt ? anciens[s.yt] : table.get(key(s));
      if (!n || n === s.yt) return;
      if (!vus.has(nom(s))) { vus.add(nom(s)); faits.push({ g, s, ancien: s.yt || '' }); }
      if (!appliquer) return;
      if (s.yt && (s.lrc || s.start || s.chorus)) s.aRegler = true;
      if ((s.lrc || '').trim() && (s.verif || s.offset || s.dureeOk)) s.texteOk = true;   // paroles déjà corrigées : protégées
      s.yt = n; delete s.check; delete s.ytDuree; delete s.dureeOk; delete s.verif;
      if (e) e.maj = Date.now();
    };
    JEUX.forEach(g => { data()[g].forEach(s => voir(s, g)); Object.values(reserve(g)).forEach(e => { if (e.s) voir(e.s, g, e); }); });
    if (appliquer && faits.length) programmer();
    return faits;
  }
  return { adopter, ajouterLignes, majLiens, note, sync, effacer, reinit, config, setConfig, ranger, retirees, reprendre, supprimer, toutes, jeuxDe, nom, estBannie, supprimees, autoriser, DEPOT };
};

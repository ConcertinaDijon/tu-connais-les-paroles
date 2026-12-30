/* Télécommande : contient les listes de chansons et toute la logique des trois jeux.
   Elle envoie à l'écran TV des « scènes » (ce qu'il faut afficher) et des commandes de lecture. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = TCLP.esc;
  const STORE = 'tclp-data-v1';

  /* ---------- Données ---------- */
  function blank() {
    return { karaoke: [], blind: [], lyrics: [], reserve: { karaoke: {}, blind: {}, lyrics: {} }, teams: [{ name: 'Équipe 1', score: 0 }, { name: 'Équipe 2', score: 0 }], players: {},
      settings: { blindDuration: 20, title: '', sub: '', kLyrics: true, suggestOpen: true, quiz: false, quizTime: 20, levels: true, perLevel: 2, pauseEvery: 10, blindScore: { t: 1, a: 1, b: [3, 2, 1] }, hostPlays: false, hostPseudo: 'Animateur', hostAvatar: 'boule-disco', autoNext: 10 }, cur: { karaoke: null, blind: null, lyrics: null } };
  }
  /* Stockage : voir js/stock.js (les paroles vont dans IndexedDB quand la base est grosse). */
  const lireStock = (brut = localStorage.getItem(STORE)) => TCLP_STOCK.lire(brut);
  function ecrireStock(d) { dernierStock = TCLP_STOCK.ecrire(STORE, d, persist); }
  /* Animateur ouvert dans deux onglets (P22) : chacun réécrivait TOUTES les données à partir de sa copie, et vider un jeu dans l'un
     faisait revenir (ou disparaître) les listes des autres jeux. Avant d'écrire, on reprend donc ce que l'autre onglet a changé et que
     celui-ci n'a pas touché, jeu par jeu. dernierStock = texte lu ou écrit en dernier par cet onglet. */
  let dernierStock = localStorage.getItem(STORE);
  const PAR_CLE = ['cur', 'sessions', 'themes', 'programme', 'reserve', 'listMaj', 'listBase', 'listOrdre', 'settings', 'players', 'bannies', 'demandes'];
  function reprendreAutreOnglet() {
    const brut = localStorage.getItem(STORE);
    if (!brut || brut === dernierStock) return false;
    let autre, base;
    try { autre = lireStock(brut); base = lireStock(dernierStock) || blank(); } catch (e) { return false; }
    dernierStock = brut;
    const txt = v => JSON.stringify(v), JEUX = ['karaoke', 'blind', 'lyrics'];
    const encours = {}; JEUX.forEach(g => { encours[g] = (data[g][data.cur[g]] || {}).id; });
    const listesIci = JEUX.filter(g => txt(data[g]) !== txt(base[g]));
    const fusion = (ici, avant, la, garder) => {
      for (const k of new Set([...Object.keys(ici), ...Object.keys(la)])) {
        if ((garder && garder(k)) || txt(ici[k]) !== txt(avant[k]) || txt(la[k]) === txt(avant[k])) continue;
        if (la[k] === undefined) delete ici[k]; else ici[k] = la[k];
      }
    };
    const curIci = JEUX.filter(g => data.cur[g] !== (base.cur || {})[g]);
    for (const k of PAR_CLE) if (autre[k] || data[k]) fusion(data[k] || (data[k] = {}), base[k] || {}, autre[k] || {}, k === 'cur' ? g => listesIci.includes(g) : null);
    fusion(data, base, autre, k => PAR_CLE.includes(k));
    for (const g of JEUX) {
      if (listesIci.includes(g)) continue;
      if (curIci.includes(g) && encours[g]) { const i = data[g].findIndex(s => s.id === encours[g]); data.cur[g] = i < 0 ? null : i; }
      synchro.adopter(g);
    }
    return true;
  }
  let data;
  try { data = Object.assign(blank(), lireStock() || {}); } catch (e) { data = blank(); }
  data.settings = Object.assign(blank().settings, data.settings || {});
  data.cur = Object.assign(blank().cur, data.cur || {});
  if (!localStorage.getItem(STORE)) { data.lyrics = JSON.parse(JSON.stringify(TCLP_DEMO.lyrics)); }
  if (!data.players || typeof data.players !== 'object') data.players = {};
  let pleinSignale = false;
  const persist = () => {
    reprendreAutreOnglet();
    try { ecrireStock(data); pleinSignale = false; }
    catch (e) {                                          // mémoire pleine : le dire, au lieu d'échouer sans message
      console.error(e);
      const dire = () => { if (!pleinSignale) { pleinSignale = true; alert('⚠ Mémoire de l\'appli pleine : la dernière modification n\'est pas enregistrée. Exportez une sauvegarde (⚙️ Réglages).'); } };
      const depot = TCLP_STOCK.enCours();                 // paroles en route vers IndexedDB : la place va se libérer, et persist() sera rappelé
      if (depot) depot.then(ok => { if (!ok) dire(); }); else dire();
    }
  };
  const synchro = TCLP_SYNCHRO({ data: () => data, persist, changed: () => { if (harmoniser()) save(); render(); }, skip: new Set(TCLP_DEMO.lyrics.map(s => s.id)),
    status: t => { $('s-status').textContent = t; }, pret: () => !TCLP_STOCK.attente(data).length,
    relaisRecu: () => { $('t-turn').value = localStorage.getItem('tclp-turn-url') || (TCLP.ownTurn().length ? JSON.stringify(TCLP.ownTurn()) : ''); $('t-status').textContent = '✓ Relais reçu par la synchronisation.'; sendTurn(); } });
  const save = () => { reprendreAutreOnglet(); synchro.note(); persist(); schedulePush(); };
  window.addEventListener('storage', e => { if (e.key === STORE && reprendreAutreOnglet()) { render(); if (TCLP_STOCK.attente(data).length) combler().then(render, () => {}); } });
  // Paroles rangées dans IndexedDB : remplit les chansons qui attendent la leur. Ce n'est pas une modification (synchro.adopter)
  const combler = () => TCLP_STOCK.completer(() => data).then(r => {
    if (r.n || r.perdus) ['karaoke', 'blind', 'lyrics'].forEach(g => synchro.adopter(g));
    if (r.perdus) { J.log('info', r.perdus + ' paroles introuvables dans IndexedDB'); alertMsg('⚠ Les paroles de ' + r.perdus + ' chanson(s) ont été effacées par le navigateur. « ⟳ Synchroniser » (⚙️ Réglages) ou un import les fera revenir.', true); }
    return r;
  });
  /* Chanson lancée en dernier dans chaque jeu : elle continue (révélation, points, décalage) même si elle n'est plus dans la liste
     (« Vider la liste », 🗑, mélange, liste vidée sur un autre appareil). cours(jeu) = la chanson en cours. */
  const lancee = { karaoke: null, blind: null, lyrics: null };
  let jeuCourant = null;                                  // dernier jeu lancé (jingle au changement de jeu, P24, voir withJingle)
  const cours = g => (data[g] && data.cur[g] != null ? data[g][data.cur[g]] : lancee[g]) || undefined;
  const playersArr = () => Object.values(data.players);
  /* Points par jeu : p.sc = {blind, lyrics, karaoke}. Le total (p.score) = la somme des trois (karaoké compris depuis
     le 29/12/2026, demande de LiLoo), plus les points donnés à la main. p.k20 : joueur dont le total compte déjà le karaoké. */
  const GAMES3 = ['blind', 'lyrics', 'karaoke'];
  const r2 = x => Math.round(x * 100) / 100;               // moyennes d'équipe : deux décimales, pas d'erreurs d'arrondi qui s'accumulent
  /* Karaoké sur 100 (demande de LiLoo, 30/12/2026) : p.kar = {passage: {n (sur 20), at}} ; p.sc.karaoke = moyenne de ses notes × 5,
     quel que soit le nombre de chansons. p.k100 : joueur déjà converti (avant, les notes s'additionnaient). */
  const notesKar = (p, depuis = 0) => Object.values(p.kar || {}).filter(x => (x.at || 0) >= depuis);
  const sur100 = l => l.length ? r2(l.reduce((s, x) => s + x.n, 0) / l.length * 5) : 0;
  function noterKar(pid, n, passage) {
    const p = data.players[pid]; if (!p) return;
    (p.kar || (p.kar = {}))[passage] = { n, at: Date.now() };
    addPts(pid, 'karaoke', sur100(notesKar(p)) - ((p.sc || {}).karaoke || 0));
  }
  function totauxKaraoke() {                               // anciennes sauvegardes, converties une seule fois
    for (const p of playersArr()) {
      const k = (p.sc || {}).karaoke || 0;
      if (!p.k20) { p.score = r2((p.score || 0) + k); p.k20 = true; }                     // avant le 29/12/2026 : karaoké hors du total
      if (!p.k100) {
        p.k100 = true; if (!k) continue;
        const l = Object.values((p.st || {}).kn || {}).map(x => x.n), nb = Math.ceil(k / 20), notes = l.length ? l : Array(nb).fill(k / nb);
        p.kar = Object.fromEntries(notes.map((n, i) => ['avant' + i, { n, at: 0 }]));
        addPts(p.id, 'karaoke', sur100(notesKar(p)) - k);
      }
    }
    for (const t of data.teams || []) if (t.sc && t.sc.karaoke) { t.score = r2((t.score || 0) - t.sc.karaoke); t.sc.karaoke = 0; }      // désormais calculé (karEq)
  }
  totauxKaraoke();
  function addPts(pid, game, pts) {
    const p = data.players[pid]; if (!p) return;
    const sc = p.sc || (p.sc = { blind: 0, lyrics: 0, karaoke: 0 });
    sc[game] = r2((sc[game] || 0) + pts);
    p.score = r2((p.score || 0) + pts);
  }
  /* Équipes (demande de LiLoo, 29/12/2026) : data.teams = [{id, name, coul, score, sc, auto}] ; le joueur a p.eq (id de son équipe) et p.em =
     {jeu: false} s'il joue ce jeu en solo (en équipe sinon). Il change quand il veut depuis son téléphone ({t:'equipe'}, {t:'eqMode'}).
     Points (règle validée par LiLoo, 30/12/2026) : chacun répond et marque comme en solo, puis chaque membre reçoit la moyenne de
     l'équipe (moyennes), qui s'ajoute aussi au score de l'équipe (addEq). Karaoké : note individuelle ; l'équipe affiche la moyenne
     de ses membres sur 100 (karEq). Au blind test, les équipes sont figées pour l'extrait en cours (B.eq), au TCLP à la vérification.
     Mode de la partie (data.partie.mode) : 'solo' (pas d'équipes), 'equipes' (au choix de chacun) ou 'binomes' (tirés au sort, t.bin). */
  const modeP = () => (data.partie && !data.partie.fin && data.partie.mode) || 'equipes';
  function equipes() {
    for (const t of data.teams) { if (!t.id) t.id = TCLP.uid(); if (!t.coul) t.coul = TCLP.COUL_EQ.find(c => !data.teams.some(x => x.coul === c)) || TCLP.COUL_EQ[0]; }
    return data.teams;
  }
  const equipe = id => (id && equipes().find(t => t.id === id)) || null;
  const eqDe = pid => { const m = modeP(), t = m === 'solo' ? null : equipe((data.players[pid] || {}).eq); return t && (m !== 'binomes' || t.bin) ? t : null; };
  const eqJoue = (pid, g) => { const p = data.players[pid]; return p && !(p.em && p.em[g] === false) ? eqDe(pid) : null; };
  const membres = (id, g) => modeP() === 'solo' ? [] : playersArr().filter(p => p.pseudo && p.eq === id && (!g || eqJoue(p.id, g))).map(p => p.id);
  function addEq(id, game, pts) {
    const t = equipe(id); if (!t || !pts) return;
    const sc = t.sc || (t.sc = {});
    sc[game] = r2((sc[game] || 0) + pts); t.score = r2((t.score || 0) + pts);
  }
  const karEq = id => { const l = membres(id, 'karaoke'); return l.length ? r2(l.reduce((s, x) => s + scOf(data.players[x]).karaoke, 0) / l.length) : 0; };
  const scoreEq = t => r2((t.score || 0) + karEq(t.id));
  const equipesOn = () => equipes().filter(t => modeP() === 'binomes' ? t.bin : !t.bin && (modeP() !== 'solo' || !t.auto && !playersArr().some(p => p.eq === t.id)));
  const equipesVue = () => equipesOn().map(t => ({ id: t.id, name: t.name, coul: t.coul, bin: t.bin, score: scoreEq(t), m: membres(t.id) }));
  // Membres connectés qui jouent ce jeu en équipe : {pid: id de l'équipe}
  const eqsDe = g => Object.fromEntries(playersArr().filter(p => p.pseudo && p.online).map(p => [p.id, (eqJoue(p.id, g) || {}).id]).filter(x => x[1]));
  // brut = {pid: points gagnés soi-même} → {j: {pid: points reçus}, eq: {équipe: moyenne}} ; un membre sans réponse compte 0
  function moyennes(brut, eqs) {
    const j = Object.assign({}, brut), T = {}, eq = {};
    for (const [pid, id] of Object.entries(eqs || {})) if (id && data.players[pid]) (T[id] || (T[id] = [])).push(pid);
    for (const [id, l] of Object.entries(T)) { eq[id] = r2(l.reduce((s, x) => s + (brut[x] || 0), 0) / l.length); l.forEach(x => { j[x] = eq[id]; }); }
    return { j, eq };
  }
  // Donne ou reprend la différence avec ce qui a déjà été compté (deja = {j, eq})
  function regler(game, m, deja) {
    for (const x of new Set([...Object.keys(m.j), ...Object.keys(deja.j || {})])) { const d = r2((m.j[x] || 0) - ((deja.j || {})[x] || 0)); if (d) addPts(x, game, d); }
    for (const x of new Set([...Object.keys(m.eq), ...Object.keys(deja.eq || {})])) addEq(x, game, r2((m.eq[x] || 0) - ((deja.eq || {})[x] || 0)));
  }
  /* Binômes tirés au sort parmi les joueurs connectés (nombre impair : un trio), au début de chaque session de blind test ou de TCLP, et
     une fois de plus au milieu d'une session de blind test. data.partie.paires = {'a|b': nombre de fois} : on évite les duos déjà vus. */
  // Fin des binômes : chacun retrouve l'équipe (et ses choix solo / équipe) qu'il avait avant le tirage (p.eqAv = {eq, em})
  function oterBinomes() {
    data.teams = data.teams.filter(t => !t.bin);
    playersArr().forEach(p => { if (p.eqAv) { p.eq = p.eqAv.eq; if (p.eqAv.em) p.em = p.eqAv.em; else delete p.em; delete p.eqAv; }
      if (p.eq && !data.teams.some(t => t.id === p.eq)) { delete p.eq; delete p.em; } });
  }
  function tirerBinomes() {
    const ids = playersArr().filter(p => p.pseudo && p.online).map(p => p.id);
    oterBinomes(); if (ids.length < 2) return false;
    const vus = data.partie.paires || (data.partie.paires = {}), cle = (a, b) => [a, b].sort().join('|');
    const duos = g => g.flatMap((a, i) => g.slice(i + 1).map(b => cle(a, b)));
    let mieux = null, note = Infinity;
    for (let k = 0; k < 300 && note > 0; k++) {
      const l = shuffle(ids.slice()), G = []; while (l.length > 3 || l.length === 2) G.push(l.splice(0, 2)); if (l.length) G.push(l);
      const n = G.flatMap(duos).reduce((s, x) => s + (vus[x] || 0), 0); if (n < note) { note = n; mieux = G; }
    }
    for (const g of mieux) {
      const t = { id: TCLP.uid(), name: g.map(x => data.players[x].pseudo).join(' & '), score: 0, auto: true, bin: true }; data.teams.push(t); equipes();
      g.forEach(x => { const p = data.players[x]; if (p.eq) p.eqAv = { eq: p.eq, em: p.em }; p.eq = t.id; delete p.em; }); duos(g).forEach(x => { vus[x] = (vus[x] || 0) + 1; });
    }
    J.log('info', 'binômes tirés au sort : ' + mieux.length); save(); return true;
  }
  const binomesTxt = () => equipesOn().map(t => t.name).join(' · ');
  // Avant une chanson : premier tirage s'il n'y en a pas encore eu, ou changement au milieu de la session de blind test
  function binomesAvant(game, s) {
    if (modeP() !== 'binomes') return false;
    if (!data.teams.some(t => t.bin)) return tirerBinomes();
    const c = sessions()[game]; if (game !== 'blind' || !c || !c.active || c.mi || (c.played || []).includes(s.id)) return false;
    const tot = data.blind.filter(x => inSessionActive('blind', x)).length;
    if (tot < 4 || (c.played || []).length < Math.ceil(tot / 2)) return false;
    c.mi = true; return tirerBinomes();
  }
  function quitterEquipe(p) {
    const t = eqDe(p.id); delete p.eq; delete p.em;
    if (t && t.auto && !t.score && !membres(t.id).length) data.teams = data.teams.filter(x => x !== t);      // équipe créée sur un téléphone, vide et sans points
  }
  function onEquipe(pid, m) {
    const p = data.players[pid], non = reason => toPlayer(pid, { t: 'ackEquipe', ok: false, reason });
    if (modeP() !== 'equipes') return non(modeP() === 'solo' ? 'Cette partie se joue en solo.' : 'Les binômes sont tirés au sort.');
    if (m.t === 'eqMode') { if (!GAMES3.includes(m.game) || !eqDe(pid)) return; (p.em || (p.em = {}))[m.game] = !!m.v; }
    else if (m.nom != null) {
      const nom = clip(m.nom, 20); if (!nom) return non('Donne un nom à ton équipe.');
      let t = equipes().find(x => TCLP.simplify(x.name) === TCLP.simplify(nom));
      if (!t && data.teams.length >= 12) return non('Il y a déjà 12 équipes : rejoins-en une.');
      if (!t) { t = { id: TCLP.uid(), name: nom, score: 0, auto: true }; data.teams.push(t); equipes(); }
      if (p.eq !== t.id) { quitterEquipe(p); p.eq = t.id; }
      notice('👥 ' + p.pseudo + ' joue avec « ' + t.name + ' ».');
    } else if (m.id) {
      const t = equipe(m.id); if (!t) return non('Cette équipe n\'existe plus.');
      if (p.eq !== t.id) { quitterEquipe(p); p.eq = t.id; notice('👥 ' + p.pseudo + ' rejoint « ' + t.name + ' ».'); }
    } else quitterEquipe(p);
    toPlayer(pid, { t: 'ackEquipe', ok: true }); save(); sendScene(); render(); renderCand();
  }
  /* Le joueur qui a proposé la chanson en cours (song.suggestedBy) connaît la réponse (P10) :
     blind test = aucun point dessus (ni bonus, ni comptage pour la révélation automatique) ;
     TCLP = moitié des points du niveau, et pas de bonus du plus rapide au quiz. Karaoké : inchangé.
     Calculé depuis data (chanson en cours) : la règle tient après rechargement et reconnexion. */
  const ownerOf = g => { const s = data[g] && cours(g); return (s && s.suggestedBy) || null; };
  const ptsFor = (pid, pts) => pid && pid === ownerOf('lyrics') ? pts / 2 : pts;      // TCLP seulement
  const fmt = TCLP.fmtPts;
  const gameNow = () => scene.mode === 'lyrics' ? 'lyrics' : scene.mode === 'karaoke' ? 'karaoke' : 'blind';
  const scOf = p => Object.assign({ blind: 0, lyrics: 0, karaoke: 0 }, p.sc || {});
  const clip = (x, n = 60) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n);

  /* ---------- Connexion à la TV ---------- */
  let conn = null, room = '';
  let tv = { time: 0, playing: false, videoId: null };
  const params = new URLSearchParams(location.search);
  room = (params.get('room') || localStorage.getItem('tclp-room') || '').toUpperCase();

  function setDot(on) { $('dot').classList.toggle('on', on); $('room-text').textContent = on ? 'TV' : 'Connecter la TV'; }
  function alertMsg(txt, err) {
    const a = $('global-alert');
    if (!txt) return a.classList.add('hidden');
    a.textContent = txt; a.className = 'alert' + (err ? ' err' : ''); 
  }

  // 🎮 Jouer : l'onglet joueur, toujours le même (target nommé), sur la salle en cours
  function lienJoueur() { $('btn-joueur').href = 'player.html' + (room ? '?room=' + encodeURIComponent(room) : ''); }
  lienJoueur();
  /* Liaison robuste (délai limite, nouvel essai automatique, battement de cœur) : voir TCLP.link dans common.js */
  const lk = TCLP.link({
    room: () => room,
    onConn: c => { conn = c; },
    onOpen: () => { setDot(true); alertMsg(''); lk.send({ t: 'hi', role: 'host' }); if (TCLP.ownTurn().length) sendTurn(); logReady = true; sendScene(); askTvMedia(); if (resume) { resume(); resume = null; } if (scene.mode === 'home') themesAuto(); },
    onData: m => onTv(m),
    onState: s => {
      if (s.kind === 'noroom') { $('connect-box').classList.remove('hidden'); return; }
      setDot(s.online);
      if (!s.online && s.kind !== 'connecting') alertMsg(s.msg + ' Nouvel essai automatique… (touchez ici pour réessayer tout de suite)', true);
    }
  });
  // Toucher l'alerte : nouvel essai, après avoir autorisé le micro sur Chrome (voir TCLP.iceUnmask dans common.js)
  $('global-alert').addEventListener('click', async () => { if (lk.online()) return; if (await TCLP.iceUnmask.needed()) await TCLP.iceUnmask.ask(); lk.retry(); });

  /* ---------- Journal des problèmes (voir js/journal.js) ----------
     L'animateur garde ses entrées et celles reçues de la TV ({t:'log'}) et des joueurs (relayées par la TV). */
  const J = TCLP.journal;
  let logReady = false;
  J.init({ role: 'host', room: () => room });
  const PB = new Set(['js', 'video', 'peer', 'ice']);
  const isPb = e => PB.has(e.k) || (e.k === 'conn' && /perdu|lente|introuvable|Problème|répond plus|coupé|déconnecté/.test(e.m));
  function renderJournal() {
    if (tab !== 'data') return;
    const f = $('j-filter').value, all = J.list();
    const l = all.filter(e => !f || (f === 'pb' ? isPb(e) : e.r === f)).slice(-200).reverse();
    $('j-count').textContent = all.length + ' entrée' + (all.length > 1 ? 's' : '') + (f ? ' · ' + l.length + ' affichée' + (l.length > 1 ? 's' : '') : '') + (l.length === 200 ? ' (200 plus récentes)' : '');
    $('j-list').innerHTML = l.length ? l.map(e => '<div class="j ' + (isPb(e) ? 'pb' : '') + '">' + esc(J.text([e])) + '</div>').join('') : '<p class="muted">Aucune entrée.</p>';
  }
  J.onAdd(() => renderJournal());
  const rapport = TCLP_RAPPORT({ synchro, journal: J, status: t => { $('j-send-status').textContent = t; } });
  async function envoyerJournal() {
    J.log('info', '⚑ Envoi du journal demandé par l\'animateur');
    notice('Envoi du journal…');
    notice((await rapport.envoyer()).msg);
  }
  $('j-send').onclick = envoyerJournal;
  $('btn-rapport').onclick = envoyerJournal;
  // Demande venue de la TV (pid absent) ou d'un joueur : on envoie, puis on répond à l'appareil
  async function demandeJournal(pid) {
    const res = await rapport.envoyer(), rep = { t: 'rapportAck', ok: res.ok };
    if (pid) toPlayer(pid, rep); else lk.send(rep);
    notice(res.msg);
  }
  $('j-filter').onchange = renderJournal;
  // Copier : seulement les 150 entrées les plus récentes (du filtre choisi). Un long texte collé est souvent coupé à la fin,
  // ce qui faisait perdre justement les dernières lignes (25/12). Pour tout le journal : « Exporter ».
  $('j-copy').onclick = async () => {
    const f = $('j-filter').value, l = J.list().filter(e => !f || (f === 'pb' ? isPb(e) : e.r === f)).slice(-150);
    const ok = await J.copy(J.text(l));
    $('j-count').textContent = ok ? '✓ ' + l.length + ' dernières entrées copiées : collez-les dans un message. Pour tout le journal : « Exporter ».' : 'Copie impossible : utilisez « Exporter ».';
  };
  $('j-export').onclick = () => J.exporter();

  /* ---------- Relais de connexion (TURN), voir TCLP.turn dans common.js ---------- */
  const sendTurn = () => lk.send({ t: 'turn', list: TCLP.ownTurn() });
  $('t-turn').value = localStorage.getItem('tclp-turn-url') || (TCLP.ownTurn().length ? JSON.stringify(TCLP.ownTurn()) : '');
  $('t-save').onclick = async () => {
    const st = $('t-status'); st.textContent = 'Enregistrement…';
    try {
      const l = await TCLP.turn.save($('t-turn').value);
      st.textContent = l.length ? '✓ Relais enregistré (' + l.length + ' serveur' + (l.length > 1 ? 's' : '') + '). ' + (sendTurn() ? 'Envoyé à la TV.' : 'Il sera envoyé à la TV à la connexion.') + ' Rechargez la page pour l\'utiliser ici.' : 'Relais personnel retiré.';
      if (!l.length) sendTurn();
      if (synchro.config().token) synchro.sync().catch(() => {});             // envoie le relais aux autres appareils
    } catch (e) { st.textContent = '✗ ' + (e.message || e); }
  };
  $('t-test').onclick = async () => {
    const st = $('t-status'); st.textContent = 'Test en cours (8 s)…';
    const own = TCLP.ownTurn().filter(x => [].concat(x.urls || []).some(u => /^turns?:/.test(u)));
    const free = TCLP.openRelay();                                       // testé même s'il est écarté au profit du relais personnel
    const [a, b] = await Promise.all([own.length ? TCLP.turn.test(own) : Promise.resolve(null), TCLP.turn.test(free)]);
    st.textContent = (a === null ? 'Relais personnel : aucun. ' : 'Relais personnel : ' + (a ? '✓ joignable' : '✗ injoignable (lien ou identifiants ?)') + '. ') + 'Relais gratuit : ' + (b ? '✓ joignable' : '✗ injoignable') + '.';
    J.log('info', 'Test des relais : personnel ' + (a === null ? 'aucun' : a ? 'OK' : 'injoignable') + ', gratuit ' + (b ? 'OK' : 'injoignable'));
  };
  $('j-clear').onclick = () => { if (confirm('Vider le journal des problèmes de ce téléphone ?')) { J.clear(); renderJournal(); } };
  function connect() {
    if (!room) { $('connect-box').classList.remove('hidden'); return; }
    $('connect-box').classList.add('hidden');
    $('room-label').textContent = room;
    localStorage.setItem('tclp-room', room);
    lk.start();
  }
  /* ---------- Fichiers audio/vidéo importés : copie locale + envoi à la TV ---------- */
  const M = TCLP.media;
  let tvHas = new Set(), localHas = new Set(), mediaProg = {}, mediaBusy = false;
  const videoOf = (s, autoplay, start) => s.media ? { media: s.media.id, kind: s.media.kind, start: start == null ? (s.start || 0) : start, autoplay }
    : s.yt ? { id: s.yt, start: start == null ? (s.start || 0) : start, autoplay } : { start: start == null ? (s.start || 0) : start, autoplay };
  const allMedia = () => ['karaoke', 'blind', 'lyrics'].flatMap(g => data[g].concat(Object.values((data.reserve || {})[g] || {}).map(e => e.s || {}))).filter(x => x.media);
  M.keys().then(k => { localHas = new Set(k); render(); }).catch(() => {});
  function askTvMedia() { send({ t: 'mediaList' }); }
  async function syncMedia(only) {            // envoie à la TV les fichiers qu'elle n'a pas encore
    if (mediaBusy || !conn || !conn.open) return;
    mediaBusy = true;
    try {
      for (const x of allMedia()) {
        const id = x.media.id;
        if ((only && only !== id) || tvHas.has(id) || !localHas.has(id)) continue;
        const blob = await M.get(id); if (!blob) continue;
        mediaProg[id] = 0; render();
        try { await M.sendBlob(conn, id, blob, x.media, n => { mediaProg[id] = n / blob.size; if (n === blob.size || Math.random() < 0.2) render(); }); }
        catch (e) { delete mediaProg[id]; alertMsg('Envoi interrompu : ' + e.message, true); break; }
        // on attend l'accusé de réception de la TV (mediaDone / mediaErr)
        await new Promise(r => { const t = setTimeout(r, 60000); mediaWait = () => { clearTimeout(t); r(); }; });
        delete mediaProg[id];
      }
    } finally { mediaBusy = false; render(); }
  }
  let mediaWait = () => {};
  function onMediaTv(m) {
    if (m.t === 'mediaLocal') {                  // fichiers ajoutés directement sur la TV : on crée une chanson karaoké à compléter
      const seen = new Set(JSON.parse(localStorage.getItem('tclp-media-seen') || '[]'));
      let n = 0;
      for (const f of m.list || []) {
        tvHas.add(f.id);
        if (seen.has(f.id) || allMedia().some(x => x.media.id === f.id)) continue;
        seen.add(f.id); n++;
        data.karaoke.push({ id: TCLP.uid(), yt: '', title: String(f.name).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_+/g, ' '), artist: '', start: 0, singer: '', duration: 0, lrc: '', media: { id: f.id, name: f.name, kind: f.kind, size: f.size, mime: f.mime } });
      }
      localStorage.setItem('tclp-media-seen', JSON.stringify([...seen]));
      if (n) { save(); notice('📂 ' + n + ' fichier(s) ajouté(s) sur la TV : ajoutés au karaoké (✎ pour les déplacer ou y joindre un .lrc)'); }
      render();
    }
    if (m.t === 'mediaHave') { tvHas = new Set(m.ids || []); render(); syncMedia(); }
    if (m.t === 'mediaDone') { tvHas.add(m.id); mediaWait(); notice('✅ Fichier reçu par la TV'); render(); }
    if (m.t === 'mediaErr') { alertMsg('La TV a refusé le fichier : ' + m.msg, true); mediaWait(); }
    if (m.t === 'mediaMissing') { tvHas.delete(m.id); alertMsg('La TV n\'a pas ce fichier : envoi en cours…'); syncMedia(m.id); }
  }
  function mediaTag(s) {
    if (!s.media) return '';
    const id = s.media.id, ic = s.media.kind === 'video' ? '🎬' : '🎵';
    if (id in mediaProg) return `<span class="tag">${ic} envoi à la TV ${Math.round(mediaProg[id] * 100)} %</span>`;
    if (tvHas.has(id)) return `<span class="tag ok">${ic} sur la TV</span>`;
    if (localHas.has(id)) return `<span class="tag">${ic} à envoyer (TV non connectée ?)</span>`;
    return '<span class="tag ko">fichier à ré-importer (✎)</span>';
  }

  const ordres = new Set();                    // heures d'envoi des sauts et lancements de CE téléphone (mesure du trajet, P23)
  function send(m) {
    if (m.t === 'rel' || m.t === 'load') { m = Object.assign({ at: Date.now() }, m); ordres.add(m.at); if (ordres.size > 20) ordres.delete(ordres.values().next().value); }
    lk.send(m);
  }
  // La TV annonce que la musique est repartie : on ne note que les trajets lents (la durée côté TV est déjà dans son journal)
  function onReprise(m) {
    if (!ordres.delete(m.at)) return;
    const trajet = Date.now() - m.at - m.ms;
    if (trajet > 1000) J.log('info', 'Trajet téléphone ↔ TV : ' + (trajet / 1000).toFixed(1).replace('.', ',') + ' s en plus de l\'attente sur la TV');
  }
  /* Préchargement (P23) : après PRECHARGE_MS de lecture sans coupure, la TV prépare la chanson que « Suivant » lancerait.
     tv.precharge = ce que la TV prépare déjà (absent : ancienne version ; 'non' : elle y a renoncé). */
  const PRECHARGE_MS = 6000;
  let joueDepuis = 0, joueId = null, demandee = null;   // demandee : évite que deux télécommandes se contredisent sans fin
  function suivante() {
    const g = scene.mode, c = data.cur[g], l = data[g];
    if (!l || !['karaoke', 'blind', 'lyrics'].includes(g)) return null;
    let s = null;
    if (g === 'karaoke') { const i = indexKaraoke(); s = l[i]; }
    if (g === 'lyrics') s = l[indexLyrics()];
    if (g === 'blind') {
      s = l.find((x, j) => suiteBlind(x, j, c ?? -1));
      const a = (cours('blind') || {}).artist;
      if (s && a && TCLP.memeArtiste(a, s.artist)) return null;      // nextBlind changera l'ordre
    }
    return s && s.yt && !s.media ? { id: s.yt, start: g === 'karaoke' ? 0 : s.start || 0 } : null;
  }
  function preparerSuivante() {
    if (!('precharge' in tv) || tv.precharge === 'non') return;
    if (data.settings.precharge === false) { if (tv.precharge) send({ t: 'precharge', video: null }); return; }
    // la TV joue bien la chanson lancée ici (juste après « Suivant », son état parle encore de la précédente)
    const s = cours(scene.mode); if (!s || s.yt !== tv.videoId) { joueId = null; return; }
    if (!tv.playing || tv.videoId !== joueId) { joueId = tv.videoId; joueDepuis = Date.now(); return; }
    if (Date.now() - joueDepuis < PRECHARGE_MS) return;
    const v = suivante();
    if (v && v.id !== tv.precharge && v.id !== tv.videoId && !(tv.precharge && demandee === v.id)) { demandee = tv.precharge = v.id; send({ t: 'precharge', video: v }); }
  }
  // La page de la TV reste souvent ouverte des heures : après une mise à jour de l'appli, elle garde l'ancien code.
  let tvVersionWarned = '';
  function checkTvVersion(st) {
    const v = st.version || 'ancienne';
    if (v === TCLP.VERSION || tvVersionWarned === v) return;
    tvVersionWarned = v;
    J.log('conn', 'TV en version ' + v + ', animateur en ' + TCLP.VERSION);
    alertMsg('📺 La TV utilise une autre version de l\'appli que ce téléphone : rechargez la page de la TV (puis « Démarrer l\'écran TV ») et rechargez aussi celle-ci, sinon certaines nouveautés (jingle…) ne marchent pas.', true);
  }
  // Avertit si la télécommande n'est pas reliée à la TV (sinon les boutons d'écran semblent « ne rien faire »)
  function needTv() { if (conn && conn.open) return false; alert('La télécommande n\'est pas reliée à la TV (pastille rouge en haut). Entrez le code affiché sur la TV, puis réessayez.'); return true; }

  function onTv(m) {
    if (!m) return;
    if (m.status) { tv = m.status; onStatus(); checkTvVersion(m.status); }
    if (m.t === 'hello' && m.status && m.status.stopped != null && !m.status.playing && L && !L.stopped) m = { t: 'stopped', index: m.status.stopped };   // arrêt survenu pendant une coupure
    if (m.t && m.t.startsWith('media')) onMediaTv(m);
    if (m.t === 'reprise') onReprise(m);
    if (m.t === 'roster') applyRoster(m.list || []);
    if (m.t === 'themePick' || m.t === 'themeCancel') onTvTheme(m);
    if (m.t === 'tvRelay') { const el = $('t-tv'); if (el) el.textContent = '📺 TV : ' + (!m.own ? 'aucun relais (joueurs en 4G/5G : connexion souvent impossible).' : m.n ? '✓ relais joignable.' : '✗ relais injoignable depuis la TV.'); }
    if (m.t === 'log') { J.merge(m.list); if (m.envoyer) demandeJournal(); }
    if (m.t === 'player') onPlayer(m.pid, m.msg || {});
    if (m.t === 'error') {
      alertMsg('La TV ne peut pas lire cette vidéo : ' + m.error.msg + '. Passez à la suivante ou changez de lien.', true);
      markVideo(m.error.videoId, 'ko');
    }
    if (m.t === 'stopped') { if (L) { const deja = L.stopped; L.started = L.stopped = true; laterStep(); if (!deja) chronoStart(); } markPlayed(); $('l-stop-alert').classList.remove('hidden'); navigator.vibrate && navigator.vibrate(200); if (data.settings.quiz && !Q && quizAllowed()) startQuiz(); }
    if (m.t === 'blindEnd') {
      // P21 : la musique continue ; la révélation vient des réponses, de l'animateur ou de la limite (blindLimit)
      if (B && B.open && scene.mode === 'blind') { $('b-now').innerHTML = '⏱ Fin de l\'extrait : la musique continue' + (blindMax() ? ' (révélation au plus tard à ' + blindMax() + ' s)' : '') + '. ' + blindLabel(); navigator.vibrate && navigator.vibrate(100); }
    }
    if (m.t === 'blindLimit' && B && B.open && scene.mode === 'blind' && scene.blind && !scene.blind.revealed) {
      J.log('info', 'blind test : limite atteinte (' + (m.why || 'temps') + '), révélation');
      notice('⏱ Temps écoulé : révélation.'); revealBlind(true);
    }
  }

  function onStatus() {
    $('time').textContent = TCLP.fmt(tv.time) + (tv.duration ? ' / ' + TCLP.fmt(tv.duration) : '');
    noteDureeTV();
    preparerSuivante();
    if (tab === 'lyrics') highlightLine();
  }

  /* ---------- Scène envoyée à la TV ---------- */
  let scene = { mode: 'home' };
  function scenePlayers() {
    return playersArr().filter(p => p.pseudo && (p.online || p.score > 0)).map(p => ({ id: p.id, pseudo: p.pseudo, avatar: p.avatar, score: p.score, sc: scOf(p), eq: (eqJoue(p.id, gameNow()) || {}).coul }));
  }
  function sendScene() {
    if (scene.mode !== 'karaoke') closeKVote(true);        // on quitte le karaoké pendant la notation : les notes reçues comptent
    laterStep(); renderHideBtn();
    scene.teams = equipesVue();
    scene.players = scenePlayers();
    if (scene.mode === 'blind' && scene.blind && B) { const R = blindResults(); scene.blind.found = []; scene.blind.answered = Object.keys(B.answers); scene.blind.bubbles = blindBubbles(R); scene.blind.results = Object.values(R).map(r => ({ id: r.id, pts: r.pts })); scene.blind.buzz = buzzVue(); }
    // Candidat TCLP sur la TV (demande de LiLoo, 28/12/2026) : son avatar, entouré de vert (bonne réponse) ou de rouge (mauvaise) après « Vérifier »
    const cands = scene.mode === 'lyrics' && L && L.hideIndex != null ? candIds() : [];
    scene.cand = cands.length && !chacun() ? { id: cands[0], ids: cands, eq: lmode() === 'equipe' && (equipe(data.lteq) || {}).name || '', v: L.verdict || null } : null;
    scene.multi = cands.length && chacun() ? multiVue(cands) : null;
    scene.mises = scene.mode === 'lyrics' && L && L.mises && L.mises.open ? misesVue() : null;
    if (scene.mode !== 'lyrics') cancelQuiz();
    if (scene.mode === 'lyrics' && scene.lyrics) scene.lyrics.chrono = chronoVue();
    scene.kvote = kvVue();
    scene.quiz = Q ? { key: Q.key, choices: Q.choices, open: Q.open, left: quizLeft(), dur: Q.dur, answer: Q.open ? null : Q.answer, answered: Object.keys(Q.answers), results: Q.resultsArr } : null;
    schedulePush();
    const pa = scene.partie = partieVue();
    if (scene.mode === 'home') { scene.title = scene.title || (pa && pa.nom ? '🎉 ' + pa.nom : data.settings.title); scene.sub = scene.sub || (pa ? TCLP.dateFr(pa.date) : data.settings.sub); }
    send({ t: 'scene', scene });
    saveSession();
  }
  const cue = kind => send({ t: 'cue', kind });            // son + lumière verte (good) ou rouge (bad) sur la TV
  function setScene(s) { scene = Object.assign({ showScores: false }, s); sendScene(); }
  let bannerTimer = null;
  function flashBanner(title, sub, ms = 7000, avatar, pid) {
    scene.banner = { title, sub, avatar, pid }; sendScene();
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { scene.banner = null; sendScene(); }, ms);
  }

  /* ---------- Joueurs (smartphones) ---------- */
  let B = null;                      // manche de blind test en cours : {key, n, t0, open, answers{pid:{title,artist,ms,voice,vt,va}}, grade{pid:{t,a}}, fix{pid:{t?,a?}}, applied{pid:pts}}
  let pushT = null;
  const pSrc = p => avatarSrc(p.avatar, p.photo);
  const toPlayer = (pid, msg) => pid === HOST ? onHostMsg(msg) : send({ t: 'toPlayer', pid, msg });
  // Recherche de l'audio officiel (chaîne de l'artiste ou « - Topic ») : ni clip, ni vidéo à paroles, ni reprise, ni karaoké, ni live (demande de LiLoo, 23/12/2026)
  const searchUrl = s => 'https://www.youtube.com/results?search_query=' + encodeURIComponent([s.artist, s.title, 'audio officiel'].filter(Boolean).join(' '));
  const isPending = s => !s.yt && !s.media && (!s.lrc || !!s.suggestedBy);   // proposition d'un joueur sans vidéo : à trouver sur YouTube

  function applyRoster(list) {
    const seen = new Set();
    for (const r of list) {
      seen.add(r.id);
      const p = data.players[r.id] || (data.players[r.id] = { id: r.id, score: 0, k20: true, k100: true });
      p.pseudo = r.pseudo; p.avatar = r.avatar; p.online = r.online;
      if (r.avatar === 'photo' && r.photo) p.photo = r.photo; else delete p.photo;
    }
    for (const p of playersArr()) if (!seen.has(p.id) && p.id !== HOST) p.online = false;     // l'animateur joueur n'est pas dans la liste de la TV
    save(); render(); sendScene();
  }

  /* Qui peut proposer une chanson, et quand :
     karaoké : tout joueur qui n'est pas en train de chanter ; blind test / TCLP : pas pendant une phase de jeu en cours. */
  function singerPid(s) {
    if (!s) return null;
    const n = (s.singer || '').trim().toLowerCase();
    const p = n && playersArr().find(x => (x.pseudo || '').toLowerCase() === n);
    return p ? p.id : s.suggestedBy || null;
  }
  /* Qui chante (29/12/2026) : song.singers = [pid…] choisis par le joueur qui propose, ou song.tous = tout le monde ; song.singer reste le
     texte affiché. Sans ces champs : le nom écrit dans « Chanteur », sinon le joueur qui a proposé. */
  const joueursTel = () => playersArr().filter(p => p.pseudo && p.online && p.id !== HOST);
  const nomsDe = ids => ids.map(id => (data.players[id] || {}).pseudo || '?').join(' + ');
  function chanteursDe(s) {
    if (!s) return [];
    if (s.tous) return joueursTel().map(p => p.id);
    const l = (s.singers || []).filter(id => data.players[id]);
    if (l.length) return l;
    const pid = singerPid(s); return pid ? [pid] : [];
  }
  function poserChanteurs(s, choix, pid) {                  // choix reçu du téléphone : 'tous', [pid…] ou rien (le joueur lui-même)
    const ids = Array.isArray(choix) ? [...new Set(choix)].filter(id => data.players[id] && data.players[id].pseudo).slice(0, 20) : [];
    delete s.tous; delete s.singers;
    if (choix === 'tous') { s.tous = true; s.singer = 'Tout le monde'; return; }
    s.singers = ids.length ? ids : [pid]; s.singer = nomsDe(s.singers);
  }
  function suggestRule(pid) {
    if (data.settings.suggestOpen === false) return { ok: false, reason: 'Les propositions sont fermées pour le moment.' };
    if (scene.mode === 'karaoke') {
      const cur = cours('karaoke');
      if (pid && cur && !cur.done && !cur.tous && chanteursDe(cur).includes(pid)) return { ok: false, reason: 'Tu es en train de chanter : laisse les autres proposer !' };
      return { ok: true };
    }
    if (scene.mode === 'blind' && scene.blind && !scene.blind.revealed) return { ok: false, reason: 'Blind test en cours : tu pourras proposer une chanson après la révélation.' };
    if (scene.mode === 'lyrics' && L && !(L.revealAll || L.continued)) return { ok: false, reason: 'Une manche « Tu connais les paroles ? » est en cours : patiente un peu.' };
    return { ok: true };
  }
  /* Langue d'une chanson (P25) : song.lang si l'animateur l'a choisie, sinon celle des listes fournies (TCLP_LANGUES), sinon français. */
  const languesListes = new Map(Object.entries(typeof TCLP_LANGUES === 'undefined' ? {} : TCLP_LANGUES).flatMap(([l, t]) => t.map(x => { const [titre, artiste] = x.split('|'); return [TCLP.simplify(titre) + '|' + TCLP.simplify(artiste), l]; })));
  const langAuto = s => languesListes.get(TCLP.simplify(s && s.title) + '|' + TCLP.simplify(s && s.artist)) || 'fr';
  const langDe = s => s && TCLP.LANGUES[s.lang] ? s.lang : langAuto(s);
  function schedulePush() { clearTimeout(pushT); pushT = setTimeout(pushPlayers, 150); }
  const FILE_MAX = 40;                                    // chansons de la file du karaoké envoyées aux joueurs
  function pushPlayers() {
    if (!conn || !conn.open) return;
    let blind = null;
    if (scene.mode === 'blind' && scene.blind && B) {
      const s = cours('blind') || {}, rev = !!scene.blind.revealed;
      blind = { key: B.key, n: B.n, lang: langDe(s), open: B.open, revealed: rev, own: ownerOf('blind'), title: rev ? s.title || '' : null, artist: rev ? s.artist || '' : null,
        results: Object.fromEntries(Object.values(blindResults()).map(r => [r.id, { t: r.t, a: r.a, pts: r.pts, brut: r.brut, bonus: r.bonus, rank: r.rank, eq: r.eq ? 1 : undefined, rep: r.rep }])), buzz: buzzVue() };
    }
    const file = data.karaoke.map((s, i) => ({ title: s.title || (s.yt ? 'Vidéo ' + s.yt : 'Sans titre'), artist: s.artist || '', by: s.singer || '', pid: s.suggestedBy || '',
      avec: s.tous ? [] : s.singers || [], cur: i === data.cur.karaoke, done: !!s.done, pending: isPending(s) })).filter(q => !q.done);
    // P31 : une longue liste karaoké partait en entier à chaque joueur, à chaque message. Restent le début, la chanson en cours et
    // celles d'un joueur, avec leur rang (n) ; queueN = longueur réelle de la file.
    const queue = file.map((q, i) => Object.assign(q, { n: i + 1 })).filter(q => q.n <= FILE_MAX || q.cur || q.pid || q.avec.length);
    const board = playersArr().filter(p => p.pseudo && (p.online || p.score > 0)).sort((a, b) => b.score - a.score)
      .map(p => ({ id: p.id, pseudo: p.pseudo, avatar: p.avatar, score: p.score, sc: scOf(p), jokers: p.jokers || {}, on: !!p.online, eq: (eqDe(p.id) || {}).id || '', em: p.em || {} }));
    const quiz = scene.mode === 'lyrics' && Q ? { key: Q.key, n: (data.cur.lyrics || 0) + 1, open: Q.open, choices: Q.choices, left: quizLeft(), answer: Q.open ? null : Q.answer, results: Q.results } : null;
    const curK = cours('karaoke');
    const ses = Object.entries(sessions()).filter(([, c]) => c && c.active).sort((a, b) => (b[1].startedAt || 0) - (a[1].startedAt || 0))[0];
    send({ t: 'pstate', state: { mode: scene.mode, teams: equipesVue(), jeu: ses ? { g: ses[0], at: ses[1].startedAt || 0 } : null, quiz, blind, queue, queueN: file.length, board, suggestOpen: data.settings.suggestOpen !== false, suggest: suggestRule(null),
      singing: scene.mode === 'karaoke' && curK && !curK.done && !curK.tous ? chanteursDe(curK) : [],
      react: reactRule(),
      lown: scene.mode === 'lyrics' ? ownerOf('lyrics') : null,
      lcand: scene.mode === 'lyrics' && L && candIds().length && L.hideIndex != null && !(chacun() && Q) ? { pid: candIds()[0], ids: candIds(), mode: chacun() ? 'tous' : lmode(), mise: L.mises ? L.level : '', key: candKey(), lang: langDe(cours('lyrics')), open: !L.check && !L.revealAll && !L.continued, chrono: chronoVue(),
        prop: lmode() === 'equipe' ? L.propDe || null : null, res: chacun() && multiRes() || null, eq: lmode() === 'equipe' && (equipe(data.lteq) || {}).name || '', ...lcandSize() } : null,
      mises: scene.mode === 'lyrics' && L && L.mises ? misesVue() : null, kvote: kvVue(), partie: partieVue(), fin: scene.mode === 'fin' ? scene.fin : null } });
  }

  let noticeTimer = null;
  function notice(txt) {
    const a = $('global-alert'); a.textContent = txt; a.className = 'alert';
    clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { if (a.textContent === txt) alertMsg(''); }, 6000);
    navigator.vibrate && navigator.vibrate(60);
  }

  function onPlayer(pid, m) {
    const p = data.players[pid]; if (!p || !p.pseudo) return;
    if (m.t === 'log') { J.merge(m.list, { pseudo: p.pseudo }); if (m.envoyer) demandeJournal(pid); return; }
    if (m.t === 'lwords') { onCandWords(pid, m); return; }
    if (m.t === 'react') { onReact(pid, m); return; }
    if (m.t === 'buzz') { onBuzz(pid, m); return; }
    if (m.t === 'equipe' || m.t === 'eqMode') { onEquipe(pid, m); return; }
    if (m.t === 'mise') { onMise(pid, m); return; }
    if ((m.t === 'answer' || m.t === 'voice') && buzzOn() && B && B.open) {   // mode buzzer : on buzze puis on répond à voix haute
      if (m.t === 'answer') toPlayer(pid, { t: 'ackAnswer', ok: false, key: B.key, reason: 'Mode buzzer : touche 🔔 puis réponds à voix haute.' });
      return;
    }
    if (m.t === 'answer') {                      // réponse écrite : corrigée tout de suite, rang = heure de réception
      if (!B || !B.open || m.key !== B.key) { toPlayer(pid, { t: 'ackAnswer', ok: false, reason: 'Les réponses sont closes.' }); return; }
      if (pid === ownerOf('blind')) { toPlayer(pid, { t: 'ackAnswer', ok: false, key: B.key, reason: 'C\'est ta chanson : pas de points pour toi.' }); return; }
      const old = blindEff(pid);
      if (old && (old.t || old.a) && !B.answers[pid].voice) { toPlayer(pid, { t: 'ackAnswer', ok: false, key: B.key, reason: 'Ta réponse est déjà validée ✔' }); return; }
      const s = cours('blind') || {}, ms = Date.now() - (B.t0 || Date.now());
      B.answers[pid] = { title: clip(m.title), artist: clip(m.artist), ms };
      B.grade[pid] = { t: TCLP.fuzzy(m.title, s.title, false), a: TCLP.fuzzy(m.artist, s.artist, true) };
      delete (B.fix || (B.fix = {}))[pid];
      const g = blindEff(pid);
      toPlayer(pid, { t: 'ackAnswer', ok: true, key: B.key, good: g.t || g.a, vt: g.t, va: g.a });
      onBlindAnswer(pid);
    }
    if (m.t === 'voice') {                       // réponse au micro : texte entendu par le téléphone du joueur
      if (!B || !B.open || m.key !== B.key || pid === ownerOf('blind')) return;
      const s = cours('blind') || {}, text = clip(m.text, 200);
      const ecoutes = [text, ...(Array.isArray(m.alts) ? m.alts.slice(0, 4).map(x => clip(x, 200)) : [])];   // autres écoutes proposées par la reconnaissance vocale
      const prev = B.answers[pid];
      if (prev && !prev.voice && (blindEff(pid).t || blindEff(pid).a)) return;          // déjà validé à l'écrit
      const a = prev && prev.voice ? prev : (B.answers[pid] = { voice: true, vt: false, va: false });
      const ms = Date.now() - (B.t0 || Date.now());
      a.title = a.artist = text;
      if (!a.vt && ecoutes.some(x => TCLP.inText(x, s.title, false))) { a.vt = true; a.tt = ms; }
      if (!a.va && s.artist && ecoutes.some(x => TCLP.inText(x, s.artist, true))) { a.va = true; a.ta = ms; }
      if ((a.vt || a.va) && a.ms == null) a.ms = Math.min(a.tt == null ? Infinity : a.tt, a.ta == null ? Infinity : a.ta);   // rang = 1er élément trouvé
      if (a.ms == null) a.pend = ms;
      B.grade[pid] = { t: !!a.vt, a: !!a.va };
      toPlayer(pid, { t: 'voiceAck', vt: a.vt, va: a.va || !s.artist, text });
      onBlindAnswer(pid);
    }
    if (m.t === 'quiz' || m.t === 'joker') { onQuizMsg(p, m); return; }
    if (m.t === 'kvote') { onKVote(pid, m); return; }
    if (m.t === 'cat') { onCat(pid, m); return; }
    if (m.t === 'suggestCat') { onSuggestCat(pid, p, m); return; }
    if (m.t === 'suggest') {
      const title = clip(m.title), artist = clip(m.artist);
      const game = SGAMES[m.game] ? m.game : 'karaoke';
      const nak = reason => toPlayer(pid, { t: 'ackSuggest', ok: false, reason });
      const rule = suggestRule(pid); if (!rule.ok) return nak(rule.reason);
      if (!title) return nak('Il faut au moins un titre.');
      const raw = clip(m.yt, 200), yt = TCLP.ytId(raw);
      if (raw && !yt) return nak('Ce lien YouTube n\'est pas reconnu (laisse vide si tu n\'en as pas).');
      // Chanson déjà dans la base de ce jeu : on dit au joueur dans quelle thématique elle est, et on prévient l'animateur qu'il faudra la lancer
      const deja = data[game].find(x => memeTitre(x, title, artist) && !(game === 'karaoke' && x.done));
      const theme = deja ? themeDe(deja) : '', dansTheme = theme ? ` (thématique « ${theme} »)` : '';
      if (deja && dejaJouee(game, deja)) return nak('Cette chanson a déjà été jouée' + dansTheme + '.');
      if (deja && deja.suggestedBy) return nak((deja.suggestedBy === pid ? 'Tu as déjà proposé cette chanson' : (deja.proposePar || 'Un autre joueur') + ' a déjà proposé cette chanson') + dansTheme + '.');
      const mine = Object.keys(SGAMES).flatMap(g => data[g]).filter(x => !x.done && !x.joue && x.suggestedBy === pid).length;
      if (mine >= MAX_PENDING) return nak(`Tu as déjà ${MAX_PENDING} chansons en attente : laisse les autres proposer.`);
      if (deja) {                                // la proposition est rattachée à la chanson existante (règles du proposeur, P10)
        deja.suggestedBy = pid; deja.proposePar = p.pseudo;
        if (game === 'karaoke' && (m.sing || !(deja.singer || '').trim())) poserChanteurs(deja, m.sing, pid);
        deja.rattachee = true; stat(pid, 'pr');                 // chanson de l'animateur : si la proposition est retirée, elle reste dans la liste
        save(); render();
        const aLancer = !!theme && !inSessionActive(game, deja);
        toPlayer(pid, { t: 'ackSuggest', ok: true, jeu: SGAMES[game], theme, aLancer });
        notice(aLancer ? `🙋 ${p.pseudo} propose « ${deja.title} » (${SGAMES[game]}) : elle est déjà dans la thématique « ${theme} ». Pensez à lancer cette thématique !`
          : `🙋 ${p.pseudo} propose « ${deja.title} » (${SGAMES[game]}) : elle est déjà dans la liste en cours${dansTheme}.`);
        if (incomplete(game, deja)) aCompleter(game, deja.id, pid);
        return;
      }
      const ses = sessions()[game], cat = clip(m.cat, 80), catOk = cat && catThemes(game).has(cat) ? cat : '';
      const s = { id: TCLP.uid(), yt: yt || '', title, artist, start: 0, singer: game === 'karaoke' ? p.pseudo : '', suggestedBy: pid, proposePar: p.pseudo,
        duration: 0, lrc: '', session: ses && ses.active && ses.name ? ses.name : PROPOSITIONS };
      if (game === 'karaoke') poserChanteurs(s, m.sing, pid);
      stat(pid, 'pr');
      if (catOk) { s.catProp = catOk; if (catOk !== s.session) s.aussi = [catOk]; }      // jouée comme les autres propositions, et rangée aussi dans la catégorie choisie
      data[game].push(s); synchro.autoriser(synchro.nom(s));
      save(); render();
      const pos = data[game].filter(x => x.suggestedBy && !x.done && !x.joue).length;
      toPlayer(pid, { t: 'ackSuggest', ok: true, pos, jeu: SGAMES[game] });
      notice(`🆕 ${p.pseudo} propose « ${title}${artist ? ' — ' + artist : ''} » (${SGAMES[game]}${catOk ? ' · 🏷 ' + catOk : ''}${s.singer && s.singer !== p.pseudo ? ' · 🎤 ' + s.singer : ''})`);
      aCompleter(game, s.id, pid);
    }
  }

  /* ---------- Catalogue pour proposer (P27) ----------
     Le téléphone du joueur ne charge pas js/listes.js : il demande ce qu'il affiche, par petits paquets, et ne reçoit que des titres et
     des artistes (ni lien ni paroles), par ordre alphabétique pour ne pas trahir l'ordre du blind test.
     {t:'cat', n, game}               → {t:'cat', n, game, fams:[{nom, l:[[catégorie, nb]]}]}
     {t:'cat', n, game, theme, de}    → {t:'cat', n, game, theme, de, total, l:[[titre, artiste]]}   (CAT_PAGE titres à la fois)
     {t:'cat', n, game, q}            → {t:'cat', n, game, q, total, l:[[titre, artiste, catégorie]]} (CAT_MAX résultats)
     n = numéro de la demande, renvoyé tel quel ; closed = raison quand les propositions sont fermées (blind test en cours…). */
  const CAT_PAGE = 60, CAT_MAX = 40, CAT_AUTRES = 'Autres chansons de l\'animateur';
  const catCache = {};
  const cleTitre = (t, a) => TCLP.simplify(t || '') + '|' + TCLP.simplify(a || '');
  function catThemes(game) {                              // Map catégorie → [{title, artist, k}] : listes fournies + base de l'animateur
    const c = catCache[game]; if (c && Date.now() - c.at < 5000) return c.m;
    const m = new Map(), vus = new Set(), g = game === 'lyrics' ? 'tclp' : game;
    const mettre = (nom, title, artist) => {
      const k = cleTitre(title, artist); vus.add(k);
      if (!m.has(nom)) m.set(nom, new Map());
      if (!m.get(nom).has(k)) m.get(nom).set(k, { title, artist: artist || '', k });
    };
    LLIST.forEach(t => (g === 'blind' ? t.blind : allTitles(t, g)).forEach(l => { const s = champsLigne(l); if (s.title && !synchro.estBannie(s)) mettre(t.nom, s.title, s.artist); }));
    const groupes = new Set([PROPOSITIONS, 'Tous les thèmes', ...LFAM.map(f => f.nom)]), reste = [];     // familles chargées entières : leurs titres sont déjà dans leurs thèmes
    synchro.toutes(game).forEach(s => {
      if (!s.title || synchro.estBannie(s)) return;
      const noms = [s.session, ...(s.aussi || [])].filter(n => n && !groupes.has(n));
      if (noms.length) noms.forEach(n => mettre(n, s.title, s.artist)); else reste.push(s);
    });
    reste.forEach(s => { if (!vus.has(cleTitre(s.title, s.artist))) mettre(CAT_AUTRES, s.title, s.artist); });
    const r = new Map([...m].map(([nom, l]) => [nom, [...l.values()].sort((a, b) => a.title.localeCompare(b.title, 'fr'))]));
    catCache[game] = { at: Date.now(), m: r };
    return r;
  }
  function catFamilles(game) {
    const m = catThemes(game), dans = new Set(), l = LFAM.map(f => ({ nom: f.nom, l: f.ids.map(id => (LLIST.find(t => t.id === id) || {}).nom).filter(n => m.has(n)) }));
    l.forEach(f => f.l.forEach(n => dans.add(n)));
    l.push({ nom: '📋 Listes de l\'animateur', l: [...m.keys()].filter(n => !dans.has(n)) });
    return l.filter(f => f.l.length).map(f => ({ nom: f.nom, l: f.l.map(n => [n, m.get(n).length]) }));
  }
  function onCat(pid, m) {
    const game = SGAMES[m.game] ? m.game : 'karaoke', r = { t: 'cat', n: m.n, game };
    const rule = suggestRule(pid); if (!rule.ok) return toPlayer(pid, Object.assign(r, { closed: rule.reason }));
    const themes = catThemes(game);
    if (m.q != null) {
      const q = TCLP.simplify(clip(m.q, 60)), mots = q.split(' ').filter(Boolean), vus = new Set(), l = [];
      if (mots.length) themes.forEach((ss, nom) => ss.forEach(s => {
        if (vus.has(s.k) || !mots.every(x => s.k.includes(x))) return;
        vus.add(s.k); l.push([s.title, s.artist, nom]);
      }));
      l.sort((a, b) => a[0].localeCompare(b[0], 'fr'));
      return toPlayer(pid, Object.assign(r, { q: m.q, total: l.length, l: l.slice(0, CAT_MAX) }));
    }
    if (m.theme != null) {
      const l = themes.get(m.theme) || [], de = Math.max(0, Math.floor(Number(m.de)) || 0);
      return toPlayer(pid, Object.assign(r, { theme: m.theme, de, total: l.length, l: l.slice(de, de + CAT_PAGE).map(s => [s.title, s.artist]) }));
    }
    toPlayer(pid, Object.assign(r, { fams: catFamilles(game) }));
  }
  /* Catégorie entière demandée par un joueur : data.demandes[jeu][catégorie] = {pid, pseudo, at}. Rappel dans la carte « Thème de la
     session » jusqu'à son lancement. Les chansons ne sont PAS marquées suggestedBy : le joueur n'a choisi aucun titre, il garde ses points. */
  const demandesDe = g => ((data.demandes || (data.demandes = {}))[g] || (data.demandes[g] = {}));
  function demandes(g) {                                  // Map catégorie → {pid, pseudo, at, prete}, sans celles d'une ancienne soirée
    const d = (data.demandes || {})[g] || {};
    return new Map(Object.entries(d).filter(([, x]) => Date.now() - x.at < 12 * 3600 * 1000)
      .map(([n, x]) => [n, Object.assign({ prete: data[g].some(s => estDans(s, n) && s.catProp !== n) }, x)]));
  }
  function onSuggestCat(pid, p, m) {
    const game = SGAMES[m.game] ? m.game : 'karaoke', nom = clip(m.theme, 80), c = sessions()[game];
    const nak = reason => toPlayer(pid, { t: 'ackSuggest', ok: false, reason });
    const rule = suggestRule(pid); if (!rule.ok) return nak(rule.reason);
    if (!catThemes(game).has(nom) || nom === CAT_AUTRES) return nak('Cette catégorie n\'existe plus.');
    if (c && c.active && c.name === nom) return nak('Cette catégorie est déjà en cours !');
    const deja = demandes(game).get(nom);
    if (deja) return nak((deja.pid === pid ? 'Tu as' : deja.pseudo + ' a') + ' déjà proposé cette catégorie.');
    if (Object.keys(SGAMES).some(g => [...demandes(g).values()].some(x => x.pid === pid))) return nak('Tu as déjà une catégorie en attente : laisse les autres proposer.');
    demandesDe(game)[nom] = { pid, pseudo: p.pseudo, at: Date.now() };
    save(); render();
    toPlayer(pid, { t: 'ackSuggest', ok: true, jeu: SGAMES[game], cat: nom });
    notice(`🙋 ${p.pseudo} propose toute la catégorie « ${nom} » (${SGAMES[game]}).`);
  }
  // Catégorie demandée mais pas encore chargée : même chargement que « 📋 Charger une liste » (sélection courte)
  function chargerDemande(g, nom) {
    const t = LLIST.find(x => x.nom === nom);
    bulkGame = g; bulkSession = nom;
    $('bulk-text').value = (t ? permises(t[themeKey()]) : synchro.toutes(g).filter(s => estDans(s, nom)).map(s => [s.yt ? 'https://youtu.be/' + s.yt : '', s.title, s.artist || ''].filter((x, i) => i || x).join(' | '))).join('\n');
    chargerListe(); choisirTheme(g, nom);
  }

  /* ---------- Compléter une proposition : audio officiel et paroles .lrc ----------
     D'abord la base et les listes fournies (sans clé), puis l'API YouTube (recherche.js) et les sources de paroles. Une chanson à la fois. */
  const PROPOSITIONS = '🙋 Propositions';
  let fileAttente = Promise.resolve();
  const aCompleter = (game, id, pid) => (fileAttente = fileAttente.then(() => completer(game, id, pid)).catch(e => console.error(e)));
  const incomplete = (game, s) => (!s.yt && !s.media) || (game !== 'blind' && !(s.lrc || '').trim());
  async function completer(game, id, pid) {
    const trouve = () => data[game].find(x => x.id === id);
    let s = trouve(); if (!s || !s.title) return;
    const memeChanson = (titre, artiste) => TCLP.simplify(titre) === TCLP.simplify(s.title) && (!s.artist || TCLP.fuzzy(s.artist, artiste, true));
    const anciens = typeof TCLP_ANCIENS === 'undefined' ? {} : TCLP_ANCIENS;
    const connues = Object.keys(SGAMES).flatMap(g => synchro.toutes(g)).filter(x => x.id !== s.id && memeChanson(x.title, x.artist));
    // 1. la base : lien, paroles et décalage déjà réglés
    const avecLien = connues.find(x => x.yt && (x.lrc || '').trim()) || connues.find(x => x.yt);
    if (!s.yt && avecLien) { s.yt = anciens[avecLien.yt] || avecLien.yt; if (avecLien.ytDuree && s.yt === avecLien.yt) s.ytDuree = avecLien.ytDuree; if (!s.artist) s.artist = avecLien.artist || ''; }
    const avecLrc = connues.find(x => (x.lrc || '').trim() && x.yt === s.yt) || connues.find(x => (x.lrc || '').trim());
    if (!(s.lrc || '').trim() && avecLrc && game !== 'blind') { s.lrc = avecLrc.lrc; if (avecLrc.yt === s.yt && avecLrc.offset) s.offset = avecLrc.offset; }
    // 2. les listes fournies
    if (!s.yt) {
      const t = [...tableListes()].find(([k]) => { const [ti, ar] = k.split('|'); return memeChanson(ti, ar); });
      if (t) s.yt = t[1];
    }
    // 3. YouTube
    let souci = '';
    if (!s.yt && !s.media) {
      try {
        const v = await TCLP_YT.chercher(s.title, s.artist);
        s = trouve(); if (!s) return;
        if (v && !s.yt) { s.yt = v.yt; s.ytDuree = v.duree; }
        else if (!v) souci = TCLP_YT.cle() ? 'audio officiel introuvable' : 'pas de clé YouTube (⚙️ Réglages)';
      } catch (e) { souci = e.message; }
    }
    // 4. les paroles
    if (game !== 'blind' && !(s.lrc || '').trim()) {
      try {
        const hit = await TCLP_PAROLES.meilleure(s.title, s.artist, dureeAudio(s));
        s = trouve(); if (!s) return;
        if (hit && !(s.lrc || '').trim()) { s.lrc = TCLP_PAROLES.avecDuree(hit.lrc, hit.duration); if (!s.artist) s.artist = hit.artist; }
      } catch (e) {}
    }
    s = trouve(); if (!s) return;
    save(); render();
    const manque = [!s.yt && !s.media ? 'la vidéo' : '', game !== 'blind' && !(s.lrc || '').trim() ? 'les paroles' : ''].filter(Boolean).join(' et ');
    notice(manque ? `⚠ « ${s.title} » : ${manque} à trouver` + (souci ? ' · ' + souci : '') : `✓ « ${s.title} » prête (${SGAMES[game]})`);
    if (pid) toPlayer(pid, { t: 'sgInfo', msg: manque ? `« ${s.title} » est ajoutée ; l'animateur doit encore trouver ${manque}.` : `✓ « ${s.title} » est prête !` });
  }
  const MAX_PENDING = 3;
  // Même chanson : titre identique (sans accents ni ponctuation) et artiste compatible (le joueur peut ne pas le donner)
  const memeTitre = (x, titre, artiste) => TCLP.simplify(x.title || '') === TCLP.simplify(titre) && (!artiste || !x.artist || TCLP.fuzzy(artiste, x.artist, true) || TCLP.fuzzy(x.artist, artiste, true));
  const themeDe = s => (s.session && s.session !== PROPOSITIONS ? s.session : '');
  // Déjà jouée : passée (karaoké, blind test), marquée jouée, ou comptée dans la session de son jeu
  const dejaJouee = (game, s) => !!s.joue || (game !== 'lyrics' && !!s.done) || ((sessions()[game] || {}).played || []).includes(s.id);
  const inSessionActive = (game, s) => { const c = sessions()[game]; return !!(c && c.active && (!c.name || estDans(s, c.name))); };
  // Thématiques à lancer : elles contiennent une chanson proposée par un joueur, pas encore jouée, hors session en cours
  function themesALancer(game) {
    const m = new Map();
    for (const s of data[game]) {
      const t = themeDe(s);
      if (!t || !s.suggestedBy || dejaJouee(game, s) || inSessionActive(game, s)) continue;
      if (!m.has(t)) m.set(t, []);
      m.get(t).push(s);
    }
    return m;
  }
  /* Note du karaoké (P26, remplace le vote à étoiles) : l'animateur choisit le chanteur et lance la notation ; chaque joueur, animateur
     compris, sauf ceux qui chantent, donne à chaque chanteur une note de 0 à 20, modifiable jusqu'à la fin. Moyenne arrondie au demi-point.
     KV = {key, song, singer, singers, open, dur, fin (heure de fin sur CE téléphone), votes{votant:{chanteur:n}}, result{n, par{chanteur:{avg, n}}}},
     gardé dans tclp-session-v1. kPass = passage en cours : noter à nouveau le même chanteur remplace sa note (p.kar[kPass], noterKar). */
  let KV = null, kPass = TCLP.uid(), kvT = null, kvTick = null;
  let kChoix = null, kPlusieurs = false;                  // {song, pids} : chanteurs choisis à la main pour cette chanson ; liste à cocher ouverte
  const kvS = () => KV ? KV.singers || [KV.singer] : [];  // un ou plusieurs chanteurs, chacun sa note
  const KV_GRACE = 700;                                   // une note touchée à la dernière seconde a le temps d'arriver
  const kvSec = () => Math.max(10, Math.min(180, Math.round(Number(data.settings.kvSec)) || 30));
  const kvReste = () => KV && KV.open ? Math.max(0, KV.fin - Date.now()) : 0;
  // L'animateur note depuis la télécommande ; s'il joue aussi dans l'onglet joueur de ce navigateur, c'est le même votant (une seule note)
  function animPid() {
    let id = null;
    try { id = (JSON.parse(localStorage.getItem('tclp-player') || 'null') || {}).id; } catch (e) {}
    return id && data.players[id] && data.players[id].online ? id : HOST;
  }
  const kvChanteurs = () => playersArr().filter(p => p.pseudo && p.online && (p.id !== HOST || animPid() === HOST));
  const kvVotants = () => KV ? [...new Set([...playersArr().filter(p => p.pseudo && p.online && p.id !== HOST).map(p => p.id), animPid()])].filter(id => !kvS().includes(id)) : [];
  const kvNom = pid => (data.players[pid] || {}).pseudo || (pid === HOST ? 'Animateur' : '?');
  const kvNoms = () => kvS().map(kvNom).join(' + ');
  function kvChoisis() {                                  // choix de l'animateur, sinon les chanteurs de la chanson qui sont connectés
    const s = cours('karaoke'); if (!s) return [];
    const ids = kChoix && kChoix.song === s.id ? kChoix.pids : chanteursDe(s), ok = kvChanteurs().map(p => p.id);
    return ids.filter(id => ok.includes(id));
  }
  function kvVue() {                                      // pour la TV et les joueurs : jamais les notes de chacun
    if (!KV || scene.mode !== 'karaoke') return null;
    const v = kvVotants();
    return { key: KV.key, open: KV.open, singer: KV.singer, singers: kvS(), pseudo: kvNoms(), left: kvReste(), dur: KV.dur,
      noms: Object.fromEntries(kvS().map(id => [id, kvNom(id)])), n: Object.keys(KV.votes).filter(kvFini).length, sur: new Set([...v, ...Object.keys(KV.votes)]).size, result: KV.result };
  }
  const kvFini = id => kvS().every(x => (KV.votes[id] || {})[x] != null);      // ce votant a noté tous les chanteurs
  const kvDit = r => kvS().filter(id => r.par[id]).map(id => (kvS().length > 1 ? kvNom(id) + ' ' : '') + fmt(r.par[id].avg)).join(' · ') + ' / 20';
  function kvArme() { clearTimeout(kvT); if (KV && KV.open) kvT = setTimeout(() => closeKVote(false), Math.max(0, KV.fin + KV_GRACE - Date.now())); }
  function openKVote() {
    const s = cours('karaoke'), pids = kvChoisis();
    if (scene.mode !== 'karaoke' || !s || !pids.length || (KV && KV.open)) return;
    const dur = kvSec();
    KV = { key: TCLP.uid(), song: s.id, singer: pids[0], singers: pids, open: true, dur, fin: Date.now() + dur * 1000, votes: {}, result: null };
    J.log('info', 'Karaoké : notation lancée (' + dur + ' s)');
    kvArme(); sendScene(); render();
  }
  // silent : une autre chanson ou un autre écran arrive ; les notes reçues comptent, sans bandeau. L'appelant renvoie la scène.
  function closeKVote(silent) {
    if (!KV || !KV.open) return;
    clearTimeout(kvT); KV.open = false;
    const V = Object.values(KV.votes), sp = data.players[kvS()[0]], ch = cours('karaoke') || {}, par = {};
    for (const id of kvS().filter(x => data.players[x])) {
      const v = V.map(x => x[id]).filter(n => n != null); if (!v.length) continue;
      const avg = Math.round(v.reduce((a, b) => a + b, 0) / v.length * 2) / 2; par[id] = { avg, n: v.length };
      noterKar(id, avg, kPass);
      const st = data.players[id].st || (data.players[id].st = {}); (st.kn || (st.kn = {}))[KV.song] = { n: avg, t: ch.id === KV.song ? ch.title || '' : '' };
    }
    if (Object.keys(par).length) {
      const n = V.length, l = Object.keys(par), nn = n + ' note' + (n > 1 ? 's' : '');
      KV.result = { n, par };
      save();
      notice('⭐ ' + (l.length > 1 ? '' : kvNoms() + ' : ') + kvDit(KV.result) + '. ' + l.map(id => 'Karaoké de ' + kvNom(id) + ' : ' + fmt(scOf(data.players[id]).karaoke) + ' / 100').join(', '));
      if (!silent) { flashBanner('⭐ ' + kvDit(KV.result), l.length > 1 ? nn : kvNoms() + ' · ' + nn, 7000 + 2000 * (l.length - 1), l.length > 1 ? null : sp && sp.avatar, l.length > 1 ? null : l[0]); cue('good'); }
    } else { KV.result = { n: 0 }; if (!silent) { notice('⭐ Aucune note reçue.'); sendScene(); } }
    if (silent) renderKNote(); else render();
  }
  function cancelKVote() {                                // aucune note comptée ; une note déjà donnée avant pour ce passage reste
    if (!KV || !KV.open) return;
    clearTimeout(kvT); KV = null; sendScene(); render();
  }
  function onKVote(pid, m) {
    const nak = reason => toPlayer(pid, { t: 'ackKvote', ok: false, key: m.key, reason });
    if (!KV || !KV.open || m.key !== KV.key) return nak('La notation est terminée.');
    if (kvS().includes(pid)) return nak('Tu ne peux pas te noter toi-même !');
    const n = m.n; if (!Number.isInteger(n) || n < 0 || n > 20) return nak('Note non reconnue.');
    const qui = kvS().includes(m.qui) ? [m.qui] : m.qui == null ? kvS() : []; if (!qui.length) return nak('Chanteur inconnu.');      // ancienne page : même note pour tous
    const v = KV.votes[pid] || (KV.votes[pid] = {}); qui.forEach(x => { v[x] = n; }); toPlayer(pid, { t: 'ackKvote', ok: true, key: KV.key, v });
    sendScene(); renderKNote();
  }
  function renderKNote() {
    const s = scene.mode === 'karaoke' ? cours('karaoke') : null, open = !!(KV && KV.open);
    const pl = kvChanteurs(), pids = kvChoisis(), pid = pids[0], sel = $('k-chanteur');
    $('k-note-prep').classList.toggle('hidden', open); $('k-note-live').classList.toggle('hidden', !open);
    clearInterval(kvTick); kvTick = null;
    if (!open) {
      const h = '<option value="">— Qui chante ? —</option>' + pl.map(p => `<option value="${esc(p.id)}">${esc(p.pseudo)}</option>`).join('') + (pids.length > 1 ? `<option value="+">👥 ${esc(nomsDe(pids))}</option>` : '');
      if (sel.dataset.h !== h) { sel.innerHTML = h; sel.dataset.h = h; }
      sel.value = pids.length > 1 ? '+' : pid || ''; sel.disabled = !s || !pl.length;
      $('k-plusieurs').disabled = sel.disabled; $('k-plusieurs').setAttribute('aria-pressed', kPlusieurs); $('k-qui').classList.toggle('hidden', !kPlusieurs || sel.disabled);
      cocheJoueurs($('k-qui'), pl, pids, ids => { kChoix = { song: s.id, pids: ids }; renderKNote(); });
      $('k-note-go').disabled = !s || !pid;
      const deja = s && KV && KV.song === s.id && KV.result;
      $('k-note-info').textContent = !s ? 'Lancez d\'abord une chanson.' : !pl.length ? 'Aucun joueur connecté : le chanteur doit avoir rejoint la partie sur son téléphone.'
        : !pid ? 'Choisissez le chanteur dans la liste.'
        : deja && deja.n ? '✓ ' + (kvS().length > 1 ? '' : kvNoms() + ' : ') + kvDit(deja) + ' (' + deja.n + ' note' + (deja.n > 1 ? 's' : '') + '). Noter à nouveau remplace cette note.'
        : deja ? 'Aucune note reçue : vous pouvez relancer.' : pids.length > 1 ? 'Chaque chanteur a sa propre note. Les autres notent' + (pids.length >= joueursTel().length ? ' : ici, seulement vous, l\'animateur.' : '.') : 'Tout le monde note, sauf le chanteur.';
      return;
    }
    const moi = animPid(), attente = kvVotants().filter(id => !kvFini(id)), v = KV.votes[moi] || {};
    $('k-note-titre').textContent = '⭐ ' + kvNoms();
    $('k-note-etat').textContent = Object.keys(KV.votes).filter(kvFini).length + ' note(s) reçue(s)' + (attente.length ? ' · en attente : ' + attente.map(id => id === moi ? 'vous' : kvNom(id)).join(', ') : ' · tout le monde a noté, vous pouvez clore');
    const peut = !kvS().includes(moi);
    const l = kvS(), qui = l.length < 2 ? l[0] : l.includes(kvQui) ? kvQui : l.find(x => v[x] == null) || l[0]; kvQui = qui;
    TCLP.chanteurs20($('k-note-qui'), peut && l.length > 1 ? l.map(id => ({ id, nom: kvNom(id), n: v[id] })) : [], qui, id => { kvQui = id; renderKNote(); });
    const a = l.length > 1 ? ' pour ' + kvNom(qui) : '';
    $('k-note-moi').textContent = !peut ? '🎤 Vous chantez : pas de note pour vous.' : v[qui] == null ? 'Votre note sur 20' + a + ' :' : 'Votre note' + a + ' : ' + v[qui] + ' / 20 (modifiable)';
    TCLP.notes20($('k-note-grille'), peut ? v[qui] : undefined, peut, n => onKVoteAnim(n));
    $('k-note-grille').classList.toggle('hidden', !peut);
    $('k-note-alerte').textContent = TCLP.ALERTE_NOTE; $('k-note-alerte').classList.toggle('hidden', !peut);
    const maj = () => { $('k-note-temps').textContent = '⏱ ' + Math.ceil(kvReste() / 1000) + ' s'; };
    maj(); kvTick = setInterval(maj, 250);
  }
  let kvQui = null;                                       // chanteur que l'animateur est en train de noter
  function onKVoteAnim(n) {
    if (!KV) return; const moi = animPid(), qui = kvQui, neuf = (KV.votes[moi] || {})[qui] == null;
    if (neuf) kvQui = kvS().find(x => x !== qui && (KV.votes[moi] || {})[x] == null) || qui;      // première note : on passe au chanteur suivant
    onKVote(moi, { key: KV.key, qui, n });
  }

  /* ---------- Réponses du blind test ----------
     Chaque réponse est corrigée dès son arrivée (TCLP.fuzzy / inText) ; l'animateur reste juge et corrige d'un toucher.
     Points automatiques : titre + artiste + bonus de rapidité (1er, 2e, 3e parmi ceux qui ont au moins un élément juste),
     barème dans data.settings.blindScore. Les points déjà donnés pour la manche sont dans B.applied : toute correction,
     même après la révélation, ne rajoute ou ne retire que la différence. */
  const bscore = () => Object.assign({ t: 1, a: 1, b: [3, 2, 1] }, data.settings.blindScore || {});
  function blindEff(pid) {
    const g = B && B.grade[pid]; if (!g) return null;
    const f = (B.fix || {})[pid] || {};
    return { t: f.t != null ? f.t : !!g.t, a: f.a != null ? f.a : !!g.a };
  }
  const songHasArtist = () => !!((cours('blind') || {}).artist);
  const blindDone = pid => { const e = blindEff(pid); return !!e && e.t && (e.a || !songHasArtist()); };
  /* Chaque joueur marque comme en solo (r.brut : titre, artiste, bonus selon son rang) ; r.pts = ce qu'il reçoit : ses points, ou la moyenne
     de son équipe (B.eq, figé au début de l'extrait ; B.on = connectés à ce moment-là). Celui qui a proposé la chanson ne compte pas.
     r.rep : il a répondu lui-même (les autres membres de l'équipe sont aussi dans le résultat). */
  function blindCalcul() {
    if (!B) return { R: {}, m: { j: {}, eq: {} } };
    const sc = bscore(), own = ownerOf('blind'), R = {};
    for (const [pid, a] of Object.entries(B.answers)) {
      if (pid === own) continue;                  // sa propre chanson : jamais de points (même après une correction à la main)
      const e = blindEff(pid) || { t: false, a: false };
      R[pid] = { id: pid, rep: true, t: e.t, a: e.a, ms: a.ms != null ? a.ms : (a.pend || 0), pend: !!a.voice && a.ms == null, voice: !!a.voice, base: (e.t ? sc.t : 0) + (e.a ? sc.a : 0), bonus: 0, rank: 0 };
    }
    Object.values(R).filter(r => r.t || r.a).sort((x, y) => x.ms - y.ms).forEach((r, i) => { r.rank = i + 1; r.bonus = Number((sc.b || [])[i]) || 0; });
    const eqs = Object.fromEntries(Object.entries(B.eq || {}).filter(([x]) => x !== own && data.players[x] && (!B.on || B.on.includes(x) || B.answers[x])));
    const m = moyennes(Object.fromEntries(Object.values(R).map(r => [r.id, r.brut = r.base + r.bonus])), eqs);
    for (const pid of Object.keys(m.j)) Object.assign(R[pid] || (R[pid] = { id: pid, rep: false, t: false, a: false, ms: 0, pend: false, voice: false, base: 0, bonus: 0, rank: 0, brut: 0 }), { pts: m.j[pid], eq: eqs[pid] });
    return { R, m };
  }
  const blindResults = () => blindCalcul().R;
  // Bulles de la TV : avatar vert (au moins un élément juste) ou rouge, avec 🎵 / 🎤 ; jamais le texte de la réponse
  function blindBubbles() {
    return Object.values(blindResults()).filter(r => r.rep && !r.pend).sort((x, y) => x.ms - y.ms).map(r => ({ id: r.id, coul: (equipe(r.eq) || {}).coul, ok: r.t || r.a, t: r.t, a: r.a, ms: r.ms, rank: r.rank, pts: r.brut }));
  }
  function applyBlind() {                       // met les scores des joueurs et des équipes à jour (différence avec ce qui est déjà donné)
    if (!B) return;
    const m = blindCalcul().m;
    regler('blind', m, { j: B.applied, eq: B.apEq }); B.applied = m.j; B.apEq = m.eq;
    save();
  }
  function onBlindAnswer(pid) {
    const wasDone = (B.doneIds || (B.doneIds = [])).includes(pid);
    applyBlind();
    if (!wasDone && blindDone(pid)) { B.doneIds.push(pid); cue('good'); notice('🎯 ' + ((data.players[pid] || {}).pseudo || '?') + ' a tout trouvé en ' + ((B.answers[pid].ms || 0) / 1000).toFixed(1) + ' s'); }
    renderBlindPanel(); sendScene(); render();
    checkAutoReveal();
  }
  /* Révélation automatique : 3 joueurs ont tout trouvé, ou tous les joueurs connectés ont une réponse validée
     (2,5 s pour laisser les derniers), ou fin de l'extrait (blindEnd), ou l'animateur. */
  function checkAutoReveal() {
    if (!B || !B.open || scene.mode !== 'blind' || B.revealTimer || buzzOn()) return;     // buzzer : l'animateur révèle
    const own = ownerOf('blind'), online = playersArr().filter(p => p.online && p.pseudo && p.id !== own).map(p => p.id);
    // « fini » : tout trouvé, ou réponse écrite validée (un joueur au micro peut encore compléter)
    const done = Object.keys(B.answers).filter(id => id !== own && blindDone(id)).length, fini = online.filter(id => { const e = blindEff(id); return blindDone(id) || (e && (e.t || e.a) && !B.answers[id].voice); }).length;
    if (done >= 3 || (online.length && fini === online.length)) B.revealTimer = setTimeout(() => { if (B && B.open && scene.mode === 'blind') revealBlind(true); }, 2500);
  }
  function renderBlindPanel() {
    const el = $('b-answers'); if (!el) return;
    saveSession();
    const card = $('b-answers-card');
    const online = playersArr().filter(p => p.online);
    if (!B || (!online.length && !Object.keys(B.answers).length)) { card.classList.add('hidden'); return; }
    card.classList.remove('hidden');
    const R = blindResults(), list = Object.values(R).sort((x, y) => (x.pend - y.pend) || (x.ms - y.ms));
    const own = ownerOf('blind'), ownP = own && data.players[own];
    const waiting = online.filter(p => p.id !== own && (!B.answers[p.id] || (R[p.id] || {}).pend));
    const eqTag = r => r.eq && equipe(r.eq) ? `<span class="eq-tag" style="--eq:${equipe(r.eq).coul}">${esc(equipe(r.eq).name)}</span>` : '';
    const av = pid => { const p = data.players[pid] || { pseudo: '?', avatar: 'patate' }; return `<img class="av" src="${pSrc(p)}" alt=""><b>${esc(p.pseudo)}</b>`; };
    let h = ownP ? `<div class="alert">🙈 Chanson proposée par <b>${esc(ownP.pseudo)}</b> : pas de points pour lui ou elle sur ce titre (les bonus vont aux autres).</div>` : '';
    h += `<div class="muted">📱 ${list.filter(r => !r.pend && r.rep).length} réponse(s) · ${online.length} joueur(s) connecté(s). Corrigées automatiquement : touchez 🎵 ou 🎤 pour corriger, les points suivent${B.open ? '' : ' (même après la révélation)'}.</div>`;
    const cache = hostOn() && B.open;             // animateur joueur : pas de texte des réponses avant la révélation
    h += list.filter(r => r.rep).map(r => {
      const a = B.answers[r.id];
      const pts = r.brut ? `<b class="pts">+${fmt(r.brut)}</b>${r.bonus ? `<small> (dont ${r.bonus} rapidité)</small>` : ''}` : '<b class="pts ko">0</b>';
      if (cache && r.id !== HOST) return `<div class="ans ${r.t || r.a ? 'good' : 'bad'}"><div class="who">${r.rank ? `<span class="rk">${r.rank}</span>` : ''}${av(r.id)}${eqTag(r)}<span class="muted">${(r.ms / 1000).toFixed(1)} s</span>${pts}</div><div class="muted">${r.t ? '🎵 ✔' : '🎵 ✘'} · ${r.a ? '🎤 ✔' : '🎤 ✘'} · 🙈 réponse cachée jusqu'à la révélation</div></div>`;
      return `<div class="ans ${r.t || r.a ? 'good' : 'bad'}"><div class="who">${r.rank ? `<span class="rk">${r.rank}</span>` : ''}${av(r.id)}${eqTag(r)}<span class="muted">${(r.ms / 1000).toFixed(1)} s${r.pend ? ' · 🎙 en cours' : a.voice ? ' · 🎙' : ''}</span>${pts}</div><div class="two">
        <button class="chk ${r.t ? 'on' : ''}" data-pid="${r.id}" data-k="t">🎵 ${esc(a.title) || '—'}</button>
        <button class="chk ${r.a ? 'on' : ''}" data-pid="${r.id}" data-k="a">🎤 ${a.voice ? (r.a ? 'artiste trouvé' : 'artiste ?') : esc(a.artist) || '—'}</button></div></div>`;
    }).join('');
    const moy = B.eq ? Object.entries(blindCalcul().m.eq).filter(([id, n]) => n && equipe(id)) : [];
    if (moy.length) h += '<div class="muted" style="margin-top:6px">👥 Chaque membre reçoit la moyenne : ' + moy.map(([id, n]) => esc(equipe(id).name) + ' +' + fmt(n)).join(', ') + '</div>';
    if (B.open && waiting.length) h += `<div class="row" style="margin-top:6px"><span class="muted">En attente :</span>` + waiting.map(p => `<span class="chip"><img class="av s" src="${pSrc(p)}" alt="">${esc(p.pseudo)}</span>`).join('') + '</div>';
    el.innerHTML = h;
    el.querySelectorAll('.chk').forEach(b => b.onclick = () => {
      const pid = b.dataset.pid, k = b.dataset.k, e = blindEff(pid);
      ((B.fix || (B.fix = {}))[pid] || (B.fix[pid] = {}))[k] = !e[k];
      if (buzzOn() && B.open) { const f = bzOf().found; if (!e[k]) f[k] = f[k] || pid; else if (f[k] === pid) f[k] = null; }   // retiré : l'élément est de nouveau à trouver
      applyBlind(); renderBlindPanel(); sendScene(); render();
    });
  }

  /* ---------- Quiz à 4 choix sur les téléphones (« complète les paroles ») ----------
     La bonne réponse (Q.answer) n'est envoyée à personne avant la clôture. */
  const quizAllowed = () => lmode() !== 'mises' && (!level() || level().quiz);      // mises : chacun écrit ou dicte sa réponse
  let Q = null;                      // {key, open, choices, answer, answers{pid:{c,ms}}, t0, dur, results, resultsArr}
  let quizTimer = null;
  const quizLeft = () => Q && Q.open ? Math.max(0, Math.round(Q.dur - (Date.now() - Q.t0) / 1000)) : 0;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // P11 : les choix sont la partie cachée (dernier mot, 3 derniers mots, ligne, 2 lignes) ; leurres = la même partie d'autres lignes,
  // de même longueur (nombre de mots, puis lettres), d'abord dans la même chanson, sinon dans les autres.
  function quizChoices(truth) {
    const key = t => TCLP.words(t).map(TCLP.norm).join('');
    const n = TCLP.tokens(truth).length, len = key(truth).length, seen = new Set([key(truth)]), pool = [];
    const add = (lines, malus, skip) => lines.forEach((l, i) => {
      if (skip && i >= skip[0] && i < skip[1]) return;
      const c = TCLP.cut(lines, i, L.hideWords, L.hideLines), k = c && key(c.truth);
      if (!k || seen.has(k)) return; seen.add(k);
      pool.push({ text: c.truth, d: Math.abs(c.n - n) * 2 + Math.abs(k.length - len) * .15 + malus + Math.random() * .5 });
    });
    const c = cutNow();
    add(parsed.lines, 0, [L.hideIndex, L.hideIndex + (c ? c.lines : 1)]);
    data.lyrics.forEach((s, i) => { if (i !== data.cur.lyrics) add(TCLP.parseLrc(s.lrc).lines, 3); });
    const wrong = pool.sort((a, b) => a.d - b.d).slice(0, 3).map(x => x.text);
    return wrong.length ? shuffle([truth, ...wrong]) : null;
  }
  function startQuiz() {
    if (scene.mode !== 'lyrics' || !L || L.hideIndex == null) { alert('Choisissez d\'abord une chanson (▶) et lancez la manche.'); return; }
    const truth = truthNow(), choices = quizChoices(truth);
    if (!choices) { alert('Pas assez de lignes différentes pour proposer des choix.'); return; }
    clearTimeout(quizTimer);
    Q = { key: TCLP.uid(), open: true, choices, answer: choices.indexOf(truth), answers: {}, t0: Date.now(), dur: data.settings.quizTime || 20, results: null, resultsArr: null };
    armQuiz(); L.proposal = ''; L.check = null; L.revealAll = false; L.continued = false; clearVerdict(); pushLyrics();
  }
  function armQuiz() { clearTimeout(quizTimer); if (Q && Q.open) quizTimer = setTimeout(closeQuiz, Math.max(0, Q.t0 + Q.dur * 1000 - Date.now())); }
  function cancelQuiz() { clearTimeout(quizTimer); Q = null; }
  function closeQuiz() {             // points du niveau (1 sans niveaux), bonus de moitié pour la plus rapide (+1 sans niveaux)
    if (!Q || !Q.open) return;
    clearTimeout(quizTimer); Q.open = false; Q.results = {};
    const good = Object.entries(Q.answers).filter(([, a]) => a.c === Q.answer).sort((a, b) => a[1].ms - b[1].ms);
    for (const [pid, a] of Object.entries(Q.answers)) Q.results[pid] = { c: a.c, pts: 0 };
    // le bonus va au plus rapide des autres : celui qui a proposé la chanson a la moitié des points, sans bonus
    // En équipe, chacun répond pour soi et chaque membre reçoit la moyenne
    const base = (L && L.pts) || 1, own = ownerOf('lyrics'), plus = base + Math.max(1, Math.round(base / 2)), brut = {}; let bonus = false;
    good.forEach(([pid]) => {
      if (pid === own) brut[pid] = base / 2; else { brut[pid] = bonus ? base : plus; bonus = true; }
      stat(pid, 'lj');
    });
    const eqs = eqsDe('lyrics'), m = moyennes(brut, eqs); regler('lyrics', m, {});
    for (const pid of new Set([...Object.keys(Q.results), ...Object.keys(m.j)])) Object.assign(Q.results[pid] || (Q.results[pid] = {}), { pts: m.j[pid] || 0, brut: brut[pid] || 0, eq: eqs[pid] ? 1 : undefined });
    Q.resultsArr = Object.entries(Q.results).map(([id, r]) => ({ id, pts: r.pts }));
    L.revealAll = true; save(); pushLyrics(); render();
    cue(good.length ? 'good' : 'bad');
  }
  function onQuizMsg(p, m) {
    const nak = reason => toPlayer(p.id, { t: 'ackQuiz', ok: false, key: m.key, reason });
    if (!Q || !Q.open || m.key !== Q.key) return nak('Le temps est écoulé.');
    const mine = Q.answers[p.id];
    if (mine) return toPlayer(p.id, { t: 'ackQuiz', ok: true, key: Q.key, c: mine.c });      // premier choix définitif
    if (m.t === 'joker') {                                // chaque aide sert une fois par soirée et par joueur
      const used = p.jokers || (p.jokers = {});
      if (!['fifty', 'hint'].includes(m.k) || used[m.k]) return nak('Aide déjà utilisée.');
      used[m.k] = true; save();
      const r = { t: 'joker', key: Q.key, k: m.k };
      if (m.k === 'fifty') r.remove = shuffle(Q.choices.map((c, i) => i).filter(i => i !== Q.answer)).slice(0, Math.max(0, Q.choices.length - 2));
      else { const t = TCLP.tokens(Q.choices[Q.answer]); r.word = t.length > 1 ? t[0] : t[0].slice(0, 1) + '…'; }   // un seul mot caché : sa 1re lettre
      return toPlayer(p.id, r);
    }
    const c = Number(m.c);
    if (!Number.isInteger(c) || c < 0 || c >= Q.choices.length) return;
    Q.answers[p.id] = { c, ms: Date.now() - Q.t0 };
    toPlayer(p.id, { t: 'ackQuiz', ok: true, key: Q.key, c });
    const online = playersArr().filter(x => x.online && x.id !== HOST);
    if (online.length && online.every(x => Q.answers[x.id])) closeQuiz(); else { sendScene(); renderQuizPanel(); }
  }
  function renderQuizPanel() {
    $('q-auto').textContent = data.settings.quiz ? '📱 Quiz à l\'arrêt : activé' : '📱 Quiz à l\'arrêt : désactivé';
    $('q-auto').classList.toggle('ok', !!data.settings.quiz);
    $('q-go').textContent = Q && Q.open ? '⏹ Clore et révéler' : '🅰 Lancer le quiz';
    const online = playersArr().filter(p => p.online && p.id !== HOST).length;
    $('q-state').textContent = !Q ? '' : Q.open ? `${Object.keys(Q.answers).length} réponse(s) sur ${online} joueur(s)`
      : `Bonne réponse : ${'ABCD'[Q.answer]} · ${Object.values(Q.results || {}).filter(r => r.brut).length} joueur(s) ont trouvé`;
  }
  $('q-auto').onclick = () => { data.settings.quiz = !data.settings.quiz; save(); renderQuizPanel(); };
  $('q-go').onclick = () => { if (needTv()) return; if (Q && Q.open) closeQuiz(); else { send({ t: 'pause' }); startQuiz(); } };
  $('q-time').value = data.settings.quizTime;
  $('q-time').onchange = e => { data.settings.quizTime = Math.min(90, Math.max(5, Number(e.target.value) || 20)); e.target.value = data.settings.quizTime; save(); };

  /* ---------- Modes « Animer / Préparer » et gros bouton de l'étape suivante ---------- */
  const modeSel = {};
  function setMode(g, m) {
    modeSel[g] = soiree() ? 'anim' : m || modeSel[g] || (data[g].length ? 'anim' : 'prep');
    const sec = $('tab-' + g); sec.dataset.mode = modeSel[g];
    sec.querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === modeSel[g]; b.classList.toggle('act', on); b.setAttribute('aria-pressed', on); });
    renderStep();
  }
  document.querySelectorAll('button[data-mode]').forEach(b => b.onclick = () => setMode(b.closest('section').id.slice(4), b.dataset.mode));

  /* ---------- Mode soirée (P13) : masque Préparer, la base, le journal et les réglages avancés.
     Gardé sur ce téléphone seulement (clé tclp-soiree), hors données et export : rien n'est modifié ni supprimé. */
  function soiree() { return localStorage.getItem('tclp-soiree') === '1'; }
  function appliquerSoiree() {
    const on = soiree();
    document.body.classList.toggle('soiree', on);
    $('btn-soiree').setAttribute('aria-pressed', on);
    $('btn-soiree').title = on ? 'Mode soirée activé : touchez pour en sortir' : 'Mode soirée : écran simplifié pour animer';
    if (on) ['karaoke', 'blind', 'lyrics'].forEach(g => setMode(g, 'anim'));
  }
  $('btn-soiree').onclick = () => {
    if (!soiree()) localStorage.setItem('tclp-soiree', '1');
    else if (confirm('Quitter le mode soirée ? Le mode Préparer, la base de chansons et tous les réglages réapparaissent.')) localStorage.removeItem('tclp-soiree');
    else return;
    J.log('info', soiree() ? 'mode soirée activé' : 'mode soirée quitté');
    appliquerSoiree();
  };

  const click = id => () => $(id).click();
  const empty = g => ({ label: '🛠 Ajouter des chansons', run: () => setMode(g, 'prep') });
  function karaokeStep() {
    if (KV && KV.open) return { label: '✔ Clore la notation', target: 'k-note-end' };
    if (!data.karaoke.length) return empty('karaoke');
    return { label: scene.mode === 'karaoke' ? '⏭ Chanson suivante' : '▶ Lancer une chanson', target: 'k-next', next: true };
  }
  function blindStep() {
    if (!data.blind.length && !(scene.mode === 'blind' && scene.blind && !scene.blind.revealed && cours('blind'))) return empty('blind');
    const cur = cours('blind');
    if (paused() && scene.recap.game === SGAMES.blind) return { step: 3, label: '⏭ Reprendre : morceau suivant', target: 'b-next', next: true };
    if (scene.mode !== 'blind' || !scene.blind) return cur && cur.done ? { step: 3, label: '⏭ Morceau suivant', target: 'b-next', next: true } : { step: 0, label: '▶ Lancer l\'extrait', target: 'b-play' };
    if (!scene.blind.revealed && buzzOn() && B && B.bz && B.bz.cur) return { step: 1, label: '🔔 ' + ((data.players[B.bz.cur] || {}).pseudo || '?') + ' a buzzé', off: true, hint: 'Jugez le titre et l\'artiste tout en haut (✓ Juste / ✗ Faux).' };
    if (!scene.blind.revealed) return { step: 1, label: '👁 Révéler la réponse', target: 'b-reveal', hint: B && Object.keys(B.answers).length ? 'Points donnés automatiquement : corrigez si besoin dans « Réponses des joueurs ».' : '' };
    const manual = !(B && Object.keys(B.answers).length);   // sans réponse sur téléphone : points à la main, juste en dessous
    return { step: manual ? 2 : 3, label: '⏭ Morceau suivant', target: 'b-next', next: true, hint: manual ? 'Donnez d\'abord les points avec les boutons verts.' : '' };
  }
  function lyricsStep() {
    if (!data.lyrics.length && !(scene.mode === 'lyrics' && L && L.started && !L.continued)) return empty('lyrics');
    if (!L) return { step: 0, label: '▶ Préparer la première chanson', run: nextLyrics };
    if (paused() && scene.recap.game === SGAMES.lyrics) return { step: 3, label: '⏭ Reprendre : chanson suivante', run: nextLyrics, next: true };
    if (L.mises && L.mises.open) {
      if (scene.mode !== 'lyrics') return { step: 0, label: '🎲 Ouvrir les mises', target: 'l-start' };
      const n = miseurs().length, sur = Math.max(n, joueursTel().length);
      return n ? { step: 0, label: `▶ Lancer la chanson (${n} mise${n > 1 ? 's' : ''} sur ${sur})`, target: 'l-start', hint: n < sur ? 'Sans mise, un joueur ne joue pas cette chanson.' : 'Tout le monde a misé : départ automatique.' }
        : { step: 0, label: '⏳ Les joueurs misent…', off: true, hint: sur ? 'Chacun choisit son niveau sur son téléphone.' : 'Aucun joueur connecté : choisissez « Un candidat » plus bas.' };
    }
    if (scene.mode !== 'lyrics' || !L.started) return { step: 0, label: '▶ Lancer la chanson', target: 'l-start', hint: L.level || '' };
    if (L.continued) return { step: 3, label: '⏭ Chanson suivante', run: nextLyrics, next: true };
    if (Q && Q.open) return { step: 1, label: '⏹ Clore le quiz et révéler', target: 'q-go' };
    if (L.check || L.revealAll) return { step: 2, label: miseSuivante() ? '▶ Continuer : niveau ' + LEVELS[miseSuivante()[0]].nom.toLowerCase() : '▶ Finir la chanson', target: 'l-continue', hint: L.multi && L.multi.res ? 'Points donnés automatiquement : touchez une réponse pour corriger.' : 'Donnez les points avec les boutons verts.' };
    if (!L.stopped) return parsed.timed ? { step: 0, label: '🎵 En écoute… arrêt automatique', off: true } : { step: 0, label: 'Ligne suivante ▶', target: 'l-nextline' };
    if (chacun() && !Q) { const n = Object.keys((L.multi || {}).rep || {}).length, sur = candIds().length; return n ? { step: 1, label: `✔ Vérifier les réponses (${n} sur ${Math.max(n, sur)})`, target: 'l-check' } : L.chrono && L.chrono.done ? { step: 1, label: '👁 Révéler la réponse', target: 'l-revealall' } : { step: 1, label: '⏳ Les joueurs répondent…', off: true, hint: sur ? 'Chacun écrit ou dicte sur son téléphone.' : 'Aucun joueur connecté.' }; }
    if (!$('l-prop').value.trim()) return { step: 1, label: '⌨ Taper la proposition', run: () => $('l-prop').focus() };
    return { step: 1, label: '✔ Vérifier la proposition', target: 'l-check' };
  }
  const STEPS = { karaoke: [], blind: ['Extrait', 'Révéler', 'Points', 'Suivant'], lyrics: ['Écouter', 'Proposition', 'Réponse', 'Suivante'] };
  const stepFns = { karaoke: karaokeStep, blind: blindStep, lyrics: lyricsStep };
  function renderStep() {
    const fn = stepFns[tab]; let doubled = false;
    document.querySelectorAll('.is-big').forEach(e => e.classList.remove('is-big'));
    if (fn) {
      const box = $('step-' + tab), a = fn(), btn = box.querySelector('.bigbtn');
      box.querySelector('.steps').innerHTML = STEPS[tab].map((n, i) => `<li class="${i === a.step ? 'act' : ''}">${i + 1}. ${n}</li>`).join('');
      btn.textContent = a.label; btn.disabled = !!a.off;
      btn.onclick = () => { if (a.run) a.run(); else $(a.target).click(); renderStep(); };
      box.querySelector('.step-hint').textContent = a.hint || '';
      if (modeSel[tab] === 'anim') { if (a.target) $(a.target).classList.add('is-big'); doubled = !!a.next; }
    }
    $('btn-next').hidden = !fn || doubled;           // pas deux « suivant » à l'écran
  }
  let stepT = null;
  const laterStep = () => { clearTimeout(stepT); stepT = setTimeout(renderStep, 0); };
  $('l-prop').addEventListener('input', renderStep);

  /* ---------- Onglets ---------- */
  let tab = 'karaoke';
  document.querySelectorAll('button[data-tab]').forEach(b => b.onclick = () => {
    tab = b.dataset.tab;
    document.body.dataset.zone = tab;          // couleur de la zone (css/theme.css)
    document.querySelectorAll('button[data-tab]').forEach(x => x.classList.toggle('act', x === b));
    document.querySelectorAll('section').forEach(s => s.classList.toggle('hidden', s.id !== 'tab-' + tab));
    render();
    if (stepFns[tab]) setMode(tab); else renderStep();
    if (stepFns[tab] && (scene.mode === 'home' || scene.mode === 'themes') && !themesAuto() && scene.mode === 'themes') setScene({ mode: 'home' });
  });

  /* ---------- Barre de lecture ---------- */
  document.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => { if (b.dataset.cmd === 'toggle') bzAbandon(); send({ t: b.dataset.cmd, d: Number(b.dataset.d || 0) }); });
  $('volume').oninput = e => send({ t: 'volume', v: Number(e.target.value) });
  $('btn-home').onclick = goHome;
  $('btn-more').onclick = () => {
    const open = $('transport').classList.toggle('open');
    $('btn-more').textContent = open ? '▼ Moins' : '▲ Plus';
    $('btn-more').setAttribute('aria-expanded', open);
  };
  function goHome() { if (needTv()) return; send({ t: 'pause' }); if (!themesAuto()) setScene({ mode: 'home' }); $('now-label').textContent = 'Écran d\'accueil'; }
  $('btn-room').onclick = () => { $('connect-box').classList.toggle('hidden'); $('room-input').value = room; };
  $('room-go').onclick = () => {
    const v = $('room-input').value.trim().toUpperCase();
    if (!v) return;
    room = v;
    history.replaceState(null, '', '?room=' + room);
    $('room-label').textContent = room; localStorage.setItem('tclp-room', room); lienJoueur(); $('connect-box').classList.add('hidden');
    lk.retry();
  };

  /* ---------- Listes ---------- */
  function songLine(s) { return [s.title, s.artist].filter(Boolean).join(' — ') || (s.yt ? 'Vidéo ' + s.yt : 'Sans titre'); }
  function checkTag(s) {
    if (isPending(s)) return '<span class="tag ko">vidéo à trouver</span>';
    if (s.media) return mediaTag(s);
    if (!s.yt) return '<span class="tag">sans vidéo</span>';
    if (s.check === 'ok') return '<span class="tag ok">OK</span>';
    if (s.check === 'ko') return '<span class="tag ko">bloquée</span>';
    return '';
  }
  /* ---------- Durées : audio YouTube ↔ .lrc ----------
     Durée de l'audio : js/listes.js (TCLP_DUREES, relevée sur YouTube pour les listes fournies) ou, sinon, celle que la TV
     mesure en jouant la chanson (s.ytDuree, gardée sur l'appareil). Durée du .lrc : balise [length:] (donnée par LRCLIB…),
     sinon on vérifie seulement que la dernière ligne ne tombe pas après la fin de l'audio. */
  const TOL_DUREE = 3;                   // secondes d'écart tolérées
  function dureeAudio(s) { return (s.yt && typeof TCLP_DUREES !== 'undefined' && TCLP_DUREES[s.yt]) || s.ytDuree || 0; }
  function ecartDuree(s) {                // null aussi quand l'animateur a validé cet écart (s.dureeOk)
    const e = ecartBrut(s);
    return e && s.dureeOk !== cleEcart(e) && s.dureeOk !== cleVue(s) ? e : null;
  }
  // « Vue et acceptée » : tient tant que la vidéo et les paroles restent les mêmes (même si la durée est mesurée plus tard)
  function cleVue(s) {
    const p = TCLP.parseLrc(s.lrc || ''), l = p.lines;
    return 'vu:' + (s.yt || '') + '|' + (TCLP_PAROLES.dureeLrc(s.lrc || '') || (l.length ? l[l.length - 1].t : 0));
  }
  const cleEcart = e => e.audio + '/' + (e.lrc || e.fin);
  function ecartBrut(s) {
    const audio = dureeAudio(s);
    if (!audio || !(s.lrc || '').trim() || s.media) return null;
    const lrc = TCLP_PAROLES.dureeLrc(s.lrc);
    if (lrc) return Math.abs(audio - lrc) > TOL_DUREE ? { audio, lrc, txt: 'audio ' + TCLP.fmt(audio) + ' ≠ paroles ' + TCLP.fmt(lrc) } : null;
    const p = TCLP.parseLrc(s.lrc), fin = p.timed && p.lines.length ? p.lines[p.lines.length - 1].t + (s.offset || 0) : 0;
    return fin > audio + 1 ? { audio, fin, txt: 'dernière ligne à ' + TCLP.fmt(fin) + ', audio de ' + TCLP.fmt(audio) } : null;
  }
  // La TV donne la durée de la vidéo en cours : on la garde pour les chansons hors listes fournies
  function noteDureeTV() {
    const d = Math.round(tv.duration || 0), id = tv.videoId;
    if (!d || !id || (typeof TCLP_DUREES !== 'undefined' && TCLP_DUREES[id])) return;
    let change = false;
    ['karaoke', 'blind', 'lyrics'].forEach(g => data[g].forEach(s => { if (s.yt === id && s.ytDuree !== d) { s.ytDuree = d; change = true; } }));
    if (change) { persist(); renderList('karaoke'); renderList('lyrics'); }
  }

  // Pastille « paroles » sous chaque chanson (Karaoké et Paroles) : on la touche pour les ajouter ou les corriger.
  function etatLrc(s) {
    if (!(s.lrc || '').trim()) return 'sans';
    return TCLP.parseLrc(s.lrc).timed ? 'ok' : 'brut';
  }
  function pastilleLrc(game, s, i) {
    // Nouveau lien (audio officiel) : décalage, début ou refrain réglés sur l'ancienne vidéo, à revérifier
    const regler = s.aRegler ? `<span class="tag ko" title="Le lien YouTube a changé : vérifiez le décalage des paroles, le début et le refrain">⏱ Nouveau lien : ${game === 'blind' ? 'début à revérifier' : 'décalage à re-régler'}</span>` : '';
    if (game === 'blind') return regler;
    const e = etatLrc(s);
    const texte = e === 'ok' ? '✓ Paroles' : e === 'brut' ? '⚠ Paroles sans minutage'
      : game === 'karaoke' ? '✗ Pas de texte sur la TV : ajouter les paroles' : '✗ Sans paroles : ajouter';
    const ec = ecartDuree(s);
    const duree = ec ? `<span class="tag ko" title="Les paroles ne correspondent sans doute pas à cette version : cherchez un autre .lrc ou réglez le décalage">⏱ Durée : ${esc(ec.txt)}</span>` : '';
    return `<button class="lrc-tag ${e}" data-lrc="${i}">${texte}</button>` + regler + duree;
  }
  function bilanLrc(game, list) {
    const maj = liensAMettreAJour().length;
    const bandeau = maj ? `<li class="lrc-bilan maj">🔄 ${maj} chanson(s) ont un nouveau lien (audio officiel) dans les listes : ⚙️ Réglages › Base de chansons › « Mettre à jour les liens »</li>` : '';
    if (game === 'blind') return bandeau;
    const n = list.filter(s => etatLrc(s) !== 'sans').length, m = list.length - n;
    const ecarts = list.filter(ecartDuree).length;
    return bandeau + `<li class="lrc-bilan">${n} avec paroles · ${m} sans paroles${ecarts ? ' · ⏱ ' + ecarts + ' durée(s) incohérente(s)' : ''}${game === 'karaoke' && m ? ' (sans texte sur la TV : les liens sont des audios, sans paroles à l\'écran)' : ''}</li>`;
  }
  let replis = new Set();                // sessions repliées dans les listes
  try { replis = new Set(JSON.parse(localStorage.getItem('tclp-replis') || '[]')); } catch (e) {}
  function renderList(game) {
    const ul = $('list-' + game), list = data[game];
    if (!list.length) { ul.innerHTML = '<li class="muted">Liste vide. Ajoutez des chansons avec ＋.</li>'; return; }
    // en mode Préparer : un bloc repliable par session (dans l'ordre d'apparition)
    const ses = sessions()[game], enCours = ses && ses.active && ses.name;
    const grp = s => enCours && estDans(s, ses.name) ? ses.name : s.session || '';
    const noms = [...new Set(list.map(grp))], groupes = noms.length > 1 || !!noms[0];
    const ligne = (s, i) => `
      <li class="${data.cur[game] === i ? 'cur' : ''} ${s.done ? 'done' : ''} ${groupes && replis.has(game + '|' + grp(s)) ? 'replie' : ''}">
        <button class="btn s p" data-play="${i}">▶</button>
        <div class="t"><b>${i + 1}. ${game === 'blind' && hostHides(s) ? '🙈 Titre caché (vous jouez aussi)' : esc(songLine(s))}</b><small>${esc(s.singer ? '🎤 ' + s.singer + ' · ' : s.proposePar ? '🙋 ' + s.proposePar + ' · ' : '')}${s.catProp ? '🏷 ' + esc(s.catProp) + ' · ' : ''}${s.start ? 'début ' + TCLP.fmt(s.start) + ' · ' : ''}</small>${checkTag(s)}${pastilleLrc(game, s, i)}</div>
        ${isPending(s) || (game !== 'karaoke' && !s.yt && !s.media) ? `<a class="btn s g" target="_blank" rel="noopener" href="${esc(searchUrl(s, game))}" title="Chercher sur YouTube">🔎</a>` : ''}
        <button class="btn s" data-up="${i}" title="Monter">↑</button>
        <button class="btn s" data-edit="${i}">✎</button>
        <button class="btn s" data-del="${i}">🗑</button>
      </li>`;
    ul.innerHTML = bilanLrc(game, list) + (!groupes ? list.map(ligne).join('') : noms.map((nom, g) => {
      const n = list.filter(s => grp(s) === nom).length, ferme = replis.has(game + '|' + nom);
      return `<li class="grp"><button type="button" data-grp="${g}" aria-expanded="${!ferme}">${ferme ? '▸' : '▾'} ${esc(nom || 'Hors session')} <small>${n} chanson${n > 1 ? 's' : ''}</small></button></li>`
        + list.map((s, i) => grp(s) === nom ? ligne(s, i) : '').join('');
    }).join(''));
    ul.querySelectorAll('[data-grp]').forEach(b => b.onclick = () => {
      const k = game + '|' + noms[Number(b.dataset.grp)];
      if (replis.has(k)) replis.delete(k); else replis.add(k);
      try { localStorage.setItem('tclp-replis', JSON.stringify([...replis])); } catch (e) {}
      renderList(game);
    });
    ul.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { setMode(game, 'anim'); play(game, Number(b.dataset.play)); });
    ul.querySelectorAll('[data-lrc]').forEach(b => b.onclick = () => openSong(game, Number(b.dataset.lrc), true));
    ul.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openSong(game, Number(b.dataset.edit)));
    ul.querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
      const i = Number(b.dataset.up);
      let j = i - 1;                                     // monte à l'intérieur de sa session
      while (j >= 0 && grp(list[j]) !== grp(list[i])) j--;
      if (j < 0) return;
      [list[j], list[i]] = [list[i], list[j]];
      if (data.cur[game] === i) data.cur[game] = j; else if (data.cur[game] === j) data.cur[game] = i;
      save(); render();
    });
    ul.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const i = Number(b.dataset.del);
      if (!confirm('Retirer « ' + songLine(list[i]) + ' » de la liste ? Elle reste dans la base (⚙️ Réglages).')) return;
      synchro.ranger(game, list.splice(i, 1));
      if (data.cur[game] === i) data.cur[game] = null; else if (data.cur[game] > i) data.cur[game]--;
      save(); render();
    });
  }
  // « Annuler l'ajout » : revient à la liste d'avant le dernier ajout (une chanson ou une liste chargée) de ce jeu
  const undo = {};
  function snapshot(game, label) {
    const prev = undo[game];
    undo[game] = { label, list: JSON.stringify(data[game]), cur: data.cur[game], sess: JSON.stringify(sessions()[game] || null) };
    return prev;
  }
  document.querySelectorAll('[data-undo]').forEach(b => b.onclick = () => {
    const game = b.dataset.undo, u = undo[game]; if (!u) return;
    if (!confirm('Annuler : ' + u.label + ' ?')) return;
    const before = data[game];
    data[game] = JSON.parse(u.list); data.cur[game] = u.cur;
    const sess = JSON.parse(u.sess); if (sess) sessions()[game] = sess; else delete sessions()[game];
    delete undo[game];
    before.filter(s => s.media).forEach(s => dropMedia(s.media.id));   // fichiers ajoutés par l'ajout annulé
    save(); render();
  });
  function renderUndo() {
    document.querySelectorAll('[data-undo]').forEach(b => { const u = undo[b.dataset.undo]; b.hidden = !u; if (u) b.textContent = '↩ Annuler : ' + u.label; });
  }
  // « Vider la liste » : liste, session et position du seul jeu affiché ; les chansons restent dans la base
  document.querySelectorAll('[data-clear]').forEach(b => b.onclick = () => {
    const game = b.dataset.clear, list = data[game];
    if (!list.length) { alert('La liste est déjà vide.'); return; }
    if (!confirm('Vider la liste « ' + SGAMES[game] + ' » ? Les ' + list.length + ' chanson(s) sont retirées de ce jeu et restent dans la base (⚙️ Réglages). Les scores sont conservés et la chanson en cours continue.')) return;
    synchro.ranger(game, list);
    data[game] = []; data.cur[game] = null;
    if (data.sessions) delete data.sessions[game];
    save(); render();                                    // pas de pause : la lecture en cours continue (P22)
  });
  function dropMedia(id, except) {            // supprime le fichier si plus aucune chanson ne l'utilise
    if (allMedia().some(x => x !== except && x.media.id === id)) return;
    M.del(id).catch(() => {}); localHas.delete(id); tvHas.delete(id); send({ t: 'mediaDel', id });
  }
  function play(game, i) { if (game === 'karaoke') playKaraoke(i); if (game === 'blind') playBlind(i); if (game === 'lyrics') selectLyrics(i, true); }

  /* ---------- Édition d'une chanson ---------- */
  let editing = null;
  let mediaDraft = null;                 // {file?, meta?} fichier choisi dans la fenêtre d'édition
  function showMediaName() { $('media-name').textContent = mediaDraft ? (mediaDraft.meta.name + ' (' + (mediaDraft.meta.size / 1048576).toFixed(1) + ' Mo)') : 'aucun fichier'; }
  $('media-file').onchange = e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > M.MAX) { alert('Fichier trop gros (max 300 Mo).'); return; }
    mediaDraft = { file: f, meta: { id: TCLP.uid(), name: f.name, kind: M.kindOf(f), size: f.size, mime: f.type } };
    if (!form.title.value) form.title.value = f.name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ');
    form.yt.value = ''; showMediaName();
  };
  $('media-clear').onclick = () => { mediaDraft = null; showMediaName(); };
  const form = $('dlg-form');
  const langNote = () => { form.lang.options[0].textContent = 'Automatique (' + TCLP.LANGUES[langAuto({ title: form.title.value, artist: form.artist.value })].nom + ')'; };
  form.title.addEventListener('input', langNote); form.artist.addEventListener('input', langNote);
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => openSong(b.dataset.add, null));
  function openSong(game, i, parolesSeules = false, horsListe = null) {
    $('dlg').classList.toggle('paroles-seules', parolesSeules);   // fenêtre réduite aux paroles
    editing = { game, i, horsListe };
    const s = horsListe || (i == null ? {} : data[game][i]);
    $('dlg-title').textContent = (i == null && !horsListe ? 'Ajouter' : 'Modifier') + ' — ' + ({ karaoke: 'Karaoké', blind: 'Blind test', lyrics: 'Tu connais les paroles ?' })[game];
    if (parolesSeules) $('dlg-title').textContent = 'Paroles — ' + songLine(s);
    form.yt.value = s.yt ? 'https://youtu.be/' + s.yt : '';
    form.title.value = s.title || ''; form.artist.value = s.artist || '';
    form.lang.value = TCLP.LANGUES[s.lang] ? s.lang : ''; langNote();
    form.start.value = s.start ? TCLP.fmt(s.start) : '';
    form.chorus.value = s.chorus ? TCLP.fmt(s.chorus) : '';
    form.singer.value = s.singer || ''; form.duration.value = s.duration || '';
    form.lrc.value = s.lrc || '';
    form.offset.value = s.offset ? String(s.offset).replace('.', ',') : ''; editing.offset = form.offset.value;
    videResultats(); $('lrc-status').textContent = 'ou collez le texte ci-dessous';
    mediaDraft = s.media ? { meta: s.media } : null; showMediaName();
    document.querySelectorAll('#dlg [data-only]').forEach(el => el.classList.toggle('hidden', !el.dataset.only.split(' ').includes(game)));
    $('dlg').showModal();
  }
  // Raccourcis clavier (ordinateur) : ignorés pendant la saisie de texte ou quand une fenêtre est ouverte
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) || e.target.isContentEditable) return;
    if (e.key === ' ') { e.preventDefault(); send({ t: 'toggle' }); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); send({ t: 'rel', d: -10 }); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); send({ t: 'rel', d: 10 }); }
    else if (e.key === 'h' || e.key === 'H') $('btn-home').click();
  });

  /* Ajoute d'un coup les paroles des chansons « Paroles » qui n'en ont pas (gardées sur cet appareil seulement). */
  let fetching = false;
  async function fetchMissingLrc(game) {
    if (fetching) return;
    if (game !== 'karaoke') game = 'lyrics';
    const st = $(game === 'karaoke' ? 'k-fetch-status' : 'l-fetch-status');
    const btn = $(game === 'karaoke' ? 'k-fetch' : 'l-fetch');
    // d'abord les paroles déjà en ligne (autre appareil, autre soirée)
    if (synchro.config().token) {
      fetching = true; btn.disabled = true; st.textContent = 'Récupération des paroles en ligne…';
      synchro.setConfig(Object.assign(synchro.config(), { pause: false }));
      try { await synchro.sync(); } catch (e) {}
      fetching = false; btn.disabled = false;
    }
    const todo = data[game].filter(s => !(s.lrc || '').trim() && s.title);
    if (!todo.length) { st.textContent = 'Toutes les chansons ont déjà leurs paroles.'; return; }
    fetching = true; btn.disabled = true;
    let ok = 0, errors = 0; const missing = [];
    for (let i = 0; i < todo.length; i++) {
      const s = todo[i];
      st.textContent = `Recherche des paroles ${i + 1}/${todo.length}…`;
      try {
        const hit = await TCLP_PAROLES.meilleure(s.title, s.artist, dureeAudio(s));
        if (!hit) missing.push(s);
        else if (!(s.lrc || '').trim()) { s.lrc = TCLP_PAROLES.avecDuree(hit.lrc, hit.duration); delete s.hideIndex; ok++; save(); renderList(game); }
      } catch (e) { errors++; }
    }
    fetching = false; btn.disabled = false;
    st.textContent = `✓ ${ok} ajoutée(s)` + (errors ? ` · ${errors} erreur(s) réseau, réessayez` : '') + (missing.length ? ' · introuvables (touchez pour chercher sur Lyricsify) : ' : '');
    missing.forEach((s, i) => {
      const a = document.createElement('a');
      a.href = TCLP_PAROLES.lienLyricsify(s.title, s.artist); a.target = '_blank'; a.rel = 'noopener';
      a.textContent = s.title + ' ↗';
      st.append(i ? ', ' : '', a);
    });
    render();
  }
  $('l-fetch').onclick = () => fetchMissingLrc('lyrics');
  $('k-fetch').onclick = () => fetchMissingLrc('karaoke');

  const resultats = $('lrc-results');
  let recherche = 0;                     // ignore la réponse d'une recherche périmée
  function videResultats() { recherche++; resultats.textContent = ''; }
  function choisir(hit) {
    form.lrc.value = TCLP_PAROLES.avecDuree(hit.lrc, hit.duration);
    if (!form.artist.value && hit.artist) form.artist.value = hit.artist;
    $('lrc-status').textContent = '✓ Paroles de ' + hit.source + ' : « ' + hit.track + ' » — ' + hit.artist + (hit.duration ? ' (durée ' + TCLP.fmt(hit.duration) + ')' : '') + '. Vérifiez que cela correspond à votre version.'
      + (() => { const d = editing && dureeAudio({ yt: TCLP.ytId(form.yt.value), ytDuree: editing.horsListe ? editing.horsListe.ytDuree : editing.i != null ? data[editing.game][editing.i].ytDuree : 0 }); return d && hit.duration ? (Math.abs(d - hit.duration) > TOL_DUREE ? ' ⚠ L\'audio dure ' + TCLP.fmt(d) + ' : écart de ' + Math.round(Math.abs(d - hit.duration)) + ' s, paroles probablement décalées.' : ' ✓ Même durée que l\'audio.') : ''; })();
    if (hit.url) {
      const l = document.createElement('a');
      l.href = hit.url; l.target = '_blank'; l.rel = 'noopener'; l.textContent = ' Fiche sur Megalobiz ↗';
      $('lrc-status').appendChild(l);
    }
  }
  $('lrc-search').onclick = async () => {
    const title = form.title.value.trim(), artist = form.artist.value.trim(), st = $('lrc-status');
    if (!title) { st.textContent = 'Renseignez d\'abord le titre (et l\'artiste).'; return; }
    videResultats();
    const n = recherche;
    st.textContent = 'Recherche…';
    const { resultats: liste, pannes } = await TCLP_PAROLES.toutes(title, artist);
    if (n !== recherche) return;
    st.textContent = (liste.length ? 'Touchez un résultat pour le reprendre.' : 'Rien de synchronisé trouvé : essayez Lyricsify ou importez un .lrc.')
      + (pannes.length ? ' Sans réponse : ' + pannes.join(', ') + '.' : '');
    liste.forEach(hit => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn s';
      b.textContent = hit.source + ' · ' + hit.track + ' — ' + hit.artist + (hit.duration ? ' · ' + TCLP.fmt(hit.duration) : '');
      b.onclick = () => {
        if (form.lrc.value.trim() && form.lrc.value !== hit.lrc && !confirm('Remplacer les paroles déjà saisies ?')) return;
        choisir(hit);
      };
      resultats.appendChild(b);
    });
  };
  $('lrc-paste').onclick = async () => {
    let t = '';
    try { t = await navigator.clipboard.readText(); } catch (e) { /* accès refusé : collage à la main */ }
    if (!t.trim()) { form.lrc.focus(); $('lrc-status').textContent = 'Collage automatique impossible : appuyez longuement dans la case, puis « Coller ».'; return; }
    if (form.lrc.value.trim() && form.lrc.value !== t && !confirm('Remplacer les paroles déjà saisies ?')) return;
    form.lrc.value = t;
    $('lrc-status').textContent = '✓ Texte collé : touchez « Enregistrer ».';
  };
  $('lrc-lyricsify').onclick = () => {
    const title = form.title.value.trim();
    if (!title) { $('lrc-status').textContent = 'Renseignez d\'abord le titre (et l\'artiste).'; return; }
    window.open(TCLP_PAROLES.lienLyricsify(title, form.artist.value), '_blank', 'noopener');
    $('lrc-status').textContent = 'Sur Lyricsify : ouvrez la chanson, touchez « Copy », puis collez ci-dessous.';
  };
  $('lrc-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    form.lrc.value = await f.text();
    // devine titre/artiste depuis les balises [ti:] [ar:] ou le nom du fichier
    const ti = form.lrc.value.match(/\[ti:([^\]]*)\]/i), ar = form.lrc.value.match(/\[ar:([^\]]*)\]/i);
    if (!form.title.value) form.title.value = ti ? ti[1].trim() : f.name.replace(/\.(lrc|txt)$/i, '');
    if (!form.artist.value && ar) form.artist.value = ar[1].trim();
    e.target.value = '';
  };
  $('dlg').addEventListener('close', () => {
    if ($('dlg').returnValue !== 'ok' || !editing) return;
    const { game, i, horsListe } = editing;
    const rawYt = form.yt.value.trim();
    const yt = TCLP.ytId(rawYt);
    if (rawYt && !yt) { alert('Lien YouTube non reconnu.'); return; }
    if (!yt && !mediaDraft && !(game !== 'blind' && form.lrc.value.trim())) { alert(game === 'blind' ? 'Un lien YouTube ou un fichier audio/vidéo est nécessaire.' : 'Il faut un lien YouTube, un fichier ou des paroles.'); return; }
    const prev = horsListe || (i == null ? { id: TCLP.uid() } : data[game][i]);
    const avant = { yt: prev.yt, lrc: prev.lrc, offset: prev.offset, lang: prev.lang || '' };
    const s = Object.assign({}, prev, {
      yt, title: form.title.value.trim(), artist: form.artist.value.trim(),
      start: TCLP.parseTime(form.start.value), chorus: TCLP.parseTime(form.chorus.value), singer: form.singer.value.trim(),
      duration: Number(form.duration.value) || 0, lrc: form.lrc.value
    });
    if ((prev.singer || '') !== s.singer) { delete s.singers; delete s.tous; }      // chanteur changé à la main
    if (form.lang.value) s.lang = form.lang.value; else delete s.lang;
    const oldMedia = prev.media;
    if (mediaDraft && !yt) s.media = mediaDraft.meta; else delete s.media;
    if (oldMedia && (!s.media || s.media.id !== oldMedia.id)) dropMedia(oldMedia.id, s);
    if (prev.yt !== yt) { delete s.check; delete s.ytDuree; delete s.dureeOk; }
    if (game !== 'blind') {      // nouvelles paroles sans toucher au décalage : il repart de 0
      const saisi = form.offset.value.trim();
      s.offset = prev.lrc !== s.lrc && prev.lrc && form.offset.value === editing.offset ? 0 : Number(saisi.replace(',', '.')) || 0;
    }
    if (prev.yt !== yt || prev.start !== s.start || prev.chorus !== s.chorus) delete s.aRegler;   // revu à la main
    if (prev.lrc !== s.lrc) delete s.hideIndex;
    if (prev.yt !== yt || prev.lrc !== s.lrc) delete s.verif;
    if (horsListe) majReserve(game, s);
    else if (i == null) { snapshot(game, 'ajout de « ' + (s.title || 'chanson') + ' »'); data[game].push(s); synchro.autoriser(synchro.nom(s)); } else data[game][i] = s;
    if (i != null || horsListe) {
      propager(s, avant);
      const regle = game !== 'blind' && (s.offset || 0) !== (avant.offset || 0) && !!s.offset;
      // « Enregistrer » dans la fenêtre complète = chanson vérifiée, écart de durée compris
      const complete = !$('dlg').classList.contains('paroles-seules');
      if (regle || complete) valider(s, game, true);
    }
    const newFile = mediaDraft && mediaDraft.file; mediaDraft = null;
    save(); render();
    if (newFile) M.put(s.media.id, newFile).then(() => { localHas.add(s.media.id); render(); syncMedia(s.media.id); })
      .catch(() => alert('Impossible de garder ce fichier sur le téléphone (espace plein ?).'));
    if (game === 'lyrics' && data.cur.lyrics === i) selectLyrics(i, false);
  });

  // Liste chargée ou collée
  let bulkGame = null, bulkSession = '';
  document.querySelectorAll('[data-bulk]').forEach(b => b.onclick = () => { bulkGame = b.dataset.bulk; bulkSession = ''; $('bulk-text').value = ''; bulkMode = 'court'; bulkOpen = {}; $('bulk-q').value = ''; $('bulk-more').open = false; $('dlg-bulk').dataset.zone = bulkGame; fillThemes(); $('dlg-bulk').showModal(); $('dlg-bulk').scrollTop = 0; $('dlg-bulk').returnValue = ''; });
  // Thèmes prêts à l'emploi (js/listes.js, généré depuis docs/listes/)
  function themeKey() { return bulkGame === 'lyrics' ? 'tclp' : bulkGame; }
  // Un blind test passe vite : il faut plus de titres (TCLP_CIBLES.blind) que pour un karaoké ou un TCLP (5).
  // Les thèmes sont regroupés en familles ; la famille entière donne assez de titres pour un blind test.
  const dedup = lines => { const vu = new Set(); return lines.filter(l => { const p = l.split('|').map(x => x.trim().toLowerCase()), k = /^https?:/.test(p[0]) ? p[1] + '|' + p[2] : p[0] + '|' + p[1]; if (vu.has(k)) return false; vu.add(k); return true; }); };
  const familyLines = (f, g) => dedup(f.ids.flatMap(id => TCLP_LISTES.find(t => t.id === id)[g]));
  // Karaoké et TCLP : option « tous les titres » (sélection du jeu + titres du blind test, sans début ni refrain propres au blind test)
  const allTitles = (t, g) => dedup(t[g].concat(t.blind.map(l => { const p = l.split('|').map(x => x.trim()); return p.slice(0, /^https?:/.test(p[0]) ? 3 : 2).join(' | '); })));
  // Les chansons supprimées de la base ne reviennent pas avec une liste
  const champsLigne = l => { const p = l.split('|').map(x => x.trim()), d = TCLP.ytId(p[0]) || /^https?:/i.test(p[0]) ? 1 : 0; return { title: p[d] || '', artist: p[d + 1] || '' }; };
  const supprimee = l => { const c = champsLigne(l); return !!c.title && synchro.estBannie(c); };
  const permises = lines => lines.filter(l => !supprimee(l));
  /* Choix en familles repliables (demande de LiLoo, 28/12/2026 : la liste déroulante était illisible sur téléphone). Une ligne par thème ;
     le bouton « Sélection courte / Tous les titres » remplace les doubles lignes. Le <select id="bulk-theme"> (masqué) reste la valeur de référence.
     Valeurs : f<i> famille, t<id> thème, a<id> thème entier, z<i> famille entière, all / tout = tous les thèmes. */
  let bulkMode = 'court', bulkOpen = {};
  function bulkLines(v) {
    const g = themeKey();
    if (v === 'all') return { nom: 'Tous les thèmes', lines: dedup(TCLP_LISTES.flatMap(t => t[g])) };
    if (v === 'tout') return { nom: 'Tous les thèmes', lines: dedup(TCLP_LISTES.flatMap(t => allTitles(t, g))) };
    if (v[0] === 'f') { const f = TCLP_FAMILLES[+v.slice(1)]; return { nom: f.nom, lines: familyLines(f, g) }; }
    if (v[0] === 'z') { const f = TCLP_FAMILLES[+v.slice(1)]; return { nom: f.nom, lines: dedup(f.ids.flatMap(id => allTitles(TCLP_LISTES.find(t => t.id === id), g))) }; }
    const t = TCLP_LISTES.find(x => x.id === v.slice(1));
    return { nom: t.nom, lines: v[0] === 'a' ? allTitles(t, g) : t[g] };
  }
  const nbTitres = v => permises(bulkLines(v).lines).length;
  function fillThemes() {
    const g = themeKey(), cible = TCLP_CIBLES[g];
    const lab = (n, nb) => `${n} (${nb}${nb < cible ? ' ⚠ court' : ''})`;
    const opt = (v, n) => `<option value="${v}">${esc(lab(n, nbTitres(v)))}</option>`;
    $('bulk-theme').innerHTML = '<option value=""></option>' + TCLP_FAMILLES.map((f, fi) =>
      opt('f' + fi, '★ Toute la famille — ' + f.nom) + (g !== 'blind' ? opt('z' + fi, f.nom + ' : toute la famille, tous les titres') : '') +
      f.ids.map(id => { const t = TCLP_LISTES.find(x => x.id === id); return opt('t' + id, t.nom) + (g !== 'blind' ? opt('a' + id, t.nom + ' : tous les titres') : ''); }).join('')).join('') +
      opt('all', 'Tous les thèmes') + (g !== 'blind' ? opt('tout', 'Tous les thèmes, tous les titres') : '');
    $('bulk-mode').classList.toggle('hidden', g === 'blind');
    $('bulk-hint').textContent = g === 'blind' ? `Blind test : visez au moins ${cible} titres (≈ 20 min). Un thème court ? Prenez « Toute la famille ».` : `${SGAMES[bulkGame]} : ${cible} titres suffisent pour ≈ 20 min.`;
    renderBulk();
  }
  function renderBulk() {
    const g = themeKey(), tout = bulkMode === 'tout' && g !== 'blind', sel = $('bulk-theme').value, cible = TCLP_CIBLES[g];
    const simple = x => TCLP.simplify ? TCLP.simplify(x) : x.toLowerCase(), q = simple($('bulk-q').value);
    document.querySelectorAll('#bulk-mode [data-mode-bk]').forEach(b => b.setAttribute('aria-pressed', b.dataset.modeBk === bulkMode));
    const ligne = (v, nom, cls = '') => { const nb = nbTitres(v);
      return `<button type="button" class="bk-item ${cls} ${sel === v ? 'sel' : ''}" data-v="${v}" aria-pressed="${sel === v}"><span class="bk-nom">${esc(nom)}</span><span class="bk-nb">${nb < cible ? '⚠ ' : ''}${nb}</span></button>`; };
    const fams = TCLP_FAMILLES.map((f, fi) => {
      const themes = f.ids.map(id => TCLP_LISTES.find(x => x.id === id));
      const vus = !q || simple(f.nom).includes(q) ? themes : themes.filter(t => simple(t.nom).includes(q));
      if (!vus.length) return '';
      const vals = [(tout ? 'z' : 'f') + fi, ...themes.map(t => (tout ? 'a' : 't') + t.id)];
      const ouvert = q || (bulkOpen[fi] ?? vals.includes(sel));
      return `<details data-fam="${fi}" ${ouvert ? 'open' : ''}><summary>${esc(f.nom)} <span class="muted">(${themes.length})</span></summary>
        ${ligne(vals[0], '★ Toute la famille', 'bk-fam')}${vus.map(t => ligne((tout ? 'a' : 't') + t.id, t.nom)).join('')}</details>`;
    }).join('');
    $('bulk-list').innerHTML = (fams || '<p class="muted">Aucun thème ne correspond.</p>') + (q ? '' : ligne(tout ? 'tout' : 'all', '🌍 Tous les thèmes', 'bk-fam'));
    bulkResume();
  }
  function bulkResume() {
    const n = $('bulk-text').value.split('\n').filter(l => l.trim()).length;
    $('bulk-choix').innerHTML = !n ? 'Touchez un thème, ou collez votre liste.' : `${bulkSession ? '✔ <b>' + esc(bulkSession) + '</b> : ' : 'Votre liste : '}${n} titre${n > 1 ? 's' : ''}`;
  }
  $('bulk-theme').onchange = e => {
    const v = e.target.value;
    if (v !== '') { const { nom, lines } = bulkLines(v); bulkSession = nom; $('bulk-text').value = permises(lines).join('\n'); }
    renderBulk();
  };
  const choisirBulk = v => { const sel = $('bulk-theme'); sel.value = v; sel.onchange({ target: sel }); };
  $('bulk-list').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { choisirBulk(b.dataset.v); const n = $('bulk-list').querySelector(`[data-v="${b.dataset.v}"]`); if (n) n.focus({ preventScroll: true }); } });
  $('bulk-list').addEventListener('toggle', e => { if (e.target.dataset.fam != null && !$('bulk-q').value) bulkOpen[e.target.dataset.fam] = e.target.open; }, true);
  $('bulk-mode').addEventListener('click', e => {
    const b = e.target.closest('[data-mode-bk]'); if (!b) return;
    bulkMode = b.dataset.modeBk;
    const v = $('bulk-theme').value;                     // le thème déjà choisi suit le nouveau mode
    if (!v) return renderBulk();
    const paires = bulkMode === 'tout' ? { t: 'a', f: 'z', all: 'tout' } : { a: 't', z: 'f', tout: 'all' };
    choisirBulk(paires[v] || (paires[v[0]] ? paires[v[0]] + v.slice(1) : v));
  });
  $('bulk-q').oninput = renderBulk;
  $('bulk-q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });   // Entrée ne doit pas fermer la fenêtre
  $('bulk-text').addEventListener('input', bulkResume);
  $('dlg-bulk').addEventListener('close', () => { if ($('dlg-bulk').returnValue === 'ok') chargerListe(); });
  function chargerListe() {
    let n = 0, bad = 0, dups = 0, reprises = 0; const ecartees = [];
    const prevUndo = snapshot(bulkGame, 'chargement de la liste');
    let sname = bulkSession;
    if (!sname) {                                        // chaque liste collée a sa propre session
      const base = 'Liste collée du ' + TCLP.dateFr(Date.now()), pris = sessionNames(bulkGame);
      sname = base;
      for (let k = 2; pris.includes(sname); k++) sname = base + ' (' + k + ')';
    }
    for (const line of $('bulk-text').value.split('\n')) {
      if (!line.trim()) continue;
      const parts = line.split('|').map(x => (x || '').trim());
      let yt = TCLP.ytId(parts[0]), title, artist, start, chorus;
      if (yt) [, title, artist, start, chorus] = parts;          // lien | titre | artiste | début | refrain
      else if (parts.length >= 2 && !/^https?:/i.test(parts[0])) [title, artist, chorus] = parts;   // titre | artiste | refrain (vidéo à trouver ensuite)
      else { bad++; continue; }
      if (title && synchro.estBannie({ title, artist })) { ecartees.push(title); continue; }
      const dup = data[bulkGame].find(x => (x.title || '').toLowerCase() === (title || '').toLowerCase() && (x.artist || '').toLowerCase() === (artist || '').toLowerCase());
      if (dup) { if (!dup.yt && yt) { dup.yt = yt; dup.start = dup.start || TCLP.parseTime(start); } if (!estDans(dup, sname)) { dup.aussi = (dup.aussi || []).concat(sname); reprises++; } else dups++; continue; }   // pas de doublon : la chanson rejoint aussi ce thème
      data[bulkGame].push({ id: TCLP.uid(), yt: yt || '', title: title || '', artist: artist || '', start: TCLP.parseTime(start), chorus: TCLP.parseTime(chorus), singer: '', duration: 0, lrc: '', session: sname });
      n++;
    }
    if (!n && !reprises) { if (prevUndo) undo[bulkGame] = prevUndo; else delete undo[bulkGame]; }   // rien d'ajouté : rien à annuler
    else undo[bulkGame].label = 'chargement de « ' + sname + ' » (' + (n + reprises) + ')';
    harmoniser();                                        // les nouvelles reprennent la version déjà vérifiée
    if (bulkGame === 'blind' && (n || reprises)) espacerBlind(s => estDans(s, sname));
    save(); render();
    alert((n || reprises ? '🎬 Nouvelle session « ' + sname + ' » : touchez « ▶ Démarrer la session » pour la jouer.\n' : '') + n + ' chanson(s) ajoutée(s)' + (reprises ? ', ' + reprises + ' reprise(s) de la base' : '') + (dups ? ', ' + dups + ' déjà présente(s)' : '') + (bad ? ', ' + bad + ' ligne(s) ignorée(s) (ni lien ni « titre | artiste »)' : '') + '.'
      + (ecartees.length ? '\n🗑 Supprimée(s) de la base, non rechargée(s) : ' + ecartees.join(', ') + '. Pour les reprendre : ⚙️ Réglages › Chansons supprimées.' : ''));
    if (bulkGame === 'lyrics' || bulkGame === 'karaoke') fetchMissingLrc(bulkGame);
  }

  /* ---------- Sessions : une liste thématique = une session, avec un début, une fin et un récapitulatif des scores ----------
     data.sessions[game] = {name, base:{pid:score au départ}, active, endedAt} ; song.session = nom de la session de la chanson. */
  const SGAMES = { karaoke: 'Karaoké', blind: 'Blind test', lyrics: 'Paroles' };
  const sessions = () => data.sessions || (data.sessions = {});
  // Une chanson a une thématique d'origine (session) et peut aussi figurer dans d'autres (aussi), sans être copiée
  const estDans = (s, nom) => s.session === nom || (s.aussi || []).includes(nom);
  const sessionNames = game => [...new Set(data[game].flatMap(s => [s.session, ...(s.aussi || [])]).filter(Boolean))];
  const inSession = (game, s) => { const c = sessions()[game]; return !(c && c.active && c.name) || estDans(s, c.name); };
  /* Choix du thème en tuiles (demande de LiLoo, 28/12/2026) : familles repliables, recherche, filtre « pas encore joués »,
     🎲 au hasard, ⭐ programme de la soirée (ordre, thème suivant proposé en fin de session), avancement et date de la dernière fois,
     aperçu (quelques artistes, jamais en « 🙋 Je joue aussi » au blind test). Le <select id="sess-sel-JEU"> reste la valeur de
     référence (masqué) : une tuile ne fait que le choisir.
     data.themes[jeu][nom] = {at: début de la dernière session, played: [ids joués]} ; data.programme[jeu] = [noms dans l'ordre]. */
  // Familles = celles des listes fournies (TCLP_FAMILLES, docs/listes) ; un thème présent dans deux familles va dans la dernière
  // (« Spécial artistes… »). Une famille chargée entière (« ★ Toute la famille ») est rangée dans sa propre famille.
  const LFAM = typeof TCLP_FAMILLES !== 'undefined' ? TCLP_FAMILLES : [], LLIST = typeof TCLP_LISTES !== 'undefined' ? TCLP_LISTES : [];
  const FAMILLES = [['prog', '⭐ Programme de la soirée'], ['prop', '🙋 Propositions des joueurs'], ...LFAM.map((f, i) => ['f' + i, f.nom]), ['perso', '📋 Mes listes']];
  function familleDe(nom) {
    if (nom === PROPOSITIONS) return 'prop';
    const fi = LFAM.findIndex(f => f.nom === nom); if (fi >= 0) return 'f' + fi;
    const l = LLIST.find(x => x.nom === nom); if (!l) return 'perso';
    let r = 'perso'; LFAM.forEach((f, i) => { if (f.ids.includes(l.id)) r = 'f' + i; });
    return r;
  }
  const themesInfo = g => ((data.themes || (data.themes = {}))[g] || (data.themes[g] = {}));
  const programme = g => ((data.programme || (data.programme = {}))[g] || (data.programme[g] = []));
  const tsState = { karaoke: {}, blind: {}, lyrics: {} };       // recherche, filtre, familles ouvertes, aperçu (non enregistrés)
  function themeStats(g, n) {
    const l = data[g].filter(s => !n || estDans(s, n)), c = sessions()[g], h = themesInfo(g)[n || ''] || {};
    const ids = new Set(l.map(s => s.id)), played = (h.played || []).filter(id => ids.has(id)).length;
    return { total: l.length, played, at: h.at || 0, cur: !!(c && c.active && (c.name || '') === (n || '')), list: l };
  }
  function ensureSessionUi() {
    for (const g of Object.keys(SGAMES)) {
      if ($('sess-' + g)) continue;
      $('step-' + g).insertAdjacentHTML('afterend', `<button type="button" class="btn prop-lien hidden" id="prop-lien-${g}"></button>`);
      $('tab-' + g).querySelector('.col-liste').insertAdjacentHTML('afterbegin', '<button type="button" class="btn prop-lien haut hidden"></button>');   // tablette en paysage pendant une session
      $('tab-' + g).querySelectorAll('.prop-lien').forEach(b => b.onclick = () => $('prop-' + g).scrollIntoView({ block: 'center', behavior: 'smooth' }));
      $('list-' + g).insertAdjacentHTML('beforebegin', `<div class="card prop-card hidden" id="prop-${g}"></div>`);
      $('list-' + g).insertAdjacentHTML('beforebegin', `<div class="card sess-card" id="sess-${g}"><div class="row"><b>🎬 Thème de la session</b><select id="sess-sel-${g}" class="sr-only" aria-label="Thème"></select></div>
        <div class="ts-choix" id="sess-choix-${g}"></div>
        <div class="row" style="margin-top:6px"><button class="btn g" id="sess-go-${g}">▶ Démarrer la session</button><button class="btn" id="sess-end-${g}">🏁 Terminer</button><button class="btn" id="sess-pause-${g}">⏸ Bilan provisoire</button><button class="btn" id="sess-tv-${g}" title="Afficher les thèmes sur la TV : on choisit avec les flèches et OK de la télécommande de la TV">📺 Choisir sur la TV</button><button class="btn sess-plus" id="sess-plus-${g}" aria-expanded="false">🎬 Changer de thème</button></div>
        <div class="muted" id="sess-st-${g}"></div><div class="alert hidden" id="sess-ask-${g}" style="margin:8px 0 0"></div>
        <div class="ts-bar"><input type="search" id="sess-q-${g}" placeholder="🔎 Chercher un thème" autocomplete="off"><label class="inline"><input type="checkbox" id="sess-neuf-${g}"> Pas encore joués</label><button class="btn s" id="sess-rnd-${g}" title="Choisir un thème au hasard parmi ceux pas encore joués">🎲 Au hasard</button></div>
        <div id="sess-tiles-${g}" class="ts-fams"></div></div>`);
      $('sess-go-' + g).onclick = () => startSession(g, $('sess-sel-' + g).value);
      $('sess-pause-' + g).onclick = () => showPause(g);
      $('sess-tv-' + g).onclick = () => themesOnTv(g);
      $('sess-plus-' + g).onclick = e => { e.currentTarget.setAttribute('aria-expanded', $('sess-' + g).classList.toggle('ouvert')); };   // grand écran, session en cours
      $('sess-end-' + g).onclick = () => { if (confirm('Terminer la session et afficher le récapitulatif des scores ?')) endSession(g); };
      $('sess-sel-' + g).onchange = e => { e.target.dataset.v = e.target.value; renderSessions(); };
      $('sess-q-' + g).oninput = e => { tsState[g].q = e.target.value; renderSessions(); };
      $('sess-neuf-' + g).onchange = e => { tsState[g].neuf = e.target.checked; renderSessions(); };
      $('sess-rnd-' + g).onclick = () => themeAuHasard(g);
      $('sess-tiles-' + g).addEventListener('click', e => onTileClick(g, e));
      $('sess-tiles-' + g).addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.fam) (tsState[g].open || (tsState[g].open = {}))[e.target.dataset.fam] = e.target.open; }, true);
    }
  }
  const choisirTheme = (g, n) => { const sel = $('sess-sel-' + g); sel.value = sel.dataset.v = n; renderSessions(); if (scene.mode === 'themes' && scene.themes && scene.themes.game === g) { scene.themes = themesForTv(g); sendScene(); } };   // dataset.v : choix explicite (« Toutes les chansons » = '')
  function themeAuHasard(g) {
    const sel = $('sess-sel-' + g), pool = sessionNames(g).filter(n => n !== PROPOSITIONS && !themeStats(g, n).at && n !== sel.value);
    if (!pool.length) { notice('🎲 Tous les thèmes ont déjà été joués.'); return; }
    const n = pool[Math.floor(Math.random() * pool.length)];
    (tsState[g].open || (tsState[g].open = {}))[familleDe(n)] = true;
    choisirTheme(g, n);
    const t = $('sess-tiles-' + g).querySelector(`.ts-tile[data-t="${CSS.escape(n)}"]`); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'center' });
    notice('🎲 Thème tiré au sort : « ' + n + ' »');
  }
  function onTileClick(g, e) {
    const b = e.target.closest('button'); if (!b) return;
    const n = b.dataset.t;
    if (b.dataset.star != null) {                     // ⭐ ajouter / retirer du programme
      const p = programme(g), i = p.indexOf(n);
      if (i >= 0) p.splice(i, 1); else p.push(n);
      save(); schedulePush(); renderSessions(); return;
    }
    if (b.dataset.up != null) { const p = programme(g), i = p.indexOf(n); if (i > 0) { [p[i - 1], p[i]] = [p[i], p[i - 1]]; save(); schedulePush(); renderSessions(); } return; }
    if (b.dataset.peek != null) { tsState[g].peek = tsState[g].peek === n ? null : n; renderSessions(); return; }
    if (b.classList.contains('ts-tile')) { choisirTheme(g, n); const c = $('sess-choix-' + g); if (c.scrollIntoView) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  const apercuInterdit = g => g === 'blind' && !!data.settings.hostPlays;     // « 🙋 Je joue aussi » : rien ne doit trahir les réponses
  function tileHtml(g, n, sel, aLancer, numProg) {
    const st = themeStats(g, n), p = programme(g), prog = p.includes(n);
    const etat = st.cur ? '<span class="ts-etat cur">▶ en cours</span>' : st.at ? `<span class="ts-etat">✔ joué le ${TCLP.dateFr(st.at)}</span>` : '<span class="ts-etat neuf">✨ neuf</span>';
    const pct = st.total ? Math.round(100 * st.played / st.total) : 0;
    const peek = tsState[g].peek === n && !apercuInterdit(g)
      ? `<div class="ts-peek">${esc([...new Set(st.list.map(s => s.artist).filter(Boolean))].slice(0, 6).join(' · ') || 'Aucun artiste renseigné')}</div>` : '';
    return `<div class="ts-cell"><button type="button" class="ts-tile ${sel === n ? 'sel' : ''} ${st.cur ? 'cur' : ''}" data-t="${esc(n)}" aria-pressed="${sel === n}">
      ${numProg ? `<span class="ts-num">${numProg}</span>` : ''}<b>${aLancer.has(n) ? '🙋 ' : ''}${esc(n)}</b>
      <span class="ts-meta">${st.total} chanson${st.total > 1 ? 's' : ''} · ${etat}</span>
      ${st.played ? `<span class="ts-prog" title="${st.played} jouée(s) sur ${st.total}"><i style="width:${pct}%"></i></span><span class="ts-meta">${st.played}/${st.total} jouées</span>` : ''}</button>
      <div class="ts-act">${n ? `<button type="button" class="btn s ${prog ? 'ok' : ''}" data-star data-t="${esc(n)}" title="${prog ? 'Retirer du programme' : 'Ajouter au programme de la soirée'}">${prog ? '★' : '☆'}</button>` : ''}
      ${numProg > 1 ? `<button type="button" class="btn s" data-up data-t="${esc(n)}" title="Monter dans le programme">↑</button>` : ''}
      ${n && !apercuInterdit(g) ? `<button type="button" class="btn s" data-peek data-t="${esc(n)}" title="Aperçu : quelques artistes">👁</button>` : ''}</div>${peek}</div>`;
  }
  function renderThemeTiles(g, names, sel, aLancer) {
    const S = tsState[g], q = TCLP.simplify ? TCLP.simplify(S.q || '') : (S.q || '').toLowerCase();
    const okN = n => (!q || (TCLP.simplify ? TCLP.simplify(n) : n.toLowerCase()).includes(q)) && (!S.neuf || !themeStats(g, n).at || n === sel);
    const prog = programme(g).filter(n => names.includes(n));
    const groupes = FAMILLES.map(([id, titre]) => {
      const l = id === 'prog' ? prog.filter(okN) : names.filter(n => familleDe(n) === id && okN(n));
      if (id === 'perso' && okN('') && !q) l.push('');                 // « Toutes les chansons »
      return { id, titre, l };
    }).filter(x => x.l.length);
    const ouvert = id => q || S.neuf || id === 'prog' || id === 'prop' || (S.open && S.open[id]) || groupes.find(x => x.id === id).l.includes(sel) && !(S.open && S.open[id] === false);
    $('sess-tiles-' + g).innerHTML = groupes.length ? groupes.map(x => `<details data-fam="${x.id}" ${ouvert(x.id) ? 'open' : ''}><summary>${x.titre} <span class="muted">(${x.l.length})</span></summary>
      <div class="ts-grid">${x.l.map(n => n === '' ? `<div class="ts-cell"><button type="button" class="ts-tile ${sel === '' ? 'sel' : ''}" data-t="" aria-pressed="${sel === ''}"><b>Toutes les chansons</b><span class="ts-meta">${data[g].length} chanson${data[g].length > 1 ? 's' : ''}</span></button></div>`
        : tileHtml(g, n, sel, aLancer, x.id === 'prog' ? prog.indexOf(n) + 1 : 0)).join('')}</div></details>`).join('')
      : '<p class="muted">Aucun thème ne correspond. Chargez une liste (mode Préparer) ou changez la recherche.</p>';
    const st = themeStats(g, sel);
    $('sess-choix-' + g).innerHTML = `Thème choisi : <b>${esc(sel || 'Toutes les chansons')}</b> <span class="muted">(${st.total} chanson${st.total > 1 ? 's' : ''})</span>`;
  }
  /* P19 : choix du thème sur la TV. La télécommande envoie la scène {mode:'themes', themes:{game, label, sel, fams:[{titre, l:[tuile]}]}}
     (mêmes familles, états, avancement et programme que les tuiles ci-dessus, sans recherche ni filtre) ; la TV se déplace aux flèches
     et renvoie {t:'themePick', game, name} (name = '__hasard__' pour 🎲) ou {t:'themeCancel'}. Les données restent sur ce téléphone. */
  function themesForTv(g) {
    const names = sessionNames(g), sel = $('sess-sel-' + g).value, aLancer = themesALancer(g), dem = demandes(g), prog = programme(g).filter(n => names.includes(n));
    const tuile = (n, num) => { const st = themeStats(g, n); return { n, total: st.total, played: st.played, cur: st.cur, at: st.at, num: num || 0, ask: aLancer.has(n) || dem.has(n) }; };
    const fams = FAMILLES.map(([id, titre]) => {
      const l = id === 'prog' ? prog.map((n, i) => tuile(n, i + 1)) : names.filter(n => familleDe(n) === id).map(n => tuile(n));
      if (id === 'perso') l.push({ n: '', total: data[g].length, played: 0, cur: false, at: 0, num: 0, all: true });
      return { titre, l };
    }).filter(x => x.l.length);
    return { game: g, label: JINGLE_LABEL[g], sel, fams, hasard: names.some(n => n !== PROPOSITIONS && !themeStats(g, n).at) };
  }
  function themesOnTv(g) {
    if (needTv()) return;
    if (!data[g].length) { alert('Aucune chanson dans ce jeu : chargez d\'abord une liste (mode Préparer).'); return; }
    send({ t: 'pause' });
    setScene({ mode: 'themes', themes: themesForTv(g) });
    notice('📺 Choix du thème sur la TV : flèches pour se déplacer, OK pour lancer (ou choisissez ici).');
  }
  /* Tuiles affichées d'elles-mêmes (demande de LiLoo, 29/12/2026) : quand la TV serait sur l'accueil et qu'aucune session n'est
     en cours pour le jeu de l'onglet ouvert. « Retour » sur la TV rend l'écran d'accueil. */
  function themesAuto() {
    const g = SGAMES[tab] ? tab : 'karaoke', c = sessions()[g];
    if (!conn || !conn.open || !data[g].length || (c && c.active)) return false;
    ensureSessionUi(); renderSessions();
    setScene({ mode: 'themes', themes: themesForTv(g) });
    return true;
  }
  function onTvTheme(m) {
    if (scene.mode !== 'themes' || !scene.themes) return;
    const g = scene.themes.game;
    if (m.t === 'themeCancel') { setScene({ mode: 'home' }); return; }
    if (m.game !== g) return;
    let n = m.name;
    if (n === '__hasard__') {
      const pool = sessionNames(g).filter(x => x !== PROPOSITIONS && !themeStats(g, x).at);
      if (!pool.length) return; n = pool[Math.floor(Math.random() * pool.length)];
    }
    if (n !== '' && !sessionNames(g).includes(n)) return;
    J.log('info', 'thème choisi sur la TV : ' + (n || 'toutes les chansons'));
    const sel = $('sess-sel-' + g); sel.value = sel.dataset.v = n;
    if (tab !== g) { const b = document.querySelector(`nav [data-tab=${g}]`); if (b) b.click(); }
    startSession(g, n);
  }
  function renderSessions() {
    ensureSessionUi();
    for (const g of Object.keys(SGAMES)) {
      const sel = $('sess-sel-' + g), names = sessionNames(g), c = sessions()[g];
      const keep = 'v' in sel.dataset ? sel.dataset.v : sel.value || (c && c.name) || programme(g).find(n => names.includes(n) && !themeStats(g, n).at) || names.filter(n => n !== PROPOSITIONS).pop() || '';
      const aLancer = themesALancer(g), dem = demandes(g);
      sel.innerHTML = names.map(n => `<option value="${esc(n)}">${aLancer.has(n) ? '🙋 ' : ''}${esc(n)} (${data[g].filter(s => estDans(s, n)).length})</option>`).join('') + '<option value="">Toutes les chansons</option>';
      const ask = $('sess-ask-' + g);
      ask.classList.toggle('hidden', !aLancer.size && !dem.size);
      ask.innerHTML = aLancer.size ? '🙋 <b>Thématique' + (aLancer.size > 1 ? 's' : '') + ' à lancer</b> (chansons proposées par les joueurs) :<br>' + [...aLancer].map(([t, l]) =>
        `<button class="btn" data-lancer="${esc(t)}" title="Choisir cette session, puis ▶ Démarrer la session">🎯 ${esc(t)}</button> ` + l.map(s => `« ${esc(s.title)} » (${esc(s.proposePar || '?')})`).join(', ')).join('<br>') : '';
      if (dem.size) ask.innerHTML += (aLancer.size ? '<br>' : '') + '🙋 <b>Catégorie' + (dem.size > 1 ? 's' : '') + ' demandée' + (dem.size > 1 ? 's' : '') + ' par les joueurs</b> :<br>' + [...dem].map(([n, d]) =>
        `<button class="btn" ${d.prete ? 'data-lancer' : 'data-charger'}="${esc(n)}" title="${d.prete ? 'Choisir cette session, puis ▶ Démarrer la session' : 'Charger cette liste, puis ▶ Démarrer la session'}">${d.prete ? '🎯' : '＋ Charger'} ${esc(n)}</button> (${esc(d.pseudo)}) <button class="btn s" data-refuser="${esc(n)}" aria-label="Retirer la demande ${esc(n)}">✖</button>`).join('<br>');
      ask.querySelectorAll('[data-charger]').forEach(b => b.onclick = () => chargerDemande(g, b.dataset.charger));
      ask.querySelectorAll('[data-refuser]').forEach(b => b.onclick = () => { delete demandesDe(g)[b.dataset.refuser]; save(); renderSessions(); });
      dem.forEach((d, n) => { if (d.prete && !aLancer.has(n)) aLancer.set(n, []); });        // 🙋 aussi sur la tuile
      ask.querySelectorAll('[data-lancer]').forEach(b => b.onclick = () => { choisirTheme(g, b.dataset.lancer); $('sess-go-' + g).focus(); });
      sel.value = names.includes(keep) || keep === '' ? keep : '';
      renderThemeTiles(g, names, sel.value, aLancer);
      if (scene.mode === 'themes' && scene.themes && scene.themes.game === g) {       // liste chargée ou modifiée : tuiles de la TV à jour
        const t = themesForTv(g);
        if (JSON.stringify(t) !== JSON.stringify(scene.themes)) { scene.themes = t; sendScene(); }
      }
      $('sess-st-' + g).textContent = c && c.active ? '▶ Session en cours : ' + (c.name || 'toutes les chansons') : c && c.endedAt ? '✔ Dernière session terminée : ' + (c.name || 'toutes les chansons') : 'Aucune session lancée. Chaque liste chargée forme sa propre session.';
      $('sess-end-' + g).disabled = !(c && c.active);
      $('tab-' + g).classList.toggle('session-on', !!(c && c.active));
      $('sess-pause-' + g).disabled = !(c && c.active);
    }
  }
  /* Jamais deux titres de suite du même artiste au blind test (P22). Range entre elles les chansons retenues par « choix »,
     sans bouger les autres ; avant = artiste du titre déjà joué juste avant. */
  function espacerBlind(choix, avant) {
    const l = data.blind, places = l.map((s, i) => choix(s, i) ? i : -1).filter(i => i >= 0);
    const enCours = data.cur.blind != null ? l[data.cur.blind] : null;
    TCLP.espacer(places.map(i => l[i]), s => s.artist, avant).forEach((s, k) => { l[places[k]] = s; });
    if (enCours) data.cur.blind = l.indexOf(enCours);
  }
  function startSession(game, name) {
    if (needTv()) return;
    const list = data[game].filter(s => !name || estDans(s, name));
    if (!list.length) { alert('Aucune chanson dans cette session.'); return; }
    const base = {}; playersArr().forEach(p => base[p.id] = scOf(p)[game]);
    sessions()[game] = { name, base, active: true, startedAt: Date.now() };
    if (name) delete demandesDe(game)[name];                                  // catégorie demandée par un joueur : la voilà
    themesInfo(game)[name || ''] = { at: Date.now(), played: [] };            // avancement du thème (tuiles)
    if (game !== 'lyrics') list.forEach(s => s.done = false);
    else data.lv = { i: 0, played: [] };
    data.cur[game] = null; lancee[game] = null;
    if (game === 'blind') espacerBlind(s => !name || estDans(s, name));
    save();
    send({ t: 'pause' });
    const bin = modeP() === 'binomes' && game !== 'karaoke' && tirerBinomes();
    setScene({ mode: 'home', binomes: bin ? equipesOn().map(t => ({ coul: t.coul, ids: membres(t.id) })) : null, title: '🎬 ' + (name || SGAMES[game]), sub: SGAMES[game] + ' · ' + list.length + ' chanson' + (list.length > 1 ? 's' : '') });
    announce(game, name, list.length);
    $('now-label').textContent = 'Session : ' + (name || 'toutes les chansons');
    notice('🎺 La TV annonce le jeu et le thème avec le jingle.');
    render();
  }
  /* Jingle avant le 1er morceau (ancien fonctionnement, avant le 27/12) : un morceau parti avec {jingle:true} fait jouer
     sons/jingle.mp3 à la TV, qui démarre la vidéo JINGLE_MS plus tard (voir load() dans js/tv.js). Ne sert plus que pour une
     session démarrée avant la mise à jour (c.jingle enregistré) : désormais le jingle part à « Démarrer la session » (announce). */
  const JINGLE_MS = 3200, JINGLE_LABEL = { karaoke: '🎤 Karaoké', blind: '🎧 Blind test', lyrics: '📝 Tu connais les paroles ?' };
  /* Annonce de session (demande de LiLoo, 27/12) : dès « Démarrer la session », la TV joue le jingle et annonce le jeu puis le thème.
     title/sub : repli pour une TV restée sur une ancienne version (elle affiche alors l'ancienne animation). */
  function announce(game, name, n) {
    const label = JINGLE_LABEL[game];
    send({ t: 'sfx', kind: 'jingle', jingle: { game, theme: name || '', n, title: name || label, sub: label } });
    sfxBusy = Date.now() + JINGLE_MS; jeuCourant = game; saveSession();
  }
  /* Changement de jeu (P24) : une chanson lancée dans un autre jeu que le dernier joué (jeuCourant, gardé dans tclp-session-v1)
     part après le jingle. « Démarrer la session » l'a déjà joué : announce() met jeuCourant à jour, donc pas de second jingle. */
  function withJingle(game, v) {
    if (!v || !v.autoplay) return v;
    const s = sessions()[game], c = s && s.active ? s : null, change = !!jeuCourant && jeuCourant !== game;
    jeuCourant = game; saveSession();
    if (!change && !(c && c.jingle)) return v;
    if (c && c.jingle) { delete c.jingle; save(); }
    sfxBusy = Date.now() + JINGLE_MS;
    const label = JINGLE_LABEL[game];
    return Object.assign({}, v, { jingle: c && c.name ? { title: c.name, sub: label } : { title: label } });
  }
  // Fin de session ou de liste (P24) : jingle sans animation, pour laisser voir les scores (jingle:false)
  function jingleScores() { send({ t: 'sfx', kind: 'jingle', jingle: false }); sfxBusy = Date.now() + JINGLE_MS; }
  // Plus de chanson et aucune session en cours : scores sur la TV avec le jingle (rien si aucune chanson n'a été lancée)
  function finDeListe(game, msg) {
    if (!cours(game) || !conn || !conn.open) { alert(msg); return; }
    if (scene.mode === 'home' && scene.showScores) { notice(msg); return; }      // déjà affichés : pas de second jingle
    closeKVote(true);
    send({ t: 'pause' }); setScene({ mode: 'home', showScores: true }); jingleScores();
    $('now-label').textContent = 'Fin de la liste : scores sur la TV';
    notice(msg); render();
  }
  function sessionRows(game, c) {
    return playersArr().filter(p => p.pseudo && (p.online || p.score > 0)).map(p => ({ id: p.id, pseudo: p.pseudo, avatar: p.avatar, score: scOf(p)[game], delta: game === 'karaoke' ? sur100(notesKar(p, c.startedAt)) : r2(scOf(p)[game] - ((c.base || {})[p.id] || 0)) }))      // karaoké : moyenne des notes de la session, sur 100
      .sort((a, b) => b.delta - a.delta || b.score - a.score);
  }
  // Pause : les scores s'affichent sur la TV, la session continue
  function showPause(game) {
    const c = sessions()[game]; if (!c || !c.active) return;
    closeKVote(true);
    const rows = sessionRows(game, c);
    c.pauseAt = (c.played || []).length; save();
    send({ t: 'pause' });
    setScene({ mode: 'recap', recap: { name: c.name || SGAMES[game], game: SGAMES[game], rows, pause: true } });
    $('now-label').textContent = 'Bilan provisoire : ' + (c.name || SGAMES[game]);
    render();
  }
  const paused = () => scene.mode === 'recap' && !!(scene.recap && scene.recap.pause);
  function countPlayed(game, s) {
    const c = sessions()[game]; if (!c || !c.active || !inSession(game, s)) return;
    const l = c.played || (c.played = []);
    if (!l.includes(s.id)) { l.push(s.id); save(); }
    const h = themesInfo(game)[c.name || ''] || (themesInfo(game)[c.name || ''] = { at: c.startedAt || Date.now(), played: [] });
    if (!h.played.includes(s.id)) { h.played.push(s.id); save(); }
  }
  // Toutes les N chansons, propose le bilan avant de passer à la suivante. Vrai = on s'arrête là.
  function autoPause(game) {
    const c = sessions()[game], n = Number(data.settings.pauseEvery) || 0;
    if (!c || !c.active || !n || (c.played || []).length - (c.pauseAt || 0) < n) return false;
    c.pauseAt = c.played.length; save();
    // Onglet caché (l'animateur joue dans l'autre) : pas de question, personne ne la verrait ; le bilan s'affiche.
    if (!document.hidden && !confirm(n + ' chansons jouées : afficher le bilan provisoire sur la TV ?')) return false;
    showPause(game); return true;
  }
  function endSession(game) {
    const c = sessions()[game]; if (!c || !c.active) return;
    closeKVote(true);
    const rows = sessionRows(game, c);
    c.active = false; c.endedAt = Date.now(); save();
    send({ t: 'pause' });
    setScene({ mode: 'recap', recap: { name: c.name || SGAMES[game], game: SGAMES[game], rows } });
    jingleScores();
    $('now-label').textContent = 'Fin de session : ' + (c.name || SGAMES[game]);
    render();
    const suiv = programme(game).find(n => n !== c.name && sessionNames(game).includes(n) && !(themesInfo(game)[n] || {}).at);
    if (suiv) { choisirTheme(game, suiv); notice('⭐ Thème suivant du programme : « ' + suiv + ' ». Touchez ▶ Démarrer la session quand vous êtes prêts.'); }
    const aLancer = [...new Set([...themesALancer(game).keys(), ...demandes(game).keys()])];
    if (aLancer.length) notice('🙋 Des joueurs attendent leurs chansons : lancez ' + aLancer.map(t => '« ' + t + ' »').join(', ') + ' (' + SGAMES[game] + ').');
  }

  /* ---------- Propositions des joueurs (29/12/2026) ----------
     En tête de chaque jeu : qui propose, qui chante, ce qui manque (vidéo, paroles) et de quoi le trouver sans ouvrir la fiche.
     Compteur sur l'onglet du jeu et bouton sous le gros bouton de l'étape. Disparaît dès que la chanson est lancée. */
  const propos = g => data[g].map((s, i) => ({ s, i })).filter(x => x.s.suggestedBy && !dejaJouee(g, x.s));
  const propVid = {};                                     // id de chanson → {txt} ou {l: [vidéos trouvées]}
  function poserVideo(g, id, yt, duree) {
    const s = data[g].find(x => x.id === id); if (!s) return;
    const avant = { yt: s.yt, lrc: s.lrc, offset: s.offset, lang: s.lang || '' };
    s.yt = yt; delete s.check; delete s.dureeOk; delete s.ytDuree; if (duree) s.ytDuree = duree; delete propVid[id];
    propager(s, avant); save(); render(); aCompleter(g, id, s.suggestedBy);      // cherche les paroles s'il en manque, puis prévient le joueur
  }
  async function chercherVideo(g, id) {
    const s = data[g].find(x => x.id === id); if (!s) return;
    propVid[id] = { txt: '🔎 Recherche…' }; renderPropos();
    try { const l = await TCLP_YT.liste(s.title, s.artist); propVid[id] = l.length ? { l } : { txt: 'Rien trouvé : ouvrez YouTube ↗ et collez le lien.' }; }
    catch (e) { propVid[id] = { txt: '⚠ ' + e.message + ' : ouvrez YouTube ↗ et collez le lien.' }; }
    renderPropos();
  }
  function renderPropos() {
    for (const g of Object.keys(SGAMES)) {
      const el = $('prop-' + g); if (!el) continue;
      const l = propos(g), aFaire = l.filter(x => incomplete(g, x.s)).length, n = l.length;
      const nb = document.querySelector(`nav [data-tab=${g}] .nb`); nb.textContent = n || ''; nb.classList.toggle('hidden', !n); nb.classList.toggle('ko', !!aFaire);
      const lien = `🙋 ${n} proposition${n > 1 ? 's' : ''} de joueurs` + (aFaire ? ` · ${aFaire} à compléter` : ' · prête' + (n > 1 ? 's' : ''));
      $('tab-' + g).querySelectorAll('.prop-lien').forEach(b => { b.classList.toggle('hidden', !n); b.textContent = lien; });
      el.classList.toggle('hidden', !n);
      const h = !n ? '' : `<h2>🙋 Propositions des joueurs</h2>` + l.map(({ s, i }) => {
        const p = data.players[s.suggestedBy] || { pseudo: s.proposePar || '?', avatar: 'patate' }, cache = g === 'blind' && hostHides(s);
        const vid = !!(s.yt || s.media), par = g === 'blind' || !!(s.lrc || '').trim(), v = propVid[s.id];
        return `<div class="prop ${vid && par ? 'prete' : ''}" data-id="${esc(s.id)}"><div class="prop-h"><img class="av" src="${pSrc(p)}" alt=""><div><small><b>${esc(p.pseudo)}</b> propose${themeDe(s) ? ' · ' + esc(themeDe(s)) : ''}</small><b class="prop-t">${cache ? '🙈 Titre caché (vous jouez aussi)' : esc(songLine(s))}</b>${g === 'karaoke' && s.singer ? `<small>🎤 ${s.singer === p.pseudo ? 'Chante sa proposition' : 'À chanter par <b>' + esc(s.singer) + '</b>'}</small>` : ''}</div></div>
          <div class="row"><span class="tag ${vid ? 'ok' : 'ko'}">${vid ? '✓ Vidéo' : '✗ Vidéo à trouver'}</span>${g === 'blind' ? '' : `<span class="tag ${par ? 'ok' : 'ko'}">${par ? '✓ Paroles' : '✗ Paroles à trouver'}</span>`}${vid ? checkTag(s) : ''}</div>`
          + (vid || cache ? '' : `<div class="row">${TCLP_YT.cle() ? '<button class="btn g" data-pv>🔎 Trouver la vidéo</button>' : ''}<a class="btn ${TCLP_YT.cle() ? 's' : 'g'}" target="_blank" rel="noopener" href="${esc(searchUrl(s))}">${TCLP_YT.cle() ? 'YouTube ↗' : '🔎 Chercher sur YouTube ↗'}</a></div>
            <div class="row"><input data-plien placeholder="Collez ici le lien YouTube" inputmode="url" autocomplete="off" aria-label="Lien YouTube de ${esc(s.title)}"><button class="btn" data-pcolle>📋 Coller</button></div>
            ${v ? v.txt ? `<p class="muted">${esc(v.txt)}</p>` : '<div class="prop-vids">' + v.l.map((x, k) => `<div><button class="btn" data-pch="${k}">${x.officiel ? '✓ Audio officiel' : '👂 À écouter avant'} · <b>${esc(x.titre)}</b><small>${esc(x.chaine)} · ${TCLP.fmt(x.duree)}</small></button><a class="btn s" target="_blank" rel="noopener" href="https://youtu.be/${esc(x.yt)}" aria-label="Écouter sur YouTube">▶</a></div>`).join('') + '</div>' : ''}`)
          + `<div class="row">${!par ? '<button class="btn g" data-ppar>📝 Trouver les paroles</button>' : ''}${vid && (par || g === 'karaoke') ? `<button class="btn ${par ? 'p' : ''}" data-pplay>▶ Lancer</button>` : ''}${cache ? '' : '<button class="btn s" data-pedit aria-label="Modifier">✎</button>'}<button class="btn s" data-pdel aria-label="Retirer">🗑</button></div></div>`;
      }).join('');
      if (el.dataset.h === h || (el.contains(document.activeElement) && document.activeElement.value)) continue;      // ne pas effacer un lien en cours de saisie
      el.dataset.h = h; el.innerHTML = h;
    }
  }
  function clicPropos(g, e) {
    const b = e.target.closest('button'), d = e.target.closest('.prop'); if (!b || !d) return;
    const id = d.dataset.id, i = data[g].findIndex(x => x.id === id), s = data[g][i]; if (!s) return;
    const k = b.dataset;
    if ('pv' in k) chercherVideo(g, id);
    else if ('pch' in k) { const x = propVid[id].l[Number(k.pch)]; poserVideo(g, id, x.yt, x.duree); }
    else if ('pcolle' in k) navigator.clipboard.readText().then(t => lienColle(g, id, t, true)).catch(() => { d.querySelector('[data-plien]').focus(); notice('Appuyez longuement dans la case, puis « Coller ».'); });
    else if ('ppar' in k) { openSong(g, i, true); $('lrc-search').click(); }
    else if ('pplay' in k) { setMode(g, 'anim'); play(g, i); }
    else if ('pedit' in k) openSong(g, i);
    else if ('pdel' in k && confirm('Retirer « ' + (g === 'blind' && hostHides(s) ? 'cette chanson' : songLine(s)) + ' » des propositions ?')) {
      if (s.rattachee) { ['suggestedBy', 'proposePar', 'singers', 'tous', 'rattachee'].forEach(k => delete s[k]); if (g === 'karaoke') s.singer = ''; }      // chanson de l'animateur : elle reste dans la liste
      else { synchro.ranger(g, data[g].splice(i, 1)); if (data.cur[g] === i) data.cur[g] = null; else if (data.cur[g] > i) data.cur[g]--; }
      save(); render();
    }
  }
  function lienColle(g, id, t, dire) {
    const yt = TCLP.ytId(String(t || '').trim());
    if (yt) { if (document.activeElement) document.activeElement.blur(); poserVideo(g, id, yt); }
    else if (dire) notice('⚠ Ce n\'est pas un lien YouTube.');
  }
  for (const g of Object.keys(SGAMES)) $('tab-' + g).addEventListener('click', e => { if (e.target.closest('.prop-card')) clicPropos(g, e); });
  for (const g of Object.keys(SGAMES)) $('tab-' + g).addEventListener('input', e => { if ('plien' in e.target.dataset) lienColle(g, e.target.closest('.prop').dataset.id, e.target.value); });

  /* ---------- Fin de soirée (29/12/2026) ----------
     Scène {mode:'fin', fin} : classement, meilleurs de chaque jeu et chiffres. Le même « fin » part dans pstate : chaque téléphone fabrique
     lui-même le tableau souvenir (js/souvenir.js, image ou PDF), rien n'est envoyé sur Internet. Compteurs : p.st = {bt extraits trouvés,
     b1 fois le plus rapide, lj lignes justes, pr propositions, kn {chanson: {n, t}}} et data.joues = {at, karaoke:[id], …}, remis à zéro avec les scores. */
  function stat(pid, k, n = 1) { const p = data.players[pid]; if (!p) return; const st = p.st || (p.st = {}); st[k] = Math.max(0, (st[k] || 0) + n); }
  function compter(g, s) { const j = data.joues || (data.joues = { at: Date.now() }), l = j[g] || (j[g] = []); if (!l.includes(s.id)) l.push(s.id); }
  // Score final arrondi au point supérieur (demande de LiLoo, 30/12/2026), après l'arrondi au dixième affiché pendant la partie
  const rondSup = x => Math.ceil(Math.round((x || 0) * 10) / 10);
  function finVue() {
    const pl = playersArr().filter(p => p.pseudo && (p.online || p.score > 0)).sort((a, b) => b.score - a.score || a.pseudo.localeCompare(b.pseudo));
    const rows = pl.map(p => ({ id: p.id, pseudo: p.pseudo, avatar: p.avatar, score: rondSup(p.score), sc: scOf(p), rang: 1 + pl.filter(q => rondSup(q.score) > rondSup(p.score)).length }));
    const prix = [], st = p => p.st || {}, belle = p => Object.values(st(p).kn || {}).reduce((m, x) => x.n > m.n ? x : m, { n: 0, t: '' });
    const meilleur = (ico, t, val, dit) => { const m = Math.max(0, ...pl.map(val)); if (m > 0) { const q = pl.filter(p => val(p) === m); prix.push({ ico, t, ids: q.map(p => p.id), qui: q.map(p => p.pseudo).join(', '), v: dit(m, q) }); } };
    const pts = m => fmt(m) + ' point' + (m > 1 ? 's' : ''), fois = m => m + ' fois';
    meilleur('🎧', 'Oreille d\'or', p => scOf(p).blind, m => pts(m) + ' au blind test');
    meilleur('📝', 'Mémoire d\'éléphant', p => scOf(p).lyrics, m => pts(m) + ' au TCLP');
    meilleur('🎤', 'Voix d\'or', p => scOf(p).karaoke, m => fmt(m) + ' / 100 au karaoké');
    meilleur('⭐', 'Plus belle note', p => belle(p).n, (m, q) => fmt(m) + ' / 20' + (belle(q[0]).t ? ' avec « ' + belle(q[0]).t + ' »' : ''));
    meilleur('⚡', 'Éclair du blind test', p => st(p).b1 || 0, m => fois(m) + ' en tête');
    meilleur('🙋', 'DJ de la soirée', p => st(p).pr || 0, m => m + ' chanson' + (m > 1 ? 's proposées' : ' proposée'));
    const j = data.joues || {}, nb = g => (j[g] || []).length, tot = nb('karaoke') + nb('blind') + nb('lyrics'), chiffres = [];
    if (pl.length) chiffres.push(pl.length + ' joueur' + (pl.length > 1 ? 's' : ''));
    if (tot) chiffres.push(tot + ' chanson' + (tot > 1 ? 's' : ''));
    if (nb('karaoke')) chiffres.push(nb('karaoke') + ' au karaoké'); if (nb('blind')) chiffres.push(nb('blind') + ' au blind test'); if (nb('lyrics')) chiffres.push(nb('lyrics') + ' au TCLP');
    // Partie finie en solo ou en binômes : une équipe n'est classée que si elle a marqué des points en jouant ensemble
    const pa = data.partie || {}, seuls = ['solo', 'binomes'].includes(pa.mode);
    const eqs = equipesVue().map(t => Object.assign(t, { score: rondSup(t.score) })).filter(t => !t.bin && (seuls ? (equipe(t.id) || {}).score > 0 : t.score > 0 || t.m.length)).sort((a, b) => b.score - a.score), em = eqs.length ? eqs[0].score : 0;
    if (em > 0) { const q = eqs.filter(t => t.score === em); prix.unshift({ ico: '👥', t: 'Équipe de la soirée', ids: [], qui: q.map(t => t.name).join(', '), v: pts(em) + (q.length === 1 && q[0].m.length ? ' · ' + nomsDe(q[0].m) : '') }); }
    return { equipes: eqs.map(t => ({ nom: t.name, score: t.score })), at: j.at || Date.now(), nom: pa.nom || '', date: pa.date || '', sub: data.settings.sub || '', rows, prix, chiffres };
  }
  /* Partie (demande de LiLoo, 29/12/2026) : data.partie = {id, nom, date 'AAAA-MM-JJ', debut, fin} ; fin = 0 tant qu'elle est en cours.
     data.parties = les 20 dernières parties terminées, la plus récente d'abord : {id, vue} où vue = finVue() (sans photos), pour refaire
     le tableau souvenir. Lancer : scores à 0 (si coché), accueil de la TV avec nom et date, jingle. Terminer : écran de fin partout. */
  const enCours = () => !!(data.partie && !data.partie.fin);
  function partieVue() { return enCours() ? { id: data.partie.id, nom: data.partie.nom, date: data.partie.date, mode: modeP() } : null; }
  const auj = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  const heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const aDesScores = () => playersArr().some(p => p.pseudo && p.score > 0);
  function archiver(id) {
    const vue = finVue(); if (!vue.rows.length) return;
    if (!vue.date) { const d = new Date(vue.at); vue.date = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); }
    data.parties = [{ id, vue }].concat((data.parties || []).filter(x => x.id !== id)).slice(0, 20);
  }
  function scoresAZero() {
    playersArr().forEach(p => { p.score = 0; p.sc = { blind: 0, lyrics: 0, karaoke: 0 }; delete p.jokers; delete p.st; delete p.kar; }); delete data.joues; kPass = TCLP.uid();
    data.teams.forEach(t => { if (t.sc) { t.score = 0; t.sc = {}; } });
    if (B) { const m = blindCalcul().m; B.applied = m.j; B.apEq = m.eq; } data.lv = { i: 0, played: [] };
  }
  function finirSessions() { for (const c of Object.values(sessions())) if (c && c.active) { c.active = false; c.endedAt = Date.now(); } }
  const MODES_P = { solo: '🙋 Solo', equipes: '👥 Équipes', binomes: '🎲 Binômes aléatoires' };
  function changerMode(mode) {                            // en cours de partie : les binômes sont tirés tout de suite
    if (mode === data.partie.mode) return;
    data.partie.mode = mode; oterBinomes(); if (mode === 'binomes') tirerBinomes();
    J.log('info', 'mode de la partie : ' + mode); render();
  }
  function lancerPartie(nom, date, zero, mode) {
    if (zero) {
      if (aDesScores() && !(data.partie && data.partie.fin)) archiver(data.partie ? data.partie.id : TCLP.uid());   // scores jamais « terminés » : gardés aussi
      if (conn && conn.open) send({ t: 'pause' });
      scoresAZero(); data.teams.forEach(t => { t.score = 0; t.sc = {}; });
    }
    finirSessions(); Object.keys(SGAMES).forEach(g => { data.cur[g] = null; });
    oterBinomes(); data.lmode = 'mises';                   // TCLP : mises sur le niveau de difficulté, modifiable à chaque chanson
    data.partie = { id: TCLP.uid(), nom, date: date || auj(), debut: Date.now(), fin: 0, mode };
    J.log('info', 'partie lancée' + (zero ? ', scores à zéro' : ''));
    save(); forgetSession(); setScene({ mode: 'home' });
    if (conn && conn.open) { send({ t: 'sfx', kind: 'jingle', jingle: { title: nom || 'C\'est parti !', sub: TCLP.dateFr(data.partie.date) } }); notice('🎺 La partie est lancée : choisissez un jeu et un thème.'); }
    else notice('▶ La partie est lancée. Connectez la TV pour l\'afficher.');
    $('now-label').textContent = nom ? 'Partie : ' + nom : 'Partie lancée'; render();
  }
  function terminerPartie() {
    closeKVote(true); cancelQuiz(); finirSessions();
    oterBinomes(); data.partie.fin = Date.now(); archiver(data.partie.id); J.log('info', 'partie terminée'); save();
    if (conn && conn.open) { send({ t: 'pause' }); playSfx('fanfare'); }
    setScene({ mode: 'fin', fin: finVue() });
    $('now-label').textContent = 'Partie terminée : merci à tous !'; render();
  }
  function reprendrePartie() {
    data.partie.fin = 0; data.parties = (data.parties || []).filter(x => x.id !== data.partie.id); save();
    setScene({ mode: 'home' }); $('now-label').textContent = 'Partie reprise'; render();
  }
  const nomPartie = p => p.nom || 'Partie sans nom';
  function renderPartie() {
    const p = data.partie, on = enCours(), b = $('btn-partie');
    b.innerHTML = on ? `🏁<span class="lbl"> ${esc(p.nom || 'Partie en cours')}</span><span class="court"> Fin</span>` : '▶ Partie';
    b.title = on ? 'Partie en cours : modifier ou terminer' : 'Lancer une partie'; b.setAttribute('aria-label', b.title);
    b.classList.toggle('g', !on);
    $('partie-etat').innerHTML = on ? `▶ En cours : <b>${esc(nomPartie(p))}</b>, ${esc(TCLP.dateFr(p.date))} (lancée à ${heure(p.debut)}, ${MODES_P[modeP()]})` : p ? `✔ Terminée : <b>${esc(nomPartie(p))}</b>, ${esc(TCLP.dateFr(p.date))}` : 'Aucune partie lancée.';
    const go = $('partie-go'); go.textContent = on ? '🏁 Terminer la partie' : '▶ Lancer une partie'; go.classList.toggle('g', !on); go.classList.toggle('ko', on);
    const l = data.parties || []; $('parties-box').classList.toggle('hidden', !l.length);
    $('parties').innerHTML = l.map(x => `<div class="partie-l" data-pa="${esc(x.id)}"><span><b>${esc(nomPartie(x.vue))}</b><small>${esc(TCLP.dateFr(x.vue.date))} · 🥇 ${esc(x.vue.rows.filter(r => r.rang === 1).map(r => r.pseudo).join(', '))}</small></span>
      <button class="btn s" data-pa-t="image">🖼 Image</button><button class="btn s" data-pa-t="pdf">📄 PDF</button><button class="btn s" data-pa-t="suppr" aria-label="Supprimer">🗑</button></div>`).join('');
  }
  function ouvrirPartie() {
    const p = data.partie, on = enCours();
    $('partie-titre').textContent = on ? '🏁 Partie en cours' : '▶ Lancer une partie';
    $('partie-info').textContent = on ? 'Lancée à ' + heure(p.debut) + '. Vous pouvez corriger le nom ou la date.' : 'Le nom et la date s\'affichent sur la TV, puis sur le tableau souvenir.';
    $('partie-nom').value = on ? p.nom : ''; $('partie-date').value = TCLP.dateFr(on ? p.date : auj()); $('partie-cal').value = on ? p.date : auj(); $('partie-err').classList.add('hidden');
    $('partie-ok').textContent = on ? '✔ Enregistrer' : '▶ Lancer la partie';
    const mode = p && p.mode || 'equipes'; document.querySelectorAll('[name=partie-mode]').forEach(r => { r.checked = r.value === mode; });
    $('partie-zero').checked = true; $('partie-zero-l').classList.toggle('hidden', on);
    $('partie-garde').textContent = !on && aDesScores() ? 'Le tableau des scores actuels est gardé dans «\u00a0Parties précédentes\u00a0» (onglet Scores).' : '';
    $('partie-fin').classList.toggle('hidden', !on); $('partie-reprendre').classList.toggle('hidden', on || !p);
    $('dlg-partie').showModal();
  }
  const demanderFin = () => { if (!confirm('Terminer la partie et afficher l\'écran de fin sur la TV ?')) return; $('dlg-partie').close(); terminerPartie(); };
  $('btn-partie').onclick = ouvrirPartie;
  $('partie-go').onclick = () => enCours() ? demanderFin() : ouvrirPartie();
  $('partie-fin').onclick = demanderFin;
  $('partie-annuler').onclick = () => $('dlg-partie').close();
  $('partie-reprendre').onclick = () => { $('dlg-partie').close(); reprendrePartie(); };
  // Date écrite en JJ/MM/AAAA quel que soit le réglage du téléphone ; le calendrier du téléphone reste accessible par 📅
  $('partie-date').oninput = e => { const c = e.target.value.replace(/\D/g, '').slice(0, 8); if (/^\d*$/.test(e.target.value) && c.length > 2) e.target.value = [c.slice(0, 2), c.slice(2, 4), c.slice(4)].filter(Boolean).join('/'); else if (/^\d\d\/\d{3,}$/.test(e.target.value)) e.target.value = c.slice(0, 2) + '/' + c.slice(2, 4) + '/' + c.slice(4); };
  $('partie-cal').onchange = e => { if (e.target.value) $('partie-date').value = TCLP.dateFr(e.target.value); };
  $('partie-cal').onclick = e => { try { e.target.showPicker(); } catch (x) {} };
  $('partie-form').onsubmit = ev => {
    const nom = $('partie-nom').value.trim(), date = $('partie-date').value.trim() ? TCLP.dateIso($('partie-date').value) : auj();
    $('partie-err').classList.toggle('hidden', !!date); if (!date) { ev.preventDefault(); return; }
    const mode = document.querySelector('[name=partie-mode]:checked').value;
    if (!enCours()) return lancerPartie(nom, date, $('partie-zero').checked, mode);
    changerMode(mode);
    data.partie.nom = nom; data.partie.date = date || data.partie.date; save();
    if (scene.mode === 'home') setScene({ mode: 'home' }); else sendScene();
    renderPartie();
  };
  $('parties').onclick = e => {
    const b = e.target.closest('[data-pa-t]'); if (!b) return;
    const id = b.closest('[data-pa]').dataset.pa, x = data.parties.find(y => y.id === id); if (!x) return;
    if (b.dataset.paT !== 'suppr') return souvenir(b.dataset.paT, x.vue);
    if (confirm('Supprimer cette partie et son tableau souvenir ?')) { data.parties = data.parties.filter(y => y !== x); save(); renderPartie(); }
  };
  $('fin-go').onclick = () => {
    if (needTv()) return;
    closeKVote(true); send({ t: 'pause' });
    setScene({ mode: 'fin', fin: finVue() }); playSfx('fanfare');
    $('now-label').textContent = 'Fin de soirée : merci à tous !';
  };
  const souvenir = (type, vue) => TCLP_SOUVENIR.creer(vue || finVue(), r => pSrc(data.players[r.id] || r), type).then(TCLP_SOUVENIR.partager).then(t => { $('fin-status').textContent = t; }).catch(e => { $('fin-status').textContent = '⚠ ' + e.message; });
  $('fin-image').onclick = () => souvenir('image'); $('fin-pdf').onclick = () => souvenir('pdf');

  /* ---------- Test des vidéos (lecteur caché sur le téléphone) ---------- */
  let testPlayer = null, testDone = null;
  function getTestPlayer() {
    if (testPlayer) return Promise.resolve(testPlayer);
    return TCLP.loadYouTube().then(YT => new Promise(res => {
      const p = new YT.Player('yt-test-player', { width: 200, height: 120, playerVars: { autoplay: 0, controls: 0, playsinline: 1, mute: 1 },
        events: {
          onReady: () => { testPlayer = p; res(p); },
          onStateChange: e => { if (e.data === 1 && testDone) testDone('ok'); },
          onError: () => { if (testDone) testDone('ko'); }
        } });
    }));
  }
  function testOne(p, id) {
    return new Promise(res => {
      const to = setTimeout(() => finish('?'), 12000);
      function finish(r) { clearTimeout(to); testDone = null; res(r); }
      testDone = finish;
      p.mute(); p.loadVideoById({ videoId: id, startSeconds: 5 });
    });
  }
  let testing = false;
  document.querySelectorAll('[data-test]').forEach(b => b.onclick = async () => {
    if (testing) return;
    testing = true;
    const game = b.dataset.test, list = data[game];
    const old = b.textContent;
    try {
      const p = await getTestPlayer();
      const ids = aTester(list);
      for (let i = 0; i < ids.length; i++) {
        b.textContent = `🔍 ${i + 1}/${ids.length}…`;
        noterLien(ids[i], await testOne(p, ids[i]), 0);
        save(); renderList(game);
      }
      p.stopVideo();
      const ko = list.filter(s => s.check === 'ko').length;
      const unk = list.filter(s => s.yt && !s.check && ids.includes(s.yt)).length;
      alert((ko ? ko + ' vidéo(s) bloquée(s) : remplacez-les par une autre version.' : 'Aucune vidéo bloquée ✅') + (unk ? ' ' + unk + ' vidéo(s) sans réponse (réseau lent ?).' : ''));
    } catch (e) { alert('Test impossible : ' + e); }
    b.textContent = old; testing = false;
  });
  function markVideo(id, state) {
    for (const g of ['karaoke', 'blind', 'lyrics']) for (const s of data[g]) if (s.yt === id) noterEtat(s, state);
    save(); render();
  }

  /* ---------- KARAOKÉ ---------- */
  function karaokeScene(s) {
    const lyricsOn = !!(s.lrc && data.settings.kLyrics);
    // noLyrics : la TV signale qu'il n'y a pas de texte (les liens des listes sont des audios, sans paroles incrustées)
    return { mode: 'karaoke', karaoke: { lyricsOn, noLyrics: !s.lrc && !!data.settings.kLyrics }, lyrics: s.lrc ? { key: 'k-' + s.id, lrc: s.lrc, offset: s.offset || 0 } : null };
  }
  function playKaraoke(i) {
    const list = data.karaoke, s = list[i]; if (!s) return;
    if (isPending(s)) { alert('Pas encore de vidéo pour « ' + songLine(s) + ' ». Touchez 🔎 pour chercher l\'audio officiel sur YouTube, puis ✎ pour coller le lien.'); return; }
    if (data.cur.karaoke != null && list[data.cur.karaoke] && data.cur.karaoke !== i) list[data.cur.karaoke].done = true;
    data.cur.karaoke = i; lancee.karaoke = s; s.done = false; if (s.suggestedBy) s.joue = true; compter('karaoke', s); save();
    countPlayed('karaoke', s);
    closeKVote(true); KV = null; kPass = TCLP.uid(); kChoix = null;   // nouveau passage : la notation est lancée par l'animateur (P26)
    setScene(karaokeScene(s));
    send({ t: 'load', video: withJingle('karaoke', videoOf(s, true, 0)) });
    const nxt = list.slice(i + 1).find(x => !x.done && !isPending(x));
    const sp = data.players[s.tous ? '' : chanteursDe(s)[0]];
    flashBanner(s.singer ? '🎤 ' + s.singer : songLine(s), s.singer ? songLine(s) : (nxt ? 'Ensuite : ' + songLine(nxt) : ''), 7000, sp ? sp.avatar : null, sp ? sp.id : null);
    $('now-label').innerHTML = 'Karaoké : <b>' + esc(songLine(s)) + '</b>';
    alertMsg('');
    render();
  }
  // Chanson que « Suivant » lancerait (-1 : aucune) : sert aussi au préchargement (suivante)
  function indexKaraoke() {
    const list = data.karaoke, c = data.cur.karaoke;
    const ok = x => !x.done && !isPending(x) && inSession('karaoke', x);
    const i = list.findIndex((x, j) => j > (c ?? -1) && ok(x));
    return i >= 0 ? i : list.findIndex((x, j) => j !== c && ok(x));
  }
  $('k-next').onclick = () => {
    const list = data.karaoke, c = data.cur.karaoke;
    const i = indexKaraoke();
    if (i < 0 && sessions().karaoke && sessions().karaoke.active) { if (c != null && list[c]) { list[c].done = true; save(); } endSession('karaoke'); return; }
    if (i < 0) { if (c != null && list[c]) { list[c].done = true; save(); } if (list.some(x => !x.done)) alert('Il ne reste que des propositions sans vidéo : cherchez-les avec 🔎.'); else finDeListe('karaoke', 'Plus de chanson dans la file 🎉'); render(); return; }
    if (autoPause('karaoke')) return;
    playKaraoke(i);
  };
  // Paroles (TCLP) : chanson suivante de la liste (ou de la session en cours)
  const indexLyrics = () => data.lyrics.findIndex((x, j) => j > (data.cur.lyrics ?? -1) && inSession('lyrics', x) && (x.lrc || '').trim() && !(x.suggestedBy && isPending(x)));
  function nextLyrics() {
    const n = indexLyrics();
    if (n < 0) {
      if (sessions().lyrics && sessions().lyrics.active) { if (confirm('Dernière chanson de la session. Terminer et afficher le récapitulatif ?')) endSession('lyrics'); return; }
      finDeListe('lyrics', 'Plus de chanson dans la liste des paroles 🎉'); return;
    }
    if (autoPause('lyrics')) return;
    selectLyrics(n, true);
  }
  // Bouton commun de la barre de lecture : « chanson suivante » du jeu de l'onglet affiché
  $('btn-next').onclick = () => { if (tab === 'karaoke') $('k-next').click(); else if (tab === 'blind') $('b-next').click(); else if (tab === 'lyrics') nextLyrics(); };
  function renderKOffset() {
    const s = cours('karaoke');
    $('k-offset').textContent = s ? ((s.offset || 0) > 0 ? '+' : '') + String(s.offset || 0).replace('.', ',') + ' s' : '—';
    $('k-offset-note').textContent = !s ? 'Lancez une chanson pour régler le décalage de ses paroles.' : s.lrc ? 'Réglage gardé pour « ' + songLine(s) + ' » seulement.' : 'Cette chanson n\'a pas de paroles .lrc : le réglage ne changera rien.';
  }
  document.querySelectorAll('[data-koff]').forEach(b => b.onclick = () => {
    const s = cours('karaoke'); if (!s) { alert('Lancez d\'abord une chanson.'); return; }
    const d = Number(b.dataset.koff);                    // 0 = remise à zéro
    const ancien = s.offset || 0; s.offset = d === 0 ? 0 : Math.round((ancien + d) * 100) / 100; decalageRegle(s, 'karaoke', ancien); save();
    if (scene.mode === 'karaoke') { Object.assign(scene, karaokeScene(s)); sendScene(); }
    renderKOffset();
  });
  $('cue-good').onclick = () => { cue('good'); sfxBusy = Date.now() + 2500; }; $('cue-bad').onclick = () => { cue('bad'); sfxBusy = Date.now() + 1000; };
  /* ---------- Sons d'ambiance (P6) ----------
     Animateur : 7 effets, joués par la TV (WebAudio). Joueurs : 4 réactions, filtrées ici : interrupteur, un effet toutes les 10 s
     par joueur, jamais pendant qu'un autre son joue (pas de cascade), coupées pendant un extrait de blind test. */
  const SFX_DUR = { applause: 2.6, rires: 3, huees: 3, tambour: 3, suspense: 3, fanfare: 3, ohnon: 2.3, bisou: 1.2, trombone: 2.7, buzzer: 1 };   // durées de sons/*.mp3 (3 s au plus)
  const REACTS = { bravo: { kind: 'applause', emo: '👏' }, moque: { kind: 'trombone', emo: '😜' }, rire: { kind: 'rires', emo: '😂' }, coeur: { kind: 'bisou', emo: '😘' } };
  let sfxBusy = 0; const reactAt = {};
  function playSfx(kind, extra) { send(Object.assign({ t: 'sfx', kind }, extra || {})); sfxBusy = Date.now() + (SFX_DUR[kind] || 2) * 1000; }
  document.querySelectorAll('[data-sfx]').forEach(b => b.onclick = () => { if (!needTv()) playSfx(b.dataset.sfx); });
  $('sfx-jingle').onclick = () => {                     // jingle + animation à la demande, sans retarder la chanson
    if (needTv()) return;
    const c = sessions()[tab];
    if (c && c.active && JINGLE_LABEL[tab]) return announce(tab, c.name, data[tab].filter(s => inSession(tab, s)).length);
    send({ t: 'sfx', kind: 'jingle', jingle: { title: JINGLE_LABEL[tab] || 'C\'est parti !' } });
    sfxBusy = Date.now() + JINGLE_MS;
  };
  const blindListening = () => scene.mode === 'blind' && scene.blind && !scene.blind.revealed;
  function reactRule() {
    if (data.settings.playerSfx === false) return { ok: false, reason: 'Les sons des joueurs sont coupés par l\'animateur.' };
    if (blindListening()) return { ok: false, reason: 'Chut ! Pas de son pendant un extrait de blind test.' };
    return { ok: true };
  }
  function onReact(pid, m) {
    const r = REACTS[m.k], p = data.players[pid]; if (!r || !p) return;
    const nak = (reason, wizz) => toPlayer(pid, { t: 'ackReact', ok: false, reason: wizz ? 'N\'abusez pas des Wizz ! ' + reason : reason, wizz: !!wizz });   // wizz : refus anti-abus (P24)
    const rule = reactRule(); if (!rule.ok) return nak(rule.reason);
    const wait = Math.ceil(((reactAt[pid] || 0) + 10000 - Date.now()) / 1000);
    if (wait > 0) return nak('Encore ' + wait + ' s avant ta prochaine réaction.', true);
    if (Date.now() < sfxBusy) return nak('Un autre son est en cours, réessaie juste après.', true);
    reactAt[pid] = Date.now(); playSfx(r.kind, { pid, emo: r.emo });
    toPlayer(pid, { t: 'ackReact', ok: true, k: m.k });
  }
  function renderSfxSwitch() { $('sfx-players').textContent = '📱 Sons des joueurs : ' + (data.settings.playerSfx === false ? 'non' : 'oui'); $('sfx-players').classList.toggle('ko', data.settings.playerSfx === false); }
  $('sfx-players').onclick = () => { data.settings.playerSfx = data.settings.playerSfx === false; save(); renderSfxSwitch(); schedulePush(); };
  renderSfxSwitch();
  $('k-note-go').onclick = () => { if (needTv()) return; openKVote(); };
  $('k-note-end').onclick = () => closeKVote(false);
  $('k-note-annuler').onclick = cancelKVote;
  $('k-chanteur').onchange = e => { const s = cours('karaoke'); if (e.target.value !== '+') kChoix = s ? { song: s.id, pids: e.target.value ? [e.target.value] : [] } : null; renderKNote(); };
  $('k-plusieurs').onclick = () => { kPlusieurs = !kPlusieurs; renderKNote(); };
  $('k-note-sec').value = kvSec();
  $('k-note-sec').onchange = e => { data.settings.kvSec = Number(e.target.value) || 30; e.target.value = data.settings.kvSec = kvSec(); save(); };
  $('k-suggest').onclick = () => { data.settings.suggestOpen = data.settings.suggestOpen === false; save(); render(); };
  $('k-lyrics').onclick = () => {
    data.settings.kLyrics = !data.settings.kLyrics; save();
    const s = cours('karaoke');
    if (scene.mode === 'karaoke' && s) { Object.assign(scene, karaokeScene(s)); sendScene(); }
    render();
  };

  /* ---------- Buzzer du blind test (P17, revu en P21) ----------
     Facultatif (data.settings.buzzer, désactivé par défaut). Le joueur touche 🔔 sur sa page ({t:'buzz', key}) ; c'est CE téléphone
     (l'animateur) qui décide de l'ordre, à l'heure de réception : le premier buzz gagne la main (musique en pause), les autres attendent.
     B.bz = {cur, ms, until, j, found, last, cool, tries, saw} :
       cur = joueur qui a la main, until = fin de son temps pour répondre (heure de ce téléphone, 0 = l'animateur juge déjà),
       j = jugements du tour en cours {t, a} (true / false), found = {t: pid, a: pid} qui a trouvé le titre, l'artiste,
       last = verdict du tour fini {id, v:'ok'|'part'|'ko'|'temps', t, a}, affiché 1,5 s avant la reprise (puis l'avatar disparaît),
       cool = {pid: heure} anti-spam après un tour, tries = {pid: nombre de buzz}, saw = l'animateur joueur a vu la réponse pour juger.
     Titre et artiste se jugent séparément (points du barème pour chaque élément, bonus de rapidité au 1er qui trouve quelque chose) ;
     ce qui reste peut être pris par un buzz suivant ; révélation quand tout est trouvé. Un joueur peut rebuzzer (après 3 s), et s'il
     buzze en même temps qu'un joueur qui n'a pas encore eu la main sur ce titre, la priorité va à l'autre (fenêtre de 0,6 s).
     Tout est dans B, donc gardé dans tclp-session-v1 (rechargement, reconnexion). */
  const buzzOn = () => !!data.settings.buzzer;
  const BZ_COOL = 3000, BZ_HOLD = 600, BZ_VERDICT = 1500;
  const buzzSec = () => Math.max(3, Math.min(60, Number(data.settings.buzzSec) || 8));
  const bzNew = () => ({ cur: null, ms: 0, until: 0, j: {}, found: { t: null, a: null }, last: null, cool: {}, tries: {}, saw: false });
  function bzOf() {
    if (!B) return null;
    const z = B.bz || (B.bz = bzNew());
    if (!z.found) {                               // manche enregistrée avant P21 ({ok, locked, ko})
      z.found = { t: z.ok || null, a: z.ok && songHasArtist() ? z.ok : null };
      z.j = {}; z.cool = {}; z.tries = {}; z.last = null; z.until = 0; z.saw = false; delete z.ok; delete z.locked; delete z.ko;
    }
    return z;
  }
  const bzKeys = () => ['t', songHasArtist() && 'a'].filter(Boolean);
  const bzReste = z => bzKeys().filter(k => !z.found[k]);
  // pid de l'animateur quand il joue : HOST (réponses sur la télécommande) ou son onglet joueur (même navigateur)
  function hostPid() {
    if (!hostOn()) return null;
    if (!hostOnglet()) return HOST;
    try { return (JSON.parse(localStorage.getItem('tclp-player') || 'null') || {}).id || null; } catch (e) { return null; }
  }
  let bzTimer = null, bzSuite = null, bzCoolT = null, bzHold = null;
  function bzClear() { clearTimeout(bzTimer); clearTimeout(bzSuite); clearTimeout(bzCoolT); if (bzHold) clearTimeout(bzHold.timer); bzTimer = bzSuite = bzCoolT = bzHold = null; }
  function buzzVue() {
    if (!buzzOn() || !B) return null;
    const z = bzOf(), now = Date.now();
    const cool = Object.keys(z.cool).filter(id => z.cool[id] > now);
    const nob = z.saw && hostPid() ? [hostPid()] : [];
    return { cur: z.cur, left: z.cur && z.until ? Math.max(0, z.until - now) : null, sec: buzzSec(), ft: z.found.t, fa: z.found.a, art: songHasArtist(),
      last: z.last, cool, nob };
  }
  function onBuzz(pid, m) {
    const nak = reason => toPlayer(pid, { t: 'ackBuzz', ok: false, key: m.key, reason });
    if (!buzzOn()) return nak('Le buzzer n\'est pas activé.');
    if (!B || !B.open || scene.mode !== 'blind' || m.key !== B.key || (scene.blind && scene.blind.revealed)) return nak('Trop tard : la réponse est révélée.');
    if (pid === ownerOf('blind')) return nak('C\'est ta chanson : tu ne peux pas buzzer.');
    const z = bzOf(), nom = id => (data.players[id] || {}).pseudo || 'Quelqu\'un';
    if (z.cur === pid) return toPlayer(pid, { t: 'ackBuzz', ok: true, key: B.key });       // même buzz renvoyé (reconnexion)
    if (z.saw && pid === hostPid()) return nak('Vous avez vu la réponse pour juger : pas de buzz pour vous sur ce titre.');
    if (!bzReste(z).length) return nak('Tout est trouvé : attends la révélation.');
    if (z.cur) return nak(nom(z.cur) + ' a buzzé avant toi.');
    if (z.last) return nak('Attends que la musique reprenne.');
    const wait = Math.ceil(((z.cool[pid] || 0) - Date.now()) / 1000);
    if (wait > 0) return nak('Attends encore ' + wait + ' s avant de rebuzzer.');
    const tries = z.tries[pid] || 0;
    if (bzHold) {                                   // un buzz attend (joueur qui a déjà eu la main) : priorité à qui ne l'a pas encore eue
      if (bzHold.pid === pid) return;
      if (tries < bzHold.tries) { const h = bzHold; clearTimeout(h.timer); bzHold = null; takeBuzz(pid); toPlayer(h.pid, { t: 'ackBuzz', ok: false, key: B.key, reason: nom(pid) + ' a buzzé en même temps : priorité à qui n\'a pas encore eu la main.' }); return; }
      return nak(nom(bzHold.pid) + ' a buzzé avant toi.');
    }
    if (tries > 0) {                                // a déjà eu la main sur ce titre : on attend un court instant les autres
      const key = B.key;
      bzHold = { pid, tries, timer: setTimeout(() => { bzHold = null; const y = bzOf(); if (B && B.key === key && B.open && y && !y.cur && !y.last && scene.mode === 'blind' && buzzOn()) takeBuzz(pid); else nak('Trop tard.'); }, BZ_HOLD) };
      return;
    }
    takeBuzz(pid);
  }
  function takeBuzz(pid) {
    const z = bzOf(), now = Date.now();
    z.cur = pid; z.ms = now - (B.t0 || now); z.until = now + buzzSec() * 1000; z.j = {}; z.last = null; z.tries[pid] = (z.tries[pid] || 0) + 1;
    send({ t: 'pause' });
    playSfx('buzzer');
    toPlayer(pid, { t: 'ackBuzz', ok: true, key: B.key });
    navigator.vibrate && navigator.vibrate([80, 40, 80]);
    notice('🔔 ' + ((data.players[pid] || {}).pseudo || '?') + ' a buzzé : jugez sa réponse.');
    bzArme();
    renderBuzz(); sendScene(); render();
    if (tab === 'blind') window.scrollTo(0, 0);              // les boutons de jugement sont en haut de l'onglet
  }
  // minuteries après un rechargement (et à chaque prise de main) : temps du joueur, verdict affiché puis reprise
  function bzArme() {
    clearTimeout(bzTimer); clearTimeout(bzSuite);
    const z = B && B.open && buzzOn() ? bzOf() : null; if (!z) return;
    if (z.cur && z.until) bzTimer = setTimeout(() => { if (scene.mode === 'blind') finTour('temps'); }, Math.max(0, z.until - Date.now()));
    if (z.last) bzSuite = setTimeout(bzReprise, z.last.at ? Math.max(0, z.last.at + BZ_VERDICT - Date.now()) : 0);
  }
  function buzzJuge(k, ok) {
    const z = bzOf(); if (!z || !z.cur || !B || z.found[k]) return;
    z.j[k] = !!ok;
    if (z.until) { z.until = 0; clearTimeout(bzTimer); }        // l'animateur juge : le joueur a répondu, son temps s'arrête
    if (bzReste(z).every(x => z.j[x] != null)) finTour('juge');
    else { renderBuzz(); sendScene(); render(); }
  }
  function finTour(raison) {
    const z = bzOf(); if (!z || !z.cur || !B) return;
    const pid = z.cur, reste = bzReste(z), trouve = reste.filter(k => z.j[k] === true);
    clearTimeout(bzTimer); z.cur = null; z.until = 0;
    trouve.forEach(k => { z.found[k] = pid; });
    const g = B.grade[pid] || { t: false, a: false }, avant = g.t || g.a;
    B.grade[pid] = { t: g.t || trouve.includes('t'), a: g.a || trouve.includes('a') };
    if (!avant) B.answers[pid] = { title: '🔔 buzzer', artist: '', ms: z.ms, buzz: true };   // rang = moment du buzz qui a trouvé
    const fx = (B.fix || (B.fix = {}))[pid]; if (fx) trouve.forEach(k => { delete fx[k]; });      // les autres corrections restent
    const v = trouve.length && trouve.length === reste.length ? 'ok' : trouve.length ? 'part' : raison === 'temps' ? 'temps' : 'ko';
    z.last = { id: pid, v, t: trouve.includes('t'), a: trouve.includes('a'), at: Date.now() };
    z.cool[pid] = Date.now() + BZ_VERDICT + BZ_COOL;
    cue(trouve.length ? 'good' : 'bad');
    if (raison === 'temps') notice('⏱ ' + ((data.players[pid] || {}).pseudo || '?') + ' : temps écoulé.');
    applyBlind(); bzArme(); renderBlindPanel(); renderBuzz(); sendScene(); render();
  }
  // la musique repart à la main (⏯, ▶ Extrait, ↺, +10 s) ou le buzzer est coupé pendant un tour : le tour est abandonné, sans verdict
  function bzAbandon() {
    const z = B && B.bz; if (!z || (!z.cur && !z.last)) return false;
    if (z.last && !bzReste(bzOf()).length) return false;          // tout est trouvé : la révélation arrive
    z.cur = null; z.until = 0; z.j = {}; z.last = null; bzClear();
    renderBuzz(); sendScene(); render(); return true;
  }
  function bzReprise() {                       // après le verdict : révélation si tout est trouvé, sinon la musique reprend
    const z = B && bzOf(); if (!z || !z.last || !B.open || scene.mode !== 'blind') return;
    z.last = null;
    if (!bzReste(z).length) { revealBlind(true); return; }
    send({ t: 'play' });
    clearTimeout(bzCoolT); bzCoolT = setTimeout(() => { if (B && B.open) { sendScene(); renderBuzz(); } }, BZ_COOL + 100);   // fin de l'anti-spam
    renderBuzz(); sendScene(); render();
  }
  function renderBuzz() {
    const box = $('b-buzz'); if (!box) return;
    $('b-buzzer').checked = buzzOn();
    $('b-buzz-cfg').classList.toggle('hidden', !buzzOn());
    const z = buzzOn() && B && scene.mode === 'blind' ? bzOf() : null, nom = id => esc((data.players[id] || {}).pseudo || '?');
    const av = id => { const p = data.players[id]; return p ? `<img class="av" src="${pSrc(p)}" alt="">` : ''; };
    const s = cours('blind'), LIB = { t: '🎵 Titre', a: '🎤 Artiste' };
    const etat = () => z ? '<p class="muted">' + bzKeys().map(k => LIB[k] + ' : ' + (z.found[k] ? '✔ ' + nom(z.found[k]) : 'à trouver')).join(' · ') + '</p>' : '';
    let h = '';
    if (z && z.cur) {
      const voir = s && hostHides(s) && !z.saw
        ? '<button class="btn" id="bz-voir">👁 Voir la réponse pour juger</button><p class="muted">Vous jouez aussi : après l\'avoir vue, vous ne pourrez plus buzzer sur ce titre.</p>'
        : s ? `<p>Réponse : <b>${esc(songLine(s))}</b></p>` : '';
      const lignes = bzReste(z).map(k => `<div class="bz-k"><span>${LIB[k]}</span>${z.j[k] != null ? `<b class="${z.j[k] ? 'ok' : 'ko'}">${z.j[k] ? '✓ juste' : '✗ faux'}</b>` : `<button class="btn ok" data-bzj="${k}" data-v="1">✓ Juste</button><button class="btn ko" data-bzj="${k}" data-v="0">✗ Faux</button>`}</div>`).join('');
      h = `<div class="bz-now">${av(z.cur)}<b>🔔 ${nom(z.cur)} a buzzé !</b> <span class="bz-left" id="bz-left"></span></div>${voir}${lignes}`;
    } else if (z && z.last) {
      const L = z.last, quoi = [L.t && 'titre', L.a && 'artiste'].filter(Boolean).join(' et ');
      h = `<p>${av(L.id)} <b>${nom(L.id)}</b> : ${L.v === 'temps' ? '⏱ temps écoulé' : quoi ? '✔ ' + quoi + ' trouvé' + (L.t && L.a ? 's' : '') : '✘ faux'}. ${bzReste(z).length ? 'La musique reprend…' : 'Tout est trouvé : révélation…'}</p>`;
    } else if (z && !bzReste(z).length) h = '<p>✔ Tout est trouvé. Révélez la réponse quand vous voulez.</p>';
    else if (z) h = '<p class="muted">En attente d\'un buzz… Un joueur peut rebuzzer quelques secondes après son tour.</p>';
    else if (buzzOn()) h = '<p class="muted">Les joueurs buzzent depuis leur téléphone : le premier met la musique en pause et a ' + buzzSec() + ' s pour répondre à voix haute. Vous jugez le titre et l\'artiste séparément.</p>';
    $('b-buzz-aide').classList.toggle('hidden', !buzzOn() || hostOn());
    $('b-juge').classList.toggle('hidden', !h);            // tout en haut : juger sans faire défiler l'écran
    $('b-buzz-etat').innerHTML = h ? h + etat() : '';
    $('b-buzz-etat').querySelectorAll('[data-bzj]').forEach(b => b.onclick = () => buzzJuge(b.dataset.bzj, b.dataset.v === '1'));
    const voir = $('bz-voir'); if (voir) voir.onclick = () => { const y = bzOf(); if (y) { y.saw = true; y.until = 0; clearTimeout(bzTimer); saveSession(); renderBuzz(); sendScene(); } };
    bzLeft(); renderHost();
  }
  function bzLeft() {
    const el = $('bz-left'), z = B && B.bz; if (!el || !z || !z.cur) return;
    el.textContent = z.until ? '⏱ ' + Math.max(0, Math.ceil((z.until - Date.now()) / 1000)) + ' s' : '⏸ jugement';
  }
  setInterval(bzLeft, 250);
  $('b-buzzer').onchange = e => { if (!e.target.checked && bzAbandon()) send({ t: 'play' }); data.settings.buzzer = e.target.checked; save(); renderBuzz(); renderBlindPanel(); sendScene(); render(); };
  $('b-buzzsec').value = buzzSec();
  $('b-buzzsec').onchange = e => { data.settings.buzzSec = Math.max(3, Math.min(60, Number(e.target.value) || 8)); e.target.value = data.settings.buzzSec; save(); renderBuzz(); };

  /* ---------- Animateur joueur (blind test, demande de LiLoo, 28/12/2026) ----------
     data.settings.hostPlays : l'animateur joue aussi, sous le pseudo data.settings.hostPseudo (joueur HOST dans data.players, toujours
     « en ligne » tant que le mode est actif, absent de la liste des joueurs de la TV). Sur cette télécommande, titres (liste, « Réponse : »)
     et réponses des autres sont cachés jusqu'à la révélation ; il répond dans la carte 🙋 comme un joueur (même chemin que {t:'answer'} :
     points, rang, bulles sur la TV). Après la révélation, l'extrait suivant part seul data.settings.autoNext secondes plus tard (0 = non).
     Pas de quiz ni de candidat TCLP pour HOST (il n'a pas de téléphone de joueur). */
  const HOST = 'animateur';
  const hostOn = () => !!data.settings.hostPlays;
  const hostOnglet = () => data.settings.hostTab === 'onglet';      // l'animateur répond dans son onglet joueur
  const hostHides = s => hostOn() && s && !s.done;
  let hostAck = '', autoNextT = null, autoNextAt = 0;
  function syncHostPlayer() {
    const p = data.players[HOST];
    if (!hostOn() || hostOnglet()) { if (p) p.online = false; return; }     // onglet joueur : c'est un joueur ordinaire
    const q = p || (data.players[HOST] = { id: HOST, score: 0, k20: true, k100: true });
    q.pseudo = (data.settings.hostPseudo || 'Animateur').slice(0, 20); q.avatar = data.settings.hostAvatar || 'boule-disco'; q.online = true; q.host = true;
  }
  function onHostMsg(m) {
    if (m.t === 'ackBuzz') { if (!m.ok) notice('⚠ ' + (m.reason || 'Buzz refusé.')); renderHost(); return; }
    if (m.t === 'ackKvote') { if (!m.ok) notice('⚠ ' + m.reason); return; }
    if (m.t === 'ackAnswer') hostAck = m.ok ? (m.good ? '✔ ' + [m.vt && 'titre', m.va && 'artiste'].filter(Boolean).join(' et ') + ' trouvé' + (m.vt && m.va ? 's' : '') + ' !' : '✘ Raté… vous pouvez retenter.') : '⚠ ' + (m.reason || 'Réponse refusée.');
    renderHost();
  }
  function cancelAutoNext() { clearTimeout(autoNextT); autoNextT = null; autoNextAt = 0; }
  function armAutoNext() {
    cancelAutoNext();
    const sec = Number(data.settings.autoNext) || 0;
    if (!hostOn() || sec <= 0 || buzzOn()) { renderHost(); return; }
    autoNextAt = Date.now() + sec * 1000;
    const tick = () => {
      if (!autoNextAt) return;
      if (scene.mode !== 'blind' || !scene.blind || !scene.blind.revealed) { cancelAutoNext(); renderHost(); return; }
      if (Date.now() >= autoNextAt) { autoNextAt = 0; nextBlind(true); render(); return; }
      renderHost(); autoNextT = setTimeout(tick, 500);
    };
    tick();
  }
  function renderHost() {
    if (!$('b-host')) return;
    const on = hostOn();
    $('b-hostplay').checked = on;
    $('b-host-cfg').classList.toggle('hidden', !on);
    $('b-host-moi').classList.toggle('hidden', hostOnglet());
    const ouvert = on && !hostOnglet() && B && B.open && scene.mode === 'blind' && !buzzOn();
    $('b-host-play').classList.toggle('hidden', !ouvert);
    $('b-host-go').disabled = !ouvert;
    let h = '';
    const z = buzzOn() && B && B.open && scene.mode === 'blind' ? bzOf() : null;
    const peutBuzzer = on && !hostOnglet() && z && !z.saw && !z.cur && !z.last && bzReste(z).length && !((z.cool[HOST] || 0) > Date.now());
    $('b-host-buzz').classList.toggle('hidden', !(on && !hostOnglet() && z));
    $('b-host-buzz').disabled = !peutBuzzer;
    $('b-host-buzz').classList.toggle('on', !!(z && z.cur === HOST));
    if (on && buzzOn() && z && z.saw) h = '👁 Vous avez vu la réponse pour juger : pas de buzz pour vous sur ce titre.';
    else if (on && buzzOn() && z && z.cur === HOST) h = '🔔 Vous avez la main : répondez à voix haute, puis touchez « 👁 Voir la réponse pour juger » et jugez-vous honnêtement !';
    else if (on && buzzOn() && hostOnglet()) h = '🔔 Mode buzzer : buzzez dans votre onglet joueur. Pour juger un buzz, « 👁 Voir la réponse » ici vous empêche de buzzer sur ce titre.';
    else if (on && buzzOn() && z) h = '🔔 Mode buzzer : buzzez avec le bouton ci-dessus. Pour juger un buzz, « 👁 Voir la réponse » vous empêche de buzzer sur ce titre.';
    else if (on && buzzOn()) h = '🔔 Mode buzzer : lancez l\'extrait, vous buzzerez ici.';
    else if (ouvert) h = hostAck || 'Tapez votre réponse : elle est corrigée et comptée comme celle des autres joueurs.';
    else if (on && autoNextAt) h = `⏭ Extrait suivant dans ${Math.max(0, Math.ceil((autoNextAt - Date.now()) / 1000))} s · <button class="btn s" id="b-host-stop">⏸ Rester sur ce titre</button>`;
    else if (on && hostOnglet()) h = '🎮 Répondez dans votre onglet joueur.';
    else if (on) h = 'Lancez l\'extrait : vous répondrez ici.';
    $('b-host-etat').innerHTML = h;
    const st = $('b-host-stop'); if (st) st.onclick = () => { cancelAutoNext(); renderHost(); };
  }
  (function initHost() {
    $('b-host-av').innerHTML = TCLP_AVATARS.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    $('b-host-av').value = data.settings.hostAvatar || 'boule-disco';
    $('b-host-pseudo').value = data.settings.hostPseudo || 'Animateur';
    $('b-autonext').value = data.settings.autoNext ?? 10;
    $('b-host-ou').value = hostOnglet() ? 'onglet' : '';
    $('b-host-ou').onchange = e => { data.settings.hostTab = e.target.value; syncHostPlayer(); save(); renderBlindPanel(); sendScene(); render(); };
    $('b-hostplay').onchange = e => {
      data.settings.hostPlays = e.target.checked; if (!e.target.checked) cancelAutoNext();
      syncHostPlayer(); save(); J.log('info', 'animateur joueur : ' + (e.target.checked ? 'oui' : 'non'));
      renderBlindPanel(); sendScene(); render();
    };
    const cfg = () => {
      data.settings.hostPseudo = $('b-host-pseudo').value.trim().slice(0, 20) || 'Animateur';
      data.settings.hostAvatar = $('b-host-av').value; data.settings.autoNext = Math.max(0, Math.min(60, Number($('b-autonext').value) || 0));
      syncHostPlayer(); save(); sendScene(); render();
    };
    $('b-host-pseudo').onchange = cfg; $('b-host-av').onchange = cfg; $('b-autonext').onchange = cfg;
    const go = () => {
      if (!B || !B.open) return;
      const title = $('b-host-t').value.trim(), artist = $('b-host-a').value.trim();
      if (!title && !artist) { $('b-host-t').focus(); return; }
      syncHostPlayer();
      onPlayer(HOST, { t: 'answer', key: B.key, title, artist });
    };
    $('b-host-go').onclick = go;
    $('b-host-buzz').onclick = () => { if (!B || !B.open) return; syncHostPlayer(); onBuzz(HOST, { t: 'buzz', key: B.key }); renderHost(); };
    ['b-host-t', 'b-host-a'].forEach(id => $(id).onkeydown = e => { if (e.key === 'Enter') go(); });
    syncHostPlayer();
  })();

  /* ---------- BLIND TEST ---------- */
  function blindLabel() {
    const s = cours('blind');
    if (s && hostHides(s)) return '🙈 Réponse cachée : vous jouez aussi.';
    return s ? `Réponse : <b>${esc(songLine(s))}</b>` : '';
  }
  const extrait = () => 'Extrait ' + (data.cur.blind != null ? (data.cur.blind + 1) + '/' + data.blind.length : B ? B.n : '');
  function playBlind(i) {
    const s = data.blind[i]; if (!s) return;
    if (!s.yt && !s.media) { alert('Pas encore de vidéo pour « ' + songLine(s) + ' » : touchez 🔎 puis ✎ pour coller le lien YouTube.'); return; }
    data.cur.blind = i; lancee.blind = s; if (s.suggestedBy) s.joue = true; compter('blind', s); save();
    const tirage = binomesAvant('blind', s);
    countPlayed('blind', s);
    const duration = s.duration || data.settings.blindDuration || 20;
    if (B) clearTimeout(B.revealTimer);
    B = { t0: Date.now(), key: TCLP.uid(), n: i + 1, open: true, answers: {}, grade: {}, fix: {}, applied: {}, doneIds: [], bz: bzNew(),
      eq: Object.fromEntries(playersArr().map(p => [p.id, (eqJoue(p.id, 'blind') || {}).id]).filter(x => x[1])), on: playersArr().filter(p => p.online).map(p => p.id) };
    bzClear(); cancelAutoNext(); hostAck = ''; if ($('b-host-t')) $('b-host-t').value = $('b-host-a').value = '';
    setScene({ mode: 'blind', blind: { key: TCLP.uid(), label: 'Titre n°' + (i + 1), revealed: false, start: s.start || 0, duration, limit: blindMax() } });
    renderBlindPanel(); renderBuzz();
    if (tirage) flashBanner('🎲 Nouveaux binômes', binomesTxt(), 10000);
    const vb = withJingle('blind', videoOf(s, true)); if (vb.jingle) B.t0 += JINGLE_MS;
    send({ t: 'load', video: vb });
    $('b-now').innerHTML = '▶ ' + extrait() + '. ' + blindLabel();
    $('now-label').innerHTML = 'Blind test : <b>titre ' + (i + 1) + '</b>';
    alertMsg('');
    render();
  }
  $('b-play').onclick = () => { if (scene.mode === 'blind' && cours('blind')) { bzAbandon(); send({ t: 'play' }); } else playBlind(data.cur.blind ?? 0); };
  $('b-replay').onclick = () => {
    if (scene.mode !== 'blind') return;
    bzAbandon(); scene.blind.key = TCLP.uid(); sendScene();
    send({ t: 'seek', s: scene.blind.start }); send({ t: 'play' });
  };
  $('b-more').onclick = () => { if (scene.mode !== 'blind') return; bzAbandon(); scene.blind.duration += 10; sendScene(); send({ t: 'play' }); };
  function revealBlind(toChorus) {
    if (scene.mode !== 'blind') return;
    const s = cours('blind');
    if (B && B.bz) { bzOf(); B.bz.cur = null; B.bz.until = 0; B.bz.last = null; bzClear(); }   // buzz pas encore jugé : abandonné
    if (B && B.open) { B.open = false; clearTimeout(B.revealTimer); B.revealTimer = null; applyBlind(); Object.values(blindResults()).forEach(r => { if (r.t || r.a) stat(r.id, 'bt'); if (r.rank === 1) stat(r.id, 'b1'); }); }
    scene.blind.revealed = true; scene.banner = { title: s.title || 'Réponse', sub: s.artist || '' }; sendScene(); send({ t: 'play' });
    if (toChorus && s.chorus) send({ t: 'seek', s: s.chorus });             // tout le monde peut chanter le refrain
    s.done = true; save(); renderList('blind'); renderBlindPanel(); renderBuzz();
    $('b-now').innerHTML = '👁 ' + extrait() + ' révélé. ' + blindLabel();
    armAutoNext();
  }
  $('b-reveal').onclick = () => revealBlind(false);
  // « 🙈 Masquer la réponse » : remet la TV en mode caché après « Révéler » (grisé tant que rien n'est révélé)
  $('b-hide').onclick = () => { if (scene.mode !== 'blind' || !scene.blind.revealed) return; scene.blind.revealed = false; scene.banner = null; sendScene(); renderHideBtn(); };
  function renderHideBtn() { const b = $('b-hide'); if (b) b.disabled = !(scene.mode === 'blind' && scene.blind && scene.blind.revealed); }
  const suiteBlind = (x, j, c) => j > c && inSession('blind', x) && !(x.suggestedBy && isPending(x));
  function nextBlind(auto) {
    cancelAutoNext();
    const c = data.cur.blind ?? -1;
    const suite = (x, j) => suiteBlind(x, j, c);
    const n = data.blind.findIndex(suite), avant = (cours('blind') || {}).artist;
    // la suivante est du même artiste (chanson lancée à la main, ajoutée, plusieurs thèmes…) : on range la suite de la session
    if (n >= 0 && avant && TCLP.memeArtiste(avant, data.blind[n].artist)) { espacerBlind(suite, avant); save(); renderList('blind'); }
    if (n < 0) {
      if (auto) { notice('🏁 Dernière chanson jouée : touchez ⏭ Suivant pour terminer.'); return; }
      if (sessions().blind && sessions().blind.active) { if (confirm('Dernière chanson de la session. Terminer et afficher le récapitulatif ?')) endSession('blind'); return; }
      finDeListe('blind', 'Fin du blind test 🏆'); return;
    }
    if (autoPause('blind')) return;
    playBlind(n);
  }
  $('b-next').onclick = () => nextBlind(false);
  $('b-shuffle').onclick = () => {
    const l = data.blind; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    data.cur.blind = null; espacerBlind(() => true, (lancee.blind || {}).artist);
    l.forEach(s => s.done = false); save(); render();
  };
  const blindMax = () => { const v = data.settings.blindMax; return v == null ? 60 : Math.max(0, Math.min(600, Number(v) || 0)); };
  $('d-precharge').checked = data.settings.precharge !== false;
  $('d-precharge').onchange = e => { data.settings.precharge = e.target.checked; save(); };
  $('d-blindmax').value = blindMax();
  $('d-blindmax').onchange = e => { data.settings.blindMax = Math.max(0, Math.min(600, Number(e.target.value) || 0)); e.target.value = data.settings.blindMax; save(); if (scene.mode === 'blind' && scene.blind && !scene.blind.revealed) { scene.blind.limit = blindMax(); sendScene(); } };
  $('b-duration').value = data.settings.blindDuration;
  $('b-duration').onchange = e => { data.settings.blindDuration = Math.max(5, Number(e.target.value) || 20); save(); };

  /* ---------- TU CONNAIS LES PAROLES ? ---------- */
  let L = null;          // état de la manche en cours
  let parsed = null;
  let verdictTimer = null;
  /* ---------- Niveaux « Tu connais les paroles ? » (communs à toute la partie) ----------
     data.lv = {i: niveau 0..3, played: [chansons jouées à ce niveau]} ; on monte après settings.perLevel chansons. */
  // P11 : le niveau dit combien de mots sont cachés, toujours à la fin de la ligne choisie (cache = nombre de mots, null = ligne entière ;
  // lignes = 2 : la ligne choisie et la suivante). Une ligne trop courte est cachée entière (TCLP.cut).
  const LEVELS = [
    { nom: 'Facile', cache: 1, lignes: 1, pts: 2, mots: 'le dernier mot', quiz: true, hint: false },
    { nom: 'Moyen', cache: 3, lignes: 1, pts: 4, mots: 'les 3 derniers mots', quiz: false, hint: true },
    { nom: 'Difficile', cache: null, lignes: 1, pts: 10, mots: 'la ligne entière', quiz: false, hint: true },
    { nom: 'Maîtrise', cache: null, lignes: 2, pts: 20, mots: '2 lignes entières', quiz: false, hint: false }];
  const cutNow = () => L && parsed && L.hideIndex != null ? TCLP.cut(parsed.lines, L.hideIndex, L.hideWords, L.hideLines) : null;
  const truthNow = () => { const c = cutNow(); return c ? c.truth : ''; };
  const hintMax = () => { const c = cutNow(); return c ? c.n - 1 : 0; };     // un indice ne donne jamais toute la réponse
  const lv = () => data.lv || (data.lv = { i: 0, played: [] });
  const level = () => lmode() === 'mises' ? LEVELS[L && L.mises && L.mises.ordre.length ? L.mises.ordre[L.mises.k] : 0] : data.settings.levels ? LEVELS[lv().i] : null;
  const songId = () => { const s = cours('lyrics'); return s ? s.id || data.cur.lyrics : null; };
  function markPlayed() { const id = songId(); if (lmode() !== 'mises' && level() && id != null && !lv().played.includes(id)) { lv().played.push(id); save(); renderLevels(); } }
  function advanceLevel() {          // appelé quand on choisit une nouvelle chanson
    const v = lv();
    if (lmode() === 'mises' || !data.settings.levels || v.i >= LEVELS.length - 1 || v.played.length < data.settings.perLevel || v.played.includes(songId())) return;
    v.i++; v.played = []; save(); notice('⬆ ' + levelText(LEVELS[v.i]));
  }
  const plur = n => n + (n > 1 ? ' points' : ' point');
  const levelText = l => l.nom + ' · ' + plur(l.pts);
  function renderLevels() {
    const l = level();
    document.querySelectorAll('[data-lv]').forEach(b => b.classList.toggle('ok', l ? Number(b.dataset.lv) === lv().i : b.dataset.lv === '-1'));
    $('lv-info').textContent = l ? `${plur(l.pts)} · ${l.mots} · ${lv().played.length} chanson(s) jouée(s) sur ${data.settings.perLevel}${l.quiz ? ' · quiz possible' : ''}${l.hint ? '' : ' · sans aide'}`
      : 'Sans niveaux : 1 point par réponse, quiz et indice toujours possibles.';
    $('lv-per').value = data.settings.perLevel;
    $('l-hint').disabled = (!!l && !l.hint) || (!!L && (L.hints || 0) >= hintMax());
    $('q-go').disabled = !quizAllowed();
  }
  function setLevel(i) {
    data.settings.levels = i >= 0;
    if (i >= 0) data.lv = { i, played: [] };
    save();
    if (L && cours('lyrics')) { L = null; newRound(false); if (scene.mode === 'lyrics') pushLyrics(); }
    render();
  }
  document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => setLevel(Number(b.dataset.lv)));
  $('lv-per').onchange = e => { data.settings.perLevel = Number(e.target.value) || 2; save(); renderLevels(); };
  // Ligne proposée par défaut (l'animateur peut en toucher une autre) : assez de mots pour garder quelques mots visibles,
  // une suivante non vide en Finale, plutôt au milieu de la chanson. Le niveau ne dépend plus de la longueur de la ligne.
  // de, a : partie de la chanson où chercher (0 à 1) ; min : première ligne permise (mises : après la ligne du niveau précédent)
  function autoPick(lines, l = level(), de = 0.3, a = 0.85, min = 0) {
    const two = !!l && l.lignes === 2, want = l && l.cache ? l.cache + 2 : 3;
    const nw = i => lines[i] ? TCLP.words(lines[i].text).filter(TCLP.norm).length : 0;
    const ok = i => nw(i) >= 2 && (!two || nw(i + 1) >= 2), mid = i => i >= lines.length * de && i <= lines.length * a;
    for (const f of [i => ok(i) && nw(i) >= want && mid(i), i => ok(i) && nw(i) >= want, i => ok(i) && mid(i), ok, i => nw(i) >= 1]) {
      const pool = lines.map((x, i) => i).filter(i => i >= min && f(i));
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    }
    return null;
  }
  function lyricsScene() {
    const s = cours('lyrics');
    return { mode: 'lyrics', lyrics: Object.assign({ lrc: s.lrc }, L, { multi: undefined, propDe: undefined, mises: undefined }), verdict: L.verdict || null };
  }
  function newRound(keepHide) {
    const s = cours('lyrics');
    const keep = L && keepHide, M = keep ? L.mises : data.lmode === 'mises' ? { open: true, bets: {}, ordre: [], plan: [], k: 0, eqs: {} } : null;
    if (!keep) clearTimeout(miseT);
    const lvl = level(), vu = !!(M && keep && L.multi && L.multi.res);      // mises : niveau déjà vérifié, jamais compté deux fois
    L = { key: TCLP.uid(), level: keep ? L.level : M ? '' : lvl ? levelText(lvl) : '', pts: keep ? L.pts : lvl ? lvl.pts : 1,
      hideIndex: keep ? L.hideIndex : lvl && !s.hideManual ? null : (s.hideIndex ?? null),
      hideWords: keep ? L.hideWords : lvl ? lvl.cache : null, hideLines: keep ? L.hideLines : lvl ? lvl.lignes : 1, hints: 0, proposal: '', check: null, revealAll: vu,
      continued: false, started: false, stopped: false, showVideo: L ? L.showVideo : false, manualIndex: 0, offset: s.offset || 0, verdict: null, mises: M, multi: vu ? L.multi : null };
    cancelQuiz(); clearTimeout(chronoT);
    if (L.hideIndex == null || L.hideIndex >= parsed.lines.length) { L.hideIndex = autoPick(parsed.lines); if (!lvl) { s.hideIndex = L.hideIndex; save(); } }
    $('l-prop').value = ''; $('l-stop-alert').classList.add('hidden'); clearTimeout(verdictTimer); candPrev = ''; $('l-heard').classList.add('hidden');
  }
  function selectLyrics(i, announce) {
    const s = data.lyrics[i]; if (!s) return;
    data.cur.lyrics = i; lancee.lyrics = s; save();
    binomesAvant('lyrics', s);
    parsed = TCLP.parseLrc(s.lrc);
    if (!parsed.lines.length) { alert('Cette chanson n\'a pas de paroles. Modifiez-la (✎) pour en ajouter.'); return; }
    countPlayed('lyrics', s); if (s.suggestedBy && !s.joue) { s.joue = true; save(); }
    advanceLevel();
    L = null; newRound(false);
    scene = lyricsScene();
    if (announce && !L.mises) scene.banner = { title: songLine(s), sub: L.level || 'Tu connais les paroles ?' };
    sendScene();
    send({ t: 'load', video: videoOf(s, false) });
    if (announce) { clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { if (scene.mode === 'lyrics') { scene.banner = null; sendScene(); } }, 6000); }
    $('now-label').innerHTML = 'Paroles : <b>' + esc(songLine(s)) + '</b>';
    alertMsg('');
    render();
    if (s.suggestedBy && data.players[s.suggestedBy]) notice('🙈 Chanson proposée par ' + data.players[s.suggestedBy].pseudo + ' : ses points sont réduits de moitié.');
  }
  /* ---------- Minuteur du candidat TCLP (P14) ----------
     L.chrono = {key, rev, dur, fin, reste, done} : fin = heure de fin sur CE téléphone (en marche), reste = secondes (en pause).
     Gardé avec L dans tclp-session-v1 (reprise après rechargement). Les autres appareils ne reçoivent que chronoVue() :
     le temps restant au moment de l'envoi, qu'ils décomptent avec leur propre horloge. À zéro : un son et un message
     sur la TV, rien n'est révélé ni retiré (l'animateur reste juge). Indépendant du quiz à 4 choix. */
  let chronoT = null, chronoTick = null;
  const chronoDuree = () => { const d = Number(data.settings.lChrono ?? 30); return isFinite(d) ? Math.max(0, Math.min(600, d)) : 30; };
  function chronoReste() { const c = L && L.chrono; if (!c) return 0; return c.fin ? Math.max(0, (c.fin - Date.now()) / 1000) : c.reste; }
  function chronoVue() { const c = L && L.chrono; return c ? { key: c.key, rev: c.rev, dur: c.dur, left: Math.round(chronoReste() * 10) / 10, running: !!c.fin, done: !!c.done } : null; }
  function chronoStart() {
    const d = chronoDuree(); if (!L || !d || L.check || L.continued || (L.multi && L.multi.res)) return;
    L.chrono = { key: TCLP.uid(), rev: 1, dur: d, fin: Date.now() + d * 1000, reste: d, done: false };
    J.log('info', 'Minuteur du candidat : ' + d + ' s'); chronoArme(); pushLyrics();
  }
  function chronoStop() { clearTimeout(chronoT); if (L && L.chrono) L.chrono = null; renderChrono(); }
  function chronoArme() { clearTimeout(chronoT); const c = L && L.chrono; renderChrono(); if (!c || !c.fin) return; chronoT = setTimeout(chronoFin, Math.max(0, c.fin - Date.now())); }
  function chronoFin() {
    const c = L && L.chrono; if (!c || !c.fin) return;
    if (Date.now() < c.fin - 50) return chronoArme();
    c.fin = 0; c.reste = 0; c.done = true; c.rev++;
    navigator.vibrate && navigator.vibrate([200, 100, 200]);
    pushLyrics();
  }
  function chronoPause() {                              // pause / relance (après zéro : repart pour toute la durée)
    const c = L && L.chrono; if (!c) return chronoStart();
    if (c.fin) { c.reste = chronoReste(); c.fin = 0; }
    else { if (c.done || c.reste <= 0) { c.reste = c.dur; c.done = false; } c.fin = Date.now() + c.reste * 1000; }
    c.rev++; chronoArme(); pushLyrics();
  }
  function chronoPlus(s) {
    const c = L && L.chrono; if (!c) return;
    if (c.fin) c.fin += s * 1000; else { c.reste = chronoReste() + s; if (c.done) { c.done = false; c.fin = Date.now() + c.reste * 1000; } }
    c.rev++; chronoArme(); pushLyrics();
  }
  function renderChrono() {
    const box = $('l-chrono-box'); if (!box) return;
    const c = L && L.chrono;
    box.classList.toggle('hidden', !c);
    clearInterval(chronoTick); chronoTick = null;
    if (!c) return;
    const maj = () => { const r = Math.ceil(chronoReste()); $('l-chrono').textContent = c.done ? '⏰ Temps écoulé' : (c.fin ? '' : '⏸ ') + r + ' s'; };
    maj(); if (c.fin) chronoTick = setInterval(maj, 250);
    $('l-chrono-pause').textContent = c.fin ? '⏸ Pause' : '▶ Relancer';
  }
  $('l-chrono-pause').onclick = () => { if (needSong()) chronoPause(); };
  $('l-chrono-plus').onclick = () => { if (needSong()) chronoPlus(15); };
  $('d-chrono').value = chronoDuree();
  $('d-chrono').onchange = e => { data.settings.lChrono = Math.max(0, Math.min(600, Math.round(Number(e.target.value) || 0))); e.target.value = data.settings.lChrono; save(); };

  function clearVerdict() { clearTimeout(verdictTimer); if (L) L.verdict = null; }
  function pushLyrics() { if (!L) return; const b = scene.banner; scene = lyricsScene(); scene.banner = b; sendScene(); renderLyricsPanel(); }
  const needSong = () => { if (!L) { alert('Choisissez d\'abord une chanson (▶ dans la liste).'); return false; } return true; };

  $('l-start').onclick = () => {
    if (!needSong()) return;
    const s = cours('lyrics');
    if (L.mises && L.mises.open) {
      if (scene.mode !== 'lyrics') return selectLyrics(data.cur.lyrics ?? data.lyrics.indexOf(s), true);      // les mises se font devant la TV
      if (!fermerMises()) return;
    }
    compter('lyrics', s); markPlayed(); newRound(true); L.started = true; scene = lyricsScene(); sendScene();
    send({ t: 'load', video: withJingle('lyrics', videoOf(s, true)) });
    renderLyricsPanel();
  };
  $('l-back').onclick = () => send({ t: 'rel', d: -15 });
  $('l-showvid').onclick = () => { if (!needSong()) return; L.showVideo = !L.showVideo; pushLyrics(); };
  /* ---------- Candidat TCLP (P4) ----------
     L'animateur choisit le candidat (data.lcand). Le téléphone du candidat envoie le texte dicté ou écrit ({t:'lwords', key, text}),
     toujours en entier : on l'affiche dans « Proposition du candidat », où l'animateur corrige ou efface avant « Afficher »
     (ou tout de suite avec « Envoi direct »). Si la ligne est juste, les points du niveau vont au candidat (annulable). */
  let candPrev = '', directT = null;
  // Correction mot à mot : petites fautes admises, jamais un autre mot qui existe (dictionnaires de js/dico.js)
  const verifierMots = prop => TCLP.compare(prop, truthNow(), { lang: langDe(cours('lyrics')), dico: TCLP.dico.mots });
  TCLP.dico.charger();
  const lcandSize = () => { const c = cutNow(); return c ? { mots: c.n, lignes: c.lines, part: !!c.pre } : {}; };   // taille de la réponse, jamais son texte
  const candKey = () => ((cours('lyrics') || {}).id || '') + ':' + (L ? L.hideIndex : '');   // stable pour une chanson et une ligne (pas changé par ▶ / Rejouer)
  function onCandWords(pid, m) {
    const nack = reason => { toPlayer(pid, { t: 'lack', key: m.key, ok: false, reason }); J.log('info', 'Réponse du candidat refusée : ' + reason); };
    if (!L || !candIds().includes(pid)) return nack('Tu n\'es pas (ou plus) le candidat de cette chanson.');
    if (m.key !== candKey()) return nack('La chanson ou la ligne a changé : regarde la télé.');
    if (L.check || L.revealAll || L.continued) return nack('Trop tard : l\'animateur a déjà vérifié.');
    if (chacun()) {                                        // chacun pour soi : gardée, corrigée seulement à « Vérifier »
      const txt = clip(m.text, 200); if (!txt) return nack('Réponse vide.');
      const r = (L.multi || (L.multi = { rep: {}, res: null })).rep, deja = !!r[pid];
      r[pid] = { t: txt, alts: Array.isArray(m.alts) ? m.alts.slice(0, 4).map(x => clip(x, 200)) : [] };
      toPlayer(pid, { t: 'lack', key: m.key, ok: true, text: txt });
      if (!deja && candIds().every(aRepondu)) notice('✔ Tout le monde a répondu : touchez « Vérifier les réponses ».');
      sendScene(); renderMulti(); renderStep(); return;
    }
    // P20 : le candidat envoie lui-même sa réponse, corrigée sur son téléphone : elle remplace la proposition en cours.
    const dit = clip(m.text, 200), f = $('l-prop');
    // Dictée envoyée telle quelle : si une autre écoute de la reconnaissance vocale donne toute la ligne, on la prend (le téléphone n'en sait rien)
    const text = [dit, ...(Array.isArray(m.alts) ? m.alts.slice(0, 4).map(x => clip(x, 200)) : [])].find(x => verifierMots(x).win) || dit;
    f.value = text; candPrev = text;
    const who = (data.players[pid] || {}).pseudo || 'Candidat';
    if (lmode() === 'equipe') { L.propDe = { pid, nom: who, txt: text }; schedulePush(); }
    const h = $('l-heard'); h.textContent = '📝 ' + who + ' a envoyé : « ' + dit + ' »' + (text !== dit ? ' (dictée comprise : « ' + text + ' »)' : ''); h.classList.remove('hidden');
    toPlayer(pid, { t: 'lack', key: m.key, ok: true, text: dit });
    if (data.settings.lDirect) showProp(); else { renderStep(); notice('📝 ' + who + ' a envoyé sa réponse : touchez 📺 Afficher.'); }
  }
  /* ---------- Qui répond au TCLP (29/12/2026, choix de LiLoo : au choix à chaque chanson) ----------
     data.lmode : 'solo' (data.lcand), 'equipe' (data.lteam = [pid…], une seule proposition, chaque membre gagne les points du niveau)
     ou 'tous' (chacun pour soi : tous les joueurs connectés répondent sur leur téléphone, à l'écrit ou à la dictée).
     'tous' : L.multi = {rep: {pid: {t, alts}}, res: null | {pid: {win, pts}}, eqs, gain} ; rien n'est dit de juste ou faux avant « Vérifier ».
     'mises' (demande de LiLoo, 30/12/2026) : avant la chanson, chacun mise sur un niveau de difficulté ({t:'mise', key: id de la chanson, n}).
     L.mises = {open, bets: {pid: niveau 0..3}, ordre: [niveaux misés], plan: [ligne de chaque niveau], k: rang en cours, eqs}. La chanson
     s'arrête une fois par niveau misé, du plus facile au plus difficile ; seuls ceux qui ont misé dessus répondent, comme en 'tous'.
     L.mises vaut jusqu'à la fin de la chanson, même si l'animateur change de mode entre-temps. */
  const lmode = () => L && L.mises ? 'mises' : data.lmode === 'mises' ? (L ? 'tous' : 'mises') : ['equipe', 'tous'].includes(data.lmode) ? data.lmode : 'solo';
  const chacun = () => ['tous', 'mises'].includes(lmode());
  let miseT = null;                                       // départ automatique quand tout le monde a misé
  const miseurs = () => Object.keys((L && L.mises || {}).bets || {}).filter(id => data.players[id]);
  const miseSuivante = () => { const M = L && L.mises; return M && !M.open && M.k + 1 < M.ordre.length ? [M.ordre[M.k + 1]] : null; };
  function misesVue() {                                   // pour la TV (avant la chanson) et les téléphones : jamais la ligne à trouver
    const M = L.mises, s = cours('lyrics') || {}, ids = miseurs();
    return { key: songId(), open: M.open, title: s.title || '', artist: s.artist || '', cur: M.open ? null : M.ordre[M.k], fini: !!L.continued, bets: Object.fromEntries(ids.map(id => [id, M.bets[id]])),
      niv: LEVELS.map(l => ({ nom: l.nom, pts: l.pts, mots: l.mots })), n: ids.length, sur: new Set([...ids, ...joueursTel().map(p => p.id)]).size };
  }
  function onMise(pid, m) {
    const M = L && L.mises, n = m.n;
    if (!M || !M.open || scene.mode !== 'lyrics' || m.key !== songId() || !LEVELS[n]) return;
    M.bets[pid] = n; clearTimeout(miseT);
    if (joueursTel().every(p => M.bets[p.id] != null)) {
      const cle = L.key; notice('🎲 Tout le monde a misé : la chanson démarre.');
      miseT = setTimeout(() => { if (L && L.key === cle && M.open && scene.mode === 'lyrics') $('l-start').onclick(); }, 3000);
    }
    sendScene(); renderMises(); renderStep();
  }
  // Mises closes : une ligne par niveau misé, la première au début de la chanson, les suivantes de plus en plus loin
  function fermerMises() {
    const M = L.mises, ordre = [...new Set(miseurs().map(id => M.bets[id]))].sort(), N = parsed.lines.length, pas = Math.min(0.25, 0.78 / ordre.length), plan = [];
    if (!ordre.length) { alert('Personne n\'a encore misé : chaque joueur choisit son niveau sur son téléphone.'); return false; }
    clearTimeout(miseT); let min = 1;
    ordre.forEach((n, j) => { const i = autoPick(parsed.lines, LEVELS[n], 0.1 + j * pas, 0.1 + (j + 1) * pas - 1 / N, min); plan.push(i); if (i != null) min = i + LEVELS[n].lignes + 1; });
    const garde = ordre.map((n, j) => j).filter(j => plan[j] != null);
    if (!garde.length) { alert('Cette chanson est trop courte pour les mises : choisissez un autre mode ou une autre chanson.'); return false; }
    if (garde.length < ordre.length) notice('⚠ Chanson trop courte pour tous les niveaux misés.');
    Object.assign(M, { open: false, ordre: garde.map(j => ordre[j]), plan: garde.map(j => plan[j]), eqs: eqsDe('lyrics') });
    miseurs().forEach(id => { const t = eqJoue(id, 'lyrics'); if (t) M.eqs[id] = t.id; });
    J.log('info', 'TCLP : mises closes (' + miseurs().length + ' joueurs, ' + M.ordre.length + ' niveaux)');
    miseNiveau(0); return true;
  }
  function miseNiveau(k) {
    const M = L.mises, l = LEVELS[M.ordre[k]]; M.k = k;
    Object.assign(L, { key: TCLP.uid(), level: levelText(l), pts: l.pts, hideIndex: M.plan[k], hideWords: l.cache, hideLines: l.lignes, hints: 0, proposal: '', check: null, revealAll: false,
      continued: false, stopped: false, verdict: null, multi: null, propDe: null });
  }
  function renderMises() {
    const M = L && L.mises, el = $('l-mises'); $('l-panel').dataset.mise = !M ? '' : M.open ? 'open' : 'jeu';
    if (!M) { el.innerHTML = ''; return; }
    const noms = n => miseurs().filter(id => M.bets[id] === n).map(id => esc(data.players[id].pseudo)).join(', ');
    const manque = joueursTel().filter(p => M.bets[p.id] == null).map(p => esc(p.pseudo));
    el.innerHTML = LEVELS.map((l, n) => ({ l, n, q: noms(n), j: M.ordre.indexOf(n) })).filter(x => x.q || M.open).map(x => `<div class="mise ${!M.open && x.j === M.k ? 'cur' : ''}"><b>${!M.open && x.j < M.k ? '✔ ' : ''}${x.l.nom}</b><small>${plur(x.l.pts)}</small><span>${x.q || '—'}</span></div>`).join('')
      + (M.open && manque.length ? `<p class="muted">En attente : ${manque.join(', ')}</p>` : '');
  }
  function candIds() {
    const m = lmode();
    if (m === 'mises') return L && L.mises && !L.mises.open ? miseurs().filter(id => L.mises.bets[id] === L.mises.ordre[L.mises.k]) : [];
    if (m === 'equipe' && equipe(data.lteq)) return membres(data.lteq, 'lyrics');      // équipe des joueurs (data.lteq) : suit leurs changements
    if (m === 'tous') return joueursTel().map(p => p.id);
    return (m === 'equipe' ? data.lteam || [] : [data.lcand]).filter(id => id && data.players[id] && data.players[id].pseudo);
  }
  function multiVue(ids) {                                // pour la TV : les textes seulement après « Vérifier »
    const m = L.multi || { rep: {}, res: null }, rep = Object.keys(m.rep);
    return { sur: new Set([...ids, ...rep]).size, n: rep.length, rep, on: !!(L.stopped || rep.length), res: m.res ? rep.map(id => ({ id, t: m.rep[id].t, win: m.res[id].win, pts: m.res[id].pts })).sort((a, b) => b.win - a.win) : null };
  }
  // Points d'après L.multi.res : à chaque joueur les siens, ou la moyenne de son équipe ; seule la différence avec L.multi.gain est donnée
  function multiPts() {
    const M = L.multi, m = moyennes(Object.fromEntries(Object.entries(M.res).map(([id, v]) => [id, v.win ? v.pts : 0])), M.eqs);
    regler('lyrics', m, M.gain || {}); M.gain = m;
  }
  const aRepondu = id => !!L.multi.rep[id];
  const multiRes = () => { const M = L.multi; return M && M.res && M.gain ? Object.fromEntries(Object.keys(M.gain.j).map(x => [x, { rep: !!M.rep[x], win: !!(M.res[x] || {}).win, brut: (M.res[x] || {}).win ? M.res[x].pts : 0, pts: M.gain.j[x], eq: M.eqs[x] ? 1 : undefined }])) : null; };
  function checkMulti() {
    const m = L.multi;
    if (!m || !Object.keys(m.rep).length) { alert('Aucune réponse reçue pour l\'instant : chacun écrit ou dicte sur son téléphone, puis touche « Envoyer ».'); return; }
    if (m.res) return;
    clearVerdict(); chronoStop(); TCLP.dico.charger(); m.res = {};
    m.eqs = L.mises ? L.mises.eqs : eqsDe('lyrics');
    if (!L.mises) Object.keys(m.rep).forEach(id => { const t = eqJoue(id, 'lyrics'); if (t) m.eqs[id] = t.id; });
    for (const [pid, r] of Object.entries(m.rep)) {
      const bon = [r.t, ...r.alts].find(x => verifierMots(x).win), win = bon != null;
      if (win) r.t = bon;            // une autre écoute de la dictée donnait toute la ligne
      m.res[pid] = { win, pts: win ? ptsFor(pid, L.pts || 1) : 0 };
      if (win) stat(pid, 'lj');
    }
    multiPts();
    L.revealAll = true; L.check = null; L.proposal = ''; save(); pushLyrics(); render();
    const n = Object.values(m.res).filter(r => r.win).length;
    cue(n ? 'good' : 'bad'); notice(n ? '🏆 ' + n + ' bonne' + (n > 1 ? 's' : '') + ' réponse' + (n > 1 ? 's' : '') + ' : points donnés.' : 'Personne n\'a trouvé toute la réponse.');
  }
  function multiCorrige(pid) {                            // l'animateur reste juge : juste ↔ faux, les points suivent
    const r = L && L.multi && L.multi.res && L.multi.res[pid]; if (!r) return;
    const pts = r.win ? 0 : ptsFor(pid, L.pts || 1);
    stat(pid, 'lj', r.win ? -1 : 1); r.win = !r.win; r.pts = pts; multiPts();
    save(); pushLyrics(); render();
  }
  function renderMulti() {
    const el = $('l-tous'), m = (L && L.multi) || { rep: {}, res: null }, ids = [...new Set([...candIds(), ...Object.keys(m.rep)])].filter(id => m.rep[id] || !(L && L.multi && aRepondu(id)));
    if (!chacun()) return;
    const n = Object.keys(m.rep).length;
    el.innerHTML = `<div class="muted">${!ids.length ? 'Aucun joueur connecté.' : m.res ? 'Touchez une réponse pour la compter juste ou fausse.' : n + ' réponse' + (n > 1 ? 's' : '') + ' sur ' + ids.length + '. Elles restent cachées sur la TV jusqu\'à « Vérifier ».'}</div>`
      + ids.map(id => { const p = data.players[id] || { pseudo: '?', avatar: 'patate' }, r = m.rep[id], v = m.res && m.res[id];
        return `<button type="button" class="rep ${v ? (v.win ? 'ok' : 'ko') : ''}" data-rep="${id}" ${v ? '' : 'disabled'}><img class="av s" src="${pSrc(p)}" alt=""><b>${esc(p.pseudo)}${m.res && equipe(m.eqs[id]) ? ' (' + esc(equipe(m.eqs[id]).name) + ')' : ''}</b><span>${r ? '« ' + esc(r.t) + ' »' : '⏳'}</span>${v ? `<i>${v.win ? '✔ +' + fmt(v.pts) : '✘'}</i>` : ''}</button>`; }).join('');
    el.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => multiCorrige(b.dataset.rep));
  }
  // Liste de joueurs à cocher (équipe TCLP, chanteurs du karaoké)
  function cocheJoueurs(el, pl, ids, quand) {
    const h = pl.map(p => `<label class="coche"><input type="checkbox" value="${esc(p.id)}" ${ids.includes(p.id) ? 'checked' : ''}><img class="av s" src="${pSrc(p)}" alt="">${esc(p.pseudo)}</label>`).join('') || '<span class="muted">Aucun joueur connecté.</span>';
    if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
    el.onchange = () => { el.dataset.h = ''; quand([...el.querySelectorAll('input:checked')].map(x => x.value)); };
  }
  document.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => {
    const avant = lmode(), m = b.dataset.lm; if (m === (data.lmode || 'solo') && m === avant) return;
    data.lmode = m; candPrev = ''; if (L) L.propDe = null;
    if (L && (m === 'mises' || avant === 'mises')) {
      if (L.started && !L.continued) notice(m === 'mises' ? '🎲 Mises à partir de la prochaine chanson.' : 'À partir de la prochaine chanson.');
      else if (!L.started && cours('lyrics')) { L = null; newRound(false); if (scene.mode === 'lyrics') pushLyrics(); render(); }
    }
    save(); renderCand(); sendScene(); renderStep();
  });
  function showProp() { if (!L) return; clearVerdict(); L.proposal = $('l-prop').value.trim(); L.check = null; L.verdict = null; pushLyrics(); }
  function awardCand() {
    const ids = chacun() ? [] : candIds();
    if (!L || L.award || !ids.length) return;
    L.award = { l: ids.map(pid => ({ pid, pts: ptsFor(pid, L.pts || 1) })), eq: [...new Set(lmode() === 'equipe' && equipe(data.lteq) ? [data.lteq] : ids.map(id => (eqJoue(id, 'lyrics') || {}).id).filter(Boolean))].map(id => ({ id, pts: L.pts || 1 })) };
    L.award.eq.forEach(x => addEq(x.id, 'lyrics', x.pts));
    L.award.l.forEach(x => { addPts(x.pid, 'lyrics', x.pts); stat(x.pid, 'lj'); }); save(); render();
    const own = L.award.l.find(x => x.pid === ownerOf('lyrics'));
    notice('🏆 +' + fmt(ptsFor(ids.length > 1 ? null : ids[0], L.pts || 1)) + ' pour ' + nomsDe(ids) + (own ? ' (moitié des points' + (ids.length > 1 ? ' pour ' + nomsDe([own.pid]) : '') + ' : c\'est sa chanson)' : ''));
  }
  function renderAward() {
    const el = $('l-award'), a = L && L.award, l = a ? a.l || [a] : [];
    el.classList.toggle('hidden', !a);
    if (!a) return;
    el.innerHTML = '✔ ' + l.map(x => `+${fmt(x.pts)} point${x.pts > 1 ? 's' : ''} donné${x.pts > 1 ? 's' : ''} à <b>${esc(nomsDe([x.pid]))}</b>${x.pid === ownerOf('lyrics') ? ' (moitié des points : c\'est sa chanson)' : ''}`).join(', ') + ` : ligne juste. <button class="btn s" id="l-award-undo">Annuler</button>`;
    $('l-award-undo').onclick = () => { if (!L || !L.award) return; l.forEach(x => { addPts(x.pid, 'lyrics', -x.pts); stat(x.pid, 'lj', -1); }); (L.award.eq || []).forEach(x => addEq(x.id, 'lyrics', -x.pts)); L.award = null; L.awardUndone = true; save(); sendScene(); render(); renderAward(); };
  }
  function renderCand() {
    const eqs = equipes().filter(t => membres(t.id, 'lyrics').some(id => data.players[id].online));      // équipes dont des membres jouent le TCLP en équipe
    const sel = $('l-cand'), pl = playersArr().filter(p => p.pseudo && p.id !== HOST && (p.online && !eqJoue(p.id, 'lyrics') || p.id === data.lcand));
    const html = '<option value="">— Aucun (points avec les boutons verts) —</option>' + pl.map(p => `<option value="${p.id}">${esc(p.pseudo)}${p.online ? '' : ' (hors ligne)'}</option>`).join('') + eqs.map(t => `<option value="eq:${t.id}">👥 ${esc(t.name)} (${esc(nomsDe(membres(t.id, 'lyrics')))})</option>`).join('');
    if (sel.innerHTML !== html) sel.innerHTML = html;
    sel.value = data.lcand || '';
    $('l-direct').checked = !!data.settings.lDirect;
    const m = lmode(); $('l-panel').dataset.lm = m === 'mises' ? 'tous' : m; renderMises();
    document.querySelectorAll('[data-lm-b],[data-lm]').forEach(b => { if (b.tagName === 'BUTTON') { b.classList.toggle('ok', b.dataset.lm === m); b.setAttribute('aria-pressed', b.dataset.lm === m); } });
    $('l-eqs').innerHTML = eqs.map(t => `<button type="button" class="btn s ${data.lteq === t.id ? 'ok' : ''}" data-lteq="${t.id}"><i class="eq-pt" style="--eq:${t.coul}"></i>${esc(t.name)}</button>`).join('');
    if (m === 'equipe') cocheJoueurs($('l-equipe'), playersArr().filter(p => p.pseudo && p.id !== HOST && (p.online || candIds().includes(p.id))), candIds(), ids => { data.lteam = ids; data.lteq = null; save(); renderCand(); sendScene(); renderStep(); });
    $('l-check').textContent = chacun() ? '✔ Vérifier les réponses' : '✔ Vérifier';
    renderMulti();
    const own = ownerOf('lyrics'), op = own && data.players[own], lo = $('l-own');
    lo.classList.toggle('hidden', !op);
    if (op) lo.innerHTML = `🙈 Chanson proposée par <b>${esc(op.pseudo)}</b> : comme candidat ou au quiz, ses points sont réduits de moitié (et pas de bonus du plus rapide).`;
  }
  function choisirEquipe(id) { data.lmode = 'equipe'; data.lteq = id; candPrev = ''; if (L) L.propDe = null; save(); renderCand(); sendScene(); renderStep(); }
  $('l-eqs').onclick = e => { const b = e.target.closest('[data-lteq]'); if (b) choisirEquipe(b.dataset.lteq); };
  $('l-cand').onchange = e => { if (e.target.value.startsWith('eq:')) return choisirEquipe(e.target.value.slice(3)); data.lcand = e.target.value || null; candPrev = ''; save(); schedulePush(); renderStep(); };
  $('l-direct').onchange = e => { data.settings.lDirect = e.target.checked; save(); if (e.target.checked && $('l-prop').value.trim()) showProp(); };
  $('l-prop').addEventListener('input', () => { if (data.settings.lDirect) { clearTimeout(directT); directT = setTimeout(showProp, 400); } });
  $('l-showprop').onclick = () => { if (!needSong()) return; clearVerdict(); L.proposal = $('l-prop').value.trim(); L.check = null; L.verdict = null; pushLyrics(); };
  $('l-check').onclick = () => {
    if (!needSong() || L.hideIndex == null) return;
    if (chacun()) return checkMulti();
    const prop = $('l-prop').value.trim();
    if (!prop) { alert('Tapez d\'abord la proposition du candidat.'); return; }
    chronoStop(); L.proposal = prop; L.verdict = null;
    TCLP.dico.charger();                                  // nouvel essai si le réseau avait échoué
    const cmp = verifierMots(prop); L.check = { id: TCLP.uid(), proposal: prop, words: cmp.words }; pushLyrics();
    clearTimeout(verdictTimer);
    verdictTimer = setTimeout(() => { L.verdict = cmp.win ? 'good' : 'bad'; if (cmp.win) awardCand(); pushLyrics(); cue(L.verdict); }, 700 + cmp.words.length * 900 + 300);
  };
  $('l-hint').onclick = () => { if (!needSong() || (L.hints || 0) >= hintMax()) return; clearVerdict(); L.hints++; L.proposal = ''; L.check = null; pushLyrics(); };
  const multiEnAttente = () => chacun() && !!L.multi && !L.multi.res && Object.keys(L.multi.rep).length > 0;      // réponses reçues, pas encore vérifiées
  $('l-revealall').onclick = () => { if (!needSong()) return; if (multiEnAttente()) return checkMulti(); clearVerdict(); if (Q && Q.open) return closeQuiz(); L.revealAll = true; L.check = null; L.proposal = ''; pushLyrics(); };
  $('l-continue').onclick = () => {
    if (!needSong()) return;
    if (multiEnAttente()) return checkMulti();
    if (miseSuivante()) {                                   // mises : la chanson reprend jusqu'au niveau suivant
      clearVerdict(); chronoStop(); miseNiveau(L.mises.k + 1); L.started = true;
      $('l-stop-alert').classList.add('hidden'); pushLyrics(); render(); send({ t: 'play' }); return;
    }
    clearVerdict(); if (Q && Q.open) closeQuiz(); cancelQuiz();
    chronoStop(); L.continued = true; L.revealAll = true; L.check = null; L.proposal = ''; L.verdict = null;
    $('l-stop-alert').classList.add('hidden'); pushLyrics(); send({ t: 'continue' });
  };
  $('l-reset').onclick = () => {
    if (!needSong()) return;
    newRound(true); L.started = true; pushLyrics();
    const line = parsed.lines[L.hideIndex];
    if (parsed.timed && line) { send({ t: 'seek', s: Math.max(0, line.t + L.offset - 15) }); send({ t: 'play' }); }
  };
  document.querySelectorAll('[data-off]').forEach(b => b.onclick = () => {
    if (!needSong()) return;
    // offset > 0 : les paroles s'affichent plus tard (TV : ligne de t − offset) ; l'arrêt automatique (ligne.t + offset) suit
    const d = Number(b.dataset.off);
    L.offset = d === 0 ? 0 : Math.round((L.offset + d) * 100) / 100;
    const s = cours('lyrics'), ancien = s.offset || 0; s.offset = L.offset; decalageRegle(s, 'lyrics', ancien); save(); pushLyrics();
  });
  $('l-prevline').onclick = () => { if (!needSong()) return; L.manualIndex = Math.max(0, L.manualIndex - 1); pushLyrics(); };
  $('l-nextline').onclick = () => {
    if (!needSong()) return;
    L.started = true; laterStep();
    L.manualIndex = Math.min(parsed.lines.length - 1, L.manualIndex + 1);
    const stop = L.manualIndex === L.hideIndex; if (stop) $('l-stop-alert').classList.remove('hidden');
    pushLyrics();
    if (stop) { const deja = L.stopped; L.started = L.stopped = true; laterStep(); markPlayed(); if (!deja) chronoStart(); }
    if (stop && data.settings.quiz && !Q && quizAllowed()) startQuiz();
  };

  function renderLyricsPanel() {
    renderQuizPanel(); renderLevels();
    const s = cours('lyrics');
    if (!L || !s) { $('l-lines').innerHTML = ''; $('l-truth').textContent = ''; return; }
    $('l-now').innerHTML = '🎵 <b>' + esc(songLine(s)) + '</b>' + (s.yt ? '' : ' <span class="tag">sans vidéo : paroles à l\'horloge</span>');
    $('l-offset').textContent = (L.offset > 0 ? '+' : '') + String(L.offset).replace('.', ',') + ' s';
    renderCand(); renderAward(); renderChrono();
    $('l-manual').classList.toggle('hidden', parsed.timed);
    $('l-showvid').textContent = L.showVideo ? '🎬 Masquer vidéo' : '🎬 Montrer vidéo';
    const c = cutNow();
    $('l-truth').innerHTML = c ? (c.pre ? `<span class="muted">${esc(c.pre)}</span> ` : '') + `<b>${c.parts.map(esc).join(' / ')}</b> <small class="muted">(${c.n} mot${c.n > 1 ? 's' : ''} caché${c.n > 1 ? 's' : ''})</small>` : '(aucune ligne choisie)';
    $('l-hint').textContent = '💡 Indice : 1 mot' + (c && hintMax() > 0 ? ` (${Math.min(L.hints || 0, hintMax())}/${hintMax()})` : '');
    $('l-lines').innerHTML = parsed.lines.map((l, i) =>
      `<div data-line="${i}" class="${c && i >= L.hideIndex && i < L.hideIndex + c.lines ? 'sel' : ''}"><small>${l.t != null ? TCLP.fmt(l.t) : '#' + (i + 1)}</small><span>${esc(l.text) || '♪'}</span></div>`).join('');
    $('l-lines').querySelectorAll('[data-line]').forEach(d => d.onclick = () => {
      const i = Number(d.dataset.line);
      if (L.mises) { if (L.mises.open || (L.multi && L.multi.res)) return; L.mises.plan[L.mises.k] = i; L.hideIndex = i; }
      else { L.hideIndex = i; s.hideIndex = i; s.hideManual = true; save(); }
      cancelQuiz(); chronoStop(); L.key = TCLP.uid(); L.stopped = false; L.hints = 0; L.proposal = ''; L.check = null; L.revealAll = false; L.continued = false; L.verdict = null; L.multi = L.propDe = null;
      pushLyrics();
    });
    highlightLine();
  }
  function highlightLine() {
    if (!L || !parsed) return;
    let idx = -1;
    if (parsed.timed) { const t = tv.time - L.offset; parsed.lines.forEach((l, i) => { if (l.t <= t + 0.05) idx = i; }); }
    else idx = L.manualIndex;
    $('l-lines').querySelectorAll('[data-line]').forEach(d => d.classList.toggle('cur', Number(d.dataset.line) === idx));
  }

  /* ---------- Équipes & scores ---------- */
  function teamButtons(el) {
    const n = el.id === 'l-teams' ? (L && L.pts) || (level() || { pts: 1 }).pts : 1;
    const lyr = el.id === 'l-teams', own = el.id === 'b-teams' ? ownerOf('blind') : null;
    const pl = playersArr().filter(p => p.pseudo && p.online && p.id !== own);          // blind test : pas de bouton pour celui qui a proposé la chanson
    const nOf = pid => lyr ? ptsFor(pid, n) : n;
    if (pl.length) {
      const btns = pl.map(p => `<button class="btn s ok" data-pp="${p.id}"><img class="av s" src="${pSrc(p)}" alt=""> +${fmt(nOf(p.id))} ${esc(p.pseudo)} (${fmt(p.score)})</button>`).join('');
      // blind test avec joueurs connectés : les points sont automatiques, les +1 sont repliés (risque de points en double)
      if (el.id === 'b-teams') { const op = el.querySelector('details') && el.querySelector('details').open; el.innerHTML = `<details class="manual-pts" ${op ? 'open' : ''}><summary class="muted">➕ Points à la main (déjà automatiques avec les téléphones)</summary><div class="row">${btns}</div></details>`; }
      else el.innerHTML = btns;
      el.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => { addPts(b.dataset.pp, gameNow(), gameNow() === 'lyrics' ? ptsFor(b.dataset.pp, n) : n); save(); sendScene(); render(); });
      return;
    }
    el.innerHTML = data.teams.map((t, i) => `<button class="btn s ok" data-pt="${i}">+${n} ${esc(t.name)} (${t.score})</button>`).join('');
    el.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { data.teams[Number(b.dataset.pt)].score += n; save(); sendScene(); render(); });
  }
  function renderPlayers() {
    renderPartie();
    const pl = playersArr().filter(p => p.pseudo).sort((a, b) => b.score - a.score);
    $('players').innerHTML = pl.length ? pl.map(p => `
      <div class="team"><img class="av" src="${pSrc(p)}" alt=""><span style="flex:1;min-width:0"><b>${esc(p.pseudo)}</b> <span class="dot ${p.online ? 'on' : ''}" style="width:8px;height:8px"></span></span>
        <button class="btn s" data-ps="${p.id}" data-v="-1">−</button><span class="sc">${fmt(p.score)}</span><button class="btn s ok" data-ps="${p.id}" data-v="1">+</button><button class="btn s" data-prm="${p.id}">🗑</button></div>`).join('')
      : '<p class="muted">Aucun joueur pour l\'instant. Affichez le QR code sur la TV : les joueurs le scannent avec leur téléphone.</p>';
    $('players').querySelectorAll('[data-ps]').forEach(b => b.onclick = () => { data.players[b.dataset.ps].score += Number(b.dataset.v); save(); sendScene(); render(); });
    $('players').querySelectorAll('[data-prm]').forEach(b => b.onclick = () => {
      const p = data.players[b.dataset.prm];
      if (!confirm('Retirer ' + p.pseudo + ' de la partie (et son score) ?')) return;
      delete data.players[p.id]; send({ t: 'forget', pid: p.id }); save(); sendScene(); render();
    });
  }
  $('p-qr').onclick = () => { if (needTv()) return; send({ t: 'pause' }); setScene({ mode: 'lobby' }); };
  $('p-reset').onclick = () => { if (!confirm('Remettre les scores des joueurs à zéro ?')) return; scoresAZero(); save(); sendScene(); render(); };
  function renderTeams() {
    $('teams').innerHTML = equipes().map((t, i) => `
      <div class="team"><i class="eq-pt" style="--eq:${t.coul}"></i><input value="${esc(t.name)}" data-name="${i}" aria-label="Nom de l'équipe"><button class="btn s" data-sc="${i}" data-v="-1">−</button><span class="sc">${fmt(scoreEq(t))}</span><button class="btn s ok" data-sc="${i}" data-v="1">+</button><button class="btn s" data-rm="${i}" aria-label="Supprimer l'équipe">🗑</button></div>${membres(t.id).length ? `<p class="muted eq-m">${esc(nomsDe(membres(t.id)))}</p>` : ''}`).join('') || '<p class="muted">Aucune équipe.</p>';
    $('teams').querySelectorAll('[data-name]').forEach(inp => inp.onchange = () => { data.teams[Number(inp.dataset.name)].name = inp.value; save(); sendScene(); });
    $('teams').querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { data.teams[Number(b.dataset.sc)].score += Number(b.dataset.v); save(); sendScene(); renderTeams(); });
    $('teams').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const t = data.teams[Number(b.dataset.rm)], l = membres(t.id); if ((t.score || l.length) && !confirm('Supprimer l\'équipe « ' + t.name + ' » et son score ? Les joueurs gardent leurs points.')) return; l.forEach(id => { delete data.players[id].eq; delete data.players[id].em; }); data.teams = data.teams.filter(x => x !== t); save(); sendScene(); render(); });
    $('bin-tirer').classList.toggle('hidden', modeP() !== 'binomes');
    $('t-show').textContent = scene.showScores ? '📺 Masquer les scores' : '📺 Afficher sur la TV';
  }
  $('bin-tirer').onclick = () => { if (!tirerBinomes()) { alert('Il faut au moins 2 joueurs connectés.'); return; } sendScene(); render(); if (scene.mode !== 'blind' || scene.blind.revealed) flashBanner('🎲 Nouveaux binômes', binomesTxt(), 10000); notice('🎲 Binômes : ' + binomesTxt()); };
  $('t-add').onclick = () => { data.teams.push({ name: 'Équipe ' + (data.teams.length + 1), score: 0 }); save(); sendScene(); renderTeams(); };
  $('t-show').onclick = () => { scene.showScores = !scene.showScores; sendScene(); renderTeams(); };
  $('t-reset').onclick = () => { if (!confirm('Remettre tous les scores à zéro ?')) return; data.teams.forEach(t => { t.score = 0; t.sc = {}; }); save(); sendScene(); renderTeams(); };

  /* ---------- Données ---------- */
  $('d-export').onclick = () => {
    const blob = new Blob([JSON.stringify(data, (k, v) => k === 'photo' ? undefined : v, 2)], { type: 'application/json' });   // sans les photos des joueurs (vie privée)
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'soiree-tclp.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('d-import').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || !Array.isArray(d.karaoke) || !Array.isArray(d.blind) || !Array.isArray(d.lyrics)) throw new Error('format inattendu');
      data = Object.assign(blank(), d); data.settings = Object.assign(blank().settings, d.settings || {}); data.cur = blank().cur; if (!data.players) data.players = {}; totauxKaraoke();
      delete data.listBase; delete data.listMaj;                 // à la prochaine synchro : réunion avec la liste en ligne
      synchro.reinit(); forgetSession(); save(); render(); alert('Import réussi ✅');
    } catch (err) { alert('Fichier invalide : ' + err.message); }
    e.target.value = '';
  };
  $('d-demo').onclick = () => {
    Object.keys(modeSel).forEach(g => delete modeSel[g]);
    for (const s of TCLP_DEMO.lyrics) if (!data.lyrics.some(x => x.id === s.id)) data.lyrics.push(JSON.parse(JSON.stringify(s)));
    save(); render(); alert('Chansons de démo ajoutées dans l\'onglet Paroles.');
  };
  $('d-clear').onclick = () => { if (!confirm('Effacer toutes les listes, les joueurs et les scores ?')) return; data = blank(); forgetSession(); save(); render(); };
  /* ---------- Base de chansons (dans les listes ou retirées) ---------- */
  // Chanson retirée des listes : sa copie est dans data.reserve
  function majReserve(game, s) { const e = data.reserve && data.reserve[game] && data.reserve[game][s.id]; if (e && e.s) { e.s = s; e.maj = Date.now(); } }
  // Une correction (lien, paroles, décalage) vaut aussi pour les copies de la même chanson (autres jeux, base)
  // qui avaient le même lien ou les mêmes paroles
  function propager(s, avant) {
    const lien = avant.yt !== s.yt, paroles = avant.lrc !== s.lrc, decalage = (avant.offset || 0) !== (s.offset || 0);
    const langue = avant.lang !== undefined && avant.lang !== (s.lang || '');      // seulement depuis la fiche de la chanson
    if (!lien && !paroles && !decalage && !langue) return;
    const copie = x => x !== s && synchro.nom(x) === synchro.nom(s) && !x.media;
    const corriger = (x, g) => {
      let fait = false;
      if (langue) { if (s.lang) x.lang = s.lang; else delete x.lang; fait = true; }
      if (lien && x.yt === avant.yt) {
        x.yt = s.yt; delete x.check; delete x.ytDuree; delete x.dureeOk;
        if (s.ytDuree) x.ytDuree = s.ytDuree;
        if (s.check) x.check = s.check;
        if (s.aRegler) x.aRegler = true;
        fait = true;
      }
      const aussi = paroles && x.yt === s.yt && g !== 'blind' && (!(x.lrc || '').trim() || !!ecartDuree(x));
      if ((paroles || decalage) && (aussi || (x.lrc === avant.lrc && (x.yt === s.yt || x.yt === avant.yt)))) {
        x.lrc = s.lrc; x.offset = s.offset || 0; if (paroles) delete x.hideIndex;
        fait = true;
      }
      return fait;
    };
    for (const g of Object.keys(SGAMES)) {
      data[g].filter(copie).forEach(x => corriger(x, g));
      Object.values((data.reserve && data.reserve[g]) || {}).forEach(e => { if (e.s && copie(e.s) && corriger(e.s, g)) e.maj = Date.now(); });
    }
  }
  // Chanson modifiée en dehors de la fenêtre d'édition : sa copie hors liste est datée pour la synchro
  const marquer = s => Object.keys(SGAMES).forEach(g => { if (synchro.retirees(g).includes(s)) majReserve(g, s); });
  // La chanson a été vérifiée : plus de « à vérifier », et si accepterEcart l'écart de durée n'est plus signalé.
  // Vaut pour les copies réglées pareil (le blind test a ses propres début et refrain).
  function valider(s, game, accepterEcart) {
    const ec = accepterEcart && game !== 'blind' && !!(s.lrc || '').trim(), de = jeuDe();
    const pareil = x => x === s || (synchro.nom(x) === synchro.nom(s) && x.yt === s.yt && (de.get(x) === 'blind') === (game === 'blind')
      && (game === 'blind' ? (x.start || 0) === (s.start || 0) && (x.chorus || 0) === (s.chorus || 0) : x.lrc === s.lrc && (x.offset || 0) === (s.offset || 0)));
    const quand = Date.now();
    [s, ...de.keys()].filter(pareil).forEach(x => { delete x.aRegler; x.verif = quand; if (ec) x.dureeOk = cleVue(x); marquer(x); });
    harmoniser(s, game);
  }

  /* ---------- Fiche unique par chanson (titre + artiste) ----------
     Les copies (jeux, listes, chansons retirées) partagent le lien, les paroles, le décalage et la vérification.
     Restent propres : le début et le refrain du blind test, et la vidéo karaoké à paroles incrustées.
     La version vérifiée gagne ; à égalité entre deux versions différentes, on ne tranche pas (l'animateur choisit). */
  const videoKaraoke = (x, g) => g === 'karaoke' && !!x.yt && !(x.lrc || '').trim() && !(typeof TCLP_DUREES !== 'undefined' && TCLP_DUREES[x.yt]);
  const verifiee = x => !x.aRegler && x.check !== 'ko' && (!!x.verif || String(x.dureeOk || '').startsWith('vu:'));
  const rangLien = x => x.check === 'ko' ? 0 : verifiee(x) ? 3 : x.aRegler ? 1 : 2;
  const rangTexte = x => verifiee(x) ? 3 : x.aRegler || ecartDuree(x) ? 1 : 2;
  const texte = x => (x.lrc || '') + '|' + (x.offset || 0);
  function fiches() {
    const de = jeuDe(), m = new Map();
    for (const s of de.keys()) {
      const k = s.media ? 'id:' + s.id : synchro.nom(s);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(s);
    }
    return { de, m };
  }
  function meilleureCopie(liste, rang, valeur) {
    if (!liste.length) return {};
    const top = Math.max(...liste.map(rang)), hauts = liste.filter(x => rang(x) === top).sort((a, b) => (b.verif || 0) - (a.verif || 0));
    const differentes = [...new Map(hauts.map(x => [valeur(x), x])).keys()];
    if (differentes.length === 1) return { ref: hauts[0], top };
    if (top === 3 && hauts[0].verif && !hauts.some(x => x.verif === hauts[0].verif && valeur(x) !== valeur(hauts[0]))) return { ref: hauts[0], top };
    return { top, conflit: top >= 2 };
  }
  const avecLienPropre = (copies, de) => copies.filter(x => x.yt && !videoKaraoke(x, de.get(x)));
  const avecTexte = (copies, de) => copies.filter(x => de.get(x) !== 'blind' && (x.lrc || '').trim());
  // Versions différentes entre lesquelles l'animateur doit choisir
  function versions(copies, de) {
    if (copies.length < 2 || copies[0].media) return [];
    const l = avecLienPropre(copies, de), t = avecTexte(copies, de);
    const cl = meilleureCopie(l, rangLien, x => x.yt).conflit, ct = meilleureCopie(t, rangTexte, texte).conflit;
    if (!cl && !ct) return [];
    const base = ct ? t : l;
    return [...new Map(base.map(x => [(cl ? x.yt : '') + '#' + (ct ? texte(x) : ''), x])).values()];
  }
  function aligner(copies, de, source, jeuSource) {
    if (copies.length < 2 || copies[0].media) return 0;
    let changees = 0;
    const photo = x => JSON.stringify([x.yt, x.lrc, x.offset, x.aRegler, x.dureeOk, x.verif, x.check, x.ytDuree]);
    const avant = new Map(copies.map(x => [x, photo(x)]));
    // 1. le lien
    const forceLien = !!source && !!source.yt && source.check !== 'ko' && !videoKaraoke(source, jeuSource);
    const l = forceLien ? { ref: source, top: rangLien(source) } : meilleureCopie(avecLienPropre(copies, de), rangLien, x => x.yt);
    if (l.ref) {
      const r = l.ref;
      for (const x of copies) {
        const g = de.get(x);
        if (x === r || videoKaraoke(x, g) || x.yt === r.yt || (x.yt && !forceLien && rangLien(x) >= l.top)) continue;
        const regle = !!x.yt && (g === 'blind' ? !!(x.start || x.chorus) : !!(x.lrc || '').trim());
        x.yt = r.yt; delete x.check; delete x.ytDuree; delete x.dureeOk; delete x.verif; delete x.aRegler;
        if (r.check) x.check = r.check;
        if (r.ytDuree) x.ytDuree = r.ytDuree;
        if (regle) x.aRegler = true;
      }
    }
    // 2. les paroles et le décalage (jamais pour le blind test)
    const forceTexte = !!source && jeuSource !== 'blind' && !!(source.lrc || '').trim();
    const t = forceTexte ? { ref: source, top: rangTexte(source) } : meilleureCopie(avecTexte(copies, de), rangTexte, texte);
    if (t.ref) {
      const r = t.ref;
      for (const x of copies) {
        if (x === r || de.get(x) === 'blind' || videoKaraoke(x, de.get(x))) continue;
        const vide = !(x.lrc || '').trim();
        if (x.yt !== r.yt && !vide) continue;
        if (texte(x) !== texte(r)) {
          if (!vide && !forceTexte && rangTexte(x) >= t.top) continue;
          x.lrc = r.lrc; x.offset = r.offset || 0; delete x.hideIndex;
        }
        if (x.yt === r.yt && verifiee(r)) { delete x.aRegler; if (r.verif) x.verif = r.verif; if (r.dureeOk) x.dureeOk = r.dureeOk; }
      }
    }
    // 3. blind test sans début ni refrain réglés : la vérification du lien suffit
    const sur = l.ref && verifiee(l.ref) ? l.ref : null;
    if (sur) copies.forEach(x => { if (x.yt === sur.yt && de.get(x) === 'blind' && !x.start && !x.chorus) { delete x.aRegler; if (sur.verif) x.verif = sur.verif; } });
    copies.forEach(x => { if (photo(x) !== avant.get(x)) { marquer(x); changees++; } });
    return changees;
  }
  // Sans argument : toute la base (au démarrage, après un chargement de liste, une synchro ou une correction automatique)
  function harmoniser(source, jeuSource) {
    const { de, m } = fiches();
    if (source) { const c = m.get(source.media ? 'id:' + source.id : synchro.nom(source)); return c ? aligner(c.includes(source) ? c : c.concat(source), de.has(source) ? de : new Map([...de, [source, jeuSource]]), source, jeuSource) : 0; }
    let n = 0; m.forEach(c => n += aligner(c, de)); return n;
  }
  // Décalage réglé à l'oreille pendant la chanson : recopié, et la chanson sort des problèmes
  function decalageRegle(s, game, ancien) {
    propager(s, { yt: s.yt, lrc: s.lrc, offset: ancien });
    valider(s, game, !!s.offset);
  }
  /* ---------- Fusion des doublons et restauration des listes ---------- */
  // Même chanson écrite différemment : même titre (sans parenthèses ni articles) et même artiste, ou nom abrégé
  // (« Goldman » / « Jean-Jacques Goldman »). Un duo n'est pas fondu avec un solo, sauf si c'est la même vidéo.
  function memeOeuvre(a, b) {
    const ta = TCLP.simplify(a.title), tb = TCLP.simplify(b.title), aa = TCLP.simplify(a.artist), ab = TCLP.simplify(b.artist);
    const video = !!a.yt && a.yt === b.yt, mots = t => t.split(' ').filter(Boolean);
    const inclus = (x, y) => mots(x).every(m => mots(y).includes(m));
    if (!ta || !tb) return false;
    if (ta !== tb) return video && !!aa && aa === ab && (inclus(ta, tb) || inclus(tb, ta));
    if (aa === ab || !aa || !ab || video) return true;
    const [court, long] = mots(aa).length <= mots(ab).length ? [aa, ab] : [ab, aa];
    return inclus(court, long) && !mots(long).includes('et');
  }
  function fusionnerDoublons() {
    const entrees = [];                    // toutes les copies : listes, puis base (même masquées)
    for (const g of Object.keys(SGAMES)) {
      const ids = new Set(data[g].map(s => s.id));
      synchro.toutes(g).filter(s => ids.has(s.id)).forEach(s => entrees.push({ g, s, liste: true }));
      Object.values((data.reserve && data.reserve[g]) || {}).forEach(e => { if (e.s && !ids.has(e.s.id)) entrees.push({ g, s: e.s, liste: false }); });
    }
    const groupes = new Map();             // par titre, puis comparaison à l'intérieur
    for (const e of entrees) {
      if (e.s.media) continue;
      const k = TCLP.simplify(e.s.title); if (!k) continue;
      const l = groupes.get(k) || groupes.set(k, []).get(k);
      const gr = l.find(x => x.some(y => memeOeuvre(y.s, e.s)));
      if (gr) gr.push(e); else l.push([e]);
    }
    const fournis = new Set([...tableListes().keys()]);
    const officiel = s => fournis.has(TCLP.simplify(s.title) + '|' + TCLP.simplify(s.artist)) ? 1 : 0;
    const valeur = e => (verifiee(e.s) ? 16 : 0) + ((e.s.lrc || '').trim() ? 8 : 0) + (e.s.yt && e.s.check !== 'ko' ? 4 : 0) + (e.liste ? 2 : 0) + (!e.s.aRegler ? 1 : 0);
    const noms = []; let retirees = 0;
    for (const l of groupes.values()) for (const gr of l) {
      if (gr.length < 2) continue;
      // 1. la même écriture partout : celle des listes fournies, sinon la plus complète
      const ref = [...gr].sort((a, b) => officiel(b.s) - officiel(a.s) || (b.s.artist || '').length - (a.s.artist || '').length || valeur(b) - valeur(a))[0].s;
      const titre = ref.title, artiste = ref.artist || '';
      let change = false;
      gr.forEach(e => { if (e.s.title !== titre || (e.s.artist || '') !== artiste) { if (synchro.nom(e.s) !== synchro.nom(ref)) change = true; e.s.title = titre; e.s.artist = artiste; if (!e.liste) majReserve(e.g, e.s); } });
      // 2. une seule copie par jeu
      for (const g of Object.keys(SGAMES)) {
        const c = gr.filter(e => e.g === g).sort((a, b) => valeur(b) - valeur(a));
        if (c.length < 2) continue;
        const garde = c[0].s;
        for (const { s } of c.slice(1)) {
          ['yt', 'lrc', 'start', 'chorus', 'offset', 'singer', 'session', 'lang'].forEach(ch => { if (!garde[ch] && s[ch]) garde[ch] = s[ch]; });
          const autres = [...new Set([...(garde.aussi || []), ...(s.aussi || []), s.session])].filter(x => x && x !== garde.session);
          if (autres.length) garde.aussi = autres;
        }
        const enListe = c.find(e => e.liste);
        for (const e of c.slice(1)) {
          if (e.liste) {
            const i = data[g].indexOf(e.s), cur = data.cur[g] != null ? data[g][data.cur[g]] : null;
            if (e === enListe && !c[0].liste) data[g].splice(i, 1, garde); else data[g].splice(i, 1);
            const j = data[g].indexOf(cur); data.cur[g] = j < 0 ? null : j;
          }
          if (e.s.id !== garde.id && data.reserve && data.reserve[g] && data.reserve[g][e.s.id]) data.reserve[g][e.s.id] = { maj: Date.now(), suppr: true };
          retirees++;
        }
        marquer(garde); change = true;
      }
      if (change) noms.push(songLine(ref));
    }
    return { noms, retirees };
  }
  function restaurerListes() {
    const f = fusionnerDoublons();
    let n = 0;
    for (const g of Object.keys(SGAMES)) synchro.retirees(g).forEach(s => { synchro.reprendre(g, s.id); n++; });
    harmoniser();
    delete undo.karaoke; delete undo.blind; delete undo.lyrics;
    save(); render();
    return { n, noms: f.noms, retirees: f.retirees };
  }
  $('b-restaurer').onclick = () => {
    const st = $('b-restaurer-status');
    if (!confirm('Fusionner les doublons et remettre toutes les chansons de la base dans la liste de leur jeu ? Une sauvegarde est d\'abord téléchargée.')) return;
    $('d-export').onclick();
    const r = restaurerListes();
    const total = toutesLesFiches().liste.length;
    st.innerHTML = '✓ ' + r.n + ' remise(s) dans les listes · ' + r.retirees + ' copie(s) en double retirée(s) · ' + total + ' chanson(s) différentes dans la base.'
      + (r.noms.length ? '<br>Fusionnées : ' + r.noms.map(esc).join(' · ') : '');
  };

  /* ---------- Contrôles de la base ---------- */
  const lienKo = s => !s.media && (!s.yt || s.check === 'ko');
  // Déjà vérifié : on ne le revérifie pas et on ne le redemande pas (demande de LiLoo, 28/12/2026).
  // verif (titre validé) est effacé quand le lien ou les paroles changent ; lienOk garde le dernier lien testé avec succès.
  const faite = x => !!x.verif && !x.aRegler && x.check !== 'ko';
  const lienVerifie = x => !!x.yt && x.check !== 'ko' && (x.lienOk === x.yt || x.check === 'ok' || faite(x));
  // Vidéos à tester : jamais vérifiées ou bloquées (tout = true : toutes)
  function aTester(chansons, tout) {
    const liste = chansons.filter(s => s.yt && !s.media), surs = new Set(tout ? [] : [...jeuDe().keys()].filter(lienVerifie).map(s => s.yt));
    return [...new Set(liste.filter(s => tout || s.check === 'ko' || !surs.has(s.yt)).map(s => s.yt))];
  }
  const noterEtat = (s, etat) => {
    if (etat === 'ok') { s.check = 'ok'; s.lienOk = s.yt; } else if (etat === 'ko') { s.check = 'ko'; delete s.lienOk; } else delete s.check;
  };
  const jeuDe = () => new Map(Object.keys(SGAMES).flatMap(g => synchro.toutes(g).map(s => [s, g])));
  const sansParoles = (s, g) => g !== 'blind' && !(s.lrc || '').trim();
  const incoherentes = () => [...new Set(['karaoke', 'lyrics'].flatMap(g => synchro.toutes(g)).filter(ecartDuree))];
  const PROBLEMES = {
    lien: s => lienKo(s), duree: (s, g) => g !== 'blind' && !faite(s) && !!ecartDuree(s), paroles: sansParoles, regler: s => !!s.aRegler
  };
  PROBLEMES.pb = (s, g) => ['lien', 'duree', 'paroles', 'regler'].some(k => PROBLEMES[k](s, g));
  const ouverts = new Set();             // groupes dépliés de la base
  let revue = null;                      // vérification une par une : { passees: Set des chansons remises à plus tard }
  const tag = (cls, txt) => `<span class="tag ${cls}">${txt}</span>`;
  const enDefaut = (f, k, de) => k === 'conflit' ? f.versions.length > 0
    : k === 'pb' ? f.versions.length > 0 || f.copies.some(x => PROBLEMES.pb(x, de.get(x))) : f.copies.some(x => PROBLEMES[k](x, de.get(x)));
  // La copie à montrer : celle qui a un problème, sinon une copie avec paroles
  const principale = (f, de) => f.copies.find(x => de.get(x) !== 'blind' && PROBLEMES.pb(x, de.get(x))) || f.copies.find(x => PROBLEMES.pb(x, de.get(x)))
    || f.copies.find(x => de.get(x) !== 'blind' && (x.lrc || '').trim()) || f.copies[0];
  function etats(f, de) {
    const s = principale(f, de), un = k => f.copies.find(x => PROBLEMES[k](x, de.get(x)));
    const ec = un('duree'), lien = un('lien');
    return (f.versions.length ? tag('ko', '⚖ ' + f.versions.length + ' versions différentes') : '')
      + (s.media ? tag('', 'fichier') : lien ? tag('ko', lien.yt ? '🔗 lien bloqué ou supprimé' : '🔗 sans lien') : lienVerifie(s) ? tag('ok', '🔗 lien OK') : tag('', '🔗 pas encore vérifié'))
      + (ec ? tag('ko', '⏱ ' + esc(ecartDuree(ec).txt)) : f.copies.some(x => de.get(x) !== 'blind' && ecartBrut(x)) ? tag('', '⏱ écart accepté') : '')
      + (un('paroles') ? tag('ko', '✗ sans paroles') : '')
      + (un('regler') ? tag('ko', f.copies.every(x => !x.aRegler || de.get(x) === 'blind') ? '👂 début du blind test à vérifier' : '👂 nouveau lien : à vérifier') : '')
      + (!enDefaut(f, 'pb', de) && f.copies.some(verifiee) ? tag('ok', '✓ vérifiée') : '');
  }
  const aValider = (f, de) => f.copies.filter(x => !lienKo(x) && ['regler', 'duree'].some(k => PROBLEMES[k](x, de.get(x))));
  // ✓ C'est bon : valide en une fois toutes les copies de la chanson, qui sort de la liste
  function cestBon(f, de) {
    const l = aValider(f, de);
    if (!l.length) return;
    l.forEach(s => valider(s, de.get(s), true)); save(); render();
  }
  const corriger = (s, g) => { const i = data[g].indexOf(s); openSong(g, i < 0 ? null : i, false, i < 0 ? s : null); };
  const ecouter = s => s.media || !s.yt ? '' : `<a class="btn s" target="_blank" rel="noopener" href="https://youtu.be/${esc(s.yt)}" title="Écouter sur YouTube">▶</a>`;
  // Blind test : ouvre la vidéo à l'endroit où commence l'extrait (et au refrain), pour le vérifier à l'oreille
  const extraits = (f, de) => {
    const x = f.copies.find(c => de.get(c) === 'blind' && !c.media && c.yt && (c.start || c.chorus));
    return !x ? '' : [['Extrait', x.start], ['Refrain', x.chorus]].filter(([, t]) => t).map(([nom, t]) =>
      `<a class="btn s" target="_blank" rel="noopener" href="https://youtu.be/${esc(x.yt)}?t=${Math.floor(t)}" title="Écouter à partir de cet endroit">▶ ${nom} ${TCLP.fmt(t)}</a>`).join('');
  };
  const jeuxDeFiche = (f, de) => [...new Set(f.copies.map(x => SGAMES[de.get(x)]))].join(' · ');
  function toutesLesFiches() {
    const { de, m } = fiches();
    const liste = [...m].map(([k, copies]) => ({ k, copies, versions: versions(copies, de) }));
    return { de, liste };
  }
  function renderRevue(liste, de) {
    const zone = $('b-revue'), jeu = $('b-game').value, filtre = $('b-filtre').value || 'pb';
    zone.classList.toggle('hidden', !revue);
    if (!revue) return;
    const restent = liste.filter(f => (!jeu || f.copies.some(x => de.get(x) === jeu)) && enDefaut(f, filtre, de))
      .sort((a, b) => songLine(a.copies[0]).localeCompare(songLine(b.copies[0]), 'fr'));
    const aVoir = restent.filter(f => !revue.passees.has(f.k)), f = aVoir[0];
    if (!f) {
      zone.innerHTML = `<p><b>${restent.length ? restent.length + ' chanson(s) remise(s) à plus tard.' : '✓ Plus rien à vérifier.'}</b></p><div class="row">${restent.length ? '<button class="btn" id="v-encore">↺ Les revoir</button>' : ''}<button class="btn" id="v-fin">✕ Fermer</button></div>`;
    } else {
      const s = principale(f, de);
      const choix = f.versions.map((v, k) => `<div class="row" style="margin-top:6px"><span style="flex:1">Version ${k + 1} · ${esc(SGAMES[de.get(v)])}<br><small>${v.yt ? 'vidéo ' + esc(v.yt) : 'sans lien'}${(v.lrc || '').trim() ? ' · paroles ' + esc(TCLP.fmt(TCLP_PAROLES.dureeLrc(v.lrc) || 0)) + ' · décalage ' + (v.offset || 0) + ' s' : ''}</small></span>${ecouter(v)}<button class="btn s g" data-garder="${k}">Garder</button></div>`).join('');
      zone.innerHTML = `<p class="muted">Reste ${aVoir.length} chanson(s)</p><p><b>${esc(songLine(s))}</b><br><small>${esc(jeuxDeFiche(f, de))}</small></p><div>${etats(f, de)}</div>${choix}
        <div class="row" style="margin-top:8px">${f.versions.length ? '' : ecouter(s) + extraits(f, de)}${lienKo(s) ? `<a class="btn s g" target="_blank" rel="noopener" href="${esc(searchUrl(s))}">🔎 Chercher</a>` : ''}${aValider(f, de).length ? '<button class="btn g" id="v-ok">✓ C\'est bon</button>' : ''}<button class="btn" id="v-fix">✎ Corriger</button><button class="btn" id="v-passer">⏭ Passer</button><button class="btn" id="v-fin">✕ Fermer</button></div>`;
      if ($('v-ok')) $('v-ok').onclick = () => cestBon(f, de);
      $('v-fix').onclick = () => corriger(s, de.get(s));
      $('v-passer').onclick = () => { revue.passees.add(f.k); renderBase(); };
      zone.querySelectorAll('[data-garder]').forEach(b => b.onclick = () => { const v = f.versions[b.dataset.garder]; valider(v, de.get(v), true); save(); render(); });
    }
    if ($('v-encore')) $('v-encore').onclick = () => { revue.passees.clear(); renderBase(); };
    $('v-fin').onclick = () => { revue = null; renderBase(); };
  }
  function renderBase() {
    const jeu = $('b-game').value, q = TCLP.simplify($('b-search').value), mode = $('b-groupe').value, filtre = $('b-filtre').value;
    const { de, liste } = toutesLesFiches();
    const tout = liste.filter(f => !jeu || f.copies.some(x => de.get(x) === jeu));
    const dehors = new Set(Object.keys(SGAMES).flatMap(g => synchro.retirees(g)));
    const horsListe = f => f.copies.every(x => dehors.has(x));
    const nb = k => tout.filter(f => enDefaut(f, k, de)).length;
    const titre = f => songLine(f.copies[0]);
    const vues = tout.filter(f => TCLP.simplify(titre(f)).includes(q) && (!filtre || enDefaut(f, filtre, de)))
      .sort((a, b) => titre(a).localeCompare(titre(b), 'fr'));
    const reprises = vues.flatMap(f => f.copies.filter(x => dehors.has(x) && (!jeu || de.get(x) === jeu)));
    $('b-count').textContent = tout.length + ' chanson(s), dont ' + tout.filter(horsListe).length + ' hors liste · 🔗 ' + nb('lien') + ' sans lien ou bloqué · ⏱ '
      + nb('duree') + ' durée(s) incohérente(s) · ✗ ' + nb('paroles') + ' sans paroles · 👂 ' + nb('regler') + ' à écouter' + (nb('conflit') ? ' · ⚖ ' + nb('conflit') + ' à départager' : '') + (q || filtre ? ' · ' + vues.length + ' affichée(s)' : '');
    const lieux = s => synchro.jeuxDe(s).map(g => SGAMES[g]).join(', ');
    const groupe = f => {
      const s = f.copies.find(x => !dehors.has(x)) || f.copies[0];
      return mode === 'artiste' ? (s.artist || '').trim() || 'Sans artiste'
        : mode === 'lettre' ? (TCLP.simplify(songLine(s)).charAt(0).toUpperCase().match(/[A-Z]/) || ['0-9'])[0]
        : s.session || 'Hors session';
    };
    const ligne = f => {
      const s = principale(f, de), k = vues.indexOf(f);
      return `<li class="base" data-id="${esc(s.id)}"><div class="t"><b>${esc(songLine(s))}</b><small>${esc(jeuxDeFiche(f, de) + (horsListe(f) ? ' (retirée de la liste)' : ''))}</small>${etats(f, de)}</div>
      <div class="actions">${ecouter(s)}${extraits(f, de)}${lienKo(s) ? `<a class="btn s g" target="_blank" rel="noopener" href="${esc(searchUrl(s))}" title="Chercher sur YouTube">🔎</a>` : ''}${f.versions.length ? `<button class="btn s" data-choisir="${k}">⚖ Choisir</button>` : aValider(f, de).length ? `<button class="btn s" data-ok="${k}" title="Vérifié à l'oreille : ne plus signaler cette chanson">✓ C'est bon</button>` : ''}
      ${horsListe(f) ? `<button class="btn s g" data-back="${k}" title="Reprendre dans la liste">↩</button>` : ''}<button class="btn s g" data-fix="${k}" title="Corriger">✎ Corriger</button><button class="btn s ko" data-forget="${k}" title="Supprimer de la base">🗑</button></div></li>`;
    };
    const groupes = new Map();
    vues.forEach(f => { const g = groupe(f); if (!groupes.has(g)) groupes.set(g, []); groupes.get(g).push(f); });
    const noms = [...groupes.keys()].sort((a, b) => a.localeCompare(b, 'fr'));
    $('b-list').innerHTML = noms.map((n, k) => {
      const l = groupes.get(n), ouvert = !!q || !!filtre || ouverts.has(mode + '|' + n), pb = l.filter(f => enDefaut(f, 'pb', de)).length;
      return `<li class="grp"><button type="button" data-bgrp="${k}" aria-expanded="${ouvert}">${ouvert ? '▾' : '▸'} ${esc(n)} <small>${l.length}${pb ? ' · ⚠ ' + pb : ''}</small></button></li>` + (ouvert ? l.map(ligne).join('') : '');
    }).join('') || '<li class="muted">Aucune chanson.</li>';
    $('b-list').querySelectorAll('[data-bgrp]').forEach(b => b.onclick = () => {
      const k = mode + '|' + noms[Number(b.dataset.bgrp)];
      if (ouverts.has(k)) ouverts.delete(k); else ouverts.add(k);
      renderBase();
    });
    $('b-list').querySelectorAll('[data-fix]').forEach(b => b.onclick = () => { const s = principale(vues[b.dataset.fix], de); corriger(s, de.get(s)); });
    $('b-list').querySelectorAll('[data-ok]').forEach(b => b.onclick = () => cestBon(vues[b.dataset.ok], de));
    $('b-list').querySelectorAll('[data-choisir]').forEach(b => b.onclick = () => {
      const f = vues[b.dataset.choisir];
      revue = { passees: new Set(liste.filter(x => x.k !== f.k).map(x => x.k)) }; renderBase(); $('b-revue').scrollIntoView({ block: 'center' });
    });
    $('b-auto').disabled = occupe || !liste.some(f => ['lien', 'duree', 'paroles'].some(k => enDefaut(f, k, de)));
    renderRevue(liste, de);
    const sup = synchro.supprimees().sort((a, b) => songLine(a).localeCompare(songLine(b), 'fr'));
    $('b-sup').classList.toggle('hidden', !sup.length);
    $('b-sup-nb').textContent = sup.length;
    $('b-sup-list').innerHTML = sup.map((s, k) => `<li class="base"><div class="t"><b>${esc(songLine(s))}</b></div><div class="actions"><button class="btn s" data-oui="${k}">♻ Autoriser à nouveau</button></div></li>`).join('');
    $('b-sup-list').querySelectorAll('[data-oui]').forEach(b => b.onclick = () => { synchro.autoriser(sup[b.dataset.oui].k); save(); render(); });
    $('b-all').disabled = !reprises.length; $('b-none').disabled = !vues.length;
    const reprendre = l => { l.forEach(s => synchro.reprendre(de.get(s), s.id)); harmoniser(); save(); render(); };
    const supprimer = chansons => {
      const { parties, jeux } = synchro.supprimer(chansons.map(synchro.nom));
      jeux.forEach(j => { delete undo[j.g]; if (j.enCours) send({ t: 'pause' }); });   // « Annuler » ne doit pas les ramener
      parties.filter(s => s.media).forEach(s => dropMedia(s.media.id));
      save(); render();
    };
    $('b-list').querySelectorAll('[data-back]').forEach(b => b.onclick = () => reprendre(vues[b.dataset.back].copies.filter(x => dehors.has(x))));
    $('b-list').querySelectorAll('[data-forget]').forEach(b => b.onclick = () => {
      const s = vues[b.dataset.forget].copies[0];
      if (confirm('Supprimer définitivement « ' + songLine(s) + ' » de la base' + (lieux(s) ? ' et des listes (' + lieux(s) + ')' : '') + ', avec ses paroles ?')) supprimer([s]);
    });
    $('b-all').onclick = () => { if (confirm('Remettre ces ' + reprises.length + ' chanson(s) dans les listes ?')) reprendre(reprises); };
    $('b-none').onclick = () => {
      const n = vues.filter(f => !horsListe(f)).length;
      if (confirm('Supprimer définitivement ces ' + vues.length + ' chanson(s) de la base et de tous les jeux, avec leurs paroles ?' + (n ? ' ' + n + ' sont dans une liste.' : ''))) supprimer(vues.map(f => f.copies[0]));
    };
  }
  $('b-revoir').onclick = () => { revue = { passees: new Set() }; renderBase(); $('b-revue').scrollIntoView({ block: 'center' }); };
  $('b-game').onchange = $('b-search').oninput = $('b-groupe').onchange = $('b-filtre').onchange = () => renderBase();

  // Existence des liens : chaque vidéo de la base est lancée en muet sur ce téléphone ; on en profite pour noter sa durée
  let occupe = false, stopper = false;
  function noterLien(id, etat, duree) {
    for (const s of jeuDe().keys()) {
      if (s.yt !== id) continue;
      noterEtat(s, etat);
      if (duree && !(typeof TCLP_DUREES !== 'undefined' && TCLP_DUREES[id])) s.ytDuree = duree;
    }
  }
  async function verifierLiens(btn, tout) {
    const st = $('b-verif-status');
    if (testing) { if (btn.dataset.actif) stopper = true; else st.textContent = 'Un autre test est en cours : attendez la fin.'; return; }
    const avec = [...jeuDe().keys()].filter(s => s.yt && !s.media), ids = aTester(avec, tout);
    const deja = new Set(avec.map(s => s.yt)).size - ids.length, sautes = deja ? ' · ' + deja + ' déjà vérifié(s), non retesté(s)' : '';
    if (!ids.length) { st.textContent = deja ? '✓ Rien de nouveau à vérifier' + sautes + '.' : 'Aucun lien à vérifier.'; return; }
    testing = true; stopper = false; btn.dataset.actif = '1'; const libelle = btn.textContent; btn.textContent = '✋ Arrêter';
    let faits = 0, ko = 0, muets = 0;
    try {
      const p = await getTestPlayer();
      for (const id of ids) {
        if (stopper) break;
        st.textContent = `Vérification des liens ${faits + 1}/${ids.length}…`;
        const r = await testOne(p, id);
        noterLien(id, r, r === 'ok' && p.getDuration ? Math.round(p.getDuration() || 0) : 0);
        faits++; if (r === 'ko') ko++; else if (r !== 'ok') muets++;
        persist();
      }
      p.stopVideo();
      save(); render();
      const sans = [...jeuDe().keys()].filter(s => !s.yt && !s.media).length;
      st.textContent = (stopper ? 'Arrêté : ' : '✓ ') + faits + '/' + ids.length + ' lien(s) vérifié(s) · ' + ko + ' bloqué(s) ou supprimé(s)' + (muets ? ' · ' + muets + ' sans réponse (réseau lent ?)' : '') + ' · ' + sans + ' chanson(s) sans lien' + sautes + '. Filtre « 🔗 » ci-dessous pour les voir.';
    } catch (e) { st.textContent = 'Vérification impossible : ' + e; }
    btn.textContent = libelle; testing = false; delete btn.dataset.actif;
  }
  $('b-verif').onclick = () => verifierLiens($('b-verif'), false);
  $('b-verif-tout').onclick = () => verifierLiens($('b-verif-tout'), true);

  // Lien de remplacement : listes fournies d'abord, sinon audio officiel cherché sur YouTube ; gardé seulement s'il se lit
  async function corrigerLien(s, table, p) {
    let yt = table.get(TCLP.simplify(s.title) + '|' + TCLP.simplify(s.artist)), duree = 0;
    if (!yt || yt === s.yt) { const v = await TCLP_YT.chercher(s.title, s.artist); if (!v || v.yt === s.yt) return false; yt = v.yt; duree = v.duree; }
    if (await testOne(p, yt) !== 'ok') return false;
    const avant = { yt: s.yt, lrc: s.lrc, offset: s.offset };
    if (s.yt && (s.lrc || s.start || s.chorus)) s.aRegler = true;
    s.yt = yt; s.check = 'ok'; s.lienOk = yt; delete s.verif; delete s.ytDuree; delete s.dureeOk;
    if (!(typeof TCLP_DUREES !== 'undefined' && TCLP_DUREES[yt])) s.ytDuree = duree || Math.round((p.getDuration && p.getDuration()) || 0);
    marquer(s); propager(s, avant);
    return true;
  }
  // Paroles manquantes ou d'une autre version : on ne prend que des paroles de la bonne durée (3 s près)
  async function corrigerParoles(s) {
    const audio = dureeAudio(s), hit = await TCLP_PAROLES.meilleure(s.title, s.artist, audio);
    if (!hit) return false;
    if (audio && (s.lrc || '').trim() && !(hit.duration && Math.abs(hit.duration - audio) <= TOL_DUREE)) return false;
    const lrc = TCLP_PAROLES.avecDuree(hit.lrc, hit.duration);
    if (ecartDuree(Object.assign({}, s, { lrc, offset: 0, dureeOk: '' }))) return false;
    const avant = { yt: s.yt, lrc: s.lrc, offset: s.offset };
    s.lrc = lrc; s.offset = 0; delete s.hideIndex; delete s.aRegler; delete s.dureeOk; delete s.verif;
    marquer(s); propager(s, avant);
    return true;
  }
  $('b-auto').onclick = async () => {
    const st = $('b-auto-status'), btn = $('b-auto');
    if (testing) { st.textContent = 'Une vérification des liens est en cours : attendez la fin.'; return; }
    const de = jeuDe(), tout = [...de.keys()].filter(s => s.title);
    const liens = tout.filter(lienKo);
    const paroles = tout.filter(s => PROBLEMES.duree(s, de.get(s)) || sansParoles(s, de.get(s)));
    if (!liens.length && !paroles.length) { st.textContent = 'Rien à corriger automatiquement.'; return; }
    if (!confirm('Corriger automatiquement ? Lien à trouver : ' + liens.length + ' chanson(s). Paroles à chercher ou remplacer : ' + paroles.length + ' chanson(s) (décalage remis à 0).')) return;
    testing = occupe = true; btn.disabled = true;
    let okL = 0, okP = 0, souci = ''; const restent = new Set();
    try {
      const table = tableListes(), p = liens.length ? await getTestPlayer() : null;
      for (let i = 0; i < liens.length; i++) {
        const s = liens[i];
        if (!lienKo(s)) { okL++; continue; }          // déjà corrigée en tant que copie d'une autre
        st.textContent = `Liens ${i + 1}/${liens.length}…`;
        try { if (await corrigerLien(s, table, p)) { okL++; save(); } else restent.add(songLine(s)); }
        catch (e) { souci = e.message || String(e); restent.add(songLine(s)); }
      }
      if (p) p.stopVideo();
      for (let i = 0; i < paroles.length; i++) {
        const s = paroles[i], g = de.get(s);
        if (!ecartDuree(s) && !sansParoles(s, g)) { okP++; continue; }
        st.textContent = `Paroles ${i + 1}/${paroles.length}…`;
        try { if (await corrigerParoles(s)) { okP++; save(); } else restent.add(songLine(s)); }
        catch (e) { restent.add(songLine(s)); }
      }
    } catch (e) { souci = e.message || String(e); }
    harmoniser(); save();
    testing = occupe = false; render();
    st.innerHTML = '✓ Liens corrigés : ' + okL + '/' + liens.length + ' · paroles corrigées : ' + okP + '/' + paroles.length + '.'
      + (souci ? '<br>⚠ ' + esc(souci) : '') + (liens.length && !TCLP_YT.cle() ? '<br>Sans clé YouTube, seuls les liens des listes fournies sont retrouvés.' : '')
      + (restent.size ? '<br>À corriger à la main avec ✎ : ' + [...restent].map(esc).join(' · ') : '');
  };

  /* ---------- Mise à jour des liens YouTube depuis les listes (P7 : audio officiel à la place des vidéos à paroles) ----------
     Remplace l'ancien lien (TCLP_ANCIENS) ou complète un lien manquant, dans les trois jeux et la base ; paroles, décalage et scores restent.
     La synchro envoie ensuite les listes modifiées (la liste la plus récente gagne). */
  function tableListes() {
    const t = new Map();
    TCLP_LISTES.forEach(th => ['karaoke', 'blind', 'tclp'].forEach(g => th[g].forEach(l => {
      const p = l.split('|').map(x => x.trim()), yt = TCLP.ytId(p[0]);
      if (yt) t.set(TCLP.simplify(p[1]) + '|' + TCLP.simplify(p[2]), yt);
    })));
    return t;
  }
  function liensAMettreAJour() { return typeof TCLP_ANCIENS === 'undefined' ? [] : synchro.majLiens(TCLP_ANCIENS, tableListes(), false); }
  function renderMajLiens() {
    const n = liensAMettreAJour().length;
    $('m-liens').disabled = !n;
    if (!$('m-liens-status').dataset.fait) $('m-liens-status').textContent = n ? n + ' chanson(s) enregistrée(s) ont un lien plus récent dans les listes.' : 'Tous les liens de vos chansons sont à jour.';
  }
  $('m-liens').onclick = () => {
    const faits = liensAMettreAJour();
    if (!faits.length) { renderMajLiens(); return; }
    if (!confirm('Mettre à jour le lien YouTube de ' + faits.length + ' chanson(s) ? Les paroles, décalages et scores sont gardés.')) return;
    synchro.majLiens(TCLP_ANCIENS, tableListes(), true);
    save(); render();
    const aRegler = [...new Set(TCLP_JEUX_TOUS().filter(s => s.aRegler).map(songLine))];
    const st = $('m-liens-status'); st.dataset.fait = '1';
    st.innerHTML = '✓ ' + faits.length + ' lien(s) mis à jour.' + (aRegler.length ? '<br>⏱ Décalage, début ou refrain à re-régler (' + aRegler.length + ') : ' + aRegler.map(esc).join(' · ') : '');
    renderMajLiens();
  };
  $('m-durees').onclick = async () => {
    const st = $('m-durees-status'), btn = $('m-durees');
    const base = () => [...new Set(['karaoke', 'lyrics'].flatMap(g => synchro.toutes(g)))];
    const chansons = base().filter(s => (s.lrc || '').trim() && s.title && !faite(s) && s.dureeVue !== cleVue(s) && !TCLP_PAROLES.dureeLrc(s.lrc));
    btn.disabled = true; let trouves = 0;
    const vus = new Map();                                   // même chanson dans deux jeux : une seule recherche
    for (let i = 0; i < chansons.length; i++) {
      const s = chansons[i], k = TCLP.simplify(s.title + '|' + s.artist) + '|' + s.lrc.length;
      st.textContent = `Recherche de la durée des paroles ${i + 1}/${chansons.length}…`;
      try {
        if (!vus.has(k)) vus.set(k, await TCLP_PAROLES.dureeDe(s.title, s.artist, s.lrc));
        const d = vus.get(k);
        if (d) { s.lrc = TCLP_PAROLES.avecDuree(s.lrc, d); trouves++; }
        s.dureeVue = cleVue(s); marquer(s);
      } catch (e) {}
    }
    btn.disabled = false;
    if (chansons.length) save();
    render();
    const pb = [...new Map(base().filter(s => !faite(s) && ecartDuree(s)).map(s => [songLine(s), '« ' + songLine(s) + ' » : ' + ecartDuree(s).txt])).values()];
    const sans = base().filter(s => (s.lrc || '').trim() && !faite(s) && !dureeAudio(s)).length;
    st.innerHTML = (chansons.length ? trouves + ' durée(s) de paroles retrouvée(s) sur LRCLIB. ' : '') + (pb.length ? '⚠ ' + pb.length + ' écart(s) :<br>' + pb.map(esc).join('<br>') : '✓ Aucun écart de durée trouvé.')
      + (sans ? '<br>' + sans + ' chanson(s) sans durée d\'audio connue : « 🔗 Vérifier les liens » la mesure.' : '');
  };
  function TCLP_JEUX_TOUS() { return ['karaoke', 'blind', 'lyrics'].flatMap(g => synchro.toutes(g)); }

  /* ---------- Paroles en ligne (synchro.js) ---------- */
  $('s-token').value = synchro.config().token || '';
  $('s-repo').value = synchro.config().repo || synchro.DEPOT;
  const reessayer = () => synchro.sync().catch(() => {});
  $('s-save').onclick = () => {
    const token = $('s-token').value.trim(), repo = $('s-repo').value.trim() || synchro.DEPOT;
    synchro.setConfig({ token, repo });
    if (token) reessayer(); else $('s-status').textContent = 'Synchronisation désactivée sur cet appareil.';
  };
  $('s-sync').onclick = () => {
    if (!synchro.config().token) { $('s-status').textContent = 'Collez d\'abord la clé, puis « Enregistrer ».'; return; }
    synchro.setConfig(Object.assign(synchro.config(), { pause: false })); reessayer();
  };
  $('s-purge').onclick = async () => {
    if (!synchro.config().token) { $('s-status').textContent = 'Sans synchronisation, les paroles seraient perdues : rien n\'a été effacé.'; return; }
    if (!confirm('Retirer les paroles de cet appareil ? Elles restent en ligne.')) return;
    try {
      const { n, gardees } = await synchro.effacer();
      Object.keys(undo).forEach(g => delete undo[g]);
      forgetSession(); localStorage.removeItem(SESSION); parsed = null; render();
      $('s-status').textContent = `✓ ${n} paroles retirées de cet appareil` + (gardees ? ` (${gardees} sans titre gardées)` : '') + '. « Synchroniser » les fera revenir.';
    } catch (e) {}                                        // échec : message déjà affiché, rien n'est effacé
  };
  window.addEventListener('online', () => { if (!synchro.config().pause) reessayer(); });
  /* Recherche automatique sur YouTube : clé gardée sur cet appareil (ni export, ni synchro) */
  $('y-key').value = TCLP_YT.cle();
  $('y-save').onclick = () => { TCLP_YT.setCle($('y-key').value.trim()); $('y-status').textContent = TCLP_YT.cle() ? '✓ Clé enregistrée sur cet appareil.' : 'Clé retirée : seules la base et les listes fournies servent.'; };
  $('y-manquants').onclick = async () => {
    const restantes = () => Object.keys(SGAMES).flatMap(g => data[g].filter(s => s.suggestedBy && incomplete(g, s)).map(s => [g, s.id]));
    const todo = restantes();
    if (!todo.length) { $('y-status').textContent = 'Aucune proposition incomplète.'; return; }
    $('y-status').textContent = 'Recherche pour ' + todo.length + ' proposition(s)…';
    await Promise.all(todo.map(([g, id]) => aCompleter(g, id)));
    $('y-status').textContent = 'Terminé : ' + restantes().length + ' proposition(s) encore incomplète(s).';
  };
  /* Cartes repliables des réglages : état gardé sur l'appareil */
  document.querySelectorAll('details.card').forEach(d => {
    const k = 'tclp-ouvert-' + d.id;
    try { d.open = localStorage.getItem(k) === '1'; } catch (e) {}
    d.addEventListener('toggle', () => { try { localStorage.setItem(k, d.open ? '1' : '0'); } catch (e) {} });
  });
  /* Barème du blind test */
  function renderBscore() { const b = bscore(); $('bs-t').value = b.t; $('bs-a').value = b.a; $('bs-1').value = b.b[0] || 0; $('bs-2').value = b.b[1] || 0; $('bs-3').value = b.b[2] || 0; }
  renderBscore();
  ['bs-t', 'bs-a', 'bs-1', 'bs-2', 'bs-3'].forEach(id => $(id).onchange = () => {
    const n = id => Math.max(0, Math.min(20, Math.round(Number($(id).value) || 0)));
    data.settings.blindScore = { t: n('bs-t'), a: n('bs-a'), b: [n('bs-1'), n('bs-2'), n('bs-3')] };
    renderBscore(); applyBlind(); sendScene(); render();
  });
  $('d-pause').value = String(data.settings.pauseEvery);
  $('d-pause').onchange = e => { data.settings.pauseEvery = Number(e.target.value); save(); };
  $('d-title').value = data.settings.title; $('d-sub').value = data.settings.sub;
  $('d-title').onchange = e => { data.settings.title = e.target.value; save(); if (scene.mode === 'home') sendScene(); };
  $('d-sub').onchange = e => { data.settings.sub = e.target.value; save(); if (scene.mode === 'home') sendScene(); };
  $('d-home').onclick = goHome;
  $('d-lobby').onclick = () => { if (needTv()) return; send({ t: 'pause' }); setScene({ mode: 'lobby' }); };

  /* ---------- Reprise après rechargement de la page ----------
     Le téléphone peut recharger la page (mise en veille, retour arrière…) : la partie en cours est gardée 3 h. */
  const SESSION = 'tclp-session-v1';
  let resume = null;                 // à faire une fois reconnecté à la TV
  function saveSession() {
    try {
      localStorage.setItem(SESSION, JSON.stringify({ at: Date.now(), room, L, Q, KV, kPass, jeu: jeuCourant, lancee: lancee[scene.mode] || null,
        scene: Object.assign({}, scene, { banner: null }), B: B && Object.assign({}, B, { revealTimer: undefined }) }));
    } catch (e) {}                   // stockage plein : la partie continue, sans reprise possible
  }
  // Chanson en cours qui n'est plus dans sa liste : reprise elle aussi après un rechargement
  function lireLancees() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION) || 'null');
      if (s && s.jeu in lancee && s.room === room && Date.now() - s.at <= 3 * 3600 * 1000) jeuCourant = s.jeu;
      if (s && s.lancee && s.scene && s.scene.mode in lancee && s.room === room && Date.now() - s.at <= 3 * 3600 * 1000) lancee[s.scene.mode] = s.lancee;
    } catch (e) {}
  }
  function forgetSession() { Object.keys(lancee).forEach(g => { lancee[g] = null; }); jeuCourant = null; cancelQuiz(); clearTimeout(kvT); KV = null; kPass = TCLP.uid(); clearTimeout(miseT); B = null; L = null; scene = { mode: 'home' }; sendScene(); }
  function restoreSession() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SESSION) || 'null'); } catch (e) {}
    if (!s || !s.scene || s.room !== room || Date.now() - s.at > 3 * 3600 * 1000) return;
    const mode = s.scene.mode;
    const cur = data[mode] ? cours(mode) : null;
    if (mode !== 'home' && mode !== 'lobby' && !cur) return;           // la chanson a disparu entre-temps
    scene = s.scene; B = s.B || null;
    if (mode === 'karaoke') { KV = s.KV && s.KV.votes && s.kPass ? s.KV : null; if (s.kPass) kPass = s.kPass; }
    if (B) {                                            // ancienne manche (avant les points automatiques) : rien n'est redonné
      B.revealTimer = null; B.fix = B.fix || {}; B.doneIds = B.doneIds || []; if (B.bz) bzOf();
      if (!B.applied) B.applied = B.awarded && B.results ? Object.fromEntries(Object.entries(B.results).map(([k, v]) => [k, v.pts || 0])) : {};
      if (!B.awarded && !B.open && !Object.keys(B.applied).length) applyBlind();
    }
    if (s.L && parsed && parsed.lines.length) { L = s.L; Q = s.Q || null; $('l-prop').value = L.proposal || ''; chronoArme(); }
    if (cur) $('now-label').innerHTML = ({ karaoke: 'Karaoké', blind: 'Blind test', lyrics: 'Paroles' })[mode] + ' : <b>' + esc(songLine(cur)) + '</b>';
    if (mode === 'blind') $('b-now').innerHTML = '▶ ' + extrait() + '. ' + blindLabel();
    resume = () => {
      armQuiz(); chronoArme(); kvArme();
      // révélation ou verdict qui attendaient un minuteur au moment du rechargement
      if (scene.mode === 'blind' && B && B.open) { checkAutoReveal(); bzArme(); }
      if (scene.mode === 'lyrics' && L && L.check && !L.verdict && L.hideIndex != null) { L.verdict = (L.check.words ? L.check.words.every(r => r.ok) : verifierMots(L.check.proposal).win) ? 'good' : 'bad'; pushLyrics(); }
    };
  }

  /* ---------- Rendu ---------- */
  // P30 : la liste d'un jeu et la base ne sont dessinées que si leur onglet est affiché (changer d'onglet appelle render())
  function render() {
    if (SGAMES[tab]) renderList(tab);
    if (tab === 'data') { renderBase(); renderMajLiens(); }
    renderKOffset(); renderKNote(); renderSessions(); renderPropos(); renderUndo(); renderJournal();
    $('k-suggest').textContent = data.settings.suggestOpen === false ? '🙋 Propositions : fermées' : '🙋 Propositions : ouvertes';
    $('k-lyrics').textContent = data.settings.kLyrics ? '📝 Paroles .lrc : affichées' : '📝 Paroles .lrc : masquées';
    teamButtons($('b-teams')); teamButtons($('l-teams'));
    renderTeams(); renderPlayers(); renderBlindPanel(); renderBuzz(); renderHost(); renderHideBtn();
    if (tab === 'lyrics') renderLyricsPanel();
    renderLevels();
    laterStep();
  }

  function demarrer(paroles = true) {
    // Restaure la chanson de la manche « Paroles » sans rien envoyer
    lireLancees();
    if (cours('lyrics')) { parsed = TCLP.parseLrc(cours('lyrics').lrc); if (parsed.lines.length) { L = null; newRound(false); } }
    restoreSession();
    if (paroles && harmoniser()) save();                             // copies d'une même chanson : une seule fiche
    render();
    if (!synchro.config().pause) reessayer();
    setMode('karaoke');
    appliquerSoiree();
    connect();
    TCLP.keepAwake();
  }
  /* Petite base : tout est déjà lu, on démarre tout de suite. Sinon, on attend les paroles d'IndexedDB (quelques dizaines de ms).
     Si elles restent illisibles, l'appli démarre sans elles : elles ne sont ni effacées ni synchronisées (s.lrcRef, voir stock.js). */
  if (!TCLP_STOCK.attente(data).length) demarrer();
  else combler().catch(() => new Promise(r => setTimeout(r, 800)).then(combler)).then(() => demarrer(), e => {
    demarrer(false); J.log('info', 'Paroles illisibles dans IndexedDB : ' + (e && e.message || e));
    alertMsg('⚠ Paroles momentanément illisibles sur cet appareil. Elles ne sont pas perdues : fermez les autres onglets de l\'appli, puis rechargez la page.', true);
  });
  setTimeout(() => TCLP_STOCK.menage(STORE), 60000);
})();

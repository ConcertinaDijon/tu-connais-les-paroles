/* Télécommande de l'animateur (3/12) — Joueurs sur leur téléphone : état envoyé, messages reçus, catalogue, propositions à compléter, note du karaoké.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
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
/* Proposer pendant une session (P39) : la règle est individuelle. Pendant une manche (extrait de blind test, ligne à trouver au TCLP), seul celui
   qui n'a plus rien à répondre peut proposer. pid null = joueur inconnu : fermé pendant toute manche. */
const enManche = () => !!blindListening() || (scene.mode === 'lyrics' && !!L && !(L.revealAll || L.continued));
function resteARepondre(pid) {                             // '' = il a fini (ou ne joue pas), sinon la raison
  if (scene.mode === 'blind') {
    if (!B || !B.open || pid && pid === ownerOf('blind')) return '';
    if (!pid) return 'Blind test en cours : tu pourras proposer une chanson dès que tu auras trouvé, ou après la révélation.';
    if (buzzOn()) return bzReste(bzOf()).length ? 'Blind test en cours : tu pourras proposer une chanson quand le titre sera trouvé, ou après la révélation.' : '';
    const e = blindEff(pid), a = B.answers[pid];           // à l'écrit, une réponse validée ne se complète plus ; au micro, si
    return blindDone(pid) || (e && (e.t || e.a) && a && !a.voice) ? '' : 'Blind test en cours : tu pourras proposer une chanson dès que tu auras trouvé, ou après la révélation.';
  }
  if (!pid) return 'Une manche « Tu connais les paroles ? » est en cours : patiente un peu.';
  if (L.mises && L.mises.open) return L.mises.bets[pid] != null ? '' : 'Choisis d\'abord ta mise dans l\'onglet Jeu : tu pourras proposer une chanson juste après.';
  if (Q) return !Q.open || Q.answers[pid] ? '' : 'Réponds d\'abord au quiz dans l\'onglet Jeu : tu pourras proposer une chanson juste après.';
  if (L.hideIndex == null || L.check || !candIds().includes(pid)) return '';
  const fait = chacun() ? L.multi && (L.multi.res || (L.multi.rep || {})[pid]) : lmode() === 'equipe' ? L.propDe : L.envoye === pid;
  return fait ? '' : 'C\'est à toi de jouer : envoie d\'abord ta réponse dans l\'onglet Jeu, tu pourras proposer une chanson juste après.';
}
/* Pendant une manche, la réponse à une proposition ne dit jamais si la chanson est déjà dans la liste (elle pourrait être celle qui passe, ou
   une des suivantes) : même message pour tous. Chansons ignorées parce que déjà là : comptées ici pour la limite et les doublons. */
let discretes = {};
const discretesDe = pid => discretes[pid] || (discretes[pid] = []);
function suggestRule(pid) {
  if (data.settings.suggestOpen === false) return { ok: false, reason: 'Les propositions sont fermées pour le moment.' };
  if (scene.mode === 'karaoke') {
    const cur = cours('karaoke');
    if (pid && cur && !cur.done && !cur.tous && chanteursDe(cur).includes(pid)) return { ok: false, reason: 'Tu es en train de chanter : laisse les autres proposer !' };
    return { ok: true };
  }
  const r = enManche() ? resteARepondre(pid) : '';
  return r ? { ok: false, reason: r } : { ok: true };
}
/* Langue d'une chanson (P25) : song.lang si l'animateur l'a choisie, sinon celle des listes fournies (TCLP_LANGUES), sinon français. */
const languesListes = new Map(Object.entries(typeof TCLP_LANGUES === 'undefined' ? {} : TCLP_LANGUES).flatMap(([l, t]) => t.map(x => { const [titre, artiste] = x.split('|'); return [TCLP.simplify(titre) + '|' + TCLP.simplify(artiste), l]; })));
const langAuto = s => languesListes.get(TCLP.simplify(s && s.title) + '|' + TCLP.simplify(s && s.artist)) || 'fr';
const langDe = s => s && TCLP.LANGUES[s.lang] ? s.lang : langAuto(s);
function schedulePush() { clearTimeout(pushT); pushT = setTimeout(pushPlayers, 150); }
const FILE_MAX = 40;                                    // chansons de la file du karaoké envoyées aux joueurs
function pushPlayers() {
  if (!enManche()) discretes = {};
  if (!conn || !conn.open) return;
  let blind = null;
  if (scene.mode === 'blind' && scene.blind && B) {
    const s = cours('blind') || {}, rev = !!scene.blind.revealed;
    blind = { key: B.key, n: B.n, lang: langDe(s), open: B.open, revealed: rev, own: ownerOf('blind'), title: rev ? s.title || '' : null, artist: rev ? s.artist || '' : null,
      results: Object.fromEntries(Object.values(blindResults()).map(r => [r.id, { t: r.t, a: r.a, pts: r.pts, brut: r.brut, bonus: r.bonus, rank: r.rank, eq: r.eq ? 1 : undefined, rep: r.rep }])), buzz: buzzVue(), sursis: sursisVue() };
  }
  const file = data.karaoke.map((s, i) => ({ title: s.title || (s.yt ? 'Vidéo ' + s.yt : 'Sans titre'), artist: s.artist || '', by: s.singer || '', pid: s.suggestedBy || '',
    avec: s.tous ? [] : s.singers || [], cur: i === data.cur.karaoke, done: !!s.done || (i !== data.cur.karaoke && dansPartie(s)), pending: isPending(s) })).filter(q => !q.done);
  // P31 : une longue liste karaoké partait en entier à chaque joueur, à chaque message. Restent le début, la chanson en cours et
  // celles d'un joueur, avec leur rang (n) ; queueN = longueur réelle de la file.
  const queue = file.map((q, i) => Object.assign(q, { n: i + 1 })).filter(q => q.n <= FILE_MAX || q.cur || q.pid || q.avec.length);
  const board = playersArr().filter(p => p.pseudo && (p.online || p.score > 0)).sort((a, b) => b.score - a.score)
    .map(p => ({ id: p.id, pseudo: p.pseudo, avatar: p.avatar, score: p.score, sc: scOf(p), jokers: p.jokers || {}, on: !!p.online, eq: (eqDe(p.id) || {}).id || '', em: p.em || {} }));
  const quiz = scene.mode === 'lyrics' && Q ? { key: Q.key, n: (data.cur.lyrics || 0) + 1, open: Q.open, choices: Q.choices, left: quizLeft(), answer: Q.open ? null : Q.answer, results: Q.results } : null;
  const curK = cours('karaoke');
  const ses = Object.entries(sessions()).filter(([, c]) => c && c.active).sort((a, b) => (b[1].startedAt || 0) - (a[1].startedAt || 0))[0];
  send({ t: 'pstate', state: { mode: scene.mode, teams: equipesVue(), prep: prepVue(), jeu: ses ? { g: ses[0], at: ses[1].startedAt || 0 } : null, quiz, blind, queue, queueN: file.length, board, suggestOpen: data.settings.suggestOpen !== false, suggest: Object.assign(suggestRule(null), { manche: enManche(), par: Object.fromEntries(playersArr().filter(p => p.pseudo && p.online).map(p => [p.id, suggestRule(p.id).reason || ''])) }),
    singing: scene.mode === 'karaoke' && curK && !curK.done && !curK.tous ? chanteursDe(curK) : [],
    react: reactRule(), verrous: verrousVue(),
    lown: scene.mode === 'lyrics' ? ownerOf('lyrics') : null,
    lcand: scene.mode === 'lyrics' && L && candIds().length && L.hideIndex != null && !(chacun() && Q) ? { pid: candIds()[0], ids: candIds(), mode: chacun() ? 'tous' : lmode(), mise: L.mises ? L.level : '', key: candKey(), lang: langDe(cours('lyrics')), open: !L.check && !L.revealAll && !L.continued, chrono: chronoVue(),
      prop: lmode() === 'equipe' ? L.propDe || null : null, res: chacun() && multiRes() || null, eq: lmode() === 'equipe' && (equipe(data.lteq) || {}).name || '', ...lcandSize() } : null,
    mises: scene.mode === 'lyrics' && L && L.mises ? misesVue() : null, choix: scene.mode === 'choix' ? choixVue() : null, kvote: kvVue(), partie: partieVue(), fin: scene.mode === 'fin' ? scene.fin : null } });
  joueursTel().forEach(p => envoyerProps(p.id));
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
  if (m.t === 'prep') { onPrep(pid, m); return; }
  if (m.t === 'equipe' || m.t === 'eqMode') { onEquipe(pid, m); return; }
  if (m.t === 'mise') { onMise(pid, m); return; }
  if (m.t === 'choix') { onChoix(pid, m); return; }
  if ((m.t === 'answer' || m.t === 'voice') && buzzOn() && B && B.open) {   // mode buzzer : on buzze puis on répond à voix haute
    if (m.t === 'answer') toPlayer(pid, { t: 'ackAnswer', ok: false, key: B.key, reason: 'Mode buzzer : touche 🔔 puis réponds à voix haute.' });
    return;
  }
  if (m.t === 'saisie') { if (B && m.key === B.key && !buzzOn()) onSaisie(pid, !!m.on); return; }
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
  if (m.t === 'mesProps') { envoyerProps(pid, true); return; }
  if (m.t === 'suggestDel') { onSuggestDel(pid, p, m); return; }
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
    if (enManche() && game !== 'karaoke') return proposerDiscret(pid, p, m, { game, title, artist, yt, deja, nak });
    const theme = deja ? themeDe(deja) : '', dansTheme = theme ? ` (thématique « ${theme} »)` : '';
    if (deja && dejaJouee(game, deja)) return nak('Cette chanson a déjà été jouée' + dansTheme + '.');
    if (deja && deja.suggestedBy) return nak((deja.suggestedBy === pid ? 'Tu as déjà proposé cette chanson' : (deja.proposePar || 'Un autre joueur') + ' a déjà proposé cette chanson') + dansTheme + '.');
    if (!deja && dansPartie({ title, artist, yt })) return nak('Cette chanson a déjà été jouée dans cette partie.');
    const mine = Object.keys(SGAMES).flatMap(g => data[g].filter(x => !x.done && !dejaJouee(g, x) && x.suggestedBy === pid)).length + discretesDe(pid).length;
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
    const { s, catOk } = ajouterProposition(pid, p, m, { game, title, artist, yt });
    const pos = data[game].filter(x => x.suggestedBy && !x.done && !x.joue).length;
    toPlayer(pid, { t: 'ackSuggest', ok: true, pos, jeu: SGAMES[game] });
    notice(`🆕 ${p.pseudo} propose « ${title}${artist ? ' — ' + artist : ''} » (${SGAMES[game]}${catOk ? ' · 🏷 ' + catOk : ''}${s.singer && s.singer !== p.pseudo ? ' · 🎤 ' + s.singer : ''})`);
    aCompleter(game, s.id, pid);
  }
}
function ajouterProposition(pid, p, m, { game, title, artist, yt }) {
    const ses = sessions()[game], cat = clip(m.cat, 80), catOk = cat && catThemes(game).has(cat) ? cat : '';
    const s = { id: TCLP.uid(), yt: yt || '', title, artist, start: 0, singer: game === 'karaoke' ? p.pseudo : '', suggestedBy: pid, proposePar: p.pseudo,
      duration: 0, lrc: '', session: ses && ses.active && ses.name ? ses.name : PROPOSITIONS };
    if (game === 'karaoke') poserChanteurs(s, m.sing, pid);
    stat(pid, 'pr');
    if (catOk) { s.catProp = catOk; if (catOk !== s.session) s.aussi = [catOk]; }      // jouée comme les autres propositions, et rangée aussi dans la catégorie choisie
    data[game].push(s); synchro.autoriser(synchro.nom(s));
    save(); render();
    return { s, catOk };
}
// Proposition pour le blind test ou le TCLP pendant une manche : rien dans la réponse, ni dans son délai, ne dépend de la liste de l'animateur
function proposerDiscret(pid, p, m, { game, title, artist, yt, deja, nak }) {
  const cur = cours(game), l = discretesDe(pid), encours = Object.keys(SGAMES).flatMap(g => data[g].filter(x => !x.done && !dejaJouee(g, x))).filter(x => x.suggestedBy === pid && !l.some(y => y.id === x.id));
  if (l.some(x => x.game === game && memeTitre(x, title, artist)) || (deja && deja !== cur && deja.suggestedBy === pid)) return nak('Tu as déjà proposé cette chanson.');
  if (encours.length + l.length >= MAX_PENDING) return nak(`Tu as déjà ${MAX_PENDING} chansons en attente : laisse les autres proposer.`);
  if (dansPartie({ title, artist, yt })) return nak('Cette chanson a déjà été jouée dans cette partie.');
  let s = null;
  if (!deja) s = ajouterProposition(pid, p, m, { game, title, artist, yt }).s;
  else if (deja !== cur && !deja.suggestedBy && !dejaJouee(game, deja)) { deja.suggestedBy = pid; deja.proposePar = p.pseudo; deja.rattachee = true; stat(pid, 'pr'); s = deja; save(); render(); }
  l.push({ game, title, artist, id: s ? s.id : '', cle: TCLP.uid() });
  toPlayer(pid, { t: 'ackSuggest', ok: true, jeu: SGAMES[game], discret: true });
  notice(hostOn() ? `🙋 ${p.pseudo} propose une chanson (${SGAMES[game]}).` : `🙋 ${p.pseudo} propose « ${title}${artist ? ' — ' + artist : ''} » (${SGAMES[game]})${deja ? ' : déjà dans la liste, on ne le lui dit pas pendant la manche' : ''}.`);
  if (s && incomplete(game, s)) aCompleter(game, s.id, null);
}

/* Mes propositions (demande de LiLoo, 01/01/2027) : chaque joueur voit les siennes, pas encore jouées, et peut les retirer.
   {t:'mesProps'} (demande) → {t:'mesProps', l:[{id, jeu, title, artist, etat, cat}]}, renvoyé à lui seul à chaque changement ; {t:'suggestDel', id}.
   Proposée pendant une manche : titre tel que tapé, sans état, pour ne rien dire de la liste de l'animateur (voir discretes). */
const propsVues = {};                                   // pid → dernière liste envoyée (texte)
function propsDe(pid) {
  const l = [], dis = discretesDe(pid);
  for (const g of Object.keys(SGAMES)) {
    for (const s of data[g]) if (s.suggestedBy === pid && !dejaJouee(g, s) && s !== cours(g) && !dis.some(x => x.id === s.id)) l.push({ id: s.id, jeu: SGAMES[g], title: s.title, artist: s.artist || '', etat: incomplete(g, s) ? 'à compléter' : 'prête' });
    for (const [n, d] of demandes(g)) if (d.pid === pid) l.push({ id: 'cat:' + g + ':' + n, jeu: SGAMES[g], title: n, artist: '', etat: '', cat: true });
  }
  dis.forEach(x => l.push({ id: x.cle, jeu: SGAMES[x.game], title: x.title, artist: x.artist, etat: '' }));
  return l;
}
function envoyerProps(pid, force) {
  const l = propsDe(pid), h = JSON.stringify(l); if (!force && (propsVues[pid] || '[]') === h) return;
  propsVues[pid] = h; toPlayer(pid, { t: 'mesProps', l });
}
function onSuggestDel(pid, p, m) {
  const id = String(m.id || ''), dis = discretesDe(pid), k = dis.findIndex(x => x.cle === id);
  const oter = sid => { for (const g of Object.keys(SGAMES)) { const i = data[g].findIndex(s => s.id === sid && s.suggestedBy === pid && !dejaJouee(g, s) && s !== cours(g)); if (i >= 0) { retirerProposition(g, i); return true; } } return false; };
  let titre = '';
  if (k >= 0) { const x = dis.splice(k, 1)[0]; if (x.id) oter(x.id); titre = x.title; }
  else if (id.startsWith('cat:')) { const [, g, ...n] = id.split(':'), nom = n.join(':'), d = SGAMES[g] && demandesDe(g)[nom]; if (d && d.pid === pid) { delete demandesDe(g)[nom]; titre = nom; save(); render(); } }
  else { const x = propsDe(pid).find(y => y.id === id); if (x && oter(id)) titre = x.title; }
  toPlayer(pid, { t: 'ackSuggestDel', ok: !!titre, title: titre });
  if (titre) notice(hostOn() && enManche() ? '🙋 ' + p.pseudo + ' retire une proposition.' : '🙋 ' + p.pseudo + ' retire sa proposition « ' + titre + ' ».');
  envoyerProps(pid, true);
}

/* ---------- Catalogue pour proposer (P27) ----------
   Le téléphone du joueur ne charge pas js/listes.js : il demande ce qu'il affiche, par petits paquets, et ne reçoit que des titres et
   des artistes (ni lien ni paroles), par ordre alphabétique pour ne pas trahir l'ordre du blind test.
   {t:'cat', n, game}               → {t:'cat', n, game, fams:[{nom, l:[[catégorie, nb]]}]}
   {t:'cat', n, game, theme, de}    → {t:'cat', n, game, theme, de, total, l:[[titre, artiste]]}   (CAT_PAGE titres à la fois)
   {t:'cat', n, game, q}            → {t:'cat', n, game, q, total, l:[[titre, artiste, catégorie]]} (CAT_MAX résultats)
   n = numéro de la demande, renvoyé tel quel ; closed = raison quand les propositions sont fermées (blind test en cours…). */
const CAT_PAGE = 60, CAT_MAX = 40, CAT_AUTRES = 'Autres chansons de l\'animateur';
const catCache = {};                                    // pendant une manche (P39) : listes fournies seulement, sans celles de l'animateur, qui trahiraient les chansons à venir
const cleTitre = (t, a) => TCLP.simplify(t || '') + '|' + TCLP.simplify(a || '');
function catThemes(game, seules) {                              // Map catégorie → [{title, artist, k}] : listes fournies + base de l'animateur
  const cle = game + (seules ? ':seules' : ''), c = catCache[cle]; if (c && Date.now() - c.at < 5000) return c.m;
  const m = new Map(), vus = new Set(), g = game === 'lyrics' ? 'tclp' : game;
  const mettre = (nom, title, artist) => {
    const k = cleTitre(title, artist); vus.add(k);
    if (!m.has(nom)) m.set(nom, new Map());
    if (!m.get(nom).has(k)) m.get(nom).set(k, { title, artist: artist || '', k });
  };
  LLIST.forEach(t => (g === 'blind' ? t.blind : allTitles(t, g)).forEach(l => { const s = champsLigne(l); if (s.title && !synchro.estBannie(s)) mettre(t.nom, s.title, s.artist); }));
  const groupes = new Set([PROPOSITIONS, 'Tous les thèmes', ...LFAM.map(f => f.nom)]), reste = [];     // familles chargées entières : leurs titres sont déjà dans leurs thèmes
  if (!seules) synchro.toutes(game).forEach(s => {
    if (!s.title || synchro.estBannie(s)) return;
    const noms = [s.session, ...(s.aussi || [])].filter(n => n && !groupes.has(n));
    if (noms.length) noms.forEach(n => mettre(n, s.title, s.artist)); else reste.push(s);
  });
  reste.forEach(s => { if (!vus.has(cleTitre(s.title, s.artist))) mettre(CAT_AUTRES, s.title, s.artist); });
  const r = new Map([...m].map(([nom, l]) => [nom, [...l.values()].sort((a, b) => a.title.localeCompare(b.title, 'fr'))]));
  catCache[cle] = { at: Date.now(), m: r };
  return r;
}
function catFamilles(game, seules) {
  const m = catThemes(game, seules), dans = new Set(), l = LFAM.map(f => ({ nom: f.nom, l: f.ids.map(id => (LLIST.find(t => t.id === id) || {}).nom).filter(n => m.has(n)) }));
  l.forEach(f => f.l.forEach(n => dans.add(n)));
  l.push({ nom: '📋 Listes de l\'animateur', l: [...m.keys()].filter(n => !dans.has(n)) });
  return l.filter(f => f.l.length).map(f => ({ nom: f.nom, l: f.l.map(n => [n, m.get(n).length]) }));
}
function onCat(pid, m) {
  const game = SGAMES[m.game] ? m.game : 'karaoke', r = { t: 'cat', n: m.n, game };
  const rule = suggestRule(pid); if (!rule.ok) return toPlayer(pid, Object.assign(r, { closed: rule.reason }));
  const seules = enManche() && game !== 'karaoke', themes = catThemes(game, seules);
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
  toPlayer(pid, Object.assign(r, { fams: catFamilles(game, seules) }));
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
  if (pid && !(enManche() && game !== 'karaoke')) toPlayer(pid, { t: 'sgInfo', msg: manque ? `« ${s.title} » est ajoutée ; l'animateur doit encore trouver ${manque}.` : `✓ « ${s.title} » est prête !` });
}
const MAX_PENDING = 3;
const dansPartie = s => passee(s) && !(enManche() && cours(scene.mode === 'choix' ? 'lyrics' : scene.mode) && memeChanson(cours(scene.mode), s));
// Même chanson : titre identique (sans accents ni ponctuation) et artiste compatible (le joueur peut ne pas le donner)
const memeTitre = (x, titre, artiste) => TCLP.simplify(x.title || '') === TCLP.simplify(titre) && (!artiste || !x.artist || TCLP.fuzzy(artiste, x.artist, true) || TCLP.fuzzy(x.artist, artiste, true));
const themeDe = s => (s.session && s.session !== PROPOSITIONS ? s.session : '');
// Déjà jouée : passée (karaoké, blind test), marquée jouée, ou comptée dans la session de son jeu
// ou passée dans un autre jeu de la partie. Chanson en cours d'un autre jeu : non, la réponse à une proposition la dévoilerait.
const dejaJouee = (game, s) => !!s.joue || dansPartie(s) || (game !== 'lyrics' && !!s.done) || ((sessions()[game] || {}).played || []).includes(s.id);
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
// Chanson chantée : au karaoké, ou au blind test quand la TV affiche la suite des paroles (demande de LiLoo, 01/01/2027)
const kvChanson = () => scene.mode === 'karaoke' ? cours('karaoke') : scene.mode === 'blind' && scene.blind && scene.blind.chant && blindRevele() || null;
function kvNouveau() { closeKVote(true); KV = null; kPass = TCLP.uid(); kChoix = null; }      // nouveau passage : la notation est lancée par l'animateur (P26)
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
  const s = kvChanson(); if (!s) return [];
  const ids = kChoix && kChoix.song === s.id ? kChoix.pids : scene.mode === 'karaoke' ? chanteursDe(s) : [], ok = kvChanteurs().map(p => p.id);
  return ids.filter(id => ok.includes(id));
}
function kvVue() {                                      // pour la TV et les joueurs : jamais les notes de chacun
  if (!KV || !kvChanson()) return null;
  const v = kvVotants();
  return { key: KV.key, open: KV.open, singer: KV.singer, singers: kvS(), pseudo: kvNoms(), left: kvReste(), dur: KV.dur,
    noms: Object.fromEntries(kvS().map(id => [id, kvNom(id)])), n: Object.keys(KV.votes).filter(kvFini).length, sur: new Set([...v, ...Object.keys(KV.votes)]).size, result: KV.result };
}
const kvFini = id => kvS().every(x => (KV.votes[id] || {})[x] != null);      // ce votant a noté tous les chanteurs
const kvDit = r => kvS().filter(id => r.par[id]).map(id => (kvS().length > 1 ? kvNom(id) + ' ' : '') + fmt(r.par[id].avg)).join(' · ') + ' / 20';
function kvArme() { clearTimeout(kvT); if (KV && KV.open) kvT = setTimeout(() => closeKVote(false), Math.max(0, KV.fin + KV_GRACE - Date.now())); }
function openKVote() {
  const s = kvChanson(), pids = kvChoisis();
  if (!s || !pids.length || (KV && KV.open)) return;
  const dur = kvSec();
  KV = { key: TCLP.uid(), song: s.id, titre: s.title || '', singer: pids[0], singers: pids, open: true, dur, fin: Date.now() + dur * 1000, votes: {}, result: null };
  J.log('info', 'Karaoké : notation lancée (' + dur + ' s)');
  kvArme(); sendScene(); render();
}
// silent : une autre chanson ou un autre écran arrive ; les notes reçues comptent, sans bandeau. L'appelant renvoie la scène.
function closeKVote(silent) {
  if (!KV || !KV.open) return;
  clearTimeout(kvT); KV.open = false;
  const V = Object.values(KV.votes), sp = data.players[kvS()[0]], par = {};
  for (const id of kvS().filter(x => data.players[x])) {
    const v = V.map(x => x[id]).filter(n => n != null); if (!v.length) continue;
    const avg = Math.round(v.reduce((a, b) => a + b, 0) / v.length * 2) / 2; par[id] = { avg, n: v.length };
    noterKar(id, avg, kPass);
    const st = data.players[id].st || (data.players[id].st = {}); (st.kn || (st.kn = {}))[KV.song] = { n: avg, t: KV.titre || '' };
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
  const s = kvChanson(), open = !!(KV && KV.open), carte = $('k-note'), ici = s && scene.mode === 'blind' ? $('b-chant-note') : $('k-note-place');
  if (carte.parentNode !== ici) ici.appendChild(carte);          // une seule carte, déplacée dans l'onglet où l'on chante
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

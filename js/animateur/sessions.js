/* Télécommande de l'animateur (6/12) — Sessions par thème, propositions à lancer, partie, fin de soirée et test des vidéos.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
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
      <div class="row" style="margin-top:6px"><button class="btn g" id="sess-go-${g}">▶ Démarrer la session</button><button class="btn g hidden" id="sess-re-${g}">↩ Reprendre la session</button><button class="btn" id="sess-end-${g}">🏁 Terminer</button><button class="btn" id="sess-pause-${g}">⏸ Bilan provisoire</button><button class="btn" id="sess-tv-${g}" title="Afficher les thèmes sur la TV : on choisit avec les flèches et OK de la télécommande de la TV">📺 Choisir sur la TV</button><button class="btn sess-plus" id="sess-plus-${g}" aria-expanded="false">🎬 Changer de thème</button></div>
      <div class="muted" id="sess-st-${g}"></div><div class="alert hidden" id="sess-ask-${g}" style="margin:8px 0 0"></div>
      <div class="ts-bar"><input type="search" id="sess-q-${g}" placeholder="🔎 Chercher un thème" autocomplete="off"><label class="inline"><input type="checkbox" id="sess-neuf-${g}"> Pas encore joués</label><button class="btn s" id="sess-rnd-${g}" title="Choisir un thème au hasard parmi ceux pas encore joués">🎲 Au hasard</button></div>
      <div id="sess-tiles-${g}" class="ts-fams"></div></div>`);
    $('sess-go-' + g).onclick = () => startSession(g, $('sess-sel-' + g).value);
    $('sess-re-' + g).onclick = () => { if (!needTv()) reprendreSession(g); };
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
    $('sess-st-' + g).textContent = c && c.active ? '▶ Session en cours : ' + (c.name || 'toutes les chansons') + ((c.played || []).length ? ' (' + nbJouees(c) + ')' : '') : c && c.endedAt ? '✔ Dernière session terminée : ' + (c.name || 'toutes les chansons') : 'Aucune session lancée. Chaque liste chargée forme sa propre session.';
    $('sess-re-' + g).classList.toggle('hidden', !reprenable(g));
    $('sess-go-' + g).textContent = c && c.active && (c.name || '') === sel.value && (c.played || []).length ? '▶ Continuer la session' : '▶ Démarrer la session';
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
  const av = sessions()[game];
  if (av && av.active && (av.name || '') === (name || '') && (av.played || []).length) return reprendreSession(game);      // déjà en cours : on continue
  const neuves = list.filter(s => !passee(s)).length;
  if (!neuves) { alert('Toutes les chansons de ce thème sont déjà passées dans cette partie. Choisissez un autre thème, ou lancez une nouvelle partie (bouton ▶ Partie).'); return; }
  const base = {}; playersArr().forEach(p => base[p.id] = scOf(p)[game]);
  sessions()[game] = { name, base, active: true, startedAt: Date.now(), vu: Date.now(), rangs: playersArr().some(p => p.score) ? rangsNow() : null, rangsN: -1 };
  if (name) delete demandesDe(game)[name];                                  // catégorie demandée par un joueur : la voilà
  themesInfo(game)[name || ''] = { at: Date.now(), played: [] };            // avancement du thème (tuiles)
  if (game !== 'lyrics') list.forEach(s => s.done = false);
  else data.lv = { i: 0, played: [] };
  data.cur[game] = null; lancee[game] = null;
  if (game === 'lyrics') { oublierChoix(); L = null; }
  if (game === 'blind') espacerBlind(s => !name || estDans(s, name));
  save();
  send({ t: 'pause' });
  const bin = modeP() === 'binomes' && game !== 'karaoke' && tirerBinomes();
  setScene({ mode: 'home', prep: prepVide(game, name, neuves), binomes: bin ? equipesOn().map(t => ({ coul: t.coul, ids: membres(t.id) })) : null, title: '🎬 ' + (name || SGAMES[game]), sub: SGAMES[game] + ' · ' + neuves + ' chanson' + (neuves > 1 ? 's' : '') });
  announce(game, name, neuves);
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
/* Bilan provisoire (demande de LiLoo, 01/01/2027) : classement général, avec les places gagnées (flèche verte) ou perdues (rouge) depuis le bilan
   précédent, ou depuis le début de la session au premier. c.rangs = {pid: place} au dernier bilan, c.rangsN = chansons jouées à ce moment-là,
   c.rangsAv = places auxquelles on compare (gardées si le bilan est réaffiché sans nouvelle chanson). Pas de flèche pour un nouveau joueur. */
function rangsNow() { const l = playersArr().filter(p => p.pseudo); return Object.fromEntries(l.map(p => [p.id, 1 + l.filter(q => r2(q.score || 0) > r2(p.score || 0)).length])); }
function bilanRows(game, c) {
  const n = (c.played || []).length, rangs = rangsNow();
  if (c.rangsN !== n) { c.rangsAv = c.rangs || null; c.rangs = rangs; c.rangsN = n; }
  const av = c.rangsAv || {};
  return sessionRows(game, c).map(r => Object.assign(r, { score: r2(data.players[r.id].score || 0) })).sort((a, b) => b.score - a.score || b.delta - a.delta).map(r => Object.assign(r, { rang: rangs[r.id], mv: av[r.id] ? av[r.id] - rangs[r.id] : null }));
}
// Pause : les scores s'affichent sur la TV, la session continue
function showPause(game) {
  const c = sessions()[game]; if (!c || !c.active) return;
  closeKVote(true);
  const rows = bilanRows(game, c);
  c.pauseAt = (c.played || []).length; save();
  send({ t: 'pause' });
  setScene({ mode: 'recap', recap: { name: c.name || SGAMES[game], game: SGAMES[game], rows, pause: true } });
  $('now-label').textContent = 'Bilan provisoire : ' + (c.name || SGAMES[game]);
  render();
}
const paused = () => scene.mode === 'recap' && !!(scene.recap && scene.recap.pause);
function countPlayed(game, s) {
  const c = sessions()[game]; if (!c || !c.active || !inSession(game, s)) return;
  c.vu = Date.now();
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
  // Onglet caché (l'animateur joue dans l'autre) : pas de question, personne ne la verrait ; le bilan s'affiche. De même si Chrome bloque les
  // questions de la page (« Empêcher cette page d'ouvrir d'autres boîtes de dialogue ») : confirm() répond alors non aussitôt, sans rien montrer.
  const t0 = Date.now();
  if (!document.hidden && !confirm(n + ' chansons jouées : afficher le bilan provisoire sur la TV ?') && Date.now() - t0 > 100) return false;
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
// Une proposition retirée, par l'animateur (🗑) ou par le joueur qui l'a faite (onglet « Proposer », « Mes propositions »)
function retirerProposition(g, i) {
  const s = data[g][i]; if (!dejaJouee(g, s)) stat(s.suggestedBy, 'pr', -1);
  if (s.rattachee) { ['suggestedBy', 'proposePar', 'singers', 'tous', 'rattachee'].forEach(k => delete s[k]); if (g === 'karaoke') s.singer = ''; }      // chanson de l'animateur : elle reste dans la liste
  else { rangerBase(g, data[g].splice(i, 1)); if (data.cur[g] === i) data.cur[g] = null; else if (data.cur[g] > i) data.cur[g]--; }
  save(); render();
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
    retirerProposition(g, i);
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
  playersArr().forEach(p => { p.score = 0; p.sc = { blind: 0, lyrics: 0, karaoke: 0 }; delete p.jokers; delete p.st; delete p.kar; delete p.rx; }); delete data.joues; kPass = TCLP.uid();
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
  data.histo = [];                                       // nouvelle partie : toutes les chansons peuvent repasser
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

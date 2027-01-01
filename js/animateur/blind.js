/* Télécommande de l'animateur (8/12) — Jeu Blind test : buzzer, animateur qui joue aussi, extraits et révélation.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
/* ---------- Buzzer du blind test (P17, revu en P21) ----------
   Facultatif (data.settings.buzzer, désactivé par défaut). Le joueur touche 🔔 sur sa page ({t:'buzz', key}) ; c'est CE téléphone
   (l'animateur) qui décide de l'ordre, à l'heure de réception : le premier buzz gagne la main (musique en pause), les suivants attendent dans
   la file (demande de LiLoo, 01/01/2027) et répondent à leur tour, sans reprise de la musique, tant qu'il reste quelque chose à trouver.
   B.bz = {cur, ms, until, j, found, last, cool, tries, saw, file} : file = [{pid, at}] dans l'ordre des buzz (at = heure de réception),
     cur = joueur qui a la main, until = fin de son temps pour répondre (heure de ce téléphone, 0 = l'animateur juge déjà),
     fini = temps écoulé : le joueur ne répond plus, le tour attend le jugement de l'animateur (bzTemps, demande de LiLoo, 01/01/2027),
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
const bzNew = () => ({ cur: null, ms: 0, until: 0, j: {}, found: { t: null, a: null }, last: null, cool: {}, tries: {}, saw: false, file: [] });
function bzOf() {
  if (!B) return null;
  const z = B.bz || (B.bz = bzNew());
  if (!z.found) {                               // manche enregistrée avant P21 ({ok, locked, ko})
    z.found = { t: z.ok || null, a: z.ok && songHasArtist() ? z.ok : null };
    z.j = {}; z.cool = {}; z.tries = {}; z.last = null; z.until = 0; z.saw = false; delete z.ok; delete z.locked; delete z.ko;
  }
  if (!z.file) z.file = [];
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
  return { cur: z.cur, left: z.cur && z.until ? Math.max(0, z.until - now) : null, fini: !!(z.cur && z.fini), sec: buzzSec(), ft: z.found.t, fa: z.found.a, art: songHasArtist(),
    last: z.last, cool, nob, file: z.file.map(x => x.pid) };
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
  const rang = z.file.findIndex(x => x.pid === pid); if (rang >= 0) return toPlayer(pid, { t: 'ackBuzz', ok: true, key: B.key, pos: rang + 1 });
  const wait = Math.ceil(((z.cool[pid] || 0) - Date.now()) / 1000);
  if (wait > 0) return nak('Attends encore ' + wait + ' s avant de rebuzzer.');
  if (z.cur || z.last) return bzAttend(pid, Date.now());
  const tries = z.tries[pid] || 0;
  if (bzHold) {                                   // un buzz attend (joueur qui a déjà eu la main) : priorité à qui ne l'a pas encore eue
    if (bzHold.pid === pid) return;
    if (tries < bzHold.tries) { const h = bzHold; clearTimeout(h.timer); bzHold = null; takeBuzz(pid); bzAttend(h.pid, h.at); return; }
    return bzAttend(pid, Date.now());
  }
  if (tries > 0) {                                // a déjà eu la main sur ce titre : on attend un court instant les autres
    const key = B.key;
    bzHold = { pid, tries, at: Date.now(), timer: setTimeout(() => { bzHold = null; const y = bzOf(); if (B && B.key === key && B.open && y && !y.cur && !y.last && scene.mode === 'blind' && buzzOn()) takeBuzz(pid); else nak('Trop tard.'); }, BZ_HOLD) };
    return;
  }
  takeBuzz(pid);
}
// Un autre joueur a la main (ou le verdict s'affiche) : place dans la file, selon l'heure du buzz
function bzAttend(pid, at) {
  const z = bzOf(); z.file.push({ pid, at }); z.file.sort((a, b) => a.at - b.at);
  toPlayer(pid, { t: 'ackBuzz', ok: true, key: B.key, pos: z.file.findIndex(x => x.pid === pid) + 1 });
  renderBuzz(); sendScene(); render();
}
function bzSuivant() {                       // premier de la file encore connecté, ou null
  const z = bzOf(); let x;
  while ((x = z.file.shift())) { const p = data.players[x.pid]; if (p && p.online && !(z.saw && x.pid === hostPid())) return x; }
  return null;
}
function takeBuzz(pid, at) {
  const z = bzOf(), now = Date.now();
  z.cur = pid; z.ms = (at || now) - (B.t0 || now); z.until = now + buzzSec() * 1000; z.j = {}; z.last = null; z.fini = false; z.tries[pid] = (z.tries[pid] || 0) + 1;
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
  if (z.cur && z.until) bzTimer = setTimeout(() => { if (scene.mode === 'blind') bzTemps(); }, Math.max(0, z.until - Date.now()));
  if (z.last) bzSuite = setTimeout(bzReprise, z.last.at ? Math.max(0, z.last.at + BZ_VERDICT - Date.now()) : 0);
}
// Temps du joueur écoulé (demande de LiLoo, 01/01/2027) : il ne peut plus répondre, mais le tour attend le jugement de l'animateur, sans limite
function bzTemps() {
  const z = bzOf(); if (!z || !z.cur) return;
  z.until = 0; z.fini = true;
  notice('⏱ Temps écoulé pour ' + ((data.players[z.cur] || {}).pseudo || '?') + ' : jugez sa réponse.'); navigator.vibrate && navigator.vibrate([200, 100, 200]);
  renderBuzz(); sendScene(); render();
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
  z.cur = null; z.until = 0; z.j = {}; z.last = null; z.file = []; bzClear();
  renderBuzz(); sendScene(); render(); return true;
}
function bzReprise() {                       // après le verdict : révélation si tout est trouvé, sinon la musique reprend
  const z = B && bzOf(); if (!z || !z.last || !B.open || scene.mode !== 'blind') return;
  z.last = null;
  if (!bzReste(z).length) { revealBlind(true); return; }
  const suiv = bzSuivant(); if (suiv) { takeBuzz(suiv.pid, suiv.at); return; }          // la musique reste en pause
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
  const file = z && z.file.length ? '<div class="bz-file"><small>⏳ File d\'attente, dans l\'ordre des buzz :</small>' + z.file.map((x, i) => `<div>${i + 1}. ${av(x.pid)}<b>${nom(x.pid)}</b><button type="button" class="btn s" data-bzf="${esc(x.pid)}" aria-label="Retirer ${nom(x.pid)} de la file">✖</button></div>`).join('') + '</div>' : '';
  let h = '';
  if (z && z.cur) {
    const voir = s && hostHides(s) && !z.saw
      ? '<button class="btn" id="bz-voir">👁 Voir la réponse pour juger</button><p class="muted">Vous jouez aussi : après l\'avoir vue, vous ne pourrez plus buzzer sur ce titre.</p>'
      : s ? `<p>Réponse : <b>${esc(songLine(s))}</b></p>` : '';
    const lignes = bzReste(z).map(k => `<div class="bz-k"><span>${LIB[k]}</span>${z.j[k] != null ? `<b class="${z.j[k] ? 'ok' : 'ko'}">${z.j[k] ? '✓ juste' : '✗ faux'}</b>` : `<button class="btn ok" data-bzj="${k}" data-v="1">✓ Juste</button><button class="btn ko" data-bzj="${k}" data-v="0">✗ Faux</button>`}</div>`).join('');
    h = `<div class="bz-now">${av(z.cur)}<b>🔔 ${nom(z.cur)} a buzzé !</b> <span class="bz-left" id="bz-left"></span></div>${voir}${lignes}${bzReste(z).filter(k => z.j[k] == null).length > 1 ? '<button class="btn ko" id="bz-rien" style="width:100%">✗ Tout faux ou pas de réponse</button>' : ''}${file}`;
  } else if (z && z.last) {
    const L = z.last, quoi = [L.t && 'titre', L.a && 'artiste'].filter(Boolean).join(' et ');
    h = `<p>${av(L.id)} <b>${nom(L.id)}</b> : ${L.v === 'temps' ? '⏱ temps écoulé' : quoi ? '✔ ' + quoi + ' trouvé' + (L.t && L.a ? 's' : '') : '✘ faux'}. ${bzReste(z).length ? z.file.length ? 'Au suivant : <b>' + nom(z.file[0].pid) + '</b>…' : 'La musique reprend…' : 'Tout est trouvé : révélation…'}</p>${file}`;
  } else if (z && !bzReste(z).length) h = '<p>✔ Tout est trouvé. Révélez la réponse quand vous voulez.</p>';
  else if (z) h = '<p class="muted">En attente d\'un buzz… Un joueur peut rebuzzer quelques secondes après son tour.</p>';
  else if (buzzOn()) h = '<p class="muted">Les joueurs buzzent depuis leur téléphone : le premier met la musique en pause et a ' + buzzSec() + ' s pour répondre à voix haute. S\'il ne trouve pas, c\'est au suivant dans l\'ordre des buzz. Vous jugez le titre et l\'artiste séparément.</p>';
  $('b-buzz-aide').classList.toggle('hidden', !buzzOn() || hostOn());
  $('b-juge').classList.toggle('hidden', !h);            // tout en haut : juger sans faire défiler l'écran
  $('b-juge').parentNode.classList.toggle('tour', !!(z && (z.cur || z.last)));   // pendant un tour, le jugement passe avant le bloc de l'extrait
  $('b-buzz-etat').innerHTML = h ? h + etat() : '';
  $('b-buzz-etat').querySelectorAll('[data-bzj]').forEach(b => b.onclick = () => buzzJuge(b.dataset.bzj, b.dataset.v === '1'));
  $('b-buzz-etat').querySelectorAll('[data-bzf]').forEach(b => b.onclick = () => { const y = bzOf(); if (y) { y.file = y.file.filter(x => x.pid !== b.dataset.bzf); renderBuzz(); sendScene(); } });
  const rien = $('bz-rien'); if (rien) rien.onclick = () => { const y = bzOf(); if (y) finTour(y.fini ? 'temps' : 'juge'); };
  const voir = $('bz-voir'); if (voir) voir.onclick = () => { const y = bzOf(); if (y) { y.saw = true; y.until = 0; clearTimeout(bzTimer); saveSession(); renderBuzz(); sendScene(); } };
  bzLeft(); renderHost();
}
function bzLeft() {
  const el = $('bz-left'), z = B && B.bz; if (!el || !z || !z.cur) return;
  el.textContent = z.until ? '⏱ ' + Math.max(0, Math.ceil((z.until - Date.now()) / 1000)) + ' s' : z.fini ? '⏱ temps écoulé, à vous de juger' : '⏸ jugement';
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
let hostGo = () => {};                                  // envoie la réponse écrite de l'animateur joueur
let hostAck = '', autoNextT = null, autoNextAt = 0;
function syncHostPlayer() {
  const p = data.players[HOST];
  if (!hostOn() || hostOnglet()) { if (p) p.online = false; return; }     // onglet joueur : c'est un joueur ordinaire
  const q = p || (data.players[HOST] = { id: HOST, score: 0, k20: true, k100: true });
  q.pseudo = (data.settings.hostPseudo || 'Animateur').slice(0, 20); q.avatar = data.settings.hostAvatar || 'boule-disco'; q.online = true; q.host = true;
}
function onHostMsg(m) {
  if (m.t === 'ackEquipe') { prepEcran.recu(m.ok, m.reason); return; }
  if (m.t === 'ackBuzz') { if (!m.ok) notice('⚠ ' + (m.reason || 'Buzz refusé.')); renderHost(); return; }
  if (m.t === 'reaction') { notice(m.emo + ' de la part de ' + m.de); return; }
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
  const peutBuzzer = on && !hostOnglet() && z && !z.saw && z.cur !== HOST && !z.file.some(x => x.pid === HOST) && bzReste(z).length && !((z.cool[HOST] || 0) > Date.now());
  $('b-host-buzz').classList.toggle('hidden', !(on && !hostOnglet() && z));
  $('b-host-buzz').disabled = !peutBuzzer;
  $('b-host-buzz').classList.toggle('on', !!(z && z.cur === HOST));
  if (on && buzzOn() && z && z.saw) h = '👁 Vous avez vu la réponse pour juger : pas de buzz pour vous sur ce titre.';
  else if (on && buzzOn() && z && z.cur === HOST) h = '🔔 Vous avez la main : répondez à voix haute, puis touchez « 👁 Voir la réponse pour juger » et jugez-vous honnêtement !';
  else if (on && buzzOn() && z && z.file.some(x => x.pid === HOST)) h = '⏳ Vous êtes ' + (z.file.findIndex(x => x.pid === HOST) + 1) + 'e dans la file d\'attente.';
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
  const go = hostGo = () => {
    if (!B || !B.open) return;
    const title = $('b-host-t').value.trim(), artist = $('b-host-a').value.trim();
    if (!title && !artist) { $('b-host-t').focus(); return; }
    syncHostPlayer(); hostEnvoye = hostTexte();
    onPlayer(HOST, { t: 'answer', key: B.key, title, artist }); suiteSaisie();
  };
  $('b-host-go').onclick = go;
  $('b-host-buzz').onclick = () => { if (!B || !B.open) return; syncHostPlayer(); onBuzz(HOST, { t: 'buzz', key: B.key }); renderHost(); };
  ['b-host-t', 'b-host-a'].forEach(id => { $(id).onkeydown = e => { if (e.key === 'Enter') go(); }; $(id).oninput = suiteSaisie; });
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
  data.cur.blind = i; lancee.blind = s; if (s.suggestedBy) s.joue = true; compter('blind', s); noterPassee('blind', s); save();
  const tirage = binomesAvant('blind', s);
  countPlayed('blind', s);
  const duration = s.duration || data.settings.blindDuration || 20;
  if (B) clearTimeout(B.revealTimer);
  B = { t0: Date.now(), key: TCLP.uid(), n: i + 1, open: true, answers: {}, grade: {}, fix: {}, applied: {}, doneIds: [], bz: bzNew(),
    eq: Object.fromEntries(playersArr().map(p => [p.id, (eqJoue(p.id, 'blind') || {}).id]).filter(x => x[1])), on: playersArr().filter(p => p.online).map(p => p.id) };
  bzClear(); cancelAutoNext(); clearTimeout(sursisT); hostEnvoye = ''; hostAck = ''; if ($('b-host-t')) $('b-host-t').value = $('b-host-a').value = '';
  setScene({ mode: 'blind', blind: { key: TCLP.uid(), label: 'Titre n°' + (i + 1), revealed: false, start: s.start || 0, duration, limit: blindMax() } });
  renderBlindPanel(); renderBuzz();
  if (tirage) flashBanner('🎲 Nouveaux binômes', binomesTxt(), 10000);
  const vb = withJingle('blind', videoOf(s, true)); if (vb.jingle) B.t0 += JINGLE_MS;
  send({ t: 'load', video: vb });
  $('b-now').innerHTML = '▶ ' + extrait() + '. ' + blindLabel();
  $('now-label').innerHTML = 'Blind test : <b>titre ' + (i + 1) + '</b>';
  alertMsg('');
  render(); chercherChant(s);
}
$('b-play').onclick = () => { if (scene.mode === 'blind' && cours('blind')) { bzAbandon(); send({ t: 'play' }); } else if (data.cur.blind != null) playBlind(data.cur.blind); else nextBlind(false); };
$('b-replay').onclick = () => {
  if (scene.mode !== 'blind') return;
  bzAbandon(); scene.blind.key = TCLP.uid(); sendScene();
  send({ t: 'seek', s: scene.blind.start }); send({ t: 'play' });
};
$('b-more').onclick = () => { if (scene.mode !== 'blind') return; bzAbandon(); scene.blind.duration += 10; sendScene(); send({ t: 'play' }); };
function revealBlind(toChorus) {
  if (scene.mode !== 'blind') return;
  const s = cours('blind');
  if (B && B.bz) { bzOf(); B.bz.cur = null; B.bz.until = 0; B.bz.last = null; B.bz.file = []; bzClear(); }   // buzz pas encore jugé : abandonné
  clearTimeout(sursisT);
  if (B && B.open) { B.open = false; B.sursis = 0; B.saisie = {}; clearTimeout(B.revealTimer); B.revealTimer = null; applyBlind(); Object.values(blindResults()).forEach(r => { if (r.t || r.a) stat(r.id, 'bt'); if (r.rank === 1) stat(r.id, 'b1'); }); }
  scene.blind.revealed = true; scene.banner = { title: s.title || 'Réponse', sub: s.artist || '' }; sendScene(); send({ t: 'play' });
  if (toChorus && s.chorus) send({ t: 'seek', s: s.chorus });             // tout le monde peut chanter le refrain
  s.done = true; save(); renderList('blind'); renderBlindPanel(); renderBuzz();
  $('b-now').innerHTML = '👁 ' + extrait() + ' révélé. ' + blindLabel();
  armAutoNext();
}
$('b-reveal').onclick = () => revealBlind(false);
// « 🙈 Masquer la réponse » : remet la TV en mode caché après « Révéler » (grisé tant que rien n'est révélé)
$('b-hide').onclick = () => { if (scene.mode !== 'blind' || !scene.blind.revealed) return; scene.blind.revealed = false; scene.blind.chant = false; scene.lyrics = null; scene.banner = null; sendScene(); renderHideBtn(); };
function renderHideBtn() { const b = $('b-hide'); if (b) b.disabled = !(scene.mode === 'blind' && scene.blind && scene.blind.revealed); }
function nextBlind(auto) {
  cancelAutoNext();
  const n = prochaine('blind');
  if (n < 0) {
    if (auto) { notice('🏁 Dernière chanson jouée : touchez ⏭ Suivant pour terminer.'); return; }
    if (sessions().blind && sessions().blind.active) { if (confirm('Dernière chanson de la session. Terminer et afficher le récapitulatif ?')) endSession('blind'); return; }
    finDeListe('blind', 'Fin du blind test 🏆' + toutPasse('blind')); return;
  }
  if (autoPause('blind')) return;
  // la chanson choisie prend place juste après celle en cours : les numéros d'extrait continuent de se suivre
  const l = data.blind, cur = l[data.cur.blind], s = l[n];
  if (cur && l[data.cur.blind + 1] !== s) { l.splice(n, 1); l.splice(l.indexOf(cur) + 1, 0, s); data.cur.blind = l.indexOf(cur); }
  playBlind(l.indexOf(s));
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

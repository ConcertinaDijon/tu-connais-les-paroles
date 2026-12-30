/* Préparation d'une session (P37) : « Préparez-vous ! » sur la TV et les téléphones, chacun choisit solo ou équipe (écran : js/prep.js).
   scene.prep = {at, g, theme, n, mode, ok: {pid: 1}, j: [...]} n'existe que sur l'écran d'annonce : la première chanson, ou tout autre écran, le ferme.
   Qui n'a pas répondu garde p.eq et p.em[jeu] : son dernier choix. */
const prepVide = (g, theme, n) => ({ at: Date.now(), g, theme: theme || '', n, mode: modeP(), ok: {} });
// L'animateur joueur répond au blind test et peut chanter au karaoké ; pas de TCLP sur la télécommande
const prepHote = g => g !== 'lyrics' && hostOn() && !hostOnglet();
const prepJoueurs = g => playersArr().filter(p => p.pseudo && p.online && (p.id !== HOST || prepHote(g)));
function prepAvant() {                                          // appelé par sendScene : état de chacun pour la TV et l'animateur
  const P = scene.prep; if (!P) return;
  P.j = prepJoueurs(P.g).map(p => { const t = P.mode === 'binomes' && P.g === 'karaoke' ? null : eqJoue(p.id, P.g); return { id: p.id, ok: !!P.ok[p.id], eq: t ? t.name : '', coul: t ? t.coul : '' }; });
}
const prepVue = () => { const P = scene.mode === 'home' && scene.prep; return P ? { at: P.at, g: P.g, theme: P.theme, n: P.n, mode: P.mode, ok: P.ok, sur: (P.j || []).length } : null; };
function onPrep(pid, m) {
  const P = scene.mode === 'home' && scene.prep, p = data.players[pid];
  if (!P || m.at !== P.at) return toPlayer(pid, { t: 'ackEquipe', ok: false, reason: 'La session a déjà commencé : change dans la carte Équipe.' });
  if (P.mode !== 'equipes') return;
  if (m.v === 'equipe') { P.ok[pid] = 1; if (!onEquipe(pid, m.nom != null ? { t: 'equipe', nom: m.nom } : { t: 'equipe', id: String(m.id || '') }, P.g)) { delete P.ok[pid]; } return; }
  if (eqDe(pid)) (p.em || (p.em = {}))[P.g] = false;
  P.ok[pid] = 1; toPlayer(pid, { t: 'ackEquipe', ok: true }); save(); sendScene(); render();
}
const prepEcran = TCLP.prep($('prep-moi'), m => { onPlayer(HOST, m); });
function renderPrep() {
  const P = scene.mode === 'home' && scene.prep, el = $('prep-anim');
  el.classList.toggle('hidden', !(P && tab === P.g));
  if (P && P.j) {
    const n = P.j.filter(x => x.ok).length, nom = x => esc((data.players[x.id] || {}).pseudo || '?');
    el.innerHTML = '<b>🎬 Préparez-vous !</b> ' + (!P.j.length ? 'Aucun joueur connecté.' : P.mode === 'solo' ? 'Partie en solo : rien à choisir.' : P.mode === 'binomes' ? (P.g === 'karaoke' ? 'Pas de nouveau binôme au karaoké.' : 'Les binômes sont affichés sur la TV.') : `${n} joueur${n > 1 ? 's' : ''} sur ${P.j.length} ${n > 1 ? 'ont' : 'a'} choisi.`
      + `<ul class="prep-l">${P.j.map(x => `<li class="${x.ok ? 'ok' : ''}">${x.ok ? '✔' : '⏳'} <b>${nom(x)}</b> <span>${x.eq ? `<i class="eq-pt" style="--eq:${esc(x.coul)}"></i>${esc(x.eq)}` : 'solo'}${x.ok ? '' : ' (dernier choix)'}</span></li>`).join('')}</ul>`)
      + (P.mode === 'equipes' && n < P.j.length ? '<p class="muted">Vous pouvez lancer sans attendre : les retardataires gardent leur dernier choix.</p>' : '');
  }
  const h = P && prepHote(P.g) ? data.players[HOST] : null;
  prepEcran.maj(h ? { at: P.at, g: P.g, theme: P.theme, n: P.n, mode: P.mode, moi: HOST, teams: equipesVue(), eq: (eqDe(HOST) || {}).id || '', solo: (h.em || {})[P.g] === false, vu: !!h.pr,
    ok: !!P.ok[HOST], noms: id => (data.players[id] || {}).pseudo, qui: [(P.j || []).filter(x => x.ok).length, (P.j || []).length] } : null);
  if (P && h && P.ok[HOST]) h.pr = 1;
}

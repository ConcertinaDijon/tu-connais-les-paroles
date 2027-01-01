/* Blind test : « 🎤 Chanter la suite » (P38, demande de LiLoo, 30/12/2026). Après la révélation, la chanson continue et la TV affiche les
   paroles synchronisées comme au karaoké (scene.blind.chant + scene.lyrics, envoyées à la TV seulement, jamais aux téléphones). Pas de points
   de blind test, mais on peut noter les chanteurs sur 20 comme au karaoké (demande de LiLoo, 01/01/2027 ; kvChanson dans joueurs.js) ; « Suivant » reprend le blind test. Les paroles viennent de la même chanson au karaoké ou au TCLP, sinon des sources habituelles
   (js/paroles.js), cherchées dès le lancement du titre. Le blind test n'a pas de paroles dans sa liste (voir aligner) : celles trouvées ici
   restent sur cet appareil (tclp-chant-v1, 60 chansons), hors export et hors dépôt. */
const CHANT_CLE = 'tclp-chant-v1';
let chant = null;                                                 // {id, etat: 'cherche' | 'ok' | 'rien' | 'erreur', lrc, offset, copie, jeu}
const chantsGardes = () => { try { return JSON.parse(localStorage.getItem(CHANT_CLE)) || {}; } catch (e) { return {}; } };
function garderChant(s, c) {
  const l = chantsGardes(), k = synchro.nom(s); delete l[k]; l[k] = { lrc: c.lrc, offset: c.offset || 0, yt: s.yt || '' };
  Object.keys(l).slice(0, -60).forEach(x => delete l[x]);
  try { localStorage.setItem(CHANT_CLE, JSON.stringify(l)); } catch (e) {}      // mémoire pleine : gardées jusqu'au rechargement
}
const lrcOk = lrc => !!(lrc || '').trim() && TCLP.parseLrc(lrc).timed;
function chantConnu(s) {
  if (lrcOk(s.lrc)) return { lrc: s.lrc, offset: s.offset || 0, copie: s, jeu: 'blind' };
  const { de, m } = fiches(), l = (m.get(synchro.nom(s)) || []).filter(x => de.get(x) !== 'blind' && lrcOk(x.lrc)), x = l.find(y => y.yt === s.yt);
  if (x) return { lrc: x.lrc, offset: x.offset || 0, copie: x, jeu: de.get(x) };      // même vidéo : même décalage, réglé une fois pour les deux jeux
  const g = chantsGardes()[synchro.nom(s)];
  if (g) return { lrc: g.lrc, offset: g.yt === (s.yt || '') ? g.offset : 0 };
  return l[0] ? { lrc: l[0].lrc, offset: 0 } : null;
}
async function chercherChant(s) {
  const c = chant = { id: s.id, etat: 'cherche', offset: 0 }, connu = chantConnu(s);
  if (connu) Object.assign(c, connu, { etat: 'ok' });
  else if (!s.title) c.etat = 'rien';
  else {
    renderChant();
    try {
      const h = await TCLP_PAROLES.meilleure(s.title, s.artist, dureeAudio(s));
      if (h && lrcOk(h.lrc)) { Object.assign(c, { etat: 'ok', lrc: h.lrc }); garderChant(s, c); } else c.etat = 'rien';
    } catch (e) { c.etat = 'erreur'; }
  }
  renderChant();
}
const chantScene = s => ({ key: 'b-' + s.id, lrc: chant.lrc, offset: chant.offset || 0 });
const blindRevele = () => scene.mode === 'blind' && !!scene.blind && !!scene.blind.revealed && cours('blind');
function chanter(refrain) {
  const s = blindRevele(); if (!s || needTv() || !chant || chant.id !== s.id || chant.etat !== 'ok') return;
  cancelAutoNext(); renderHost();                                 // animateur joueur : l'extrait suivant ne coupe pas la chanson
  if (!scene.blind.chant) kvNouveau();
  scene.blind.chant = true; scene.banner = null; scene.lyrics = chantScene(s); sendScene(); renderKNote();
  if (refrain && s.chorus) send({ t: 'seek', s: s.chorus });
  send({ t: 'play' });
  $('now-label').innerHTML = '🎤 On chante : <b>' + esc(songLine(s)) + '</b>';
}
function renderChant() {
  if ((scene.mode === 'blind' && !!kvChanson()) !== $('b-chant-note').contains($('k-note'))) renderKNote();
  const s = blindRevele(), el = $('b-chant'); el.classList.toggle('hidden', !s); if (!s) return;
  if (!chant || chant.id !== s.id) { chercherChant(s); return; }        // télécommande rechargée
  const on = !!scene.blind.chant, ok = chant.etat === 'ok';
  $('b-chanter').disabled = !ok; $('b-chanter').textContent = on ? '🎤 Paroles affichées' : '🎤 Chanter la suite'; $('b-chanter').classList.toggle('g', on);
  $('b-chanter-refrain').classList.toggle('hidden', !s.chorus); $('b-chanter-refrain').disabled = !ok;
  $('b-chant-deca').classList.toggle('hidden', !on);
  $('b-chant-offset').textContent = (chant.offset > 0 ? '+' : '') + String(chant.offset || 0).replace('.', ',') + ' s';
  $('b-chant-re').classList.toggle('hidden', chant.etat !== 'erreur' && chant.etat !== 'rien');
  $('b-chant-etat').textContent = on ? 'Qui chante ? Lancez la notation ci-dessous. « ⏭ Suivant » reprend le blind test.' : ok ? '' : chant.etat === 'cherche' ? '⏳ Recherche des paroles…'
    : chant.etat === 'erreur' ? '⚠ Recherche des paroles impossible (Internet ?).' : '📝 Paroles synchronisées introuvables pour ce titre.';
}
$('b-chanter').onclick = () => chanter(false);
$('b-chanter-refrain').onclick = () => chanter(true);
$('b-chant-re').onclick = () => { const s = blindRevele(); if (s) chercherChant(s); };
document.querySelectorAll('[data-boff]').forEach(b => b.onclick = () => {
  const s = blindRevele(); if (!s || !chant || chant.etat !== 'ok') return;
  const d = Number(b.dataset.boff), ancien = chant.offset || 0; chant.offset = d === 0 ? 0 : Math.round((ancien + d) * 100) / 100;
  if (chant.copie) { chant.copie.offset = chant.offset; if (chant.jeu !== 'blind') decalageRegle(chant.copie, chant.jeu, ancien); save(); } else garderChant(s, chant);
  if (scene.blind.chant) { scene.lyrics = chantScene(s); sendScene(); }
  renderChant();
});

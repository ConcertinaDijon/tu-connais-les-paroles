/* Télécommande de l'animateur (10/12) — Scores, équipes, export et import des données.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
/* ---------- Équipes & scores ---------- */
function teamButtons(el) {
  const n = el.id === 'l-teams' ? (L && L.pts) || (level() || { pts: 1 }).pts : 1;
  const lyr = el.id === 'l-teams', own = el.id === 'b-teams' ? ownerOf('blind') : null;
  const pl = playersArr().filter(p => p.pseudo && p.online && p.id !== own);          // blind test : pas de bouton pour celui qui a proposé la chanson
  const nOf = pid => lyr ? ptsFor(pid, n) : n;
  if (pl.length) {
    const btns = pl.map(p => `<span class="pp"><button class="btn s ko" data-pm="${p.id}" aria-label="Retirer ${fmt(nOf(p.id))} à ${esc(p.pseudo)}">−${fmt(nOf(p.id))}</button><button class="btn s ok" data-pp="${p.id}"><img class="av s" src="${pSrc(p)}" alt=""> +${fmt(nOf(p.id))} ${esc(p.pseudo)} (${fmt(p.score)})</button></span>`).join('');
    // blind test avec joueurs connectés : les points sont automatiques, les +1 sont repliés (risque de points en double)
    if (el.id === 'b-teams') { const op = el.querySelector('details') && el.querySelector('details').open; el.innerHTML = `<details class="manual-pts" ${op ? 'open' : ''}><summary class="muted">➕➖ Points à la main (déjà automatiques avec les téléphones)</summary><div class="row">${btns}</div></details>`; }
    else el.innerHTML = btns;
    const donne = (pid, sens) => { addPts(pid, gameNow(), sens * (gameNow() === 'lyrics' ? ptsFor(pid, n) : n)); save(); sendScene(); render(); };
    el.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => donne(b.dataset.pp, 1));
    el.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => donne(b.dataset.pm, -1));
    return;
  }
  el.innerHTML = data.teams.map((t, i) => `<span class="pp"><button class="btn s ko" data-pt="${i}" data-v="-1" aria-label="Retirer ${n} à ${esc(t.name)}">−${n}</button><button class="btn s ok" data-pt="${i}" data-v="1">+${n} ${esc(t.name)} (${t.score})</button></span>`).join('');
  el.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { data.teams[Number(b.dataset.pt)].score += n * Number(b.dataset.v); save(); sendScene(); render(); });
}
// Onglet Scores : points ajoutés ou retirés à chaque toucher (demande de LiLoo, 01/01/2027)
const ptsPas = () => [.5, 1, 2, 5, 10].includes(Number(data.settings.ptsPas)) ? Number(data.settings.ptsPas) : 1;
document.querySelectorAll('[data-pas]').forEach(b => b.onclick = () => { data.settings.ptsPas = Number(b.dataset.pas); save(); render(); });
function renderPlayers() {
  document.querySelectorAll('[data-pas]').forEach(b => { const on = Number(b.dataset.pas) === ptsPas(); b.classList.toggle('ok', on); b.setAttribute('aria-pressed', on); });
  renderPartie();
  const pl = playersArr().filter(p => p.pseudo).sort((a, b) => b.score - a.score);
  $('players').innerHTML = pl.length ? pl.map(p => `
    <div class="team"><img class="av" src="${pSrc(p)}" alt=""><span style="flex:1;min-width:0"><b>${esc(p.pseudo)}</b> <span class="dot ${p.online ? 'on' : ''}" style="width:8px;height:8px"></span></span>
      <button class="btn s ko" data-ps="${p.id}" data-v="-1">−${fmt(ptsPas())}</button><span class="sc">${fmt(p.score)}</span><button class="btn s ok" data-ps="${p.id}" data-v="1">+${fmt(ptsPas())}</button><button class="btn s" data-prm="${p.id}">🗑</button></div>`).join('')
    : '<p class="muted">Aucun joueur pour l\'instant. Affichez le QR code sur la TV : les joueurs le scannent avec leur téléphone.</p>';
  $('players').querySelectorAll('[data-ps]').forEach(b => b.onclick = () => { const p = data.players[b.dataset.ps]; p.score = r2((p.score || 0) + Number(b.dataset.v) * ptsPas()); save(); sendScene(); render(); });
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
    <div class="team"><i class="eq-pt" style="--eq:${t.coul}"></i><input value="${esc(t.name)}" data-name="${i}" aria-label="Nom de l'équipe"><button class="btn s ko" data-sc="${i}" data-v="-1">−${fmt(ptsPas())}</button><span class="sc">${fmt(scoreEq(t))}</span><button class="btn s ok" data-sc="${i}" data-v="1">+${fmt(ptsPas())}</button><button class="btn s" data-rm="${i}" aria-label="Supprimer l'équipe">🗑</button></div>${membres(t.id).length ? `<p class="muted eq-m">${esc(nomsDe(membres(t.id)))}</p>` : ''}`).join('') || '<p class="muted">Aucune équipe.</p>';
  $('teams').querySelectorAll('[data-name]').forEach(inp => inp.onchange = () => { data.teams[Number(inp.dataset.name)].name = inp.value; save(); sendScene(); });
  $('teams').querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { const t = data.teams[Number(b.dataset.sc)]; t.score = r2((t.score || 0) + Number(b.dataset.v) * ptsPas()); save(); sendScene(); renderTeams(); });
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

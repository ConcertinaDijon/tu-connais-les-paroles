/* Télécommande de l'animateur — Réactions des joueurs : verrou de 5 minutes (P36) et sons enregistrés par LiLoo (P35).
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md).
   Les réactions elles-mêmes (REACTS, onReact) sont dans karaoke.js. */
/* ---------- Verrou (P36) ----------
   data.players[pid].verrou = heure de fin (ce téléphone). Gardé avec les joueurs : survit aux rechargements et aux reconnexions.
   Le joueur reçoit le temps restant dans pstate.verrous ; ses réponses et ses propositions ne changent pas. */
const VERROU_MS = 5 * 60 * 1000;
const verrouReste = pid => Math.max(0, ((data.players[pid] || {}).verrou || 0) - Date.now());
const verrousVue = () => Object.fromEntries(playersArr().map(p => [p.id, verrouReste(p.id)]).filter(x => x[1] > 0));
let verrouT = null;
function verrouArme() {                                   // à la fin du verrou le plus proche : prévenir les téléphones
  clearTimeout(verrouT);
  const l = Object.values(verrousVue()); if (!l.length) return;
  verrouT = setTimeout(() => { schedulePush(); renderVerrous(); verrouArme(); }, Math.min(...l) + 200);
}
function verrouiller(pid, oui) {
  const p = data.players[pid]; if (!p) return;
  if (oui) p.verrou = Date.now() + VERROU_MS; else delete p.verrou;
  save(); schedulePush(); renderVerrous(); verrouArme();
  J.log('info', 'Réactions ' + (oui ? 'verrouillées 5 min : ' : 'déverrouillées : ') + p.pseudo);
}
function renderVerrous() {
  const n = Object.keys(verrousVue()).length;
  $('btn-verrou').textContent = '🔇 Verrou' + (n ? ' (' + n + ')' : ''); $('btn-verrou').classList.toggle('ko', n > 0);
  if (!$('dlg-verrou').open) return;
  const l = playersArr().filter(p => p.pseudo && p.id !== HOST && (p.online || verrouReste(p.id)))
    .sort((a, b) => (reactAt[b.id] || 0) - (reactAt[a.id] || 0) || a.pseudo.localeCompare(b.pseudo, 'fr'));     // le dernier qui a réagi en premier
  const sig = l.map(p => p.id + p.pseudo + (verrouReste(p.id) ? 1 : 0)).join('|'), box = $('verrou-l');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    box.innerHTML = l.length ? l.map(p => `<div class="vr-l"><img class="av" src="${pSrc(p)}" alt=""><b>${esc(p.pseudo)}</b>` + (verrouReste(p.id)
      ? `<button type="button" class="btn ok" data-verrou="${esc(p.id)}" data-v="0">🔓 Déverrouiller <span data-reste="${esc(p.id)}"></span></button>`
      : `<button type="button" class="btn ko" data-verrou="${esc(p.id)}" data-v="1">🔇 5 minutes</button>`) + '</div>').join('') : '<p class="muted">Aucun joueur connecté.</p>';
    box.querySelectorAll('[data-verrou]').forEach(b => b.onclick = () => verrouiller(b.dataset.verrou, b.dataset.v === '1'));
  }
  box.querySelectorAll('[data-reste]').forEach(e => { e.textContent = '(' + TCLP.fmt(Math.ceil(verrouReste(e.dataset.reste) / 1000)) + ')'; });
}
$('btn-verrou').onclick = () => { $('dlg-verrou').showModal(); $('verrou-l').dataset.sig = ''; renderVerrous(); };
$('verrou-fermer').onclick = () => $('dlg-verrou').close();
setInterval(() => { if ($('dlg-verrou').open) renderVerrous(); }, 1000);

/* ---------- Statistiques, avertissements et sanctions (demande de LiLoo, 01/01/2027) ----------
   p.rx = {réaction: nombre de fois} : réactions acceptées, vers la TV ou vers un joueur ; remis à zéro avec les scores. Affichage sur la TV par-dessus
   la scène : {t:'over', over} (voir showOver dans js/tv.js), retiré tout seul ou avec « Retirer de la TV ». */
function compterReact(p, k) { const r = p.rx || (p.rx = {}); r[k] = (r[k] || 0) + 1; persist(); if ($('dlg-rx').open) renderRx(); }
const rxRows = () => playersArr().filter(p => p.pseudo && p.rx).map(p => ({ id: p.id, pseudo: p.pseudo, avatar: p.avatar, n: Object.values(p.rx).reduce((a, b) => a + b, 0),
  l: Object.entries(p.rx).filter(([k]) => REACTS[k]).sort((a, b) => b[1] - a[1]).map(([k, n]) => [REACTS[k].emo, n]) })).filter(r => r.n).sort((a, b) => b.n - a.n || a.pseudo.localeCompare(b.pseudo, 'fr'));
const RX_MSG = [['⚠️', 'Avertissement', 'Encore une réaction et c\'est toi qui fais la vaisselle !'], ['🤫', 'Chuuut !', 'On écoute la chanson, pas tes prouts !'], ['🟨', 'Carton jaune', 'Abus de Wizz caractérisé. L\'arbitre t\'a à l\'œil !'],
  ['🟥', 'Carton rouge', 'Réactions coupées : va te calmer 5 minutes !', true], ['🎤', 'Sanction', 'Un refrain a cappella, debout, devant tout le monde !'], ['🕺', 'Sanction', '30 secondes de danse, tout de suite !'],
  ['🥤', 'Sanction', 'Tu sers à boire à tout le monde !'], ['🐔', 'Sanction', 'Imite la poule jusqu\'à la prochaine chanson !'], ['🧽', 'Sanction', 'Corvée de vaisselle ce soir, sans discuter !']];
let rxIco = '⚠️', rxTitre = 'Avertissement';
function renderRx() {
  const l = rxRows(), max = l.length ? l[0].n : 1;
  $('rx-l').innerHTML = l.length ? l.map(p => `<button type="button" class="rx-r" data-rx="${esc(p.id)}" title="Écrire à ${esc(p.pseudo)}"><img class="av" src="${pSrc(data.players[p.id])}" alt=""><span><b>${esc(p.pseudo)}</b><i class="rx-b" style="width:${Math.round(100 * p.n / max)}%"></i><small>${p.l.map(([e, n]) => e + ' ' + n).join(' · ')}</small></span><strong>${p.n}</strong></button>`).join('') : '<p class="muted">Aucune réaction pour l\'instant.</p>';
  $('rx-l').querySelectorAll('[data-rx]').forEach(b => b.onclick = () => { $('rx-qui').value = b.dataset.rx; $('rx-txt').focus(); });
  $('rx-tv').disabled = $('rx-zero').disabled = !l.length;
  const h = '<option value="">📣 Tout le monde</option>' + playersArr().filter(p => p.pseudo && p.online).map(p => `<option value="${esc(p.id)}">${esc(p.pseudo)}</option>`).join(''), sel = $('rx-qui');
  if (sel.dataset.h !== h) { const v = sel.value; sel.innerHTML = h; sel.dataset.h = h; sel.value = v; if (sel.selectedIndex < 0) sel.value = ''; }
}
$('rx-modeles').innerHTML = RX_MSG.map(([e, t, x], i) => `<button type="button" class="btn s" data-rxm="${i}">${e} ${esc(x)}</button>`).join('');
$('rx-modeles').onclick = e => { const b = e.target.closest('[data-rxm]'); if (!b) return; const [ico, t, x, verrou] = RX_MSG[Number(b.dataset.rxm)]; rxIco = ico; rxTitre = t; $('rx-txt').value = x; $('rx-verrou').checked = !!verrou; };
$('btn-rx').onclick = () => { $('rx-etat').textContent = ''; $('rx-pts').value = '0'; $('rx-verrou').checked = false; renderRx(); $('dlg-rx').showModal(); };
$('rx-fermer').onclick = () => $('dlg-rx').close();
$('rx-tv').onclick = () => { if (needTv()) return; send({ t: 'over', over: { type: 'stats', rows: rxRows().slice(0, 12), ms: 30000 } }); $('rx-etat').textContent = '📺 Statistiques affichées sur la TV (30 s).'; };
$('rx-off').onclick = () => { send({ t: 'over', over: null }); $('rx-etat').textContent = 'Retiré de la TV.'; };
$('rx-zero').onclick = () => { if (!confirm('Remettre les statistiques des réactions à zéro ?')) return; playersArr().forEach(p => delete p.rx); save(); renderRx(); };
$('rx-envoi').onclick = () => {
  const txt = $('rx-txt').value.trim(), p = data.players[$('rx-qui').value], pts = Number($('rx-pts').value) || 0, verrou = $('rx-verrou').checked;
  if (!txt) { $('rx-etat').textContent = 'Écrivez un message ou choisissez un modèle.'; $('rx-txt').focus(); return; }
  if (!p && (pts || verrou)) { $('rx-etat').textContent = 'Choisissez un joueur pour retirer des points ou couper ses réactions.'; return; }
  if (needTv()) return;
  if (p && pts) { p.score = r2((p.score || 0) - pts); save(); sendScene(); render(); }
  if (p && verrou) verrouiller(p.id, true);
  send({ t: 'over', over: { type: 'msg', ico: rxIco, titre: rxTitre, txt: txt + (p && pts ? ' (−' + fmt(pts) + ' point' + (pts > 1 ? 's' : '') + ')' : ''), qui: p ? { id: p.id, pseudo: p.pseudo, avatar: p.avatar } : null, ms: 15000 } });
  if (!blindListening() && Date.now() > sfxBusy) playSfx('trombone');
  $('rx-etat').textContent = '📺 Affiché sur la TV (15 s)' + (p && pts ? ', ' + fmt(pts) + ' point(s) retiré(s) à ' + p.pseudo : '') + (p && verrou ? ', réactions coupées 5 min' : '') + '.';
  $('rx-pts').value = '0'; $('rx-verrou').checked = false;
};

/* ---------- Mes sons (P35) ----------
   Enregistrés au micro de ce téléphone (3 s au plus) ou choisis parmi ses fichiers audio, gardés ici dans localStorage « tclp-sons-perso » : {kind: 'data:audio/…'}.
   Envoyés à la TV à chaque connexion ({t:'sonsPerso', map}) ; ni dans l'export JSON, ni dans la synchro, ni dans le dépôt. */
const MES_SONS = [['prout', '💨 Prout'], ['peutetre', '🤔 Peut-être'], ['klaxon', '🚗 Klaxon'], ['woohoo', '🥳 Woohoo'], ['paillettes', '✨ Paillettes'], ['colere', '😡 Colère'], ['calimero', '🐣 Caliméro : « c\'est trop injuste »'], ['what', '🤨 Mais what !']];
const SONS_CLE = 'tclp-sons-perso';
let sonsPerso = {}; try { sonsPerso = JSON.parse(localStorage.getItem(SONS_CLE) || '{}') || {}; } catch (e) {}
function envoyerSons() { if (conn && conn.open) lk.send({ t: 'sonsPerso', map: sonsPerso }); }
let enreg = null, ecoute = null;
function sonsSay(t) { $('ms-status').textContent = t; }
function garderSons() {
  try { localStorage.setItem(SONS_CLE, JSON.stringify(sonsPerso)); } catch (e) { sonsSay('⚠ Mémoire du téléphone pleine : le son sera perdu au rechargement.'); }
  envoyerSons(); renderSons();
}
async function enregistrer(kind) {
  if (enreg) { if (enreg.rec.state === 'recording') enreg.rec.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) { sonsSay('⚠ Ce navigateur ne sait pas enregistrer. Essayez Chrome sur Android.'); return; }
  let flux; enreg = { kind, rec: { state: 'attente' } };
  try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { enreg = null; sonsSay('⚠ Micro refusé ou absent : autorisez-le pour ce site, puis réessayez.'); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(flux, Object.assign({ audioBitsPerSecond: 48000 }, mime ? { mimeType: mime } : {})), bouts = [];
  enreg = { kind, rec };
  rec.ondataavailable = e => { if (e.data.size) bouts.push(e.data); };
  rec.onstop = () => {
    clearTimeout(enreg && enreg.t); enreg = null; flux.getTracks().forEach(t => t.stop());
    const blob = new Blob(bouts, { type: (rec.mimeType || mime || 'audio/webm').split(';')[0] });
    if (blob.size < 200) { sonsSay('⚠ Rien n\'a été enregistré, réessayez.'); renderSons(); return; }
    const r = new FileReader(); r.onload = () => { sonsPerso[kind] = r.result; garderSons(); sonsSay('✓ Enregistré. Touchez ▶ pour l\'écouter.'); }; r.readAsDataURL(blob);
  };
  rec.onstart = () => { sonsSay('🔴 Parlez maintenant ! (3 secondes au plus)'); renderSons(); enreg.t = setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, 3000); };
  rec.start();
}
function importerSon(kind, f) {                             // fichier audio du téléphone : lu en entier par la TV, coupé à 3 s
  if (!f) return;
  if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|ogg|opus|wav|webm)$/i.test(f.name)) { sonsSay('⚠ Ce fichier n\'est pas un son.'); return; }
  if (f.size > 600000) { sonsSay('⚠ Fichier trop lourd (600 Ko au plus) : choisissez un extrait court.'); return; }
  const r = new FileReader(); r.onerror = () => sonsSay('⚠ Fichier illisible.');
  r.onload = () => { sonsPerso[kind] = String(r.result).replace(/^data:(?!audio\/)[^;,]*/, 'data:audio/mpeg'); garderSons(); sonsSay('✓ Fichier ajouté. Touchez ▶ pour l\'écouter.'); };
  r.readAsDataURL(f);
}
$('ms-fichier').onchange = e => { importerSon(e.target.dataset.k, e.target.files[0]); e.target.value = ''; };
function renderSons() {
  $('ms-l').innerHTML = MES_SONS.map(([k, nom]) => `<div class="ms-l"><b>${nom}</b><span class="muted">${sonsPerso[k] ? '🎙 votre son' : 'son d\'origine'}</span>
    <button type="button" class="btn s" data-ms="play" data-k="${k}">▶ Écouter</button><button type="button" class="btn s${enreg && enreg.kind === k ? ' ko' : ''}" data-ms="rec" data-k="${k}">${enreg && enreg.kind === k ? '■ Arrêter' : '🎙 Enregistrer'}</button><button type="button" class="btn s" data-ms="file" data-k="${k}">📁 Fichier</button>${sonsPerso[k] ? `<button type="button" class="btn s" data-ms="del" data-k="${k}">↩ Son d'origine</button>` : ''}</div>`).join('');
  $('ms-l').querySelectorAll('[data-ms]').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (b.dataset.ms === 'rec') return enregistrer(k);
    if (b.dataset.ms === 'file') { $('ms-fichier').dataset.k = k; $('ms-fichier').click(); return; }
    if (b.dataset.ms === 'del') { delete sonsPerso[k]; garderSons(); sonsSay('Son d\'origine remis.'); return; }
    if (ecoute) ecoute.pause();
    ecoute = new Audio(sonsPerso[k] || 'sons/' + k + '.mp3'); ecoute.play().catch(() => sonsSay('⚠ Lecture impossible.'));
  });
}
renderSons(); renderVerrous(); verrouArme();

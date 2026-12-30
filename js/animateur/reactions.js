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

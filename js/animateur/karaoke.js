/* Télécommande de l'animateur (7/12) — Jeu Karaoké et sons d'ambiance.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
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
  kvNouveau();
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
const indexLyrics = (apres = data.cur.lyrics ?? -1) => data.lyrics.findIndex((x, j) => j > apres && inSession('lyrics', x) && (x.lrc || '').trim() && !(x.suggestedBy && isPending(x)));
function nextLyrics() {
  if (CH && scene.mode === 'choix') return fermerChoix();
  const n = indexLyrics();
  if (n < 0) {
    if (sessions().lyrics && sessions().lyrics.active) { if (confirm('Dernière chanson de la session. Terminer et afficher le récapitulatif ?')) endSession('lyrics'); return; }
    finDeListe('lyrics', 'Plus de chanson dans la liste des paroles 🎉'); return;
  }
  if (autoPause('lyrics')) return;
  const m = choixOn() && conn && conn.open ? indexLyrics(n) : -1;
  if (m >= 0) proposerChoix([data.lyrics[n].id, data.lyrics[m].id]); else selectLyrics(n, true);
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
   Animateur : 7 effets, joués par la TV (WebAudio). Joueurs : 12 réactions (P35), filtrées ici : interrupteur, verrou (P36, reactions.js),
   un effet toutes les 10 s par joueur, jamais pendant qu'un autre son joue (pas de cascade), coupées pendant un extrait de blind test.
   {t:'react', k, to?} : sans « to », la TV joue le son ; avec, seul le téléphone de ce joueur le joue ({t:'reaction', kind, emo, de, son?}). */
const SFX_DUR = { applause: 2.6, rires: 3, huees: 3, tambour: 3, suspense: 3, fanfare: 3, ohnon: 2.3, bisou: 1.2, trombone: 2.7, buzzer: 1,
  prout: 1.3, peutetre: .8, klaxon: 1, woohoo: 2.3, paillettes: 3, colere: 1.8, calimero: 1.5, what: .9 };   // durées de sons/*.mp3 (3 s au plus)
const REACTS = { bravo: { kind: 'applause', emo: '👏' }, moque: { kind: 'trombone', emo: '😜' }, rire: { kind: 'rires', emo: '😂' }, coeur: { kind: 'bisou', emo: '😘' },
  prout: { kind: 'prout', emo: '💨' }, peutetre: { kind: 'peutetre', emo: '🤔' }, klaxon: { kind: 'klaxon', emo: '🚗' }, woohoo: { kind: 'woohoo', emo: '🥳' },
  paillettes: { kind: 'paillettes', emo: '✨' }, colere: { kind: 'colere', emo: '😡' }, calimero: { kind: 'calimero', emo: '🐣' }, what: { kind: 'what', emo: '🤨' } };
let sfxBusy = 0; const reactAt = {}, recuAt = {};           // recuAt : fin du son en cours sur le téléphone d'un joueur
const dureeSon = kind => sonsPerso[kind] ? 3 : SFX_DUR[kind] || 2;
/* Volume des réactions et des effets (demande de LiLoo, 01/01/2027) : data.settings.reactVol, en % du volume des chansons. Le « ding » du buzzer reste à fond. */
const reactVol = () => Math.max(0, Math.min(100, Number(data.settings.reactVol ?? 35)));
function playSfx(kind, extra) { send(Object.assign({ t: 'sfx', kind }, kind === 'buzzer' ? {} : { vol: reactVol() / 100 }, extra || {})); sfxBusy = Date.now() + dureeSon(kind) * 1000; }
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
  if (verrouReste(pid)) return nak('L\'animateur a verrouillé tes réactions.');
  const rule = reactRule(); if (!rule.ok) return nak(rule.reason);
  const wait = Math.ceil(((reactAt[pid] || 0) + 10000 - Date.now()) / 1000);
  if (wait > 0) return nak('Encore ' + wait + ' s avant ta prochaine réaction.', true);
  if (m.to != null) {
    const c = data.players[m.to];
    if (m.to === pid || !c || !c.pseudo || !c.online) return nak('Ce joueur n\'est plus connecté.');
    if (Date.now() < (recuAt[m.to] || 0)) return nak(c.pseudo + ' reçoit déjà une réaction, réessaie juste après.', true);
    reactAt[pid] = Date.now(); recuAt[m.to] = Date.now() + Math.max(3, dureeSon(r.kind)) * 1000;
    toPlayer(m.to, { t: 'reaction', kind: r.kind, emo: r.emo, de: p.pseudo, son: sonsPerso[r.kind] });
    toPlayer(pid, { t: 'ackReact', ok: true, k: m.k, to: c.pseudo }); compterReact(p, m.k);
    return;
  }
  if (Date.now() < sfxBusy) return nak('Un autre son est en cours, réessaie juste après.', true);
  reactAt[pid] = Date.now(); playSfx(r.kind, { pid, emo: r.emo });
  toPlayer(pid, { t: 'ackReact', ok: true, k: m.k }); compterReact(p, m.k);
}
function renderSfxSwitch() { $('sfx-players').textContent = '📱 Sons des joueurs : ' + (data.settings.playerSfx === false ? 'non' : 'oui'); $('sfx-players').classList.toggle('ko', data.settings.playerSfx === false); }
$('sfx-players').onclick = () => { data.settings.playerSfx = data.settings.playerSfx === false; save(); renderSfxSwitch(); schedulePush(); };
renderSfxSwitch();
$('sfx-vol').value = reactVol();
$('sfx-vol').onchange = e => { data.settings.reactVol = Number(e.target.value); save(); if (conn && conn.open && Date.now() > sfxBusy && !blindListening()) playSfx('applause'); };      // on entend tout de suite le réglage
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

/* Télécommande de l'animateur (11/12) — Base de chansons : fiche unique, doublons, contrôles, liens à mettre à jour.
   Fichiers de js/animateur/ : portée commune, chargés dans l'ordre par remote.html (voir docs/DESCRIPTIF.md). */
/* ---------- Base de chansons (dans les listes ou retirées) ---------- */
// Chanson retirée des listes : sa copie est dans data.reserve
function majReserve(game, s) { const e = data.reserve && data.reserve[game] && data.reserve[game][s.id]; if (e && e.s) { e.s = s; e.maj = Date.now(); } }
// Une correction (lien, paroles, décalage) vaut aussi pour les copies de la même chanson (autres jeux, base)
// qui avaient le même lien ou les mêmes paroles
// garder (facultatif) : copies dont les paroles ne doivent pas être remplacées (correction automatique)
function propager(s, avant, garder) {
  const lien = avant.yt !== s.yt, paroles = avant.lrc !== s.lrc, decalage = (avant.offset || 0) !== (s.offset || 0);
  const langue = avant.lang !== undefined && avant.lang !== (s.lang || '');      // seulement depuis la fiche de la chanson
  if (!lien && !paroles && !decalage && !langue) return;
  const copie = x => x !== s && synchro.nom(x) === synchro.nom(s) && !x.media;
  const corriger = (x, g) => {
    let fait = false;
    if (langue) { if (s.lang) x.lang = s.lang; else delete x.lang; fait = true; }
    if (lien && x.yt === avant.yt) {
      if (protegee(x)) x.texteOk = true;
      x.yt = s.yt; delete x.check; delete x.ytDuree; delete x.dureeOk;
      if (s.ytDuree) x.ytDuree = s.ytDuree;
      if (s.check) x.check = s.check;
      if (s.aRegler) x.aRegler = true;
      fait = true;
    }
    const aussi = paroles && x.yt === s.yt && g !== 'blind' && (!(x.lrc || '').trim() || !!ecartDuree(x));
    if ((paroles || decalage) && !(garder && garder(x)) && (aussi || (x.lrc === avant.lrc && (x.yt === s.yt || x.yt === avant.yt)))) {
      x.lrc = s.lrc; x.offset = s.offset || 0; if (paroles) delete x.hideIndex;
      if (s.texteOk) x.texteOk = true; else delete x.texteOk;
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
// Paroles déjà vues par l'animateur (titre validé, décalage réglé, écart accepté, paroles saisies) : jamais remplacées automatiquement.
// texteOk le retient quand la vérification du lien (verif) est effacée par un changement de vidéo.
const aParoles = x => !!(x.lrc || '').trim();
const protegee = x => aParoles(x) && !!(x.texteOk || x.verif || x.offset || x.dureeOk);
const rangTexte = x => verifiee(x) ? 3 : protegee(x) ? 2.5 : x.aRegler || ecartDuree(x) ? 1 : 2;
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
      if (protegee(x)) x.texteOk = true;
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
        if (r.texteOk) x.texteOk = true; else delete x.texteOk;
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
  if (protegee(s)) s.texteOk = true;            // la vidéo change, les paroles et le décalage restent
  s.yt = yt; s.check = 'ok'; s.lienOk = yt; delete s.verif; delete s.ytDuree; delete s.dureeOk;
  if (!(typeof TCLP_DUREES !== 'undefined' && TCLP_DUREES[yt])) s.ytDuree = duree || Math.round((p.getDuration && p.getDuration()) || 0);
  marquer(s); propager(s, avant);
  return true;
}
// Paroles manquantes (ou, si remplacer, d'une autre version) : on ne prend que des paroles de la bonne durée (3 s près).
// Demande de LiLoo (31/12/2026) : ne jamais toucher aux paroles ni au décalage d'une chanson déjà corrigée.
async function corrigerParoles(s, remplacer) {
  const garder = x => aParoles(x) && (!remplacer || protegee(x));
  if (garder(s)) return false;
  // Une autre copie de la chanson a déjà des paroles : on les reprend avec leur décalage
  const soeurs = [...jeuDe()].filter(([x, g]) => x !== s && g !== 'blind' && !x.media && !s.media && synchro.nom(x) === synchro.nom(s) && aParoles(x)).map(([x]) => x);
  if (!aParoles(s) && soeurs.length) {
    const r = soeurs.sort((a, b) => (b.yt === s.yt) - (a.yt === s.yt) || rangTexte(b) - rangTexte(a) || (b.verif || 0) - (a.verif || 0))[0];
    s.lrc = r.lrc; s.offset = r.offset || 0; delete s.hideIndex; if (r.texteOk) s.texteOk = true; else delete s.texteOk;
    marquer(s);
    return true;
  }
  const audio = dureeAudio(s), hit = await TCLP_PAROLES.meilleure(s.title, s.artist, audio);
  if (!hit || garder(s)) return false;          // garder : corrigée à la main pendant la recherche
  if (audio && (s.lrc || '').trim() && !(hit.duration && Math.abs(hit.duration - audio) <= TOL_DUREE)) return false;
  const lrc = TCLP_PAROLES.avecDuree(hit.lrc, hit.duration);
  if (ecartDuree(Object.assign({}, s, { lrc, offset: 0, dureeOk: '' }))) return false;
  const avant = { yt: s.yt, lrc: s.lrc, offset: s.offset };
  s.lrc = lrc; s.offset = 0; delete s.hideIndex; delete s.aRegler; delete s.dureeOk; delete s.verif; delete s.texteOk;
  marquer(s); propager(s, avant, garder);
  return true;
}
// remplacer = false : complète seulement ce qui manque ; true : remplace les paroles de mauvaise durée jamais corrigées
async function corrigerAuto(btn, remplacer) {
  const st = $('b-auto-status');
  if (testing) { st.textContent = 'Une vérification des liens est en cours : attendez la fin.'; return; }
  const de = jeuDe(), tout = [...de.keys()].filter(s => s.title);
  const aRemplacer = s => PROBLEMES.duree(s, de.get(s)) && !protegee(s);
  const liens = remplacer ? [] : tout.filter(lienKo);
  const paroles = tout.filter(s => remplacer ? aRemplacer(s) : sansParoles(s, de.get(s)));
  if (!liens.length && !paroles.length) { st.textContent = remplacer ? 'Aucune parole à remplacer (les chansons déjà corrigées sont laissées telles quelles).' : 'Rien à compléter : toutes les chansons ont un lien et des paroles.'; return; }
  if (!confirm(remplacer
    ? 'Remplacer les paroles de ' + paroles.length + ' chanson(s) dont la durée ne correspond pas à l\'audio ? Les chansons validées ou au décalage réglé ne sont pas touchées.'
    : 'Compléter ce qui manque ? Lien à trouver : ' + liens.length + ' chanson(s). Paroles à trouver : ' + paroles.length + ' chanson(s). Les paroles et décalages existants ne sont pas modifiés.')) return;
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
      if (remplacer ? !ecartDuree(s) : !sansParoles(s, g)) { okP++; continue; }
      st.textContent = `Paroles ${i + 1}/${paroles.length}…`;
      try { if (await corrigerParoles(s, remplacer)) { okP++; save(); } else restent.add(songLine(s)); }
      catch (e) { restent.add(songLine(s)); }
    }
  } catch (e) { souci = e.message || String(e); }
  harmoniser(); save();
  testing = occupe = false; render();
  st.innerHTML = '✓ ' + (remplacer ? 'Paroles remplacées : ' : 'Liens trouvés : ' + okL + '/' + liens.length + ' · paroles trouvées : ') + okP + '/' + paroles.length + '.'
    + (souci ? '<br>⚠ ' + esc(souci) : '') + (liens.length && !TCLP_YT.cle() ? '<br>Sans clé YouTube, seuls les liens des listes fournies sont retrouvés.' : '')
    + (restent.size ? '<br>À corriger à la main avec ✎ : ' + [...restent].map(esc).join(' · ') : '');
}
$('b-auto').onclick = () => corrigerAuto($('b-auto'), false);
$('b-auto-duree').onclick = () => corrigerAuto($('b-auto-duree'), true);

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

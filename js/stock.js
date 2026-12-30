/* Stockage de la base de l'animateur (P15). Le navigateur limite localStorage à environ 5 millions de caractères, et ce sont les paroles
   qui le remplissent. Au-delà de SEUIL, les paroles vont donc dans IndexedDB (base « tclp-textes »), une fois chacune, et la clé
   tclp-data-v1 ne garde que le reste : listes, scores, réglages, avec un renvoi « \u0001<empreinte> » à la place de chaque texte.
   En dessous de SEUIL, rien ne change : tout reste dans tclp-data-v1. L'export JSON et la synchro reçoivent toujours les paroles entières.

   Aucune perte possible : un texte reste écrit en clair dans « textes » (tclp-data-v1) tant qu'il n'a pas été enregistré PUIS relu à
   l'identique dans IndexedDB. Si IndexedDB est indisponible, on en reste là (ancien fonctionnement).
   Lecture : tout est immédiat sauf les textes rangés dans IndexedDB. Une chanson qui attend le sien porte s.lrcRef (le renvoi) et
   lrc = '' ; completer() la remplit. Si elle est enregistrée entre-temps, le renvoi est réécrit tel quel. */
const TCLP_STOCK = (() => {
  const SEUIL = 1500000, RENVOI = '\u0001', BASE = 'tclp-textes', TEXTES = 'textes', GARDE = 30 * 86400000;
  const connus = new Map();          // empreinte → texte
  const empreintes = new Map();      // texte → empreinte
  const surs = new Set();            // empreintes relues à l'identique dans IndexedDB
  let panne = false, depot = null, dbp = null;

  /* ---------- IndexedDB ---------- */
  const db = () => dbp || (dbp = new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1), t = setTimeout(() => ko(new Error('IndexedDB ne répond pas')), 8000);
    r.onupgradeneeded = () => r.result.createObjectStore(TEXTES);
    r.onsuccess = () => { clearTimeout(t); r.result.onclose = () => { dbp = null; }; r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); };
    r.onerror = () => { clearTimeout(t); ko(r.error); };
  }).catch(e => { dbp = null; throw e; }));
  const tx = (mode, fn) => db().then(d => new Promise((ok, ko) => {
    const t = d.transaction(TEXTES, mode, { durability: 'strict' }), out = fn(t.objectStore(TEXTES));
    t.oncomplete = () => ok(out); t.onerror = t.onabort = () => ko(t.error || new Error('écriture interrompue'));
  }));

  /* ---------- Empreinte d'un texte (deux fois 32 bits et la longueur) ---------- */
  function empreinte(txt) {
    let h = empreintes.get(txt); if (h) return h;
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < txt.length; i++) { const c = txt.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    h = 'h' + (a >>> 0).toString(36) + (b >>> 0).toString(36) + '.' + txt.length.toString(36);
    while (connus.has(h) && connus.get(h) !== txt) h += 'x';            // deux textes pour une empreinte : quasi impossible, mais sans risque
    connus.set(h, txt); empreintes.set(txt, h);
    return h;
  }

  /* ---------- Lire et écrire ---------- */
  const chaque = (o, fn) => { if (o && typeof o === 'object') { if (typeof o.lrc === 'string') fn(o); for (const k in o) chaque(o[k], fn); } };
  const attente = d => { const l = []; chaque(d, s => { if (s.lrcRef) l.push(s); }); return l; };
  function lire(brut) {
    if (!brut) return null;
    const d = JSON.parse(brut), t = (d && d.textes) || {};
    if (d) delete d.textes;                                             // « textes » : tableau (avant P15) ou { empreinte: texte }
    if (brut.includes('"\\u0001')) chaque(d, s => {
      if (s.lrc[0] !== RENVOI) return;
      const h = s.lrc.slice(1), txt = t[h] !== undefined ? t[h] : connus.get(h);
      if (txt !== undefined) { s.lrc = txt; if (h[0] === 'h') { connus.set(h, txt); empreintes.set(txt, h); } }
      else if (h[0] === 'h') { s.lrcRef = s.lrc; s.lrc = ''; }
      else s.lrc = '';
    });
    return d;
  }
  // Renvoie le texte écrit dans tclp-data-v1. suite() : appelé quand des paroles viennent d'être mises à l'abri (il faut réécrire, plus court)
  function ecrire(cle, d, suite) {
    const enAttente = function (k, v) { return k === 'lrcRef' ? undefined : k === 'lrc' && !v && this.lrcRef ? this.lrcRef : v; };
    let txt = JSON.stringify(d, attente(d).length ? enAttente : undefined);
    if (txt.length > SEUIL) {
      const reste = {}; let n = 0;
      const corps = JSON.stringify(d, function (k, v) {
        if (k !== 'lrc' || typeof v !== 'string' || !v) return enAttente.call(this, k, v);
        const h = empreinte(v);
        if (!surs.has(h) && !(h in reste)) { reste[h] = v; n++; }
        return RENVOI + h;
      });
      txt = n ? corps.slice(0, -1) + ',"textes":' + JSON.stringify(reste) + '}' : corps;
      if (n && !panne) ranger(reste, suite);
    }
    localStorage.setItem(cle, txt);
    return txt;
  }

  /* ---------- Mise à l'abri dans IndexedDB ---------- */
  function ranger(textes, suite) {
    if (depot) return depot;
    const l = Object.entries(textes);
    depot = (async () => {
      await tx('readwrite', s => { for (const [h, txt] of l) s.put({ txt, at: Date.now() }, h); });
      const relus = await tx('readonly', s => l.map(([h]) => s.get(h)));
      let faux = 0;
      l.forEach(([h, txt], i) => { const r = relus[i].result; if (r && r.txt === txt) surs.add(h); else faux++; });
      if (faux) throw new Error(faux + ' texte(s) mal relu(s)');
      return true;
    })().catch(e => {
      panne = true;
      try { TCLP.journal.log('info', 'Paroles gardées dans tclp-data-v1, IndexedDB indisponible (' + (e && e.message || e) + ')'); } catch (x) {}
      return false;
    }).then(ok => { depot = null; if (ok && suite) suite(); return ok; });
    return depot;
  }

  /* Remplit les chansons en attente. Résultat : { n, perdus } ou une erreur si IndexedDB ne répond pas (rien n'est alors modifié).
     perdus : chansons dont le texte n'existe plus (données du site effacées par le navigateur). Sans date (lrcMaj), la synchro
     leur redonnera les paroles en ligne. */
  async function completer(d) {
    if (!attente(d()).length) return { n: 0, perdus: 0 };
    const [cles, vals] = await tx('readonly', s => [s.getAllKeys(), s.getAll()]);
    cles.result.forEach((h, i) => { const txt = vals.result[i].txt; connus.set(h, txt); empreintes.set(txt, h); surs.add(h); });
    let n = 0, perdus = 0;
    for (const s of attente(d())) {
      const txt = connus.get(s.lrcRef.slice(1));
      if (!s.lrc) { if (txt !== undefined) { s.lrc = txt; n++; } else { perdus++; delete s.lrcMaj; } }
      delete s.lrcRef;
    }
    return { n, perdus };
  }
  // Textes que plus rien n'utilise depuis longtemps (chansons supprimées, paroles corrigées)
  function menage(cle) {
    return tx('readonly', s => [s.getAllKeys(), s.getAll()]).then(([cles, vals]) => {
      const brut = localStorage.getItem(cle) || '', limite = Date.now() - GARDE;
      const vieux = cles.result.filter((h, i) => vals.result[i].at < limite && !brut.includes(h));
      if (vieux.length) return tx('readwrite', s => { vieux.forEach(h => { s.delete(h); surs.delete(h); }); });
    }).catch(() => {});
  }
  return { SEUIL, lire, ecrire, attente, completer, menage, enCours: () => depot };
})();

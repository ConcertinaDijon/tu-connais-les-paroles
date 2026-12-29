/* Dictionnaires français, anglais et portugais (P25), chez l'animateur seulement : ils servent à refuser « voie » pour « voix »
   tout en acceptant une faute de frappe (TCLP.compare). dico/*.bin = filtres de Bloom faits par tools/make_dico.py : la réponse
   « ce mot existe » est fausse environ 2 fois sur 100 (la faute est alors comptée fausse), « ce mot n'existe pas » est toujours sûre. */
TCLP.dico = (() => {
  const mots = {}, ESSAIS = 5; let enCours = null;
  function filtre(buf) {
    const o = new Uint8Array(buf), m = o.length * 8;
    const h = (w, x) => { for (let i = 0; i < w.length; i++) x = Math.imul(x ^ w.charCodeAt(i), 16777619); x ^= x >>> 15; x = Math.imul(x, 0x85ebca6b); return (x ^ (x >>> 13)) >>> 0; };
    return w => {
      const a = h(w, 2166136261), b = h(w, 84696351) | 1;
      for (let k = 0; k < ESSAIS; k++) { const n = (a + k * (b >>> 0)) % m; if (!(o[n >> 3] & (1 << (n & 7)))) return false; }
      return true;
    };
  }
  // Charge ce qui manque (nouvel essai à chaque appel si le réseau a échoué)
  function charger() {
    if (enCours) return enCours;
    const manque = Object.keys(TCLP.LANGUES).filter(l => !mots[l]); if (!manque.length) return Promise.resolve();
    return (enCours = Promise.all(manque.map(l => fetch('dico/' + l + '.bin').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(b => { mots[l] = filtre(b); }).catch(e => { try { TCLP.journal.log('info', 'Dictionnaire ' + l + ' pas chargé (' + e.message + ') : fautes de frappe refusées au TCLP'); } catch (x) {} })))
      .then(() => { enCours = null; }));
  }
  return { mots, filtre, charger };
})();

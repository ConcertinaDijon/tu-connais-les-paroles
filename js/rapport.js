/* Envoi du journal des problèmes sur GitHub (dépôt privé de la synchronisation, dossier « journaux/ »).
   Seul l'animateur envoie : lui seul a la clé. La TV et les joueurs lui transmettent leur journal ({t:'log', envoyer:true}).
   Un fichier par jour et par téléphone animateur.
   Automatique : seulement s'il y a un nouveau problème, au plus une fois toutes les 10 minutes. */
window.TCLP_RAPPORT = function ({ synchro, journal, status }) {
  const CFG = 'tclp-rapport', DELAI = 10 * 60 * 1000;
  let etat = {};
  try { etat = JSON.parse(localStorage.getItem(CFG) || '{}') || {}; } catch (e) {}
  const garder = () => { try { localStorage.setItem(CFG, JSON.stringify(etat)); } catch (e) {} };
  if (!etat.appareil) { etat.appareil = Math.random().toString(36).slice(2, 8); garder(); }
  const GRAVE = /erreur|perdu|lente|introuvable|problème|répond plus|coupé|pas ouverte|injoignable|failed|disconnected|refusé/i;
  const grave = e => e.k === 'js' || e.k === 'video' || GRAVE.test(e.m);
  let nouveaux = 0;                                     // problèmes arrivés depuis le début de l'envoi en cours
  journal.onAdd(add => { if (add.some(grave)) { nouveaux++; if (!etat.aEnvoyer) { etat.aEnvoyer = true; garder(); } } });
  const pad = n => String(n).padStart(2, '0');
  const jour = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  let file = Promise.resolve();

  async function une() {
    if (!synchro.config().token) throw new Error('collez la clé GitHub dans ⚙️ Réglages › Synchronisation');
    const vus = nouveaux, debut = Date.now(), depuis = etat.ok ? jour(etat.ok) : '';
    const jours = new Map();
    for (const e of journal.list()) {
      const j = jour(e.at);
      if (j < depuis) continue;
      if (!jours.has(j)) jours.set(j, []);
      jours.get(j).push(journal.text([e]));
    }
    for (const [j, lignes] of jours) await synchro.ajouterLignes('journaux/' + j + '-' + etat.appareil + '.txt', lignes);
    etat.ok = debut; etat.aEnvoyer = nouveaux !== vus; garder();
  }
  // Renvoie { ok, msg } : ne lève jamais d'erreur
  function envoyer() {
    const p = file.then(async () => {
      etat.essai = Date.now(); garder();
      status('Envoi du journal…');
      try {
        await une();
        const msg = '✓ Journal envoyé sur GitHub à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        status(msg); return { ok: true, msg };
      } catch (e) {
        const msg = '⚠ Journal non envoyé : ' + (e.name === 'TypeError' ? 'pas d\'Internet ?' : e.message);
        etat.aEnvoyer = true; garder();
        status(msg); return { ok: false, msg };
      }
    });
    file = p.catch(() => {});
    return p;
  }
  function auto() {
    if (etat.aEnvoyer && synchro.config().token && Date.now() - (etat.essai || 0) >= DELAI) envoyer();
  }
  setTimeout(auto, 20000);
  setInterval(auto, 60000);
  return { envoyer, auto };
};

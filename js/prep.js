/* « Préparez-vous ! » (P37, demande de LiLoo, 30/12/2026) : au lancement de chaque session, chaque joueur choisit en plein écran
   Solo ou Équipe. Même écran pour les téléphones (js/player.js) et pour l'animateur joueur (js/animateur/preparation.js).
   TCLP.prep(boite, envoyer) → {maj(v), refus(raison)} ; v = null (rien à préparer) ou
   {at, g, theme, n, mode, moi, teams: [{id, name, coul, m}], eq: id de mon équipe, solo: joue ce jeu en solo, vu: a déjà joué, ok: choix fait, noms: id → pseudo, qui: [n prêts, n total]}.
   envoyer({t:'prep', at, v:'solo'}) ou ({t:'prep', at, v:'equipe', id | nom}). */
(function () {
  const JEUX = { karaoke: '🎤 Karaoké', blind: '🎧 Blind test', lyrics: '📝 Tu connais les paroles ?' };
  const e = x => TCLP.esc(x == null ? '' : String(x));
  TCLP.prep = function (boite, envoyer) {
    let v = null, equipes = false, ferme = 0, attente = false, msg = '', fin = null, html = '';
    const pt = t => `<i class="eq-pt" style="--eq:${e(t.coul)}"></i>`;
    const avec = t => t.m.filter(id => id !== v.moi).map(id => v.noms(id)).filter(Boolean).join(', ');
    const fermerDans = ms => { clearTimeout(fin); const at = v.at; fin = setTimeout(() => { ferme = at; dessine(); }, ms); };
    function corps() {
      const t = v.teams.find(x => x.id === v.eq), a = t && avec(t);
      if (v.mode === 'solo') return '<p class="pr-moi">🙋 Tu joues en solo</p><button type="button" class="btn p pr-ok" data-pr="fermer">C\'est parti !</button>';
      if (v.mode === 'binomes') return `<p class="pr-moi">${v.g === 'karaoke' ? '🎤 Au karaoké, pas de nouveau binôme : chacun chante à son tour' : t && a ? `🎲 Tu joues avec <b>${e(a.replace(/, ([^,]*)$/, ' et $1'))}</b>` : '🎲 Tu joues en solo'}</p><button type="button" class="btn p pr-ok" data-pr="fermer">C'est parti !</button>`;
      if (v.ok && !equipes) return `<p class="pr-moi">✔ ${t && !v.solo ? `Tu joues avec ${pt(t)}<b>${e(t.name)}</b>${a ? `<small>${e(a)}</small>` : '<small>Personne d\'autre pour l\'instant</small>'}` : 'Tu joues en <b>solo</b>'}</p><button type="button" class="btn p pr-ok" data-pr="fermer">C'est parti !</button><button type="button" class="btn" data-pr="changer">✎ Changer</button>`;
      if (equipes) {
        const l = v.teams.slice().sort((x, y) => (y.id === v.eq) - (x.id === v.eq));
        return `<h3>${l.length ? 'Quelle équipe ?' : 'Crée la première équipe'}</h3><div class="pr-l">` + l.map(x => `<button type="button" class="btn eq-l${x.id === v.eq ? ' dernier' : ''}" data-prid="${e(x.id)}">${pt(x)}<span><b>${e(x.name)}</b><small>${e(avec(x)) || 'personne pour l\'instant'}</small></span><em>${x.id === v.eq ? 'Ton équipe' : 'Rejoindre'}</em></button>`).join('')
          + '</div><label for="pr-nom">Créer une équipe</label><div class="row"><input id="pr-nom" maxlength="20" placeholder="Nom de l\'équipe" autocomplete="off"><button type="button" class="btn g" data-pr="creer">Créer</button></div><button type="button" class="btn" data-pr="retour">← Retour</button>';
      }
      const dSolo = v.vu && (v.solo || !t), dEq = t && !v.solo, der = '<em>Ton dernier choix</em>';
      return `<p class="pr-q">Tu joues comment ?</p><div class="pr-deux"><button type="button" class="btn${dSolo ? ' dernier' : ''}" data-pr="solo"><i>🙋</i><b>Solo</b>${dSolo ? der : ''}</button><button type="button" class="btn${dEq ? ' dernier' : ''}" data-pr="equipe"><i>👥</i><b>Équipe</b>${t ? `<small>${e(t.name)}</small>` : ''}${dEq ? der : ''}</button></div><p class="muted">Sans réponse, tu gardes ton dernier choix.</p>`;
    }
    function dessine() {
      const on = !!v && ferme !== v.at;
      boite.classList.toggle('hidden', !on); if (!on) { if (html) boite.innerHTML = html = ''; return; }
      boite.dataset.zone = v.g;
      const h = `<div class="pr-in"><h1>Préparez-vous !</h1><p class="pr-jeu">${JEUX[v.g]}</p><p class="pr-th">${e(v.theme || 'Toutes les chansons')}</p>${corps()}<p class="said" aria-live="polite">${e(msg)}</p>${v.mode === 'equipes' && v.qui[1] ? `<p class="muted">${v.qui[0]} sur ${v.qui[1]} ${v.qui[0] > 1 ? 'ont' : 'a'} choisi</p>` : ''}</div>`;
      if (h === html) return;
      const n = boite.querySelector('#pr-nom'), nom = n && { v: n.value, f: document.activeElement === n, s: n.selectionStart };      // un ami arrive pendant la saisie : rien n'est perdu
      boite.innerHTML = html = h;
      const c = boite.querySelector('#pr-nom'); if (c && nom) { c.value = nom.v; if (nom.f) { c.focus(); try { c.setSelectionRange(nom.s, nom.s); } catch (x) {} } }
    }
    const envoie = m => { attente = true; msg = envoyer(Object.assign({ t: 'prep', at: v.at }, m)) === false ? '⚠ Pas de connexion, réessaie dans un instant.' : ''; dessine(); };
    const creer = () => { const nom = boite.querySelector('#pr-nom').value.trim(); if (nom) envoie({ v: 'equipe', nom }); else { msg = '⚠ Donne un nom à ton équipe.'; dessine(); } };
    boite.addEventListener('click', ev => {
      const b = ev.target.closest('[data-pr],[data-prid]'); if (!b || !v) return;
      clearTimeout(fin); msg = '';
      if (b.dataset.prid) return envoie({ v: 'equipe', id: b.dataset.prid });
      const k = b.dataset.pr;
      if (k === 'solo') envoie({ v: 'solo' });
      else if (k === 'creer') creer();
      else if (k === 'equipe') { equipes = true; dessine(); }
      else if (k === 'retour') { equipes = false; dessine(); }
      else if (k === 'changer') { equipes = false; v.ok = false; change = true; dessine(); }
      else if (k === 'fermer') { ferme = v.at; dessine(); }
    });
    boite.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'pr-nom') { ev.preventDefault(); creer(); } });
    let change = false;                                          // « Changer » : on repose la question jusqu'à la nouvelle réponse
    return {
      maj(x) {
        const neuf = x && (!v || v.at !== x.at);
        if (neuf || !x) { clearTimeout(fin); equipes = change = attente = false; msg = ''; }
        v = x;
        if (neuf && x.at !== ferme) { if (navigator.vibrate) try { navigator.vibrate([120, 60, 120]); } catch (z) {} if (x.mode !== 'equipes') fermerDans(9000); }
        if (v && change) v.ok = false;
        dessine();
      },
      // Réponse de l'animateur à l'envoi : le choix est affiché, puis l'écran s'efface tout seul
      recu(ok, raison) { if (!attente || !v) return false; attente = false; if (ok) { v.ok = true; change = equipes = false; msg = ''; fermerDans(3500); } else msg = '⚠ ' + (raison || 'Choix refusé.'); dessine(); return true; },
    };
  };
})();

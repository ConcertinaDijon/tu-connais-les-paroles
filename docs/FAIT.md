# Ce qui a déjà été fait

## Session 1 — 20/12/2026 (Claude, fil « Créer l'appli de soirée karaoké et quiz »)
- Recherche rapide : pas d'appli libre qui réunit les 3 jeux avec TV + télécommande → développement de zéro (site statique).
- Prototype v0.1 complet :
  - Écran TV (`tv.html`) : bouton Démarrer (autorisation du son), code de salle + QR code, plein écran (touche F),
    lecteur YouTube sans contrôles, masque animé du blind test avec compte à rebours, paroles synchronisées (ligne passée / courante / suivantes),
    blancs pour la ligne cachée, indices, proposition, vérification mot à mot animée (vert/rouge + bon mot), verdict BRAVO/PERDU,
    bandeau titre, barre de scores, classement plein écran, reconnexion automatique.
  - Télécommande (`remote.html`) : 5 onglets (Karaoké, Blind test, Paroles, Scores, Données), barre de lecture (±10 s, lecture/pause, accueil, volume),
    ajout/modif/suppression/réordonnancement de chansons, collage d'une liste, import `.lrc`/`.txt`, test des vidéos YouTube (lecteur caché sur le téléphone),
    choix de la ligne à trouver (ou tirage automatique), décalage des paroles ±0,25 s, mode paroles non synchronisées (défilement manuel),
    équipes et scores, export/import JSON, démo.
  - Paroles sans vidéo : horloge interne (utile pour la démo et si la musique vient d'ailleurs).
- Test de bout en bout réussi en local (Chrome sans interface + serveur PeerJS local) : connexion TV↔téléphone, manche NOPLP complète
  (arrêt automatique à 0:15 sur la bonne ligne, proposition, vérification, suite), scores, scène blind test (masque + révélation).
- Fichiers de suivi créés dans `docs/`, mode d'emploi `LISEZMOI.md`.
- Code publié sur GitHub : https://github.com/ConcertinaDijon/tu-connais-les-paroles (branche `main`, fichier `.nojekyll` pour GitHub Pages).
  Adresse prévue du site : https://concertinadijon.github.io/tu-connais-les-paroles/ (Pages à activer dans Settings → Pages ; l'API Pages n'est pas accessible depuis Claude).
- `LISEZMOI.md` renommé `README.md` ; ajout de `CLAUDE.md` (consignes de reprise multi-sessions) et `docs/PROMPTS.md` (prochains prompts prêts à copier).
- Dépôt passé en privé à la demande de LiLoo → le site GitHub Pages n'est plus en ligne (voir A_FAIRE.md n°1).
- Ajout de `docs/A_FAIRE_LILOO.md` : liste des actions manuelles (dépôt privé, Cloudflare Pages, tests Freebox, contenu). Fin de la session 1.

## Session 2 — 20/12/2026 (Claude, fil « Sessions musicales de 15 minutes »)
- Demande de LiLoo : préciser que l'appli est pour un usage strictement privé.
- `README.md` : nouvelle section « ⚠️ Usage strictement privé » (usage personnel, non commercial, sans diffusion publique ; l'utilisateur apporte ses contenus et reste responsable des droits d'auteur et des conditions YouTube ; tous droits réservés).
- `CLAUDE.md` : ajout de la règle « Usage strictement privé » (pas de licence libre ni de promotion publique sans l'accord de LiLoo).
- Aucune licence ajoutée : le dépôt n'a pas de fichier `LICENSE`, ce qui équivaut à « tous droits réservés » par défaut. Si LiLoo veut une licence explicite, la lui proposer.

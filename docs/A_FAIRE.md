# Ce qu'il reste à faire (par priorité)

## Avant la soirée (priorité haute)
> Actions manuelles de LiLoo : voir **docs/A_FAIRE_LILOO.md**.
1. Le dépôt est privé (choix de LiLoo, 20/12/2026) : **plus de site en ligne** (GitHub Pages gratuit = dépôts publics seulement). Avant la soirée, héberger sur **Cloudflare Pages** (LiLoo a un compte ; étapes dans docs/A_FAIRE_LILOO.md), puis mettre à jour l'adresse dans README.md et docs/FAIT.md.
2. Faire tous les tests de `A_VERIFIER.md`, surtout YouTube + Freebox Pop + PeerJS public.
3. Corriger ce qui casse pendant ces tests (noter dans `ECHECS.md`).
4. Aider LiLoo à préparer ses listes (blind test, karaoké, `.lrc` pour NOPLP) et à faire un export JSON de sauvegarde.

## Joueurs smartphones (idées après la session 2)
- Valider/ajuster les avatars (docs/AVATARS.md), en ajouter si besoin (éditer `tools/make_avatars.py`).
- Bonus « le plus rapide » au blind test (le premier qui répond juste).
- Choix de l'avatar : empêcher deux joueurs d'avoir le même ?
- Les joueurs pourraient voter pour la prochaine chanson karaoké.
- Buzzer et NOPLP : le candidat choisi parmi les joueurs.

## Améliorations possibles
- Lecture des fichiers **.kar / .mid** (karaoké MIDI) : synthé navigateur (ex. `html-midi-player`/`soundfont-player`) + extraction des paroles des événements *lyrics* du MIDI.
- Import de fichiers audio locaux (MP3) avec `.lrc` pour jouer sans YouTube / sans Internet.
- Recherche YouTube intégrée (nécessite une clé API YouTube Data gratuite).
- Mode « buzzer » : les joueurs buzzent depuis leur téléphone (même système PeerJS).
- Plusieurs lignes cachées / niveaux de points façon émission (10, 20, 30… points).
- Serveur TURN si la connexion 4G ↔ Wi-Fi pose problème.
- Mode hors ligne (PWA) pour les fichiers importés.
- Minuteur visible pour le candidat NOPLP.

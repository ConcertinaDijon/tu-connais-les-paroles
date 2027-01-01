# Ce qu'il reste à faire (par priorité)

> Bilan du 30/12/2026 (session 84) : prompts P1 à P14, P17, P19 à P28 faits. Sessions 85 et 86 : P15, P16 et P29 à P33 faits. Reste P18, après la soirée.

## Demandes du 01/01/2027
- [x] Douze améliorations (session 100) ; reste à LiLoo : essais et choix à confirmer (`docs/A_VERIFIER.md`, session 100).
- [x] Ni chanson ni artiste répétés, session retrouvée (session 101) ; reste à LiLoo : essai sur la tablette (`docs/A_VERIFIER.md`, session 101).
- [ ] Claude : test `session8`, « proposition refusée pendant une manche TCLP » : attente dépassée depuis P39 (session 95, un joueur qui n'est pas candidat peut proposer). Échoue aussi sur main avant la session 100 ; corriger le test.

## Demandes du 30/12 (voir docs/PROMPTS.md)
- [x] P34 : « +10 s » en haut du blind test, nom proposé (session 92).
- [x] P35 à P39 : réactions, « Préparez-vous », chanter la suite, propositions (session 95 ; reste à LiLoo : essais de A_VERIFIER, choix des sons).
- [x] P40 : thème « Chansons Disney ».
- [x] P41 : trois thèmes français 2000, 2010, 2020.
- [x] P42 : années 2020 à 2023 (reste à LiLoo : chercher 32 liens dans l'appli).
- [x] P43 : années 2024 à 2026 (reste à LiLoo : chercher 22 liens dans l'appli).

## Avant la soirée (priorité haute)
- [ ] LiLoo : les 10 essais ⭐ en tête de `docs/A_VERIFIER.md` (répétition générale d'environ 45 min).
- [ ] LiLoo : la veille, « ⬇ Paroles manquantes » sur les listes Karaoké et TCLP, retirer les chansons Karaoké restées sans paroles, préparer le ⭐ programme, puis exporter le JSON.
- [ ] LiLoo : confirmer ou changer les choix de Claude (A_VERIFIER, session 82) : trio si nombre impair, nouveaux binômes à la moitié du thème, mises visibles sur la TV, chanteurs d'un même groupe qui ne se notent pas entre eux.
- [ ] Claude : corriger ce qui casse pendant la répétition. Pas de nouveauté d'ici la soirée.

## Retours du test du 29/12 (priorité haute, voir docs/PROMPTS.md)
- [x] P20 (session 71) : réponse du candidat TCLP depuis son téléphone.
- [x] P21 (session 72) : blind test (extrait, limite) et buzzer.
- [x] (session 86) Tests réparés : `-liens`, `-themes-proposees`, `-saut`, `-blind-auto`.
- [x] P22 (session 73) : listes par jeu, vidage sans coupure, jamais deux fois de suite le même artiste.
- [x] P23 (session 74) : lecture plus réactive. **À essayer par LiLoo sur la Freebox avant le 31/12** (A_VERIFIER, session 74).
- [x] P24 (session 75) : sons à 3 s, bisou, « Flop », « ding », jingle. Bisou et cymbale choisis par LiLoo.
- [x] P25 (session 76) : orthographe souple et dictée en 3 langues. **Dictée à essayer par LiLoo sur Android et iPhone** (A_VERIFIER, session 76).
- [x] P26 (session 77) : note du karaoké sur 20.
- [x] P27 (session 78) : écrans joueurs, télécommande sur tablette et catalogue. **À essayer par LiLoo sur la tablette SM-T510** (A_VERIFIER, session 78).

## Prochaines évolutions (28/12, voir docs/PROMPTS.md)
- [x] (session 62) P19 : choisir et lancer les thèmes depuis la TV. Flèches de la Freebox OK (LiLoo, 28/12) ; reste un essai complet en soirée (OK, Retour).
- [ ] P18 : vote pour la prochaine chanson karaoké.
- [x] (session 86) P15 (IndexedDB) et P16 (découpage de remote.js).

## Après la soirée (revue du 24/12, détail dans le Claude Doc cité dans FAIT.md, session 31)
- ✅ (session 57, P13) Mode « soirée » qui replie les réglages avancés. Reste : ne garder que les sources de paroles qui répondent en vrai.
- Numéro de version : fait côté TV (`TCLP.VERSION`, session 41 bis). Reste : synchro refusée depuis une version plus ancienne.
- Ranger les tests e2e dans `tests/`. (✅ session 86 : `js/remote.js` découpé, `__pycache__` ignoré.) (✅ session 55 : tests réparés et lanceur commun.)
- Compléter le format JSON de `DESCRIPTIF.md` ; archiver les vieilles sessions de `FAIT.md` ; nettoyer `A_VERIFIER.md`, `A_FAIRE.md` et `A_FAIRE_LILOO.md` (éléments périmés depuis P7).
- Dépôt public alors que l'usage est privé : revoir avec Cloudflare Pages.
- [x] (27/12, session 55, P12 : 40/40 réussis, lanceur `docs/test-tout.mjs`) Réparer les tests e2e en retard sur l'interface (voir ECHECS.md) ; le 24/12 (session 36) : `test-e2e-joueurs`, `-reprise`, `-quiz`, `-media` échouent sur `main` ; le 25/12 : `test-e2e` (sessions 43), `-synchro` (session 42). Prompt P12.
> Actions manuelles de LiLoo : voir **docs/A_FAIRE_LILOO.md**.
1. Dépôt **public pour l'instant** (choix de LiLoo, 21/12/2026) ; le passage en privé sera revu plus tard (il faudrait alors Cloudflare Pages, voir docs/A_FAIRE_LILOO.md). Sur la TV, LiLoo ouvre la page `…/tv.html`.
2. Faire tous les tests de `A_VERIFIER.md`, surtout YouTube + Freebox Pop + PeerJS public.
3. Corriger ce qui casse pendant ces tests (noter dans `ECHECS.md`).
4. Aider LiLoo à préparer ses listes (blind test, karaoké, `.lrc` pour TCLP) et à faire un export JSON de sauvegarde.

## Propositions (session 42)
- Option : signaler aussi une chanson proposée qui n'est que dans un thème fourni non chargé (« ＋ Charger une liste ») ou dans la liste d'un autre jeu.

## Petites idées (session 5)
- ✅ (session 29, P3) Avec beaucoup de joueurs, les boutons « +1 » du blind test sont repliés.
- Message sur la TV si YouTube ne se charge pas (bloqueur de pubs).

## Joueurs smartphones (idées après la session 2)
- Ajouter ou retoucher des avatars si les invités ne reconnaissent pas certains (docs/AVATARS.md). Idées de noms jamais proposés : Bob Marley, Aya Nakamura, Stromae, Gandhi, Coco Chanel, Mélenchon-like…
- ✅ (session 29) Bonus « le plus rapide » au blind test.
- Retirer les anciens `avatars/*.svg` et `tools/avatar_parts.py`, inutilisés depuis la session 98 (accord de LiLoo nécessaire).
- Choix de l'avatar : empêcher deux joueurs d'avoir le même ?
- Les joueurs pourraient voter pour la prochaine chanson karaoké (prompt P18).
- ✅ (session 59, P17) Buzzer. (✅ session 29 : le candidat TCLP est choisi parmi les joueurs.)

## Améliorations possibles
- Lecture des fichiers **.kar / .mid** (karaoké MIDI) : synthé navigateur (ex. `html-midi-player`/`soundfont-player`) + extraction des paroles des événements *lyrics* du MIDI.
- ✅ Import de fichiers audio/vidéo locaux avec `.lrc` (session 3). Reste : mode hors ligne PWA, lecture des `.kar`/`.mid`.
- (fait, session 35, pour les propositions) Recherche YouTube avec clé API. Reste possible : même bouton dans « ＋ Ajouter ».
- ✅ (sessions 36 et 39) Points du proposeur sur sa propre chanson (P10).
- ✅ Mode « buzzer » (session 59, P17).
- Plusieurs lignes cachées / niveaux de points façon émission (10, 20, 30… points).
- ✅ (sessions 39 bis, 42 bis, 43) Relais TURN : Open Relay par défaut, relais Metered personnel synchronisé et envoyé à la TV.
- Mode hors ligne (PWA) pour les fichiers importés.
- ✅ Minuteur visible pour le candidat TCLP (session 58, P14).

## Suite session 3
1. **Outil « synchroniser des paroles »** dans la télécommande : coller un texte, écouter le morceau, toucher à chaque ligne → génère le `.lrc` (pas encore fait).
2. Renseigner le refrain (m:ss) de chaque chanson de blind test ; liens YouTube des listes `docs/listes/`.
3. Option : attribuer les points automatiquement quand la reconnaissance vocale trouve titre + artiste.
4. ✅ Bouton LRCLIB fait (session 3), reste à tester par LiLoo.
5. Lecture des `.kar`/`.mid` (répertoire du karaoké).
6. ✅ Liens YouTube des titres de blind test ajoutés (session 4) ; reste à les tester (A_VERIFIER.md).

## Quiz à 4 choix (session 6)
- Retours de LiLoo après essai (durée, points, difficulté).
- Autres fonctions de l'original, non demandées à ce stade (voir `replica/features.csv`) : expérience/niveaux/succès, quiz à choix sur le titre.
- [ ] Listes 1 à 10 : confirmer que chaque lien YouTube montre les paroles (karaoké et TCLP faits le 21/12/2026 ; restent les titres de blind test seul).

## Session 8
- ✅ Blind test : LiLoo a choisi (21/12/2026) « correction automatique + l'animateur corrige d'un toucher avant d'attribuer les points, scores en direct dans la barre TV » : c'est le fonctionnement actuel, rien à changer.
- Option : fond uni à la place de la vignette en TCLP si elle montre des paroles.
- Liste des 230 vidéos de blind test (thèmes 1 à 10) à vérifier : voir `docs/VIDEOS_A_VERIFIER.md` (créée le 21/12/2026).

## Session 11
- Étoffer en blind test les thèmes courts (15 à 21 : 9 à 15 titres) si LiLoo veut les jouer seuls ; sinon passer par leur famille.
- Idée : tirage aléatoire de N titres dans la famille.
- Pimba : 32 liens ajoutés (12 avec paroles, 20 audios officiels), à tester ; confirmer les décennies avec LiLoo ; voir si LRCLIB a les .lrc.

## Navigation (suite de la session 15, à décider avec LiLoo)
- [x] (22/12) Séparer « Préparer » et « Animer » dans chaque jeu.
- [x] (22/12) Un gros bouton pour l'étape suivante.
- [x] (25/12, session 37) TCLP : mots cachés en fin de ligne selon le niveau (P11).
- [x] (25/12, session 39) Clé YouTube créée et collée avec LiLoo (P10, partie 1) ; partie 2 (proposeur) fusionnée (PR #19).

## Liens des thèmes 27 à 40 (25/12)
- [x] (session 40) Audios officiels ajoutés : 205/210. Reste 5 titres de blind test à remplacer ou à compléter (voir `docs/VIDEOS_A_VERIFIER.md`) et 115 durées à relever (`tools/cherche_audio.py --duree`).
- [ ] Ou : étendre « ⟳ Compléter les propositions » à toute chanson sans lien (clé YouTube, environ 100 recherches par jour).

## Après la session 43 (iPhone en 5G)
- Si un joueur en 4G/5G échoue alors que la TV affiche « ✓ relais joignable » : donner aussi le relais aux joueurs (par exemple dans le lien du QR code), au prix d'identifiants Metered visibles par les invités. À décider avec LiLoo, journal de l'animateur à l'appui.

## Après la session 82 (30/12)
- [x] (session 84) Bilan de ce qui est fait et de ce qui reste.
- [x] (sessions 85 et 86) Revue de la qualité du code (https://claude.ai/artifact/7BaCdaeSDXbvfcc4vfe7Au), puis ses 7 améliorations.
- [ ] Fermer le ticket GitHub n° 11 (« Vérifier les 230 vidéos ») : dépassé depuis l'audio officiel (P7) et l'écoute de LiLoo (P9). Accord de LiLoo à demander.

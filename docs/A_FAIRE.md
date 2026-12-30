# Ce qu'il reste à faire (par priorité)

## Avant la soirée (priorité haute)
- [ ] (29/12) Essai LiLoo de la session 81 : équipes sur les vrais téléphones, et confirmer la règle des points en équipe.
- [ ] (29/12) Essai LiLoo de la session 80 : lancer et terminer une partie avec nom et date.
- [ ] (29/12) Essais LiLoo de la session 79 (A_VERIFIER.md) : début des extraits du blind test, TCLP à plusieurs avec dictée, propositions, fin de soirée et souvenir.
- [x] (23/12) Retours de test : prompts P1 à P7 de `docs/PROMPTS.md` faits (sessions 29 et 30).
- [x] (24/12, session 32) Les 19 titres introuvables ont un lien ou sont remplacés/retirés : écoutés et validés par LiLoo le 27/12 (P9, session 54).
- [x] (27/12, retirés des listes à la demande de LiLoo) 5 titres des thèmes 32 à 36 sans lien (Être et avoir, Ça se fait, Juste un peu d'amour, Laissez-nous respirer, Finesse) : trouver un lien ou remplacer le titre (`docs/VIDEOS_A_VERIFIER.md`).
- [ ] (23/12) Tester la nouvelle connexion en vrai (A_VERIFIER, sessions 29, 43, 44). Relais Metered personnel en place depuis le 25/12 (⚙️ Réglages › 🛰 Relais) ; reste à voir un joueur en 4G/5G passer par le relais de la TV.
- [ ] (26/12) Recharger la page de la TV après chaque fusion (alerte « rechargez la page de la TV » sur l'animateur) puis faire les tests LiLoo des sessions 41 bis et 44 (jingle, joueur ouvert deux fois, « Copier »).
- [ ] (28/12) Tests LiLoo des sessions 59 à 61 (A_VERIFIER.md) : buzzer, annonce du jeu et du thème sur la TV, « 🙋 Je joue aussi » au blind test, tuiles de thèmes avec la vraie base. Préparer le ⭐ programme de la soirée sur le téléphone animateur.
- [ ] (22/12) Tester sur téléphone la recherche de paroles multi-sources (voir A_VERIFIER.md, session 18).
- [x] (22/12) Nouveau thème, fonds par jeu et nouveaux noms publiés dans `main`.
- [ ] (24/12, décision de LiLoo) Karaoké = audio officiel + `.lrc` obligatoire : la veille, « ⬇ Paroles manquantes » sur les listes Karaoké et TCLP, retirer les chansons Karaoké restées sans paroles, puis exporter le JSON (LiLoo le fera).
- [ ] (24/12) Répétition générale de 30 min (TV + animateur + 3 téléphones dont un en 4G, 3 chansons par jeu, une coupure Wi-Fi, une veille) : LiLoo dira quand.

## Retours du test du 29/12 (priorité haute, voir docs/PROMPTS.md)
- [x] P20 (session 71) : réponse du candidat TCLP depuis son téléphone.
- [x] P21 (session 72) : blind test (extrait, limite) et buzzer.
- [ ] Réparer deux tests qui échouaient déjà avant P21 : `test-e2e-liens.mjs` et `test-e2e-fiche-unique.mjs` (voir ECHECS, session 72) ; et `test-e2e-relais.mjs`, qui échoue aussi sans P24 (ECHECS, session 75). Ajoutés en session 78 : `test-e2e-themes-proposees.mjs` (échoue) et `test-e2e-saut.mjs` (instable).
- [x] P22 (session 73) : listes par jeu, vidage sans coupure, jamais deux fois de suite le même artiste.
- [x] P23 (session 74) : lecture plus réactive. **À essayer par LiLoo sur la Freebox avant le 31/12** (A_VERIFIER, session 74).
- [x] P24 (session 75) : sons à 3 s, bisou, « Flop », « ding », jingle. Bisou et cymbale choisis par LiLoo.
- [x] P25 (session 76) : orthographe souple et dictée en 3 langues. **Dictée à essayer par LiLoo sur Android et iPhone** (A_VERIFIER, session 76).
- [x] P26 (session 77) : note du karaoké sur 20.
- [x] P27 (session 78) : écrans joueurs, télécommande sur tablette et catalogue. **À essayer par LiLoo sur la tablette SM-T510** (A_VERIFIER, session 78).

## Prochaines évolutions (28/12, voir docs/PROMPTS.md)
- [x] (session 62) P19 : choisir et lancer les thèmes depuis la TV. Flèches de la Freebox OK (LiLoo, 28/12) ; reste un essai complet en soirée (OK, Retour).
- [ ] P18 : vote pour la prochaine chanson karaoké.
- [ ] P15 (IndexedDB) et P16 (découpage de remote.js) : techniques, plutôt après la soirée.

## Après la soirée (revue du 24/12, détail dans le Claude Doc cité dans FAIT.md, session 31)
- ✅ (session 57, P13) Mode « soirée » qui replie les réglages avancés. Reste : ne garder que les sources de paroles qui répondent en vrai.
- Numéro de version : fait côté TV (`TCLP.VERSION`, session 41 bis). Reste : synchro refusée depuis une version plus ancienne.
- Découper `js/remote.js` par jeu (P16) ; ranger les tests e2e dans `tests/` ; `tools/__pycache__` dans `.gitignore`. (✅ session 55 : tests réparés et lanceur commun.)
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
- Choix de l'avatar : empêcher deux joueurs d'avoir le même ?
- Les joueurs pourraient voter pour la prochaine chanson karaoké (prompt P18).
- ✅ (session 59, P17) Buzzer. (✅ session 29 : le candidat TCLP est choisi parmi les joueurs.)

## Améliorations possibles
- Lecture des fichiers **.kar / .mid** (karaoké MIDI) : synthé navigateur (ex. `html-midi-player`/`soundfont-player`) + extraction des paroles des événements *lyrics* du MIDI.
- ✅ Import de fichiers audio/vidéo locaux avec `.lrc` (session 3). Reste : mode hors ligne PWA, lecture des `.kar`/`.mid`.
- (fait, session 35, pour les propositions) Recherche YouTube avec clé API. Reste possible : même bouton dans « ＋ Ajouter ».
- ✅ (sessions 36 et 39) Points du proposeur sur sa propre chanson (P10).
- ~~Mode « buzzer »~~ : fait (session 59, P17). Reste à voir : `test-e2e-quiz.mjs` en échec.
- Plusieurs lignes cachées / niveaux de points façon émission (10, 20, 30… points).
- ✅ (sessions 39 bis, 42 bis, 43) Relais TURN : Open Relay par défaut, relais Metered personnel synchronisé et envoyé à la TV.
- Mode hors ligne (PWA) pour les fichiers importés.
- Minuteur visible pour le candidat TCLP.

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
- [ ] Bilan de ce qui est fait et de ce qui reste (fil séparé, demandé par LiLoo).
- [x] (session 84) Revue de la qualité du code : https://claude.ai/artifact/7BaCdaeSDXbvfcc4vfe7Au. Suite, après la soirée, dans cet ordre : P30, P31, P32, P15, P16, puis P33.

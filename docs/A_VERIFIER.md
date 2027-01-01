# Ce qui doit être vérifié (pas encore testé en conditions réelles)

> 20/12/2026 : LiLoo indique que le site en ligne « semble fonctionner » (détail des points testés à préciser lors des prochains retours).

## ⭐ À faire en premier, avant la soirée du 31/12 (bilan du 30/12, session 84)
Les autres lignes de ce fichier peuvent attendre. Essai d'environ 45 min : TV, animateur et au moins 3 téléphones.
1. [ ] **Exporter** les données (⚙️ Réglages), fermer les autres onglets de la télécommande, puis **recharger** la TV, la télécommande et tous les téléphones (session 86 : la télécommande a été réorganisée).
2. [ ] ▶ Partie : lancer avec un nom, faire équipes → binômes → équipes (chacun retrouve la sienne), puis terminer et ouvrir le souvenir (sessions 80 à 83).
3. [ ] TCLP avec **mises** sur une vraie vidéo : arrêts au bon moment, la chanson repart (session 82).
4. [ ] Blind test : aucune image de la vidéo au début, la musique reprend après un buzz, réponse révélée à 60 s (sessions 72, 79).
5. [ ] Karaoké à deux chanteurs : une note chacun, score sur 100 (sessions 77, 82).
6. [ ] Enchaîner 5 chansons : la suivante démarre vite et avec le son ; sinon décocher « ⚡ Chanson suivante préparée d'avance » (session 74).
7. [ ] Dictée sur Android et sur iPhone, dont plusieurs téléphones en même temps (sessions 76, 79).
8. [ ] Un téléphone en 4G/5G rejoint la partie ; un téléphone mis en veille 1 min revient seul (sessions 29, 43).
9. [ ] Télécommande sur la tablette SM-T510 (session 78).
10. [ ] « 🔍 Tester les vidéos » et « ⬇ Paroles manquantes » sur les listes qui serviront vraiment.

## Session 1
Le bac à sable de développement n'avait accès ni à YouTube ni au serveur public PeerJS : ces points sont **à tester par LiLoo** (ou une prochaine session avec accès).

- [x] (LiLoo, essai réel du 29/12) **Lecture YouTube** sur l'écran TV (chargement, lecture, pause, avance, volume, début à un temps donné). Code écrit selon la doc de l'API IFrame, jamais exécuté.
- [ ] **Bouton « Tester les vidéos »** de la télécommande (lecteur caché, muet) : détecte-t-il bien les vidéos non intégrables (erreurs 101/150) sur mobile ?
- [ ] **Serveur public PeerJS** : plusieurs téléphones en Wi-Fi OK (LiLoo, 29/12) ; reste un téléphone en **4G/5G** (Wi-Fi coupé), par le relais Metered.
- [x] **Freebox Pop** : marche avec un navigateur intégré (LiLoo, 21/12/2026). Reste à confirmer : bloqueur de pubs, son, plein écran, QR codes.
- [ ] **Bloqueur de pubs du navigateur de la Freebox** : il gênait l'ouverture des vidéos ; le désactiver pour le site et revérifier.
- [ ] Détail Freebox Pop (Android TV) : un navigateur du Play Store (TV Bro ou autre) ouvre-t-il `tv.html` ? Le bouton Démarrer est-il cliquable à la télécommande Freebox ? La vidéo YouTube intégrée se lit-elle ? Le plein écran marche-t-il ?
- [ ] **Cast d'un onglet Chrome** (PC → Freebox Pop via Chromecast intégré) : décalage son/image acceptable ?
- [ ] Synchronisation des paroles avec une vraie vidéo YouTube et un vrai `.lrc` (le décalage ±0,25 s suffit-il ?).
- [ ] Arrêt automatique TCLP avec une vraie vidéo (précision ~0,15 s ; la lecture YouTube peut s'arrêter un peu après).
- [x] Hébergement GitHub Pages : le site s'ouvre (LiLoo, 20/12/2026). À revérifier si l'hébergement change (Netlify si le dépôt passe en privé).
- [ ] Affichage de la télécommande sur différents téléphones (Android Chrome, iPhone Safari).
- [ ] Publicités YouTube : comportement du masque blind test pendant une pub (la pub pourrait être visible/masquée).

## Ajouts session 2 (joueurs sur smartphone)
- [x] (LiLoo, 20/12) **Avatars à valider par LiLoo** (voir docs/AVATARS.md) : garder, remplacer ou ajouter des personnages.
- [ ] Connexion de **plusieurs vrais téléphones** (Android + iPhone/Safari) en même temps via PeerJS public : stabilité, reconnexion quand l'écran du téléphone s'éteint.
- [ ] Saisie sur iPhone : le clavier ne zoome pas (champs 16 px), le bouton « Envoyer » reste visible.
- [ ] Qualité de la correction automatique sur de vraies réponses (titres longs, titres anglais, artistes avec « feat. »). Penser à renseigner titre/artiste (avec « / » pour les variantes) dans chaque chanson du blind test.
- [ ] Nombre de joueurs maximum confortable à l'écran TV (barre de scores : testé avec 3 ; prévoir 10-15).
- [ ] Délai entre l'envoi d'une réponse et son affichage (✓) sur la TV.
- [ ] **Photos** : bouton « Prendre une photo » (appareil photo avant) et « Galerie » sur Android (Chrome) **et iPhone (Safari)** ; orientation correcte des photos prises en portrait (EXIF) ; qualité du recadrage au doigt (curseurs zoom / gauche-droite / haut-bas).
- [ ] Reconnaissance des avatars : demander aux invités si les caricatures se reconnaissent (ajuster les dessins faibles, voir docs/AVATARS.md).

## Ajouts session 3 (fichiers audio/vidéo locaux)
- [x] Envoi téléphone → TV, lecture et paroles synchronisées avec un WAV (test auto, Chrome local).
- [ ] **Vrais MP3/MP4** (plusieurs Mo) sur le Wi-Fi de la soirée : durée d'envoi, fiabilité (PeerJS public, téléphone en veille pendant l'envoi).
- [ ] **Freebox Pop** : le navigateur TV garde-t-il IndexedDB (quota, vidage) ? Lecture MP3/MP4 correcte et décalage des paroles ?
- [ ] Bouton « 📂 Ajouter un fichier sur cette TV » : testé nulle part (sélecteur de fichiers à la télécommande Freebox ?).
- [ ] Safari iPhone : choix de fichiers audio depuis l'appli Fichiers.
- [ ] Le fichier n'est **pas** dans l'export JSON : après import du JSON sur un autre appareil, ré-importer les fichiers (étiquette rouge).

## Ajouts session 3 (suite : micro et listes)
- [ ] **Reconnaissance vocale réelle** : Chrome Android OK ? iPhone Safari (disponible seulement sur iOS récents, bouton masqué sinon) ? Elle nécessite Internet. Qualité sur de la musique en fond : les joueurs doivent parler près du micro, le son de la TV peut gêner.
- [ ] Mauvais déclenchements : un joueur qui lit le titre affiché ailleurs n'est pas détecté ; un titre très court (« Words ») peut être « trouvé » par hasard.
- [ ] Saut au refrain : renseigner le champ « Refrain à » de chaque chanson du blind test (rien n'est deviné automatiquement).
- [ ] Les listes de `docs/listes/` : vérifier titres/artistes (rédigées de mémoire, sans accès web).
- [x] (sans objet depuis le 23/12 : audio officiel, plus de vidéo avec paroles) Liens YouTube de `docs/listes/` : intégrables ? bonne version (paroles, bon morceau) ? « 🔍 Tester les vidéos ».
- [ ] **Bouton LRCLIB** : fonctionne depuis le navigateur (CORS) ? trouve-t-il les chansons françaises ? la durée correspond-elle à la vidéo YouTube choisie (sinon décalage ±0,25 s ou autre version) ?
- [ ] **Télécommande sur ordinateur** (Chrome/Edge/Firefox, Chromebook) : lisibilité, raccourcis clavier, import de fichiers audio depuis le PC. Rien n'a été testé sur un vrai PC (seulement Chrome sans interface, 1440×900).

## Session 4
- [ ] Menu « charger un thème » dans « Coller une liste » : sur téléphone (rendu de la liste déroulante), puis « Tous les thèmes » (~300 lignes) : lenteur ?
- [ ] Liens YouTube ajoutés en session 4 (~235) : lancer « 🔍 Tester les vidéos » après avoir chargé un thème ; remplacer à la main les liens faux ou non intégrables (corriger dans `docs/listes/*.md` puis `python3 tools/make_listes.py`, ou directement dans l'appli).
- [ ] QR code animateur (lobby TV) : scanné sans problème avec le téléphone sur la vraie TV ?

## Session 5
- [ ] **Veille** : laisser un téléphone joueur et le téléphone animateur posés 5 min pendant une partie : l'écran reste-t-il allumé (Android et iPhone) ? Le mode économie d'énergie peut l'empêcher.
- [ ] **Rechargement animateur** en vraie partie : recharger la page pendant un extrait, vérifier que la manche continue (testé en local seulement).
- [ ] Scores et salon avec beaucoup de joueurs **sur la vraie TV** (testé à 1280×720 avec 24 joueurs simulés) : lisible depuis le canapé ?

## Session 6 (quiz à 4 choix)
- [x] TV + animateur + 3 joueurs : ouverture à l'arrêt, aides, points, fin du temps (test auto, démo sans vidéo).
- [ ] Avec de vraies chansons (.lrc + vidéo) : les 4 choix sont-ils assez crédibles ? Les lignes longues tiennent-elles sur la TV ?
- [ ] Sur de vrais téléphones : lisibilité des choix et du chrono.
- [ ] 20 secondes : trop court ou trop long ?

## Session 7 — nouvelles listes (thèmes 11 à 14)
- [ ] Charger chaque nouveau thème puis « 🔍 Tester les vidéos » ; écouter les liens (bonne version, intégration autorisée).
- [ ] Paroles automatiques avec le vrai LRCLIB : charger un thème dans l'onglet Paroles, vérifier que chaque chanson a les bonnes paroles et qu'elles sont calées sur la vidéo (sinon « Décalage paroles »).

## Session 8 — synchro, sons, dictée, propositions
- [x] Test auto (Chrome sans interface, YouTube simulé) : décalage par chanson, lumières vert/rouge, règles de propositions, synchro de phase, image fixe.
- [ ] **Sons** : la fanfare et le buzzer sont synthétisés (pas écoutés par Claude) : volume et ton sur la vraie TV ? Trop fort / trop court ?
- [ ] **Vignette YouTube** en TCLP : s'affiche-t-elle sur la Freebox (`i.ytimg.com`) ? Révèle-t-elle des paroles pour certaines vidéos « lyrics » (la vignette peut être un texte) ? Sinon passer à un fond uni.
- [ ] **Dictée** sur de vrais téléphones (Android Chrome, iPhone Safari) : le maintien du bouton (appui long) fonctionne-t-il sans menu contextuel ni sélection de texte ? Le micro redémarre-t-il seul si le navigateur coupe pendant l'appui ? Reconnaît-il bien titres/artistes français ?
- [ ] Le décalage réglé en karaoké est-il bien conservé après rechargement / export JSON ?
- [ ] Synchro des téléphones en vraie partie (vibration, onglet Jeu).

## Session 9 — sessions
- [ ] Essai réel : charger un thème, démarrer la session, jouer jusqu'au bout, vérifier l'écran de fin (lisible sur la TV, points de la session corrects).
- [ ] Jeu « Paroles » : la fin de session est manuelle (🏁 Terminer) : faut-il une fin automatique ?
- [ ] Les scores continuent-ils à s'additionner d'une session à l'autre (total de la soirée) ? C'est le comportement actuel.

## Session 10 — scores par jeu, vote karaoké
- [x] (sans objet, étoiles remplacées en session 77) Vote du karaoké en vraie soirée : les étoiles sont-elles faciles à toucher ? Moyenne × 2 : barème correct (0 à 10 points) ?
- [x] (sans objet, chanteur choisi dans une liste en session 77) Un chanteur ajouté par l'animateur avec un pseudo mal écrit n'est pas reconnu : le vote ne s'ouvre pas (comportement voulu, à signaler ?).
- [ ] Lisibilité des détails 🎧📝🎤 sur la vraie TV (écran des scores).
- [ ] Thèmes 15 à 21 : « 🔍 Tester les vidéos » et vérifier que les paroles s'affichent.

## Session 11 (listes par famille)
- [x] (test auto, 30/12, session 84) `docs/test-e2e-session9.mjs` adapté (`t01`) mais non relancé (pas de PeerJS dans ce bac à sable) : à relancer.
- [ ] LiLoo : tester sur téléphone « Charger une liste » en blind test avec une famille, et jouer une session de 30 titres.
- [ ] Pimba : LRCLIB a-t-il les .lrc de ces chansons portugaises ? (non testé : lrclib.net inaccessible du bac à sable). Sinon importer des .lrc à la main. Vérifier aussi les décennies.
- [ ] Bouton « ⬇ Paroles manquantes » du karaoké (non testé en vrai).
- [x] (sans objet depuis le 23/12 : audio officiel, plus de vidéo avec paroles) Liens pimba (12) : vérifier qu'ils s'ouvrent, s'intègrent et montrent les paroles ; 20 titres sans lien.
- [ ] Pimba : les 32 liens (12 avec paroles, 20 audios officiels) ; voir si LRCLIB fournit les .lrc, sinon les importer. Certains audios Topic peuvent refuser l'intégration (🔍 Tester les vidéos).
- [ ] « Vider la liste » : tester sur téléphone, en particulier pendant qu'une chanson joue (la TV est mise en pause) et avec un fichier audio importé.
- [ ] « Annuler » : tester sur téléphone après un « Charger une liste » (le bouton apparaît à côté de « Vider la liste »). Pas d'annulation de « Vider la liste » (volontaire : confirmation demandée avant).
- [ ] « Chanson suivante » de la barre de lecture : tester sur téléphone dans les 3 onglets, avec la TV (surtout le passage d'une manche TCLP à la suivante).
- [ ] Nouveau buzzer (bouton 📯 de la télécommande) : écouter sur la vraie TV ; remplacé à la session 13 (voir ci-dessous).

## Session 12 — thème visuel
- [x] (test auto, 22/12) Captures TV / télécommande / joueurs / ordinateur ; salon avec 6 et 30 joueurs ; 12 tests e2e (dont 4 sur des copies adaptées, voir ECHECS.md).
- [ ] (LiLoo) TV (navigateur de la Freebox) : couleurs, fonds et police corrects (le thème utilise `color-mix`, Chrome 111 ou plus récent).
- [ ] (LiLoo) Téléphones : lisibilité des boutons et des couleurs.

## Session 13 — son de mauvaise réponse
- [ ] (LiLoo) Écouter l'aperçu, puis le bouton 📯 sur la vraie TV (note grave à 74 Hz : une petite enceinte de télé peut l'atténuer). Réglages : `BUZZ`, `buzz()` et `playCue` dans `js/tv.js`.
- [ ] (LiLoo) Son de bonne réponse (aperçu puis bouton 🎺 sur la vraie TV) : le « wow » synthétique est-il convaincant, volume correct ? (non écouté par Claude)

## Ajouts session 15 (navigation)
- [ ] Sur un vrai téléphone (surtout iPhone/Safari) : la barre « Sur la TV » reste au-dessus des onglets, sans les chevaucher ; « ▲ Plus » s'ouvre et se ferme ; le bas des listes reste accessible.
- [ ] Le clavier du téléphone ouvert (proposition du candidat) : la barre fixe ne gêne pas la saisie.

## Ajouts session 16 (niveaux)
- [ ] Avec de vraies chansons : la longueur de la ligne choisie convient à chaque niveau (surtout 9 mots et plus, rare : la plus proche est prise).
- [ ] Rythme de montée (2 chansons par niveau) et équilibre des points avec le blind test.

## Ajouts session 17 (modes et gros bouton)
- [ ] **Partie complète sur téléphone avec la TV**, dans les trois jeux : le gros bouton propose la bonne étape à chaque fois.
- [ ] Paroles avec une vraie vidéo : le bouton passe de « En écoute… » à « Taper la proposition » à l'arrêt automatique.
- [ ] Rechargement de la télécommande en pleine manche : le gros bouton retrouve la bonne étape.

## Session 18 — sources de paroles
Les trois sites étaient inaccessibles depuis le bac à sable : seules des réponses simulées ont été testées.
- [ ] (LiLoo) « 🔎 Chercher en ligne » sur quelques chansons (dont une portugaise) : LRCLIB et lrcmux répondent-ils ? paroles calées sur la vidéo ?
- [ ] (LiLoo) « ↗ Lyricsify » : la recherche s'ouvre ? « Copy » puis coller fonctionne sur le téléphone ?
- [ ] (LiLoo) « ⬇ Paroles manquantes » sur une grosse liste : lrcmux limite à quelques dizaines de recherches par heure ; relancer plus tard pour le reste.

## Session 19 — Megalobiz
Site inaccessible depuis le bac à sable : réponses simulées d'après la page développeurs.
- [ ] (LiLoo) « 🔎 Chercher en ligne » : des résultats « Megalobiz » apparaissent ? Si « Sans réponse : Megalobiz », le navigateur est peut-être refusé (CORS).

## Session 20 — pastilles et collage
- [ ] (LiLoo) « 📋 Coller » sur le téléphone après un « Copy » sur Lyricsify (le navigateur peut demander une autorisation).

## Session 21 — LyricsPlus, LrcApi
Serveurs inaccessibles depuis le bac à sable : réponses simulées d'après le code des projets.
- [ ] (LiLoo) « 🔎 Chercher en ligne » : des résultats LyricsPlus et LrcApi apparaissent ? Noter les « Sans réponse : … » (LrcApi public pourrait exiger une clé).
- [ ] (LiLoo) LyricsPlus n'indique pas toujours titre/artiste du morceau trouvé (l'appli les suppose alors corrects) : vérifier les paroles ajoutées automatiquement.
- [ ] (LiLoo) Durée de « Paroles manquantes » sur une grosse liste (jusqu'à 5 sources par chanson introuvable).

## Session 22 — paroles en ligne
Testé avec un GitHub simulé seulement.
- [x] (LiLoo, 23/12) Avec la vraie clé : « Enregistrer » affiche ✓.
- [ ] (LiLoo) Les paroles arrivent bien sur un 2e appareil.
- [ ] (LiLoo) « Retirer les paroles de cet appareil » puis « Synchroniser ».

## Session 23 — pauses et replis
- [ ] (LiLoo) Sur la vraie TV : « ⏸ Bilan provisoire », puis le gros bouton reprend à la chanson suivante (les 3 jeux).
- [ ] (LiLoo) Sur le téléphone : replier / déplier les sessions en mode Préparer.

## Session 24 — listes synchronisées
- [ ] (LiLoo) Recharger la page sur les deux appareils, synchroniser d'abord celui qui a la bonne liste, puis l'autre : mêmes listes et sessions ?
- [ ] (LiLoo) Supprimer une chanson sur l'un : elle disparaît sur l'autre après « Synchroniser ».

## Ajouts session 25 (listes 24 à 26)
- [ ] « Tester les vidéos » sur les trois thèmes, puis vérifier que les paroles s'affichent et que c'est la voix d'origine.
- [x] (liens remplacés par l’audio officiel, écoutés par LiLoo le 27/12) En priorité : Tourner les serviettes (karaoké instrumental ?), La Bomba, Chihuahua, Joue pas, La Seine, Ça va ça vient, Un peu de rêve.
- [x] (liens présents dans les listes) Trouver les liens : Il est vraiment phénoménal, La Danse des canards, Un homme et une femme.

## Ajouts session 26
- [ ] Charger un thème entier (30 titres) en TCLP : recherche des paroles `.lrc` et synchro avec les vidéos « paroles ».

## Session 27 — base de chansons
- [ ] (LiLoo) Recharger la page sur TOUS les appareils avant de synchroniser (une ancienne version effacerait la base en ligne).
- [ ] (LiLoo) Vider une liste, synchroniser l'autre appareil : liste vide, chansons présentes dans ⚙️ Réglages → Base de chansons.
- [ ] (LiLoo) Reprendre une chanson (paroles revenues ?) puis en supprimer une définitivement.
- [ ] (LiLoo) Supprimer depuis la base une chanson encore en liste : elle disparaît de toutes les listes, sur les deux appareils.

## Session 29 — connexion fiable (P1)
- [x] (test auto) 8 joueurs + animateur, coupures du service de connexion (5 s et 25 s), liaison muette, canal qui ne s'ouvre jamais, TV introuvable : `docs/test-e2e-connexion.mjs`.
- [ ] (LiLoo) Vraie soirée avec le serveur PeerJS public : 6 à 8 téléphones rejoignent, aucun ne reste sur « Connexion… » plus de 15 s.
- [ ] (LiLoo) Mettre un téléphone joueur en veille 1 min puis le rallumer : il revient seul dans la partie, même pseudo, même score.
- [ ] (LiLoo) Mettre le téléphone animateur en veille pendant une chanson TCLP : la chanson continue sur la TV ; au retour, l'animateur reprend la main (arrêt sur la ligne rattrapé).
- [ ] (LiLoo) Un joueur en 4G (Wi-Fi coupé) et un autre sur le Wi-Fi invité de la Freebox : ils se connectent (relais TURN TCP).
- [ ] (LiLoo) Couper le Wi-Fi de la TV 30 s : les joueurs reviennent seuls, le code de salle ne change pas.

## Session 29 — journal des problèmes (P2)
- [x] (test auto) Entrées TV et joueurs reçues par l'animateur, masquage clé/image, limite 500, copier, vider, diagnostic joueur : `docs/test-e2e-journal.mjs`.
- [ ] (LiLoo) Pendant la soirée, en cas de panne : ⚙️ Réglages → Journal des problèmes → Copier, et coller le texte dans une session Claude.
- [ ] (LiLoo) Sur la Freebox et les téléphones : le navigateur indiqué dans le journal est-il juste ? Les heures sont-elles à l'heure française ?

## Session 29 — blind test à points automatiques (P3)
- [x] (test auto) Ordre, bonus, corrections avant et après révélation, barème, bulles, révélation auto : `docs/test-e2e-blind-auto.mjs`.
- [ ] (LiLoo) En vrai avec 6 à 8 joueurs : les bulles restent lisibles sur la télé (colonne de droite) et ne cachent rien d'important.
- [ ] (LiLoo) La correction automatique est-elle assez tolérante (fautes, accents, « Michael » seul pour l'artiste) ? Sinon corriger d'un toucher et me le dire.
- [ ] (LiLoo) Le barème par défaut (1 + 1, bonus 3/2/1) convient-il ?

## Session 29 — TCLP candidat (P4)
- [x] (test auto) Remplissage mot par mot, mots en trop, envoi direct, points auto + annuler, solution jamais sur le téléphone : `docs/test-e2e-candidat.mjs`.
- [ ] (LiLoo) Dictée chantée sur un vrai téléphone Android : la reconnaissance vocale suit-elle quand on chante (et pas seulement quand on parle) ?
- [ ] (LiLoo) Lisibilité sur la télé des mots en trop (orange barré) et des blancs restants.

## Session 29 — décalage des paroles (P5)
- [x] (test auto) Boutons, sens du décalage, arrêt automatique qui suit : `docs/test-e2e-decalage.mjs`.
- [ ] (LiLoo) Sur une vraie chanson YouTube : paroles en avance → appuyer sur + les remet en place.

## Session 29 — sons d'ambiance (P6)
- [x] (test auto) Les 7 effets déclenchent un son sur la TV ; réactions : avatar sur la TV, 10 s, pas de cascade, interrupteur, blind test : `docs/test-e2e-sons.mjs`.
- [ ] (LiLoo) Écouter chaque son sur la vraie télé : rires, huées, « oh non » et « aww » sont-ils reconnaissables ? Volume équilibré avec les chansons ? (Ils sont synthétisés : dites-moi lesquels refaire.) → 23/12 : remplacés par des enregistrements choisis à l'écoute par LiLoo, sauf le trombone et les sons de réponse (validés).
- [ ] (LiLoo) Sur la vraie télé (Freebox ou PC) : les enregistrements (applaudissements, fou rire, huées, tambour, suspense, fanfare, « oh non », « aww ») se lancent sans délai et au bon volume par rapport aux chansons ?

## Session 30 — liens audio officiel et durées (P7)
- [x] (test auto) Mise à jour des liens enregistrés, lien perso non touché, paroles/décalage/scores gardés, pastilles ⏱, Karaoké sans .lrc (téléphone et TV), durées et LRCLIB simulé : `docs/test-e2e-liens.mjs`.
- [ ] (LiLoo) Sur le téléphone de la soirée : Réglages › Base de chansons › « 🔄 Mettre à jour les liens depuis les listes », puis vérifier qu'une chanson Karaoké avec paroles reste bien calée (sinon régler le décalage : la pastille ⏱ disparaît).
- [ ] (LiLoo) Synchro : après la mise à jour sur un appareil, « ⟳ Synchroniser » sur un autre : les nouveaux liens arrivent.
- [ ] (LiLoo) « 🔍 Tester les vidéos » sur quelques listes : les Art Tracks « - Topic » s'intègrent-ils sur la TV (Freebox / PC) ? Les vignettes (image fixe en TCLP) sont celles des pochettes.
- [x] (LiLoo, 27/12, session 54) (LiLoo) Écouter les choix particuliers et les 19 introuvables : `docs/VIDEOS_A_VERIFIER.md`.
- [ ] (LiLoo) « ⏱ Vérifier les durées » avec la vraie connexion à LRCLIB : les écarts signalés correspondent-ils à des paroles décalées ?

## Session 32 — titres introuvables (P8)
- [x] (LiLoo, 27/12, session 54) (LiLoo) Écouter les 19 choix de `docs/VIDEOS_A_VERIFIER.md` (section « Anciens introuvables »), surtout Pour la peine (clip ou audio ?), les 4 audios mis en ligne par des particuliers et les 3 versions « en public ».
- [ ] (LiLoo) « 🔄 Mettre à jour les liens depuis les listes » : les chansons déjà enregistrées reçoivent les nouveaux liens ; les vidéos de particuliers acceptent-elles l'intégration (« 🔍 Tester les vidéos ») ?

## Session 33 — journal des problèmes
- [x] (test auto) TV introuvable : essais espacés, pause page cachée, journal limité ; connexion et journal sans régression.
- [ ] (LiLoo) Joueur sur **Chrome** (même Wi-Fi) : en rejoignant, Chrome demande le micro → accepter → le joueur doit se connecter. S'il bloque encore, envoyer le diagnostic. Si on refuse le micro, essayer Firefox.
- [ ] (LiLoo) Si un joueur reste encore sur « Connexion… » : envoyer son diagnostic ; la ligne « connexion lente (…) » dit maintenant si c'est le service de connexion ou la liaison directe (WebRTC) qui bloque.

## Session 34 — sauts de 10 s
- [ ] (LiLoo, avec le vrai YouTube sur la TV ; recharger la page TV avant) ⏪ / ⏩ 10 s pendant un Karaoké, un extrait de blind test et une chanson TCLP, y compris après l'arrêt sur la ligne. Si la reprise est encore mauvaise : noter le jeu et ce qu'on voit (image figée, silence, paroles décalées…).

## Session 35 — propositions et réglages
- [x] (test auto, services simulés) 3 jeux : audio officiel + paroles, joueur prévenu, limite de 3 ; ordre et replis des réglages ; correction des durées ; aucune erreur JS.
- [x] (LiLoo, 25/12, session 39) Avec une vraie clé YouTube : proposer une chanson absente des listes dans chaque jeu ; vérifier que la vidéo choisie est bien l'audio officiel et que les paroles concordent.
- [x] (test auto, 30/12, session 84) (LiLoo) Les anciens tests e2e à serveur PeerJS n'ont pas été relancés (paquet `peer` absent du bac à sable).

## Session 36 — points du proposeur
- [x] (test auto, `test-e2e-proposeur.mjs`) Blind test : proposeur sans points ni bonus, révélation auto sans l'attendre, pas de bouton « + » ; TCLP : 2,5 au candidat proposeur (niveau 3), quiz 0,5 sans bonus et bonus au plus rapide des autres ; affichage « 2,5 » ; règle gardée après rechargement de l'animateur et du joueur.
- [x] (test auto) `test-e2e-connexion`, `-journal`, `-chrome-micro`, `-propositions`, `-blind-auto`, `-candidat` passent après la fusion de la PR 18.
- [ ] (LiLoo) En vrai : proposer une chanson depuis un téléphone, la jouer en blind test puis en TCLP ; vérifier les messages sur le téléphone du proposeur et chez l'animateur, et les scores avec virgule sur la TV.
- [x] (test auto, 30/12, session 84 : les trois passent) `test-e2e-joueurs`, `-reprise` et `-quiz` échouent (délai dépassé) déjà sur `main` avant cette session : à réparer (voir A_FAIRE).

## Session 37 — mots cachés selon le niveau (P11)
- [x] (test auto) Niveaux 1, 2, 3, Finale et « Sans niveaux » sur la TV ; indice plafonné ; quiz à 1 mot ; candidat ; rechargement de l'animateur ; +10 en Finale : `docs/test-e2e-niveaux-mots.mjs`.
- [ ] (LiLoo, vraie chanson avec .lrc) Niveau 1 puis 2 : la chanson s'arrête au début de la ligne, la TV montre le début de la ligne puis les blancs ; le chant ne donne pas la réponse ? Finale : les 2 lignes de blancs tiennent à l'écran ?
- [ ] (LiLoo) Quiz au niveau 1 : les 4 mots proposés sont-ils crédibles (même longueur) ?

## Session 38
- [x] (test auto, 30/12, session 84) Menu « Charger une liste » : les 14 thèmes et les 2 nouvelles familles (test e2e non lancé, playwright-core absent).
- [x] (session 40, recherche YouTube Music) Titres et artistes des thèmes 27 à 40 : 205/210 retrouvés en Art Track officiel ; 5 douteux ou introuvables listés dans `docs/VIDEOS_A_VERIFIER.md`.

## Session 39 — clé YouTube
- [x] (LiLoo, 25/12) Propositions de joueurs absentes des listes en Karaoké, Blind test et TCLP avec la vraie clé : audio officiel et paroles OK.
- [x] (test manuel Node) Journal : `key=AIza…` et `AIza…` remplacés par « [masqué] » / « [clé masquée] ».

## Session 39 bis (notée « Session 34 » jusqu'au 26/12)
- [ ] (LiLoo) Réseau du 25/12 au soir (même lieu que le 24 ? VPN ou bloqueur de pubs sur le téléphone Chrome ?) ; nouveau diagnostic avec la version qui note micro et adresses.
- [x] (test auto, session 44) `test-e2e-journal.mjs` passe de nouveau (« Copier » limité aux 150 dernières entrées).
- [x] (journal de LiLoo du 25/12 soir, lu en session 44) « Tester les relais » : relais personnel Metered OK. (Open Relay gratuit : mort le 25/12, retiré quand un relais personnel est réglé.) Question d'origine : le relais gratuit est-il joignable ? (le bac à sable ne peut pas y accéder)
- [ ] (LiLoo) Avec le réseau du 25/12 : joueur Chrome et animateur se connectent-ils maintenant (au besoin par le relais) ? Le journal dira « Chemin … relais TURN ».
- [x] (LiLoo, 25/12) Compte gratuit metered.ca fait, lien collé (journal : chemins « relais TURN udp »). Étape d'origine : compte gratuit metered.ca → coller le lien de l'API dans Réglages › Relais.

## Session 40 — liens YouTube des thèmes « Spécial artiste »
- [ ] (LiLoo) Charger quelques thèmes 27 à 40 et lancer « 🔍 Tester les vidéos » : les 205 nouveaux liens s'intègrent-ils ?
- [x] (LiLoo, 27/12, session 54) (LiLoo) Écouter les choix signalés « à écouter » dans `docs/VIDEOS_A_VERIFIER.md` (section du 25/12/2026).
- [ ] 115 nouveaux liens n'ont pas de durée dans `docs/listes/durees.tsv` (trouvés par recherche web, sans durée) : pas de comparaison avec la durée du `.lrc` pour eux. À compléter avec `tools/cherche_audio.py --duree ID` quand youtubei répond.

## Session 41 — jingle de lancement
- [x] (test auto) Jingle joué au 1er morceau seulement, vidéo préparée puis lancée 3,2 s après, animation affichée puis retirée : `docs/test-e2e-jingle.mjs`.
- [ ] (LiLoo, vraie TV) Le jingle s'entend bien et la chanson YouTube démarre juste après, sans trou trop long ni chevauchement gênant (régler `JINGLE_MS` dans `js/tv.js` et `js/remote.js` si besoin).
- [ ] (LiLoo, Freebox / Firefox Android) L'animation est fluide sur la TV.

## Session 42 — thématique des chansons proposées
- [x] (test auto, `docs/test-e2e-themes-proposees.mjs`) Proposition d'une chanson d'une autre thématique : thématique affichée au joueur, animateur prévenu, rappel dans la carte Session, pas de doublon ; chanson de la session en cours ; refus si déjà proposée ou déjà jouée.
- [ ] (LiLoo) En vrai : un joueur propose une chanson d'une thématique chargée mais pas lancée ; le message est-il assez visible pour l'animateur ? Le rappel 🙋 de la carte Session suffit-il ?
- [ ] (LiLoo) La recherche ne regarde que la liste du jeu choisi (une chanson présente seulement au karaoké n'est pas signalée pour un blind test), et pas les thèmes fournis non chargés : est-ce suffisant ?
- [x] (test auto, 30/12, session 84 : passe) `test-e2e-synchro.mjs` plante sur `main` du 25/12 (`#b-game` invisible, base repliée) : à réparer.

## Session 42 bis — relais synchronisé
- [x] (test auto) `docs/test-e2e-relais-synchro.mjs`.
- [ ] (LiLoo) Relais collé sur un téléphone → « ⟳ Synchroniser » sur l'autre : le relais apparaît dans Réglages › Relais.

## Session 43 — joueur iPhone en 5G
- [x] (test auto, `docs/test-e2e-iphone-5g.mjs`) Liste de serveurs regroupée, relais de la TV testé et affiché à l'animateur, conseil « Wi-Fi » au joueur quand la TV n'annonce rien de joignable, journal qui compte les adresses reçues.
- [ ] (LiLoo) Animateur › ⚙️ Réglages › 🛰 Relais : la ligne « 📺 TV : ✓ relais joignable » s'affiche une fois le relais Metered collé (sinon le relais ne marche pas depuis la TV Firefox).
- [ ] (LiLoo) Un joueur en 4G/5G (Wi-Fi coupé) rejoint la partie quand la TV affiche « ✓ relais joignable » ; le journal dit « Chemin … relais TURN ».
- [ ] (LiLoo) Si un joueur échoue encore : exporter le journal de l'**animateur** (il contient celui de la TV : lignes « Relais de la TV » et « Demande de appareil … reçue, liaison pas ouverte »).
- [x] (test auto, 30/12, session 84 : passent) `test-e2e.mjs` et `test-e2e-joueurs.mjs` plantent (TimeoutError) aussi sans les changements de la session 43 : à réparer.

## Session 41 bis — jingle
- [x] (test auto) Bouton 🎺 Jingle, alerte de version différente : `docs/test-e2e-jingle.mjs`.
- [ ] (LiLoo) Recharger la TV et le téléphone, toucher 🎺 Jingle : son et animation sur la TV ? Puis « ▶ Démarrer la session » et lancer un morceau.

## Session 44 — joueur ouvert deux fois, « Copier »
- [x] (test auto) Même joueur dans deux onglets : plus de boucle, l'ancien s'arrête et peut reprendre : `docs/test-e2e-deux-onglets.mjs`. `test-e2e-connexion` et `test-e2e-journal` passent.
- [ ] (LiLoo) Recharger TV, animateur et joueurs. Ouvrir le même joueur sur 2 onglets : le 1er affiche « Ta partie est ouverte ailleurs ».
- [ ] (LiLoo) Journal › « Copier » : le collage contient bien les dernières lignes ?
- [ ] (LiLoo) Signalisation PeerJS perdue en boucle le 26/12 de 00h05 à 00h24 (TV et animateur) : panne de 0.peerjs.com ou du réseau ? À revoir si ça se reproduit.

## Session 46 — 26/12/2026 (contrôles et corrections de la base depuis les Réglages)
- [x] (test auto, faux lecteur YouTube) Liens vérifiés, lien bloqué repéré, filtres, ✓ Garder, ✎ lien et décalage, 🪄 paroles.
- [ ] (LiLoo, téléphone, après mise en ligne) « 🔗 Vérifier les liens » sur la vraie base : vidéos bloquées bien repérées, durées justes (une publicité pourrait fausser la mesure).
- [ ] (LiLoo) 🪄 avec la clé YouTube : les liens proposés sont les bons (quota gratuit : environ 100 recherches par jour).

## Session 47 — 26/12/2026 (une chanson corrigée sort des problèmes)
- [x] (test auto, `docs/test-e2e-controle-base.mjs`) ✎ et décalage font sortir la chanson des problèmes.
- [ ] (LiLoo, après mise en ligne) Vérifier sur la vraie base.

## Session 48 — 26/12/2026 (l’écart de durée validé ne revient plus)
- [x] (test auto) ✎ Enregistrer sort la chanson des durées, validation gardée après rechargement.
- [ ] (LiLoo, après mise en ligne) Recharger la page sur chaque appareil puis vérifier avec la synchronisation.

## Session 49 — 26/12/2026 (une chanson supprimée ne revient plus avec une liste)
- [x] (test auto) supprimée, thème rechargé et liste collée : ne revient pas ; ♻ la rend.
- [ ] (LiLoo, après mise en ligne) Vérifier la suppression entre deux appareils synchronisés.

## Session 50 — 27/12/2026
- [ ] (LiLoo) Exporter avant d'ouvrir la nouvelle version, puis vérifier dans Réglages › Base que les chansons déjà corrigées ont gardé leur bon lien et leurs bonnes paroles.
- [ ] (LiLoo) « 👀 Vérifier une par une » sur le téléphone, avec écoute réelle YouTube.
- [x] (test auto) fiche unique, propositions, contrôle de la base, suppression, thèmes proposés, paroles, listes, vider.
- [x] (test auto, 30/12, session 84 : tous passent sauf `-liens`) Non lancés faute du paquet `peer` : liens, decalage (et les autres tests avec serveur PeerJS local). synchro et reprise échouent dans ce bac à sable de la même façon avant et après le changement.

## Session 51 — 27/12/2026
- [ ] (LiLoo) « ▶ Extrait » ouvre bien YouTube au bon moment sur le téléphone (l'application YouTube peut reprendre une lecture précédente).
- [x] (test auto) lien avec `?t=` (`docs/test-e2e-fiche-unique.mjs`).

## Session 52 — 27/12/2026
- [ ] (LiLoo) Toucher « ♻ … restaurer les listes » sur le téléphone, puis noter le bilan affiché (doublons restants éventuels).
- [x] (test auto) `docs/test-e2e-restaurer.mjs`.
- Les vraies données (dépôt privé `tclp-paroles`) n’étaient pas accessibles depuis la session.

## Session 53 — 27/12/2026
- [ ] (LiLoo) Recharger, relancer « ♻ … restaurer les listes » : 575 chansons, 0 hors liste.
- [x] (test auto + export réel) `docs/test-e2e-restaurer.mjs`.

## Session 54 — 27/12/2026 (P9 : listes écoutées et validées)
- [x] Liens audio des anciens introuvables, artistes corrigés, choix particuliers et thèmes 27 à 40 : validés à l'écoute par LiLoo.
- [ ] 5 titres sans lien retirés des listes (thèmes 32 à 36) : s'ils étaient déjà dans la base du téléphone de l'animateur, ils y restent (à supprimer à la main si besoin).

## Session 55 — 27/12/2026 (P12 : tests e2e réparés, lanceur commun)
- [x] Tests e2e : 40/40 réussis en local (test auto, 27/12/2026).

## Session 56 — 27/12/2026 (prompts P13 à P18)
- Rien à tester : documentation seulement.

## Session 57 — 27/12/2026 (P13 : mode soirée de la télécommande)
- [x] Mode soirée : masquage, rechargement, sortie, données intactes (test auto).
- [ ] LiLoo : essayer « 🎉 Soirée » sur son téléphone pendant la répétition, et dire s'il manque un bouton utile en direct.

## Session 58 — 27/12/2026 (P14 : minuteur du candidat TCLP)
- [x] Minuteur : lancement à l'arrêt, zéro, son, pause, +15 s, rechargement de l'animateur, Vérifier, réglage 0 (test auto).
- [ ] LiLoo : minuteur sur la vraie TV (lisibilité de loin, volume du son « temps ») et avec une vraie chanson YouTube ; recharger la page de la TV (nouvelle version).

## Session 59 — 28/12/2026 (P17 : buzzer du blind test, avatar du candidat TCLP)
- [x] Buzzer : désactivé par défaut, premier buzz (pause, son, avatar), buzz presque simultanés, faux (reprise, blocage, rechargement du joueur), juste (points), proposeur refusé, rechargement de l'animateur, chanson suivante (test auto).
- [x] Avatar du candidat TCLP sur la TV, rouge puis vert (test auto).
- [ ] LiLoo : buzzer sur la vraie TV et de vrais téléphones (rapidité du « pause », son du buzzer, lisibilité du grand avatar), avec une vraie chanson YouTube ; recharger la page de la TV (nouvelle version).
- [ ] LiLoo : place de l'avatar du candidat en haut à gauche de la TV (ne cache rien d'important ?).
- [x] (test auto, 30/12, session 84 : passe) `test-e2e-quiz.mjs` échoue (attend `#quiz-box` chez le joueur), avec et sans ce changement : à regarder.

## Session 60 — 28/12/2026 (annonce du jeu et du thème sur la TV, animateur joueur au blind test)
- [ ] (LiLoo) Sur la Freebox, après rechargement de la TV : « ▶ Démarrer la session » joue le jingle et l'annonce (jeu, thème, nombre de chansons) est lisible, y compris avec un nom de thème long.
- [ ] (LiLoo) Si le 1er morceau est lancé pendant l'annonce (moins de 3 s), l'annonce est coupée et le morceau démarre : est-ce gênant ? (sinon attendre la fin de l'animation)
- [ ] (LiLoo) Blind test avec « 🙋 Je joue aussi » en vrai : rien ne trahit la réponse sur la télécommande avant la révélation (liste, barre « Sur la TV », notifications) ; l'enchaînement automatique laisse assez de temps (10 s).

## Session 61 — 28/12/2026 (choix du thème en tuiles sur la télécommande)
- [ ] (LiLoo) Sur le téléphone animateur avec la vraie base (40 thèmes) : familles lisibles, tuiles assez grandes, programme ⭐ pratique à préparer avant la soirée.

## Session 62 — 28/12/2026 (P19 : choisir et lancer les thèmes depuis la TV)
- [x] (LiLoo, 28/12) Le navigateur de la Freebox transmet bien les flèches de la télécommande à la page.
- [ ] (LiLoo) Sur la Freebox, après rechargement de la TV : « 📺 Choisir sur la TV », puis les flèches de la télécommande Freebox déplacent bien le cadre lumineux et OK lance le thème. Si le navigateur affiche un pointeur à la place, cliquer sur les tuiles. Dire à Claude quelle touche fait « Retour » (sinon annuler depuis le téléphone avec 🏠 Accueil TV).

## Session 63 — 28/12/2026 (10 thèmes mélangés par décennie et par style)
- [ ] (LiLoo) Charger un thème 41 à 50 avec la vraie base : 30 titres au blind test, puis démarrer la session.
- [ ] (LiLoo) Parcourir les années de sortie des thèmes « décennie » (choisies de mémoire) et signaler les intrus.
- [x] (test auto, 30/12, session 84 : 55/57) Relancer `node docs/test-tout.mjs` sur une machine avec `playwright-core` et `peer`.

## Session 64 — 28/12/2026 (on ne revérifie plus ce qui est vérifié)
- [x] (test auto `test-e2e-controle-base`, `-fiche-unique`) liens déjà vérifiés non retestés, validation conservée.
- [ ] (LiLoo) Sur la vraie base : « Vérifier les liens » une fois, puis une 2e fois → « Rien de nouveau à vérifier ».
- [x] (test auto, 30/12, session 84 : `-liens` échoue sur les durées, voir ECHECS) `test-e2e-liens` et les autres tests à serveur PeerJS non relancés (`peer` absent).

## Session 65 — 28/12/2026 (8 thèmes « Idées de soirée »)
- [ ] (LiLoo) Parcourir les thèmes 51 à 58 et signaler les chansons hors sujet.

## Session 66 — 28/12/2026 (« Charger une liste » plus lisible)
- [ ] LiLoo : « 📋 Charger une liste » sur le téléphone (lisibilité, choix d'un thème, « Tous les titres », recherche).

## Session 67 — 29/12/2026 (tuiles de thèmes affichées seules sur la TV)
- [ ] (LiLoo) Après rechargement de la TV et du téléphone : les tuiles apparaissent seules à la connexion, le QR en bas à droite ne gêne pas et se scanne.

## Session 68 — 29/12/2026 (télécommande et joueur dans deux onglets)
- [x] (test auto) Deux onglets du même navigateur, minuteries du navigateur bloquées : inscription, réponse, révélation et extrait suivant automatiques, journaux séparés.
- [ ] (LiLoo) Sur le vrai téléphone : 🎮 Jouer, rester plus de 5 minutes sur l'onglet joueur pendant un blind test ; les extraits doivent s'enchaîner et la TV rester connectée.
- [ ] (LiLoo) Sur iPhone : vérifier si Safari suspend la télécommande en arrière-plan.

## Session 69 — 29/12/2026 (journal des problèmes envoyé sur GitHub)
- [x] (test auto) Boutons animateur, TV et joueur, demande gardée sans liaison, refus d'un dépôt public, pas de ligne en double.
- [ ] (LiLoo) Recharger la TV et le téléphone animateur, toucher 🐞 : un fichier doit apparaître dans `tclp-paroles/journaux/` (la clé déjà collée pour la synchro suffit).
- [ ] (LiLoo) Sur la Freebox : le bouton 🐞 en haut à gauche s'atteint avec le curseur ou les flèches.

## Session 71 — 29/12/2026 (P20 : le candidat TCLP répond depuis son téléphone)
- [x] (test auto) Réponse écrite, dictée simulée puis corrigée, micro refusé, navigateur sans dictée, animateur candidat dans son onglet joueur ; la solution n'arrive jamais sur les téléphones.
- [ ] (LiLoo) Sur Chrome Android : maintenir 🎤 et chanter ; le texte s'écrit dans le champ sans mots répétés, le bouton reste rouge tant que le doigt est posé ; corriger un mot puis « Envoyer » ; « ✔ Reçue » s'affiche et la proposition arrive chez l'animateur.
- [ ] (LiLoo) Sur Firefox Android et sur iPhone : message « dictée pas disponible » ou micro du clavier, réponse écrite reçue.
- [ ] (LiLoo) Si ça bloque encore : toucher 🐞 sur le téléphone du candidat, la prochaine session lira le journal (erreurs de dictée notées).

## Session 72 — 29/12/2026 (P21 : extrait, buzzer et « Masquer la réponse »)
- [x] (test auto) Fin d'extrait et limite avec et sans buzzer, décompte, temps écoulé, rebuzz, priorité, titre / artiste séparés, points, rechargement de l'animateur, animateur joueur (télécommande et onglet), « Masquer la réponse ».
- [ ] (LiLoo) Sur la vraie TV avec YouTube : la musique continue après l'extrait, reprend seule après un buzz, et la réponse est révélée à 60 s.
- [ ] (LiLoo) 8 s suffisent-elles pour répondre et pour que l'animateur juge, surtout s'il doit passer de l'onglet joueur à la télécommande ? Sinon, augmenter la durée sous la case 🔔 Mode buzzer.

## Session 73 — 29/12/2026 (P22 : listes par jeu, vidage sans coupure, artistes espacés)
- [x] (test auto) Un seul jeu change au chargement, au vidage et au choix sur la TV ; deux onglets ; deux appareils synchronisés ; vidage pendant la lecture ; aucun artiste deux fois de suite.
- [ ] (LiLoo) Recharger la télécommande sur **tous** les appareils animateur (un onglet resté sur l'ancienne version peut encore écraser les listes), puis charger et vider une liste : les deux autres jeux ne bougent pas.
- [ ] (LiLoo) Si un autre jeu change encore : noter si la télécommande était ouverte ailleurs (autre onglet, tablette) et toucher 🐞.
- [ ] (LiLoo) Vider la liste pendant une chanson sur la vraie TV : la musique continue.

## Session 74 — 29/12/2026 (P23 : lecture plus réactive)
- [x] (test auto, faux lecteur YouTube) Trois appuis = un saut, affichage immédiat, chanson suivante lancée sans rechargement, son rétabli, repli si elle ne démarre pas ou gêne la chanson en cours, case décochée, durées dans le journal.
- [ ] (LiLoo, **avant le 31/12**) Recharger la TV et la télécommande, puis enchaîner 5 chansons en laissant jouer chacune au moins 15 s : la suivante démarre plus vite, avec le son, et la chanson en cours ne saccade pas vers la 6e seconde. Sinon, décocher ⚙️ Réglages › « ⚡ Chanson suivante préparée d'avance ».
- [ ] (LiLoo) Toucher ⏩ trois fois de suite : la TV affiche « +30 s » et ne saute qu'une fois.
- [ ] (LiLoo) Comparer : refaire 3 « Suivant » avec la case cochée puis décochée, toucher 🐞, et comparer dans le journal les lignes « Lancement : musique repartie en … ». L'ancienne version ne mesurait rien : la case décochée sert de référence pour « Suivant » ; pour ⏪ / ⏩, il n'y a pas de mesure « avant ».

## Session 75 — 29/12/2026 (P24 : sons, réactions et jingle)
- [x] (test auto) Durée de tous les sons (fichiers et synthèse de secours), « ding » au rythme des mots verts et muet pour un mot faux, messages « Wizz », jingle en fin de session, en fin de liste, au changement de jeu, après rechargement, jamais en double.
- [x] (LiLoo, 29/12) Choix : cymbale B, bisou G (gros bisou long).
- [ ] (LiLoo) Sur la vraie TV : la fanfare raccourcie et le jingle coupé à 3 s finissent-ils bien ? Volume du bisou, de la cymbale et du « ding » ?
- [ ] (LiLoo) Avec YouTube : passer du karaoké au blind test, la chanson démarre juste après le jingle, avec le son.

## Session 76 — 29/12/2026 (P25 : orthographe souple et dictée en 3 langues)
- [x] (test auto) Exemples français, anglais et portugais ; langue de la chanson, changement d'un toucher, autres écoutes, fiche, faute de frappe en vert et mot réel en rouge sur la TV ; la solution n'arrive pas sur le téléphone.
- [ ] (LiLoo) Recharger la TV, la télécommande et les téléphones (nouvelle version).
- [ ] (LiLoo) Sur **Android** (Chrome) : blind test d'un tube anglais puis d'un titre pimba ; la bonne pilule (EN, PT) est allumée et le micro reconnaît le titre dit avec l'accent de la langue.
- [ ] (LiLoo) Sur **iPhone** (Safari) : la même chose ; noter le message affiché si une langue n'est pas disponible.
- [ ] (LiLoo) TCLP en anglais et en portugais : le candidat dicte, le texte s'écrit dans la bonne langue ; une faute de frappe passe au vert.
- [ ] (LiLoo) Correction trop sévère ou trop souple ? Noter les exemples (réponse donnée, réponse attendue).

## Session 77 — 29/12/2026 (P26 : note du karaoké sur 20)
- [x] (test auto) Chanteur proposé ou choisi, note changée, chanteur exclu, animateur compté, moyenne au demi-point, clore, annuler, minuteur, rechargement du téléphone et de la télécommande, avertissement absent de la TV.
- [ ] (LiLoo) Recharger la TV, la télécommande et les téléphones (nouvelle version).
- [ ] (LiLoo) En vrai : boutons de note faciles à toucher, 30 s suffisantes, panneau de la TV lisible sans gêner les paroles.
- [ ] (LiLoo) Si l'animateur chante, il doit avoir rejoint la partie (🎮 ou « Je joue aussi ») pour être choisi comme chanteur.

## Session 78 — 29/12/2026 (P27 : écrans agrandis, catalogue, télécommande sur tablette)
- [x] (test auto) Catalogue, recherche, chanson, catégorie entière, chargement, ni lien ni paroles envoyés, catalogue caché pendant une manche ; tablette 800×1280 et 1280×800 (et avec la barre de Chrome), mode soirée compris ; Chrome actuel et Chromium 88.
- [ ] (LiLoo) **Recharger la TV**, la télécommande et les téléphones : sans cela, le catalogue ne répond pas.
- [ ] (LiLoo) Sur la **Galaxy Tab A (SM-T510)** : ouvrir la télécommande en portrait puis en paysage ; boutons faciles à toucher, rien de coupé. Noter la version de Chrome (menu ⋮ › Paramètres › À propos).
- [ ] (LiLoo) Tablette, clavier ouvert (proposition du candidat, recherche de thème) : le champ reste visible.
- [ ] (LiLoo) Sur un vrai téléphone de joueur : taille des textes, parcours du catalogue, proposer une chanson puis une catégorie.

## Session 79 — 29/12/2026 (retours de la soirée d'essai : blind test, propositions, 12 joueurs, TCLP à plusieurs, fin de soirée)
Recharger la page de la TV, la télécommande et les téléphones avant d'essayer.
- [ ] (LiLoo) Vraie TV, vraies vidéos : aucune image de la vidéo au début des extraits, y compris juste après une révélation (YouTube est inaccessible depuis Claude : vérifié seulement sur l'affichage de la page).
- [ ] (LiLoo) « 🔎 Trouver la vidéo » avec la vraie clé YouTube, et « 📋 Coller » sur le téléphone ou la tablette.
- [ ] (LiLoo) TCLP « Chacun pour soi » : dictée au micro sur plusieurs téléphones **en même temps** (Android et iPhone) ; les voix des voisins peuvent gêner.
- [ ] (LiLoo) Partage de l'image et du PDF souvenir sur Android et iPhone.
- [ ] (LiLoo) Totaux de la soirée d'essai : karaoké bien ajouté.
- [x] (test auto) 12 joueurs, scores, propositions, équipe, chacun pour soi, écran de fin, image et PDF.

## Session 80 — 29/12/2026 (lancer et terminer une partie, avec nom et date)
- [ ] (LiLoo) Lancer une partie avec un nom sur la vraie TV (jingle, nom, date), puis la terminer : le souvenir porte le nom et la date.
- [x] (test auto) Lancement, correction du nom, fin, reprise, parties précédentes, téléphone de 360 px.

## Session 81 — 29/12/2026 (équipes sur les téléphones, avatars en volets, dates JJ/MM/AAAA)
Recharger la page de la TV, la télécommande et les téléphones avant d'essayer.
- [ ] (LiLoo) Vrais téléphones : créer une équipe, la rejoindre, passer en solo entre deux sessions de blind test, puis TCLP en solo.
- [x] (remplacée par la moyenne d’équipe, LiLoo, session 82) (LiLoo) Règle des points en équipe : convient-elle ?
- [ ] (LiLoo) Calendrier 📅 de la date sur Android et iPhone (la saisie au clavier marche toujours).
- [x] (test auto) Équipes dans les quatre façons de jouer, corrections de l'animateur, changement pendant un extrait, changement d'équipe, page rechargée.

## Session 82 — 30/12/2026 (modes de partie, mises au TCLP, karaoké sur 100)
Recharger la page de la TV, la télécommande et les téléphones avant d'essayer.
- [ ] (LiLoo) Mises avec une vraie chanson YouTube : les arrêts successifs tombent au bon moment et la chanson repart bien.
- [ ] (LiLoo) Choix de Claude à confirmer : binôme en trio si nombre impair ; changement du milieu à la moitié des titres du thème ; mises visibles sur la TV ; ceux qui chantent ensemble ne se notent pas entre eux.
- [ ] (LiLoo) Équilibre des trois jeux après une vraie soirée (karaoké sur 100, TCLP 2, 4, 10, 20).
- [x] (test auto) Tirages, moyenne, mises sur 3 niveaux, page de l'animateur rechargée pendant une mise, correction d'une réponse, notes individuelles, score final, ancienne sauvegarde.

## Session 83 — 30/12/2026 (chacun retrouve son équipe après les binômes)
- [ ] (LiLoo) Équipes, puis binômes, puis équipes sur les vrais téléphones : chacun retrouve la sienne (recharger la télécommande avant).
- [x] (test auto) Même chose après deux tirages et une télécommande rechargée, et à la fin de la partie.

## Session 84 — 30/12/2026 (bilan)
- [x] (test auto) Série complète sur la session 83 : 55 tests sur 57 réussis, dont un (`-themes-proposees`) passe relancé seul. Reste `-liens`.
- La liste ⭐ en tête de ce fichier est à faire par LiLoo.

## Session 85 — 30/12/2026 (point sur la qualité du code)
- [ ] (LiLoo) Vitesse réelle de la télécommande sur le téléphone et la tablette avec la vraie base : les mesures sont simulées, sans YouTube ni Freebox.
- [x] (test auto, session 86) Prompts P30 et P31 : série complète passée.

## Session 86 — 30/12/2026 (les 7 améliorations)
- [ ] (LiLoo) **Avant de recharger la télécommande** : ⚙️ Réglages › exporter le JSON. Fermer les autres onglets de la télécommande, puis recharger TV, télécommande et joueurs.
- [ ] (LiLoo) Après le rechargement : même nombre de chansons, et les paroles s'affichent sur 2 ou 3 chansons TCLP.
- [ ] (LiLoo) Télécommande plus rapide sur le téléphone et la tablette avec la vraie base ; aspect inchangé sur la Freebox.
- [ ] Non testé : Firefox Android, vieux Chrome de la tablette, le vrai export JSON de LiLoo.
- [x] (test auto) Paroles déplacées et relues à l'identique, navigateur sans IndexedDB, textes effacés, deux onglets : `docs/test-e2e-stock.mjs`.

## Session 87 — 30/12/2026 (nouvelles demandes rangées en prompts P34 à P43)
Rien à vérifier (documentation seulement).

## Session 88 — 30/12/2026 (thème « Chansons Disney », P40)
- [ ] (LiLoo) Charger « Chansons Disney » en blind test puis « 🔍 Tester les vidéos » : la lecture dans l'appli n'a pas pu être essayée d'ici (surtout « Pour les hommes » et « Sous les apparences », chaîne Disney Music France).
- [ ] (LiLoo) Karaoké et TCLP Disney : « ⬇ Paroles manquantes », puis vérifier que les paroles trouvées sont bien en français et calées sur l'audio.

## Session 89 — 30/12/2026 (chansons françaises 2000, 2010, 2020, P41)
- [ ] LiLoo : recharger la télécommande, charger les thèmes 60, 61 et 62, puis « 🔍 Tester les vidéos » (lecture non testable dans le bac à sable) et « ⬇ Paroles manquantes » pour le karaoké et TCLP.
- [ ] LiLoo : écouter les versions particulières notées dans `docs/VIDEOS_A_VERIFIER.md` (thèmes 60 à 62).

## Session 90 — 30/12/2026 (listes « suite » karaoké et TCLP, 2000, 2010, 2020)
- [ ] LiLoo : recharger la télécommande, charger les listes « (suite) » en karaoké et en TCLP, puis « ⬇ Paroles manquantes » ; retirer les titres restés sans paroles, et ceux (rap surtout) qui se chantent mal.

## Session 91 — 30/12/2026 (liste « Chansons Disney (suite) »)
- [ ] (LiLoo) Charger « Chansons Disney (suite) » en karaoké et en TCLP, puis « ⬇ Paroles manquantes » : certaines chansons peuvent rester sans paroles synchronisées.

## Session 92 — 30/12/2026 (P34 : « +10 s » en haut du blind test, nom proposé)
- [ ] (LiLoo) Recharger la TV et la télécommande, puis vérifier sur le vrai téléphone et la vraie tablette que le bloc de l'extrait se voit sans défiler et que « +10 s » prolonge bien la musique.
- [x] (test auto) Position du bloc sur téléphone et tablette, avec et sans buzzer, et jugement d'un buzz : `docs/test-e2e-blind-boutons.mjs`.

## Session 93 — 30/12/2026 (années 2020 à 2023, P42)
- [ ] (LiLoo) Recharger la télécommande, charger les thèmes « Année 2020 » à « Année 2023 » (et les suites), puis ⚙️ Réglages › 📚 Base de chansons › « 🪄 Corriger automatiquement » : 32 titres n'ont pas encore de lien. Contrôler que l'appli a bien pris l'audio officiel.
- [ ] (LiLoo) « 🔍 Tester les vidéos » en blind test, et « ⬇ Paroles manquantes » en karaoké et TCLP.

## Session 94 — 30/12/2026 (années 2024 à 2026, P43)
- [ ] (LiLoo) Recharger la télécommande, charger « Année 2024 », « Année 2025 », « Année 2026 » (et les suites), puis ⚙️ Réglages › 📚 Base de chansons › « 🪄 Corriger automatiquement » : 22 titres n'ont pas encore de lien. Contrôler que l'appli a bien pris l'audio officiel.
- [ ] (LiLoo) « 🔍 Tester les vidéos » en blind test, et « ⬇ Paroles manquantes » en karaoké et TCLP (les titres de 2026 sont récents : leurs paroles synchronisées peuvent manquer).

## Session 95 — 30/12/2026 (P35 à P39 : réactions, « Préparez-vous », chanter la suite, propositions)
- [ ] (LiLoo) Exporter le JSON, puis recharger la TV, la télécommande et tous les téléphones.
- [ ] (LiLoo) Sons des réactions choisis par LiLoo (30/12/2026) ; les écouter sur la TV (volume).
- [ ] (LiLoo) « 🎙 Mes sons » : charger l'audio Caliméro avec « 📁 Fichier » ; l'entendre sur la TV et sur un téléphone.
- [ ] (LiLoo) Réaction envoyée à un joueur : le son sort sur un vrai iPhone et un vrai Android (l'iPhone en mode silencieux peut rester muet).
- [ ] (LiLoo) 🔇 Verrou sur un joueur pendant 5 minutes.
- [ ] (LiLoo) « Préparez-vous ! » sur la Freebox, avec les vrais téléphones, y compris un lancement depuis les tuiles de la TV. En « solo » et « binômes », rien à choisir : dire si cela convient.
- [ ] (LiLoo) « 🎤 Chanter la suite » sur une vraie vidéo : la musique continue sans coupure, les paroles tombent juste, « Depuis le refrain ».
- [ ] (LiLoo) Proposer une chanson juste après avoir trouvé un titre de blind test.

## Session 96 — 30/12/2026 (génériques de dessins animés, famille « Films, TV, scène »)
- [ ] (LiLoo) Recharger la télécommande, charger les quatre thèmes et leurs suites, puis ⚙️ Réglages › 📚 Base de chansons › « 🪄 Corriger automatiquement » : 112 titres n'ont pas de lien. Pour ceux qui restent, « 🔎 ». La recherche automatique refuse les vidéos de moins d'une minute : certains génériques courts seront à choisir à la main.
- [ ] (LiLoo) Écouter les titres dont l'artiste est « Générique » : l'interprète n'a pas été confirmé par une source, et la version trouvée doit être chantée en français.
- [ ] (LiLoo) Une famille « ★ Toute la famille : Écran et scène » chargée avant ce changement garde son ancien nom et passe dans « Mes listes ».
- [x] (test auto) Chargement des listes, tuiles et nom de la famille : `listes`, `listes-complet`, `charger-liste`, `themes-tuiles`.

## Session 97 — 31/12/2026 (rap et R'n'B français, années 2010 et 2020)
- [ ] (LiLoo) Recharger la télécommande, charger les quatre thèmes de la famille « Hits récents, rap et R&B », puis ⚙️ Réglages › 📚 Base de chansons › « 🪄 Corriger automatiquement » : 101 titres n'ont pas de lien. Contrôler que l'audio trouvé est l'officiel.
- [ ] (LiLoo) Certaines paroles de rap sont crues : retirer ce qui ne convient pas à la soirée, surtout en karaoké et TCLP.
- [ ] (LiLoo) « ⬇ Paroles manquantes » en karaoké et TCLP.
- [x] (test auto) Chargement des listes et tuiles : `listes`, `listes-complet`, `charger-liste`, `themes-tuiles`.

## Session 98 — 31/12/2026 (83 avatars créés avec Canva)
- [ ] (LiLoo) Recharger la TV, la télécommande et les téléphones, puis vérifier que les nouveaux avatars s'affichent partout, sans délai gênant au choix de l'avatar.
- [ ] (LiLoo) Dire si les 18 avatars « Contes et K-pop » conviennent (planche envoyée après l'intégration).
- [x] (test auto) Choix de l'avatar, 7 volets, affichage TV et scores : `equipes`.

## Session 99 — 31/12/2026 (🪄 ne touche plus aux chansons corrigées)
- [ ] (LiLoo) Recharger la télécommande, noter le décalage d'une chanson déjà réglée, lancer ⚙️ Réglages › 📚 Base de chansons › « 🪄 Corriger automatiquement », puis vérifier que ses paroles et son décalage n'ont pas bougé.
- [ ] (LiLoo) Une chanson dont la vidéo était bloquée reçoit un nouveau lien : la réécouter, le décalage gardé peut ne plus convenir.

## Session 100 — 01/01/2027 (retours de la soirée : propositions, buzzer, points, réactions, TCLP)
Recharger la TV, la télécommande et tous les téléphones avant d'essayer.
- [ ] (LiLoo) Volume des réactions par rapport aux vraies chansons : 35 % convient-il ? Sinon 📊 Réactions › curseur.
- [ ] (LiLoo) Tic-tac des 5 dernières secondes : bien audible sur la vraie TV, pas gênant pendant la musique du blind test.
- [ ] (LiLoo) Buzzer à plusieurs vrais téléphones : ordre de la file, passage au suivant après une mauvaise réponse.
- [ ] (LiLoo) TCLP avec mises : vote entre 2 chansons, puis mises, avec de vraies vidéos.
- [ ] (LiLoo) Blind test › « Chanter la suite » › « Noter le chanteur ».
- [ ] (LiLoo) Choix de Claude à confirmer : bilan provisoire classé sur le total de la soirée ; flèches par rapport au bilan précédent (ou au début de la session) ; pas d'initiales au niveau Maîtrise ; la note donnée au blind test compte dans le score Karaoké ; les propositions déjà jouées partent avec « Vider la liste ».

## Session 101 — 01/01/2027 (ni chanson ni artiste répétés, session retrouvée)
Recharger la télécommande (la TV n'a pas besoin de l'être).
- [ ] (LiLoo) Sur la tablette : pendant une session de blind test en binômes, couper le Wi-Fi ou fermer l'onglet, revenir : même onglet, nombre de chansons gardé, bilan après 10 chansons, changement de binômes à la mi-session.
- [ ] (LiLoo) Si la session se perd encore : bouton 🐞, puis donner l'heure. Les journaux n'ont pas pu être lus (dépôt `tclp-paroles` non accessible à la session) : la cause a été trouvée dans le code et reproduite par un rechargement, pas confirmée sur la tablette.
- [ ] (LiLoo) Lancer une nouvelle partie (▶ Partie) à chaque soirée : sinon les chansons de la partie restée ouverte ne repassent pas.
- [x] (test auto) Répétitions, rechargement, rappel de session, bilan : `repetitions`.

## Session 102 — 01/01/2027 (buzzer : le temps de juger ; blind test : le temps d'écrire)
- [ ] (LiLoo) Recharger TV, télécommande et téléphones. Buzzer : laisser passer les 8 s, puis juger ; la musique ne doit repartir qu'après le jugement.
- [ ] (LiLoo) Saisie : commencer à écrire juste avant la limite de 60 s ; le joueur a encore 15 s. Dictée : réponse vérifiée tout de suite.

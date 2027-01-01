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
- Test de bout en bout réussi en local (Chrome sans interface + serveur PeerJS local) : connexion TV↔téléphone, manche TCLP complète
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

## Session 2 — 20/12/2026 (Claude, même fil)
- **30 avatars** dessinés en SVG (5 catégories : chanteurs, politiques, personnages historiques, cinéma & dessins animés, avatars humoristiques), générés par `tools/make_avatars.py`. Personnages inspirés de figures connues mais dessinés de façon originale (costumes, accessoires, noms génériques, pas de portraits réalistes ni de visuels officiels). **En attente de validation par LiLoo** (planche envoyée dans le fil).
- **Page joueur** `player.html` : connexion par QR code, pseudo (16 car., unique), choix de l'avatar, onglets Jeu / Karaoké / Scores, reconnexion automatique.
- **Blind test sur smartphone** : réponse titre + artiste, correction automatique souple + correction manuelle, **1 point titre + 1 point artiste**, affichage TV des ✓ (a répondu) puis des +N.
- **Karaoké** : propositions des joueurs ajoutées à la file dans l'ordre d'arrivée (titre, artiste, lien YouTube facultatif), file visible par tous, anti-doublon, 3 max en attente par joueur, ouverture/fermeture par l'animateur, bouton 🔎 pour trouver la vidéo, avatar du chanteur à l'écran.
- TV : QR joueurs (grand) + QR animateur (petit) dans le lobby, liste des joueurs connectés, QR joueurs rappelé sur l'écran d'accueil, scores avec avatars.
- Animateur : onglet Scores → liste des joueurs (+/−, retirer, scores à 0), panneau « Réponses des joueurs » dans le blind test.
- Test de bout en bout automatisé avec TV + animateur + 3 joueurs (`docs/test-e2e-joueurs.mjs`) : pseudo déjà pris refusé, réponses reçues, correction préremplie, points attribués (Lili +2, Bob +1), doublon karaoké refusé, saut des propositions sans vidéo.

### Session 2 (suite) — avatars et photos
- Avatars v2 validés par LiLoo (66 caricatures dessinées, puis retrait de Dujardin = **65**) et **intégrés** : `tools/make_avatars.py` (+ `tools/avatar_parts.py`), `avatars/`, `js/avatars.js`. Les anciens identifiants sont convertis (alias).
- **Photo du joueur** (appareil photo ou galerie) : recadrage + zoom sur le téléphone, 128×128 JPEG, affichée sur la TV, l'animateur et le classement ; exclue de l'export JSON. Test automatisé avec une vraie image (`docs/test-e2e-joueurs.mjs`).

## Session 3 — 20/12/2026 (Claude, fil « Ajouter fichiers audio/vidéo et paroles synchronisées »)
- **Fichiers audio/vidéo locaux** (MP3, M4A, WAV, OGG, MP4, WebM…, 300 Mo max) dans les 3 jeux, à la place d'un lien YouTube, avec les `.lrc` déjà gérés :
  - Téléphone animateur : fenêtre d'édition d'une chanson → « 🎵 Choisir un fichier ». Le fichier est gardé dans IndexedDB du téléphone (`js/media.js`) puis **envoyé à la TV par PeerJS** (morceaux de 48 Ko, contrôle de débit) ; l'étiquette de la liste passe de « envoi x % » à « sur la TV ». Renvoi automatique si la TV n'a pas le fichier (après vidage du navigateur, nouvelle TV).
  - TV : stockage IndexedDB, lecture par un élément `<video>` (audio = fond animé), mêmes commandes que YouTube (lecture, pause, ±10 s, volume, arrêt automatique TCLP, fin d'extrait blind test).
  - **Ajout direct sur la TV** (PC/Chromebook) : bouton « 📂 Ajouter un fichier… » dans le lobby ; le fichier apparaît chez l'animateur comme une chanson karaoké à compléter.
- Test automatisé `docs/test-e2e-media.mjs` : import d'un WAV de 30 s + `.lrc`, envoi à la TV, lecture, ligne de paroles courante affichée. OK.

### Session 3 (suite) — listes de soirée, blind test au micro
- `docs/listes/` : **10 thèmes** (français 80s, français 90-2000, tubes internationaux 80s, pop-rock 90-2000, disco/funk/soul, classiques français, rock légendaire, dessins animés/films, hits 2010-2020, soirée/danse) ; pour chacun ~35 titres de blind test, 5 karaoké, 5 TCLP (≈ 20 min par jeu). **Titres et artistes seulement** : aucune parole protégée n'est écrite ici, et les liens YouTube restent à trouver (🔎).
- « Coller une liste » accepte maintenant `titre | artiste | refrain` (sans lien : chanson « vidéo à trouver »). Nouveau champ **refrain** (m:ss) par chanson de blind test.
- **Blind test au micro** : bouton « 🎤 Répondre à voix haute » sur `player.html` (Web Speech API, fr-FR). Le texte entendu est envoyé (`{t:'voice',key,text}`), l'animateur compare avec titre/artiste (`TCLP.inText`, mots entiers, petites fautes tolérées). Dès qu'un joueur a titre + artiste : 2,5 s pour les autres, puis révélation automatique, **saut au refrain** (`song.chorus`) et affichage TV de l'avatar + temps de réponse de chaque joueur (`scene.blind.found`). Points toujours validés par l'animateur.
- Test auto `docs/test-e2e-voix.mjs` (reconnaissance vocale simulée) : OK.

### Session 3 (fin) — sources et liens YouTube
- `docs/SOURCES.md` : sites gratuits de .lrc (LRCLIB, LRCGET), de fichiers karaoké (.kar/.mid, répertoire du karaoké) et de musique libre.
- Liens YouTube « paroles » ajoutés pour 50 titres (5 karaoké/TCLP par thème + mêmes titres des blind tests), trouvés par recherche web ; non testés dans l'appli.

- Bouton « 🔎 Chercher sur LRCLIB » dans la fenêtre d'une chanson : récupère le .lrc synchronisé (API publique lrclib.net, appel depuis le navigateur). **Non testé** : le sandbox n'a pas accès à lrclib.net.

### Session 3 (suite) — télécommande sur ordinateur
- `remote.html` utilisable sur PC/Chromebook/tablette (≥ 1000 px) : deux colonnes (barre de lecture collée à gauche, onglets en haut à droite, listes pleine largeur) via une media query dans `css/style.css`. Raccourcis clavier : Espace lecture/pause, ← → ∓10 s, H accueil TV (désactivés pendant la saisie ou quand une fenêtre est ouverte). Vérifié par captures d'écran 1440×900 ; le téléphone garde l'affichage d'avant.

### Session 4 — thèmes intégrés dans l'appli (20/12/2026)
- Les 10 thèmes de `docs/listes/` sont **intégrés** : `js/listes.js` (généré par `python3 tools/make_listes.py` depuis les `.md`, qui restent la source ; ne pas éditer à la main). Dans « Coller une liste » (karaoké et blind test), un menu **« charger un thème »** remplit la zone de texte (un thème ou « Tous les thèmes ») ; on peut la modifier avant « Ajouter ».
- « Coller une liste » ne crée plus de **doublon** (même titre + artiste) et complète le lien YouTube d'une chanson déjà présente qui n'en avait pas.
- Test auto Playwright (chargement d'un thème, 29 ajoutées, 2ᵉ chargement = 29 déjà présentes) : OK.
- Les listes TCLP restent dans les `.md` (une chanson TCLP a besoin d'un `.lrc`, pas d'un simple lien).
- **Liens YouTube** : 235 titres de blind test ont reçu un lien « paroles/lyrics » (recherche Firecrawl, 236 requêtes ≈ 431 crédits, choix automatique du résultat dont le titre et l'artiste correspondent le mieux, sans karaoké/cover/live). Il reste 6 titres sans lien (voir `docs/listes/README.md`). **Liens non vérifiés à la main** : certains peuvent être une mauvaise version ou refuser l'intégration.
- QR code « Animateur » de la TV : agrandi (12vw) avec marge blanche (comme celui des joueurs), car trop petit et sans marge il était mal reconnu par les téléphones. À vérifier par LiLoo sur la vraie TV.

## Session 5 — 21/12/2026 (Claude, fil du projet : point d'avancement et corrections)
- Retour de LiLoo : l'appli **marche sur la Freebox Pop** avec un navigateur intégré. Le **bloqueur de pubs** gênait l'ouverture des vidéos (à revérifier). Le cast d'un onglet depuis un ordinateur n'a pas été essayé.
- **Beaucoup de joueurs** (testé avec 24) : classement sur 2 ou 3 colonnes avec tous les joueurs (avant : 10 max, débordement) ; barre des scores compacte au-delà de 6, et paroles / bandeau placés au-dessus (`--sbh`) ; salon compact au-delà de 10 (l'adresse écrite est alors masquée).
- **Mise en veille** : `TCLP.keepAwake()` (Wake Lock) sur la TV, l'animateur et les joueurs.
- **Rechargement de la page animateur** : scène, manche de blind test (réponses comprises) et manche « Paroles » gardées 3 h dans `localStorage['tclp-session-v1']`.
- Nouveau test `docs/test-e2e-reprise.mjs`. Les 5 tests automatiques passent (sans YouTube ni PeerJS public).
- Constat : le dépôt GitHub est **public** au 21/12 (les notes du 20/12 le disaient privé). Décision de LiLoo : **il reste public pour l'instant**. Sur la TV, elle ouvre `…/tv.html`.

## Session 6 — 21/12/2026 (Claude, fil du projet : clone des mécaniques de « Don't Forget the Lyrics »)
- Demande de LiLoo : cloner cette appli avec les skills « replica ». Choix : **enrichir la soirée TV**, fonction **compléter les paroles**. Mécaniques reprises seulement (voir `replica/recon.md`).
- **Quiz à 4 choix sur les téléphones** dans « N'oubliez pas les paroles » : s'ouvre à l'arrêt sur la ligne cachée (ou bouton « Lancer le quiz »), chrono réglable (20 s), 1 point par bonne réponse et +1 au plus rapide, un seul essai, aides 50/50 et 1er mot (une fois chacune par soirée), révélation quand tous ont répondu ou à la fin du temps.
- Désactivé par défaut : sans lui, le jeu est comme avant.
- Nouveau test `docs/test-e2e-quiz.mjs` ; les 6 tests automatiques passent (sans YouTube ni PeerJS public).

## Session 7 — 21/12/2026 (Claude, fil du projet : nouvelles listes)
- 4 nouveaux thèmes dans `docs/listes/` (11 à 14) : Noël et réveillon, années 60 et yéyé, comédies musicales, tubes français des années 2000. 77 titres avec lien YouTube, 5 karaoké + 5 TCLP par thème.
- `js/listes.js` régénéré (14 thèmes).
- Liens choisis d'après le titre des résultats de recherche, non lus ni testés dans l'appli.
- Onglet Paroles : « Coller une liste » avec les thèmes et recherche automatique des paroles sur LRCLIB ; bouton « ⬇ Paroles manquantes ». Testé avec LRCLIB simulé (70 chansons), pas avec le vrai service.
- Bouton « Coller une liste » renommé « Charger une liste ». Nouvelles listes : seuls les liens dont le titre annonce des paroles sont gardés (8 remplacés, 3 chansons retirées : 74 titres). Listes 1 à 10 non revérifiées.
- Anciens thèmes (1 à 10) : les 50 chansons de karaoké et TCLP vérifiées d'après le titre des résultats de recherche (13 liens gardés, 37 remplacés, y compris dans les listes blind test). Les autres titres de blind test ne sont pas revérifiés.

## Session 8 — 21/12/2026 (Claude, fil du projet : synchro, sons, dictée, propositions)
- **Décalage des paroles par chanson** : l'onglet Karaoké a maintenant « Décalage paroles de cette chanson » (±0,25 s), gardé dans `song.offset` (comme l'onglet Paroles). Chaque chanson a son propre réglage, rien n'est commun.
- **Sons + lumières** : la TV synthétise une fanfare de cuivres + lumière verte (bonne réponse) et un buzzer + lumière rouge (mauvaise) ; message `{t:'cue', kind:'good'|'bad'}` (animateur → TV). Déclencheurs : verdict TCLP, fin du quiz (bonne/mauvaise), blind test (joueur qui trouve au micro, attribution des points sans aucun point = buzzer) et deux boutons manuels « 🎺 / 📯 » en haut de la télécommande.
- **Blind test à la voix d'abord** : le gros bouton « 🎤 Dire ma réponse » est principal, avec pastilles 🎵 Titre / 🎤 Artiste qui passent au vert quand reconnus ; **push-to-talk** (demande de LiLoo) : on maintient le bouton appuyé pendant qu'on répond, on relâche pour arrêter (l'écoute se relance seule si le navigateur la coupe pendant l'appui) ; la saisie écrite est repliée (« secours »).
- **TCLP sans vidéo qui tourne** : la vidéo continue (son) mais est masquée (`#player-wrap.off`) ; à la place, la vignette 16:9 de la vidéo (`i.ytimg.com/vi/ID/mqdefault.jpg`) floutée et assombrie (`#still`). Le bouton « 🎬 Montrer vidéo » réaffiche la vidéo.
- **Règles de propositions** (`suggestRule` dans remote.js, appliquées côté animateur ET affichées côté joueur) : karaoké = tout joueur sauf celui qui chante ; blind test et TCLP = refusées tant que la manche n'est pas révélée/terminée. `pstate` gagne `suggest{ok,reason}` et `singing` (pid du chanteur).
- **Synchro des téléphones** : à chaque changement de jeu (`pstate.mode`), le téléphone passe sur l'onglet Jeu, vibre et affiche « Phase en cours : … ».
- Nouveau test `docs/test-e2e-session8.mjs` (16 vérifications, OK) ; tests voix/quiz adaptés et OK.
- Décision de LiLoo : validation des réponses du blind test = correction automatique puis correction d'un toucher par l'animateur ; scores en direct dans la barre TV (comportement actuel conservé).

## Session 9 — 21/12/2026 (Claude, fil du projet : sessions par liste thématique)
- Demande de LiLoo : une liste thématique lancée = une **session** avec début, fin et écran de fin avec récapitulatif des scores ; une nouvelle liste ajoutée = nouvelle session.
- Chaque chanson chargée par « Charger une liste » reçoit `song.session` (nom du thème, « Tous les thèmes » ou « Liste collée du … »). Une carte « 🎬 Session » en tête des trois onglets (karaoké, blind test, paroles) permet de choisir la session, **▶ Démarrer** (carte de titre sur la TV, chansons de la session remises à « non jouées », scores de départ mémorisés dans `data.sessions[jeu]`) et **🏁 Terminer**.
- « Chanson suivante » (karaoké, blind test) reste dans la session ; à la fin, l'écran de récapitulatif s'affiche tout seul (blind test : après confirmation). Paroles : fin manuelle.
- Écran de fin TV (`scene.mode='recap'`, `scene.recap{name,game,rows[{id,pseudo,avatar,delta,score}]}`) : classement par points gagnés pendant la session (+N) et total en gris ; fanfare ; les téléphones affichent « La session est terminée ».
- Test `docs/test-e2e-session9.mjs` OK.

## Session 10 — 21/12/2026 (Claude, fil du projet : scores par jeu et vote du karaoké)
- Demande de LiLoo : tous les scores s'additionnent mais on distingue par thématique (meilleur en blind test / en TCLP) ; au karaoké, un vote des autres participants « pour le fun », points indépendants des autres jeux.
- `player.sc = {blind, lyrics, karaoke}` (fonction `addPts` dans remote.js). Le **total** (`score`) = blind test + paroles ; les points de **karaoké restent à part** (jamais ajoutés au total). Le « +1 » manuel suit le jeu en cours.
- Écran des scores TV : ligne « 🎧 meilleur blind test · 📝 meilleur TCLP · 🎤 meilleur karaoké » et le détail 🎧/📝/🎤 de chaque joueur ; classement des téléphones avec le même détail.
- **Vote du karaoké** : quand la chanson lancée a un chanteur qui est un joueur (proposition d'un joueur, ou champ « chanteur » = son pseudo), les autres joueurs notent 1 à 5 étoiles sur leur téléphone (pas de vote pour soi). Points = moyenne × 2 (0 à 10) ajoutés aux points de karaoké du chanteur. Clôture : quand tous ont voté, avec « 🗳 Clôturer le vote », ou au passage à la chanson suivante (alors sans bannière). Bannière TV + fanfare avec le résultat.
- Les récapitulatifs de session (session 9) utilisent maintenant les points du jeu de la session (une session karaoké = classement du karaoké).
- Test `docs/test-e2e-session10.mjs` OK.

## Session 8 — 21/12/2026
- 7 nouveaux thèmes (15 à 21) : rap français, R&B 2000, variété 1990/2000/2010/2020, génériques de séries. 69 titres. Liens choisis d'après le titre des vidéos (Premiers Baisers : version karaoké officielle), non testés.

## Session 11 — 21/12/2026 (Claude, fil « Organiser les listes thématiques par jeu »)
- Demande de LiLoo : un blind test passe très vite, il faut plus de chansons que pour un karaoké ou un TCLP.
- **Cibles par jeu** (`TCLP_CIBLES` dans `js/listes.js`) : blind test 30 titres (≈ 20 min), karaoké 5, TCLP 5. Le menu « Charger une liste » marque « ⚠ court » les thèmes sous la cible (surtout des thèmes 11 à 21 en blind test) et affiche une phrase d'aide.
- **Familles** de thèmes (`FAMILLES` dans `tools/make_listes.py`, 6 familles, chaque thème dans une seule) : « ★ Toute la famille » charge l'union dédoublonnée des thèmes ; en blind test elle dépasse 50 titres (jusqu'à 118). Le nom de la famille devient le nom de la session (voir session 9).
- Menu : groupes par famille ; valeurs `fN` (famille), `tNN` (thème), `all`. Les anciennes valeurs numériques n'existent plus (test session 9 adapté : `t01`).
- Aucun thème ni lien modifié. Nouveau test `docs/test-e2e-listes.mjs` OK (sans TV).
- **Pimba portugais** (demande de LiLoo avant fusion de la PR 10) : thèmes 22 (années 1990, 11 titres) et 23 (années 2000, 6 titres), famille « Pimba portugais ». Titres sans lien YouTube (les vidéos trouvées sont des clips officiels, sans paroles à l'écran, donc non retenues : règle du projet). Décennies approximatives.
- **.lrc** : « Charger une liste » en karaoké cherche maintenant aussi les paroles synchronisées sur LRCLIB (bouton « ⬇ Paroles manquantes » ajouté à l'onglet Karaoké) ; avant, seulement l'onglet Paroles.
- **Pimba complété par LiLoo** (document Claude Docs « Listes de chansons par thème ») : 16 titres par décennie, tous en B K T. Liens YouTube cherchés via YouTube (« titre artiste letra », hl pt) : 7 trouvés pour les années 90, 5 pour les années 2000 (titre annonçant letra/lyrics/legendado). Les 20 autres restent « à trouver ». Les liens ne sont pas testés dans l'appli.
- Pimba : à la demande de LiLoo, les 20 titres sans vidéo avec paroles ont reçu l'**audio officiel** (chaînes « Topic », « Art Track » ou clip officiel) ; les paroles viendront des .lrc (LRCLIB). Seul « Apita o Comboio » est un upload non officiel.

## Session 12 — 21/12/2026 (Claude, fil « Organiser les listes thématiques par jeu », suite)
- Bouton **« 🗑 Vider la liste »** dans les onglets Karaoké, Blind test et Paroles (à côté de « Charger une liste ») : après confirmation, supprime toutes les chansons du jeu, leurs fichiers audio/vidéo locaux, la session et la position courante. Les scores des joueurs sont conservés. Test `docs/test-e2e-vider.mjs` OK.
- Bouton **« ↩ Annuler : … »** dans chaque onglet : après l'ajout d'une chanson ou le chargement d'une liste, il revient à la liste d'avant (chansons, position, session ; fichiers locaux ajoutés supprimés). Un seul niveau d'annulation par jeu, perdu au rechargement de la page. Test `docs/test-e2e-vider.mjs` étendu, OK.
- Bouton **« ⏭ Chanson suivante »** dans la barre de lecture commune (karaoké, blind test, paroles) : déclenche le « suivant » du jeu de l'onglet affiché. Il n'existait pas pour l'onglet Paroles (TCLP) : `nextLyrics()` passe à la chanson suivante de la session (ou de la liste) ayant des paroles, avec proposition de terminer la session à la fin. Test `docs/test-e2e-suivante.mjs` OK.
- **Son de mauvaise réponse** : remplacé par un buzzer « bip, biiip » (fonction `buzz()` de `js/tv.js` : ondes carrées désaccordées, bip court à 196 Hz de 0,22 s puis bip long à 147 Hz de 0,85 s, attaque et coupure nettes). Le signal a été rendu hors ligne pour vérifier sa forme (bip, silence, long bip), pas écouté.

## Session 12 — 22/12/2026 (Claude : identité visuelle)
- Demande de LiLoo : mieux différencier les zones, un code couleur par jeu, des boutons plus marqués ; moderne, fun et qualitatif.
- Code couleur : **Karaoké rose · Blind test turquoise · Tu connais les paroles ? ambre · Scores violet · Données gris bleu** (télécommande, joueurs, TV, accueil).
- TV : liseré et étiquette du jeu en cours, fonds et textes forts à la couleur du jeu ; pastilles des 3 jeux dans le salon.
- Boutons en relief (action principale pleine, importante avec contour, suppression en rouge discret, effet d'enfoncement).
- Police Outfit (licence OFL, copiée dans `vendor/fonts/`). Tout le thème est dans `css/theme.css`.
- Publication : préparé sur la branche `theme-couleurs-par-jeu`, puis **publié dans `main` le 22/12** avec l'accord de LiLoo.
- Retours de LiLoo (22/12) : couleurs validées ; ajout d'un **fond plein à la couleur de chaque jeu** (variable `--zbg` dans `css/theme.css`) ; le jeu « N'oubliez pas les paroles » est **renommé « Tu connais les paroles ? »** (interface et docs ; les noms internes `lyrics` / `tclp` ne changent pas).
- Titre de la soirée / de l'application : **« Viens on chante »** (demande de LiLoo, 22/12). Le nom du dépôt et son adresse ne changent pas.

## Session 13 — 22/12/2026 (son de mauvaise réponse)
- Nouveau buzzer imitant le son envoyé par LiLoo : grave (74 Hz), un coup bref puis un long qui faiblit. Toujours synthétisé dans `js/tv.js` (le fichier modèle n'est pas dans le dépôt).
- Son validé par LiLoo et **publié dans `main` le 22/12**.

## Session 14 — 22/12/2026 (son de bonne réponse)
- Demande de LiLoo : « wow » + quelques applaudissements + 2 ou 3 notes de victoire, assez court (environ 2 s). Fonctions `victoire()`, `wow()`, `applause()` dans `js/tv.js`, tout synthétisé.
- Version 2 validée par LiLoo et **publiée dans `main` le 22/12**.
- Retour de LiLoo : « wow » gardé, cuivres remplacés par une harpe, applaudissements refaits (32 « mains » avec écho de salle).

## Session 15 — 22/12/2026 (navigation de la télécommande)
- Demande de LiLoo : une navigation plus claire, plus fluide, plus explicite. Aperçu montré, puis **validé et publié dans `main` le 22/12**.
- Barre **« Sur la TV »** fixée au-dessus des onglets (`#transport`) : Pause / lecture, Accueil TV, Chanson suivante ; « ▲ Plus » (`#btn-more`) déplie ±10 s, volume et effets TV. Sur ordinateur (≥ 1000 px) elle reste à gauche, toujours dépliée.
- Barre du bas à 4 onglets ; « Données » devient « ⚙️ Réglages » en haut. « Salle » devient « Connecter la TV » (puis « TV » + point vert). « 1 mot » devient « Indice : 1 mot ». Titre d'en-tête raccourci à 🎤.
- Karaoké : un seul « Chanson suivante » (`#k-next` gardé mais caché, la barre le déclenche).
- Vérifié en navigateur (390 px, 360 px, 1280 px, TV connectée en local). Tests e2e : mêmes résultats avant et après (`test-e2e-joueurs` : photo `/tmp/photo-test.jpg` absente ; `test-e2e-reprise` : délai dépassé ; `test-e2e` : passe, avec des erreurs réseau dues au bac à sable ; YouTube et LRCLIB bloqués).

## Session 16 — 22/12/2026 (niveaux « Tu connais les paroles ? »)
- Demande de LiLoo : difficulté et récompenses croissantes, pour toute la partie. Aperçu montré ; **points choisis par LiLoo : 1, 2, 5, 10** ; publié dans `main` le 22/12.
- Quatre niveaux, montée automatique ou choix à la main, « Sans niveaux » pour l'ancien jeu ; boutons de score et quiz aux points du niveau ; niveau affiché sur la TV.
- Testé avec les comptines de démo et `test-e2e-quiz.mjs` (OK), sans vraie vidéo.

## Session 17 — 22/12/2026 (modes Animer / Préparer, gros bouton)
- Aperçu montré puis **validé par LiLoo et publié dans `main` le 22/12**.
- Deux modes par jeu ; gros bouton avec repère d'étapes (blind test et paroles).
- Tests e2e adaptés (`test-e2e`, `test-e2e-quiz` : clic sur des boutons désormais masqués) et OK. `test-e2e-reprise` (#a-title) et `test-e2e-joueurs` (photo absente) échouent comme avant.

## Session 18 — 22/12/2026 (plusieurs sources de paroles)
- Demande de LiLoo : ajouter des sources de `.lrc`, dont Lyricsify. Publié dans `main` le 22/12.
- Nouveau `js/paroles.js` : LRCLIB (titre nettoyé : « (Remastered) », « feat. »…), secours lrcmux, lien Lyricsify.
- Fenêtre d'une chanson : « Chercher en ligne » affiche la liste des résultats avec leur source ; bouton « ↗ Lyricsify ».
- L'ajout automatique n'accepte que les paroles dont l'artiste concorde (avant : premier résultat).
- Corrigé au passage : « l'export » affiché avec une barre oblique dans la fenêtre.
- Test auto `docs/test-e2e-paroles.mjs` (sources simulées) OK ; `test-e2e-quiz` et `test-e2e-listes` OK.

## Session 19 — 22/12/2026 (source Megalobiz)
- Demande de LiLoo : ajouter Megalobiz et garder Lyricsify (bouton inchangé).
- `js/paroles.js` : LRCLIB, puis Megalobiz, puis lrcmux ; titre vérifié sur les résultats Megalobiz ; lien vers la fiche dans la fenêtre d'une chanson et dans la balise `[re:…]` du .lrc (pas affiché sur la TV).
- Test auto `docs/test-e2e-paroles.mjs` (sources simulées).

## Session 20 — 22/12/2026 (voir et ajouter les paroles)
- Demande de LiLoo : voir quelles chansons ont des paroles, ajout manuel plus simple.
- Pastille sous chaque chanson (Karaoké, Paroles) et bilan en tête de liste ; la toucher ouvre la fenêtre réduite aux paroles ; bouton « 📋 Coller ».

## Session 21 — 22/12/2026 (LyricsPlus, LrcApi, liens Lyricsify)
- Demande de LiLoo : ajouter les sources proposées, et Lyricsify.
- `js/paroles.js` : LyricsPlus et LrcApi en 3e et 4e secours (délai maxi 15 s). L'ajout automatique exige maintenant titre ET artiste concordants, pour toutes les sources.
- Lyricsify ne peut pas être automatique (anti-robots) : lien direct pour chaque chanson introuvable après « Paroles manquantes ».
- `docs/test-e2e-paroles.mjs` (sources simulées) : OK.

## Session 22 — 23/12/2026 (paroles en ligne)
- Demande de LiLoo : ne plus garder les paroles seulement sur l'appareil, les synchroniser et les réutiliser. Choix : dépôt GitHub privé, copie temporaire sur l'appareil.
- `js/synchro.js`, carte « ☁️ Paroles en ligne » dans Réglages ; synchro au démarrage, après chaque modification, et avant « Paroles manquantes ».
- `docs/test-e2e-synchro.mjs` (GitHub simulé) OK ; `test-e2e`, `-quiz`, `-listes`, `-paroles` OK.

## Session 23 — 23/12/2026 (pauses et sessions repliables)
- Demande de LiLoo : bilans provisoires (bouton + tous les 10 titres) et sessions distinctes dans la liste en mode Préparer.
- Les listes collées le même jour sont numérotées au lieu de fusionner.
- `docs/test-e2e-pauses.mjs` et les tests e2e existants (`test-e2e`, `-quiz`, `-listes`, `-paroles`, `-synchro`) OK.

## Session 24 — 23/12/2026 (listes synchronisées)
- Demande de LiLoo : synchroniser les thèmes (listes). Ajouté à `js/synchro.js` (`listes.json`, même dépôt, même clé).
- Tests e2e (`-synchro` complété, `test-e2e`, `-quiz`, `-listes`, `-paroles`, `-pauses`) OK, GitHub simulé.

## Session 25 — 23/12/2026 (listes émotion, ambiance, duos)
- Demande de LiLoo : 3 nouveaux thèmes de 30 titres, sans chanson déjà présente (`docs/listes/24` à `26`), regroupés dans la famille « Émotion, ambiance et duos ».
- 87 titres sur 90 ont un lien. Sans lien : « Il est vraiment phénoménal », « La Danse des canards », « Un homme et une femme ».
- Liens choisis d'après le titre des vidéos (YouTube inaccessible) : à vérifier (voir A_VERIFIER).
- `docs/VIDEOS_A_VERIFIER.md` complété : 87 liens des thèmes 24 à 26 et 9 titres sans lien à fournir par LiLoo.

## Session 26 — 23/12/2026 (thèmes entiers en Karaoké et TCLP)
- Demande de LiLoo : option « ↳ tous les titres » dans « Charger une liste » (Karaoké et TCLP), titres du blind test compris (sans leurs début/refrain).
- `docs/test-e2e-listes-complet.mjs` et `test-e2e-listes` OK.

## Session 27 — 23/12/2026 (base de chansons)
- Demande de LiLoo : « Vider la liste » ne doit toucher que le jeu affiché ; les suppressions de la base passent par Réglages.
- « Vider la liste » et 🗑 rangent les chansons dans la base (fichiers audio/vidéo gardés). Nouvelle carte « 📚 Base de chansons » : chercher, reprendre, supprimer définitivement. Base synchronisée.
- Tests e2e OK : `-synchro` (complété), `-vider`, `-listes`, `-paroles`, `-pauses`, `-quiz`, `-suivante`, `-media`, `test-e2e`. `-reprise` échoue (déjà avant ce changement).
- Ajout (demande de LiLoo) : la base montre aussi les chansons encore en liste ; supprimer depuis la base retire la chanson des listes des trois jeux.

## Session 28 — 23/12/2026 (retours de test → prompts)
- Retours de LiLoo transformés en 7 prompts dans `docs/PROMPTS.md` (P1 à P7). Aucun code modifié.

## Session 29 — 23/12/2026 (P1 : connexion fiable)
- Demande de LiLoo : exécuter le prompt P1 (joueur bloqué sur « Connexion… », 2e joueur jamais connecté, animateur déconnecté).
- Pannes reproduites avec le serveur PeerJS local (`docs/test-e2e-connexion.mjs`) : sur l'ancien code, une liaison muette (veille, Wi-Fi coupé sans fermeture) n'était jamais détectée, ni par la TV ni par l'animateur, et un canal qui ne s'ouvre jamais laissait le bouton sur « Connexion… » sans fin. Les pistes (b) et (c) ne se sont pas reproduites en local mais ont été corrigées par prudence.
- Nouveau module `TCLP.link` (common.js), utilisé par l'animateur et les joueurs : délai limite de 12 s par essai, nouvel essai automatique (1, 2, 3, 5, 8, 10 s), battement de cœur ping/pong toutes les 4 s (coupure après 14 s de silence), test de la liaison au retour de veille / d'arrière-plan / du réseau, une connexion remplacée ne relance plus rien (fin de la boucle `close` → `connect`).
- Joueurs : message clair + bouton « Réessayer » ; bandeau « Connexion perdue » touchable ; le code de salle se corrige si la TV est introuvable. Pas de pseudo à ressaisir, score gardé (même id).
- Animateur : bandeau d'alerte touchable pour réessayer ; au retour, la scène est renvoyée et un arrêt sur la ligne cachée survenu pendant la coupure est rattrapé (`status.stopped`).
- TV : ne détruit plus le Peer sur une erreur réseau (reconnexion au service avec le même code, liaisons existantes gardées) ; « code déjà utilisé » : 8 nouveaux essais avec le même code avant d'en changer ; répond `pong` ; ferme les liaisons muettes depuis 20 s.
- Relais réseau : STUN Google/Twilio + TURN gratuit de PeerJS en UDP **et TCP** ; TURN personnel possible via `localStorage['tclp-turn']`.
- Tests : `test-e2e-connexion` (1 TV, 1 animateur, 8 à 10 joueurs, coupures) OK, avant correction 4 échecs ; `-quiz`, `-session8`, `-suivante`, `-voix`, `-pauses`, `-session10`, `-media` OK.

## Session 29 (suite) — 23/12/2026 (P2 : journal des problèmes)
- Demande de LiLoo : exécuter le prompt P2.
- `js/journal.js` (chargé par les trois pages) : entrées `{id, at, r (tv|host|player), k (conn|peer|ice|video|js|info), m, room, p, b (navigateur), x}` dans `localStorage['tclp-journal']`, 500 maximum, nettoyées (clés GitHub, images `data:` masquées, 300 caractères maxi).
- Notés : connexions/déconnexions (TV, liaison `TCLP.link`), erreurs PeerJS, états ICE en échec + chemin choisi (direct, STUN ou relais TURN), erreurs YouTube et fichiers, `window.onerror`, promesses rejetées, réseau coupé/revenu, retour de veille (> 30 s).
- La TV envoie ses 150 dernières entrées à l'animateur à sa connexion puis au fil de l'eau ; les joueurs pareil une fois la partie rejointe (relais par la TV). L'animateur fusionne sans doublon.
- ⚙️ Réglages → « 🩺 Journal des problèmes » : filtre (tout, problèmes, TV, animateur, joueurs), copier, exporter en .txt, vider. Page joueur bloquée ou connexion perdue : bouton « 📋 Copier le diagnostic ».
- Tests : `docs/test-e2e-journal.mjs` OK ; `test-e2e-connexion`, `-quiz`, `-voix`, `-session10` OK.

## Session 29 (suite) — 23/12/2026 (P3 : blind test à points automatiques)
- Demande de LiLoo : exécuter le prompt P3.
- Chaque réponse est corrigée dès son arrivée et classée par heure de réception chez l'animateur (temps en secondes). Points automatiques : titre + artiste + bonus de rapidité aux 3 premiers ayant au moins un élément juste ; barème dans ⚙️ Réglages → « 🎧 Barème du blind test » (1, 1, +3/+2/+1 par défaut).
- L'animateur corrige d'un toucher (🎵 / 🎤), avant ou après la révélation : rangs, bonus et scores sont recalculés (seule la différence est ajoutée ou retirée). Le bouton « Attribuer les points » a disparu.
- TV : bulles d'avatars à droite, vertes (au moins un élément juste) ou rouges, avec 🎵 / 🎤, jamais le texte ; après la révélation : rang, temps et points.
- Joueur : un joueur en rouge peut retenter ; une réponse écrite validée est verrouillée (au micro, on peut encore compléter).
- Révélation automatique : 3 joueurs ont tout trouvé, ou tous les joueurs connectés ont une réponse validée (2,5 s après), ou fin de l'extrait (s'il y a des réponses), ou l'animateur. Fini le minuteur sur le 1er qui trouve.
- Les boutons +1 du blind test sont repliés quand des joueurs sont connectés.
- Tests : `docs/test-e2e-blind-auto.mjs` OK ; `test-e2e-voix` adapté (la révélation arrive 2,5 s après), OK ; `-session8`, `-quiz`, `-pauses` OK.

## Session 29 (suite) — 23/12/2026 (P4 : TCLP, les mots remplissent les blancs)
- Demande de LiLoo : exécuter le prompt P4.
- TV : la proposition remplit la ligne mot par mot ; les blancs restants restent visibles ; les mots en trop sont barrés en orange ; « n' » + « ai » sont collés à l'affichage. Blancs, remplissage et vérification utilisent le même découpage (`TCLP.tokens`, aussi utilisé par `TCLP.compare`).
- Candidat : l'animateur le choisit dans la liste des joueurs (`data.lcand`). Son téléphone affiche « C'est à toi ! » : dictée en maintenant le bouton (les mots s'ajoutent), ou saisie ; il ne reçoit jamais la ligne.
- Animateur : les mots arrivent dans « Proposition du candidat » ; s'il les a retouchés, seuls les nouveaux mots s'ajoutent. 📺 Afficher, ou « Envoi direct à la TV » (`settings.lDirect`).
- ✔ Vérifier : si toute la ligne est juste, les points du niveau vont automatiquement au candidat, avec un bouton « Annuler ». Sans candidat : boutons verts comme avant.
- Règle « Qui donne les points ? » dans l'onglet Scores (animateur), l'onglet Scores (joueurs) et le README.
- Tests : `docs/test-e2e-candidat.mjs` OK ; `-session8`, `-quiz`, `-session9` OK.

## Session 29 (suite) — 23/12/2026 (P5 : décalage des paroles)
- Demande de LiLoo : exécuter le prompt P5.
- Karaoké et TCLP : boutons −5 s, −0,25, 0, +0,25, +5 s en grille de 5 gros boutons, valeur affichée en grand, aide « Paroles en avance sur le chant : +. Paroles en retard : −. »
- Sens vérifié dans `currentIndex` (tv.js) : la TV affiche la ligne de `t − offset`, donc + retarde les paroles. L'arrêt automatique sur la ligne cachée (`ligne.t + offset`) suit le décalage.
- Test : `docs/test-e2e-decalage.mjs` OK (avec +5 s, arrêt à 7,5 s au lieu de 2,5 s).

## Session 29 (suite) — 23/12/2026 (P6 : sons d'ambiance)
- Demande de LiLoo : exécuter le prompt P6.
- Animateur : barre d'effets toujours visible (sous la barre « Sur la TV », défile à l'horizontale) : 🎺 Bonne, 📯 Mauvaise, 👏 Bravo, 😂 Rires, 👎 Huées, 🥁 Tambour, 😱 Suspense, 🎉 Fanfare, 😩 Oh non, et l'interrupteur « 📱 Sons des joueurs » (`settings.playerSfx`).
- Joueurs : carte « 🔊 Réactions » (👏 Bravo = applaudissements, 😜 Se moquer = trombone triste, 😂 Rire, ❤️ Cœur = « aww ») ; la TV joue le son et montre le petit avatar de l'auteur avec l'emoji (en bas à gauche).
- Anti-abus (décidé par l'animateur) : une réaction toutes les 10 s par joueur, refusée si un autre son joue encore (pas de cascade), coupée par l'interrupteur et pendant un extrait de blind test (avant la révélation).
- Tous les sons sont synthétisés en WebAudio dans tv.js (foule à formants pour rires, huées, « oh non », « aww » ; caisse claire + cymbale ; cordes en trémolo ; cuivres ; trombone) : aucun fichier audio.
- Tests : `docs/test-e2e-sons.mjs` OK ; `-blind-auto` OK ; `-session8` OK (il lisait « 0.5 » au lieu de « 0,5 » depuis P5, corrigé).
- Ajout : la synthèse des sons est sortie dans `js/sons.js` (`TCLP.sons.play(kind, ctx)`) ; `docs/sons-wav.mjs` en fabrique des .wav (OfflineAudioContext) pour que LiLoo les écoute. Volumes rééquilibrés (pics ≈ 0,55-0,75 ; le tambour saturait, suspense et fanfare étaient trop faibles). Fichiers d'écoute en mp3 : dossier du projet `tclp/sons/`.

## Session 29 (suite) — 23/12/2026 (sons : vrais enregistrements)
- LiLoo a écouté les sons synthétisés : 8 (trombone), 10 et 11 (bonne / mauvaise réponse) validés ; 1 trop long ; 2, 3, 4, 7, 9 trop robotiques ; 5 et 6 à refaire.
- Remplacés par de vrais enregistrements CC0 (BigSoundBank, Freesound), coupés et égalisés avec ffmpeg, choisis par LiLoo entre deux versions : `sons/applause.mp3` (raccourci à 2,5 s), `huees`, `tambour`, `suspense`, `fanfare`, `ohnon`, `aww` (petite foule de « aww » mélangés). Sources : `sons/SOURCES.md`.
- `js/sons.js` charge ces fichiers (`FICHIERS`, `preload`) et garde la synthèse en secours (fichier absent ou non décodé) ; `tv.js` lance le chargement à la création du contexte audio ; `SFX_DUR` (remote.js) suit les nouvelles durées ; `docs/sons-wav.mjs` attend le chargement.
- Rires (2) : LiLoo voulait un fou rire ; choisi parmi 4 : `sons/rires.mp3` (fou rire hystérique, 3,5 s).
- Tests : `docs/test-e2e-sons.mjs` OK ; rendu des fichiers vérifié (durées des mp3) ; secours vérifié en bloquant `sons/*.mp3` (fanfare synthétisée 1,7 s).

## Session 30 — 23/12/2026 (P7 : liens YouTube en audio officiel, durées audio ↔ .lrc)
- **Listes en audio officiel** : les 26 thèmes de `docs/listes/` (547 liens différents) pointent maintenant vers l'audio officiel (Art Track « - Topic » de YouTube Music, ou audio de la chaîne de l'artiste) au lieu des vidéos à paroles. 8 lots, un commit par lot. Recherche par le service public de YouTube Music (`tools/cherche_audio.py`), titre, artiste, album et durée contrôlés automatiquement puis relus ; ~60 cas choisis à la main. 19 introuvables (ancien lien gardé ou pas de lien) et les choix particuliers : `docs/VIDEOS_A_VERIFIER.md`. Artistes corrigés : Words (F. R. David), Ça fait rire les oiseaux (La Compagnie Créole).
- **Chansons déjà enregistrées** : `docs/listes/anciens-liens.tsv` (521 anciens → nouveaux) → `TCLP_ANCIENS` ; Réglages › Base de chansons › « 🔄 Mettre à jour les liens depuis les listes » remplace les liens dans les 3 jeux et la base (synchro comprise), sans toucher paroles, décalages ni scores ; bandeau en tête des listes tant qu'il reste des liens à mettre à jour ; pastille « ⏱ Nouveau lien : décalage à re-régler » (Karaoké/Paroles) ou « début à revérifier » (Blind test) pour les chansons qui avaient des paroles, un début ou un refrain.
- **Karaoké sans .lrc** : pastille rouge « ✗ Pas de texte sur la TV : ajouter les paroles », bilan en tête de liste, et la TV affiche « 🎤 Pas de paroles à l'écran pour cette chanson » (`scene.karaoke.noLyrics`).
- **Durées audio ↔ .lrc** (demande de LiLoo) : durée de chaque audio des listes (`docs/listes/durees.tsv` → `TCLP_DUREES`), durée mesurée par la TV pour les autres (`s.ytDuree`) ; la recherche automatique de paroles choisit le .lrc dont la durée est la plus proche ; balise `[length: m:ss]` ajoutée au .lrc ; pastille « ⏱ Durée : audio … ≠ paroles … » (écart > 3 s) et bouton Réglages « ⏱ Vérifier les durées » (retrouve sur LRCLIB la durée des paroles déjà enregistrées).
- Recherche YouTube de l'appli (🔎) : « artiste titre audio officiel » pour les trois jeux (plus de « karaoké »).
- Nouveau test `docs/test-e2e-liens.mjs` (22 vérifications, OK) ; `test-e2e-paroles.mjs` adapté à la balise `[length:]` ; paroles, décalage, listes, vider, synchro : OK.

## Session 31 — 24/12/2026 (revue de l'appli, nom et TCLP)
- Revue « à améliorer, modifier, simplifier » (20 points classés par priorité) : Claude Doc https://claude.ai/artifact/EGi7sYFu7BnTJfRsXhcm3w ; les points retenus sont reportés dans `docs/A_FAIRE.md`.
- **Nom de l'appli** : « Tu connais les paroles ? » partout (titres des pages, logo TV, accueil, joueur, carte titre par défaut, diagnostic du journal, README, DESCRIPTIF), à la place de « Viens on chante » (demande de LiLoo, 24/12).
- **TCLP** : toutes les mentions NOPLP / NPLP remplacées par TCLP (docs, listes, `tools/make_listes.py`). Les sections des listes s'appellent `## TCLP` ; la clé des thèmes dans `js/listes.js` (régénéré) et `TCLP_CIBLES` devient `tclp` (remote.js suit). Les données enregistrées (`tclp-data-v1`, clé `lyrics`) ne changent pas.
- Décision de LiLoo (24/12) : le Karaoké garde l'audio officiel, avec un `.lrc` obligatoire pour avoir le texte à l'écran.
- Test : `docs/test-e2e-listes.mjs` OK (menus des trois jeux, dont TCLP) ; syntaxe de tous les fichiers JS vérifiée.

## Session 32 — 24/12/2026 (P8 : les 19 titres introuvables)
- LiLoo a lancé P8 sans réponses : Claude a refait la recherche lui-même. Nouvelle méthode : parcourir les **pistes d'un album** YouTube Music (`browse` sur l'id `MPREb_…`) au lieu de la seule recherche par titre, plus la recherche YouTube classique pour les chaînes d'artistes.
- 16 liens remplacés (8 audios officiels, 3 enregistrements officiels « en public », 4 audios originaux mis en ligne par des particuliers faute d'officiel, 1 générique sur la chaîne officielle Pokémon France), 3 titres inexistants : 2 remplacés (Allumer le feu, Prince Ali), 1 retiré (Vers l'infini et au-delà).
- `docs/listes/anciens-liens.tsv` (16 lignes) et `durees.tsv` (16 durées ; Cha-La sans durée) complétés, `js/listes.js` régénéré. Détail et choix à écouter : `docs/VIDEOS_A_VERIFIER.md`.

## Session 33 — 24/12/2026 (lecture du journal des problèmes)
- Lu `docs/journal-tclp-20261224-0803.txt` (animateur Firefox Android + TV Firefox, salle 9KU3) et le diagnostic d'un joueur (Chrome Android) envoyé par LiLoo.
- Constat : la nuit, l'animateur ouvert sans TV a réessayé toutes les ~9 s (« Écran TV introuvable »), ce qui remplissait le journal ; le matin, chaque passage de l'animateur en arrière-plan (58 à 124 s) coupe la liaison, qui revient seule en 1 s au retour (normal sous Android). Le joueur bloqué sur « Connexion… » : délai dépassé sans erreur, signalisation perdue pile quand la page animateur s'ouvre (même téléphone dans deux navigateurs ?).
- `TCLP.link` (common.js) : TV introuvable → attente croissante 6, 6, 10, 15, 20 puis 30 s ; plus d'essai tant que la page est cachée (reprise immédiate au retour) ; journal : seulement les 3 premiers « introuvable » puis 1 sur 10 ; message « la page TV est-elle ouverte avec ce code ? » ; les coupures dues à un rechargement/fermeture (`pagehide`) ne sont plus notées.
- Journal plus parlant : « connexion lente » dit où ça bloque (service joint ou non, état WebRTC) ; `watchConn` branché dès la demande de liaison (échecs WebRTC notés même sans ouverture) ; la TV note une demande reçue mais pas ouverte après 10 s ; retour d'arrière-plan noté dès 10 s (au lieu de 30).
- Test : `docs/test-e2e-introuvable.mjs` (nouveau) ; `test-e2e-connexion.mjs` et `test-e2e-journal.mjs` passent.
- (suite, même session) Joueur bloqué : deux téléphones sur le **même Wi-Fi** (réponse de LiLoo), joueur sur **Chrome Android**, TV et animateur sur Firefox. Cause probable : Chrome cache son adresse locale derrière un nom `xxxx.local` (mDNS) et Chrome Android ne sait pas lire ceux de la TV → aucun chemin direct ; le TURN gratuit de PeerJS ne répond pas. Correctif : `TCLP.iceUnmask` (common.js) demande le micro sur Chrome en rejoignant (déjà utile pour les réponses à voix haute) ; une fois autorisé, Chrome annonce sa vraie adresse et la liaison directe marche. Animateur sur Chrome : en touchant l'alerte de connexion. Firefox : rien ne change. Test : `docs/test-e2e-chrome-micro.mjs`.
- « Vider le journal » sur l'animateur se re-remplissait quand la TV renvoyait son historique à la reconnexion : l'heure du vidage est retenue (`tclp-journal-vide`) et les entrées plus anciennes sont ignorées.

## Session 34 — 24/12/2026 (⏪ / ⏩ 10 s : la lecture reprenait mal)
- Demande de LiLoo. Corrigé dans `js/tv.js` : la lecture continue après un saut (on la relance, même si YouTube est en mémoire tampon) ; en pause volontaire elle reste en pause.
- Reculer après l'arrêt sur la ligne TCLP ou après la fin d'un extrait de blind test : la chanson repart, et l'arrêt automatique se refait.
- ⏩ ne saute plus par-dessus la ligne à trouver (arrivée 3 s avant) ; deux appuis rapprochés font bien 20 s.
- Test : `docs/test-e2e-saut.mjs` (nouveau, faux lecteur YouTube). Décalage, blind auto, candidat, suivante : OK. `test-e2e-media.mjs` et `test-e2e-quiz.mjs` échouent avec et sans ce changement.

## Session 35 — 24/12/2026 (propositions dans les 3 jeux, réglages repliables)
- Joueurs : choix du jeu (Karaoké, Blind test, TCLP) ; onglet « Proposer ». L'animateur complète seul : base, listes, API YouTube (audio officiel, `js/recherche.js`), paroles .lrc.
- Réglages : ordre Écran TV, Pauses, Barème ; base et journal repliables ; base regroupée (liste, artiste, initiale), filtre et correction des durées incohérentes (🪄 et ✎, y compris chansons retirées).
- Test : `docs/test-e2e-propositions.mjs` (sans serveur PeerJS grâce à `docs/faux-peer.js` ; YouTube et paroles simulés).
- Préparé le prompt P10 (clé YouTube + proposeur sans points), à exécuter dans une autre session.
- Préparé le prompt P11 (TCLP : mots cachés selon le niveau).

## Session 36 — 24/12/2026 (fusion PR 18, P10 partie 2 : points du proposeur)
- PR #18 (micro sur Chrome) fusionnée dans `main` : conflits de FAIT.md/ECHECS.md résolus ; `test-e2e-connexion` (J) et `test-e2e-journal` adaptés (message « Autorise le micro », journal repliable).
- P10 (2) : le joueur qui a proposé la chanson en cours (`suggestedBy`) la connaît. `ownerOf(jeu)` dans remote.js, calculé depuis `data` (tient après rechargement et reconnexion).
  - Blind test : ses réponses sont refusées (« C'est ta chanson : pas de points pour toi »), il n'est pas dans `blindResults` (donc ni points, ni bonus : ils vont aux autres, même après une correction à la main), pas compté dans « 3 ont trouvé » / « tous ont fini », pas de bouton « + » pour lui ; l'animateur voit « 🙈 Chanson proposée par … ». Son téléphone affiche « C'est ta chanson » sans titre ni artiste avant la révélation.
  - TCLP : candidat ou quiz avec la moitié des points (0,5 · 1 · 2,5 · 5), boutons verts aussi ; au quiz, le bonus va au plus rapide des autres. Animateur prévenu (alerte au choix de la chanson + encadré sous « Candidat »), joueur prévenu (encadré + texte du quiz).
  - Demi-points affichés avec une virgule partout (`TCLP.fmtPts`, common.js) : télécommande, TV, téléphones. `addPts` arrondit au dixième.
  - Règles mises à jour : télécommande, page joueur, README. Test : `docs/test-e2e-proposeur.mjs` (faux-peer, sans serveur).
- P10 (1) clé YouTube : guidage de LiLoo commencé (étape 1 : projet + activation de l'API), suite dans le fil.

## Session 37 — 25/12/2026 (P11 : mots cachés selon le niveau)
- Demande de LiLoo : exécuter P11 (la clé YouTube de P10 est reportée : à lui rappeler).
- Le niveau dit combien de mots sont cachés, toujours à la fin de la ligne choisie : niveau 1 = le dernier mot, 2 = les 3 derniers, 3 = la ligne entière, Finale = la ligne choisie et la suivante. Ligne trop courte = cachée entière. Points inchangés (1, 2, 5, 10). « Sans niveaux » = ligne entière comme avant.
- `TCLP.cut` (common.js) calcule la partie cachée ; `LEVELS` (`cache`, `lignes`) et `autoPick` revus : la ligne proposée par défaut a assez de mots pour en garder de visibles (et une suivante non vide en Finale) ; l'animateur en touche une autre dans la liste.
- TV : mots visibles suivis des blancs ; remplissage et correction vert/rouge sur la seule partie cachée ; en Finale les cases passent sur la 2e ligne. L'arrêt automatique reste au début de la ligne choisie (pas d'horodatage mot à mot).
- Animateur : « paroles attendues » = visible + caché (nombre de mots), lignes surlignées, vérification sur la partie cachée. Indice plafonné à « tous les mots sauf un », interdit au niveau 1.
- Quiz : les choix sont la partie cachée, leurres pris au même endroit d'autres lignes, de même longueur ; l'aide « 1er mot » donne la 1re lettre quand un seul mot est caché.
- Candidat : son téléphone affiche « À trouver : le dernier mot / les 3 derniers mots / toute la ligne / 2 lignes entières » (nombre de mots seulement, jamais le texte).
- Reprise : `L.hideWords` / `L.hideLines` sont gardés dans la session ; une ancienne session sans ces champs = ligne entière.
- Branche fusionnée avec celle de la PR #19 (points du proposeur) : la PR #20 se fusionne après la #19. `test-e2e-proposeur.mjs` adapté (au niveau 1, la bonne réponse du quiz est le dernier mot) : OK.
- Test : `docs/test-e2e-niveaux-mots.mjs` (nouveau, 26 vérifications, OK). `-candidat`, `-quiz`, `-session8` OK ; `-reprise` échoue avec et sans ce changement (déjà noté dans ECHECS.md).

## Session 38 — 25/12/2026 (14 thèmes « Spécial artiste »)
- Demande de LiLoo : listes pour les 3 jeux sur 14 artistes, chansons absentes des listes, avec liens YouTube, rangées aussi dans d'autres catégories.
- Thèmes 27 à 40 : 15 blind test, 5 karaoké, 5 TCLP (210 titres). Contrôle automatique des titres déjà présents (seul homonyme : Sweet Dreams, Eurythmics / Beyoncé).
- Familles « Spécial artistes français » et « Spécial stars internationales » ; chaque thème est aussi dans sa famille d'époque (`make_listes.py` l'autorise désormais).
- **Liens YouTube non ajoutés** : accès réseau bloqué (youtube.com et youtubei.googleapis.com), voir ECHECS.md.

## Session 39 — 25/12/2026 (P10 partie 1 : clé YouTube)
- LiLoo guidée pas à pas : projet Google Cloud, « YouTube Data API v3 » activée, clé API restreinte à cette API et au site (`https://concertinadijon.github.io/*` : en cross-origin, le navigateur n'envoie que l'origine comme référent, d'où le `/*` sur le domaine), collée dans ⚙️ Réglages › Recherche automatique sur le téléphone de l'animateur. La clé n'est jamais passée par la conversation ni le dépôt.
- Test de LiLoo : une proposition de joueur absente des listes dans chacun des 3 jeux → tout fonctionne (audio officiel et paroles). Aucune retouche de `js/recherche.js` nécessaire.
- Journal (`js/journal.js`) : les clés Google (`AIza…`) et les paramètres `key=` des adresses sont masqués, comme les clés GitHub.

## Session 39 bis — 25/12/2026 (joueur Chrome toujours bloqué, relais de connexion ; notée « Session 34 » par erreur jusqu'au 26/12)
- Diagnostic de LiLoo (25/12 20h) : le micro n'était jamais demandé, car un joueur déjà inscrit se reconnecte seul sans toucher « Rejoindre ». Corrigé : `connect()` (player.js) passe aussi par `TCLP.iceUnmask`, et toucher le bandeau « Connexion perdue » aussi.
- Journal : une connexion lente note maintenant l'état du micro et un résumé des adresses annoncées des deux côtés (« ici 1 caché + 1 stun, en face … »), sans afficher les adresses.
- Même soir, l'animateur (Firefox, qui marchait le 24/12) échoue aussi : liaison fermée avant ouverture toutes les ~12 s. Piste : réseau de ce soir (autre lieu / Wi-Fi invité / isolement des appareils) et relais TURN de PeerJS hors service. Proposé à LiLoo : relais TURN gratuit (compte Metered) à coller dans l'appli.
- Relais de connexion (TURN), demandé par LiLoo : relais gratuit **Open Relay** (Metered) intégré par défaut, identifiants calculés dans `common.js` (HMAC-SHA1 du secret public « staticauth », valables 48 h ; `localStorage['tclp-openrelay']='0'` le coupe). Relais personnel dans ⚙️ Réglages › 🛰 Relais de connexion : lien de l'API Metered (relu à chaque ouverture) ou bloc « iceServers » ; envoyé à la TV (`{t:'turn', list}`), qui le garde et l'applique à ses prochaines liaisons. Bouton « Tester les relais ». Test : `docs/test-e2e-relais.mjs`.

## Session 40 — 25/12/2026 (liens YouTube des thèmes « Spécial artiste »)
- Demande de LiLoo : vérifier les chansons des listes sans lien YouTube et en ajouter. Contrôle automatique : les 210 titres sans lien étaient tous dans les thèmes 27 à 40 (session 38) ; les thèmes 01 à 26 ont tous un lien.
- 205 liens ajoutés, tous des Art Tracks officiels (« Provided to YouTube by … », chaîne « - Topic »), version studio (ni live, ni remix, ni reprise ; quelques « Remasterisé » et compilations du même enregistrement). Doublons d'ID vérifiés : aucun.
- Recherche : `tools/cherche_audio.py` (version du client YouTube Music mise à jour : 1.20261201) pour les 100 premiers, puis youtubei a bloqué (403 « automated queries ») → recherche web Firecrawl `"Provided to YouTube by" artiste titre` sur youtube.com, qui donne titre, artiste et album (pas la durée).
- 5 titres de blind test sans lien (introuvables ou erreurs probables de la liste) et quelques choix à écouter : `docs/VIDEOS_A_VERIFIER.md`.
- `durees.tsv` : 90 durées ajoutées ; `js/listes.js` régénéré ; en-têtes des thèmes et `docs/listes/README.md` mis à jour.

## Session 41 — 25/12/2026 (jingle et animation de lancement de session)
- 7 jingles proposés à LiLoo (5 composés par Claude avec `tools/make_jingles.py`, 2 de Freesound) ; LiLoo a choisi le **E** (« fanfare synthé ») → `sons/jingle.mp3`.
- « ▶ Démarrer la session » arme `data.sessions[jeu].jingle` ; le 1er morceau lancé ensuite (karaoké, extrait de blind test ou « Lancer la chanson » en TCLP) part avec `video.jingle = {title, sub}`.
- TV : joue le jingle, affiche une animation plein écran aux couleurs du jeu (barres lumineuses, anneaux, étincelles, nom de la session) puis démarre la vidéo 3,2 s plus tard. Pause, nouveau chargement ou lecture forcée annulent l'attente.
- Blind test : le chrono des réponses (`B.t0`) est décalé de la durée du jingle.
- Test : `docs/test-e2e-jingle.mjs` (faux lecteur YouTube).

## Session 42 — 25/12/2026 (proposition d'une chanson déjà dans la base)
- Demande de LiLoo : quand un joueur propose une chanson qui existe déjà dans la base, lui dire dans quelle thématique elle se trouve et prévenir l'animateur qu'il faudra lancer cette thématique.
- `onPlayer` (remote.js) : la chanson est cherchée dans la liste du jeu choisi (titre sans accents ni ponctuation, artiste facultatif et approché : `memeTitre`). Au lieu de « déjà dans la liste », la proposition est **rattachée à la chanson existante** (`suggestedBy`, `proposePar`, chanteur en karaoké s'il n'y en a pas) : pas de doublon, et les règles du proposeur (P10) s'appliquent.
- Joueur : « ✓ Elle est déjà dans la thématique « X » : l'animateur est prévenu, il lancera cette thématique » (ou « en cours : elle passera bientôt »). Refus clairs, avec la thématique : chanson déjà jouée, déjà proposée (par soi ou par un autre joueur).
- Animateur : message « Pensez à lancer cette thématique ! », et dans la carte 🎬 Session du jeu un rappel permanent « 🙋 Thématique(s) à lancer » (chansons et proposeurs, bouton 🎯 qui choisit la session) ; ces thématiques sont marquées 🙋 dans la liste des sessions ; rappel aussi à la fin d'une session. Le rappel disparaît quand la thématique est lancée ou la chanson jouée.
- Test : `docs/test-e2e-themes-proposees.mjs` (16 vérifications) ; `test-e2e-propositions` et `test-e2e-proposeur` passent toujours. Capture : `/mnt/project-files/tclp/captures/thematique-a-lancer.png` (fichiers du projet).

## Session 42 bis — 25/12/2026 (relais de connexion synchronisé entre appareils, PR 27)
- Relais synchronisé (demande de LiLoo, 25/12 23 h) : `relais.json` dans le dépôt privé de synchro (`{version, relais: {maj, url, list}}`), le plus récent gagne ; enregistrer un relais lance une synchro ; un appareil qui le reçoit l'envoie à sa TV. Test : `docs/test-e2e-relais-synchro.mjs`.

## Session 43 — 25/12/2026 (joueur iPhone en 5G qui ne se connecte pas)
- Diagnostic du joueur (Chrome iOS, 5G) : 4 essais × 3, toujours « WebRTC new, ici 2 local + 2 stun, en face aucune adresse ». La TV (Firefox Android, Freebox) a bien répondu (sinon le journal aurait dit « offre have-local-offer »), mais aucune adresse qu'elle a annoncée n'était utilisable depuis la 5G : ses adresses locales (`.local` sans micro sur Firefox) ne servent que sur son Wi-Fi, et elle n'avait apparemment ni adresse publique (STUN) ni relais qui marche à ce moment-là. Le joueur, lui, n'a obtenu aucun relais (Open Relay et TURN PeerJS morts, et le relais Metered n'est que chez LiLoo et sur la TV). Les joueurs du Wi-Fi passaient, eux, en direct.
- Liste des serveurs courte (`compactIce`, common.js) : entrées aux mêmes identifiants regroupées (Metered : 5 entrées → 2, STUN compris), TURN sans identifiants écartés ; quand un relais personnel est réglé, Open Relay et le TURN PeerJS sont retirés (morts le 25/12 et Firefox ralentit au-delà de 2 serveurs, « pose problème » à 5). `Tester les relais` teste toujours Open Relay (`TCLP.openRelay`).
- La TV teste son relais personnel au démarrage et à chaque relais reçu : journal « Relais de la TV : OK / injoignable / aucun relais personnel… » et message `{t:'tvRelay', own, n}` à l'animateur, affiché sous ⚙️ Réglages › Relais (« 📺 TV : … »).
- Journal plus juste : les adresses envoyées une à une par l'autre appareil sont comptées (`addIceCandidate` espionné, refusées comprises), car Safari/iOS ne les remet pas dans `remoteDescription` ; « pas de réponse de l'autre appareil » quand la TV n'a pas répondu. `TCLP.journal.farInfo(conn)`.
- PeerJS signale une adresse illisible par une erreur `webrtc` du Peer : la liaison n'est plus détruite pour ça (avant, un seul nom `.local` illisible relançait tout).
- Joueur : si la TV a répondu sans aucune adresse joignable de l'extérieur, le message conseille « connecte-toi au Wi-Fi de la maison (si tu es en 4G/5G) ».
- Test : `docs/test-e2e-iphone-5g.mjs` (11 vérifications) ; `test-e2e-relais`, `-connexion`, `-chrome-micro`, `-relais-synchro`, `-journal` passent toujours.

## Session 41 bis — 26/12/2026 (jingle introuvable chez LiLoo)
- LiLoo n'arrivait pas à entendre le jingle. Causes probables : la page de la TV restée ouverte avec l'ancien code (le jingle est géré par la TV), une session lancée avant la mise à jour (pas de drapeau `jingle`), ou le mp3 pas encore chargé au 1er lancement.
- `TCLP.VERSION` (common.js) : la TV l'envoie dans son statut ; l'animateur affiche « rechargez la page de la TV » si elle diffère (et le note au journal).
- Bouton « 🎺 Jingle » dans la barre des effets : son + animation à la demande, sans retarder la chanson.
- TV : le jingle attend la fin du chargement des sons ; si `jingle.mp3` manque, fanfare synthétisée de secours (noté au journal).
- « ▶ Démarrer la session » affiche « 🎺 Le jingle sera joué au lancement du premier morceau ».

## Session 44 — 26/12/2026 (journal du 25/12 soir : relais, joueur en boucle, « Copier »)
- Lecture du journal 20h–00h24 : le relais Metered marche (« Test des relais : personnel OK », chemins « relais TURN udp »).
- Joueur « Mig test » ouvert deux fois (deux onglets ou deux téléphones) : les deux s'éjectaient toutes les 1 à 3 s (« Joueur reconnecté » en boucle).
  Correctif : chaque onglet joueur a un identifiant (`tab` dans `join`) ; la TV envoie `{t:'replaced'}` à l'ancienne liaison si elle vient d'un autre onglet,
  qui s'arrête et affiche « Ta partie est ouverte ailleurs… Touche ici pour la reprendre ici ». Une reconnexion du même onglet n'est pas concernée.
- TV : plus de ligne « liaison pas ouverte après 10 s (WebRTC pas encore commencé) » pour une demande déjà fermée.
- Animateur, Journal › « Copier » : ne copie plus que les 150 dernières entrées du filtre choisi (le long texte collé était coupé à la fin, d'où les dernières lignes manquantes). Tout le journal : « Exporter ».
- Test : `docs/test-e2e-deux-onglets.mjs` (échoue sur l'ancien code : 4 → 19 reconnexions en 15 s).

## Session 45 — 26/12/2026 (relecture des documents de reprise après les PR 21 à 30)
- Doublons de numéros : la 2e « Session 34 » (25/12, joueur Chrome + relais, PR 23) devient **Session 39 bis** dans FAIT, A_VERIFIER et ECHECS ; le relais synchronisé (PR 27), noté dans la session 42, a sa section **Session 42 bis**.
- README : liens des thèmes « Spécial artiste » (205/210, plus « à ajouter »), 🎺 Jingle et « Démarrer la session », alerte « rechargez la page de la TV », 🛰 Relais de connexion, thématique d'une chanson proposée déjà dans la base, joueur ouvert deux fois, limite 4G/5G.
- DESCRIPTIF : ligne « Relais WebRTC » périmée remplacée ; `join.tab` / `{t:'replaced'}`, `status.version`, `tvRelay`, `turn`, `sfx` ajoutés au protocole.
- A_VERIFIER : relais Metered et « Tester les relais » cochés (journal du 25/12 soir), test du journal coché. A_FAIRE / A_FAIRE_LILOO : clé YouTube, P10, TURN et numéro de version marqués faits ; relais et rechargement de la TV ajoutés. PROMPTS : nouveau **P12** (réparer les tests e2e). CLAUDE.md : règle de numérotation des sessions entre fils parallèles, README à tenir à jour.


## Session 46 — 26/12/2026 (contrôles et corrections de la base depuis les Réglages)
- Demande de LiLoo : voir la base, contrôler l'existence des liens et la cohérence des durées vidéo / paroles, et tout corriger depuis les Réglages.
- Branche `reglages-controle-base`, **pas encore fusionnée dans `main`** (donc pas en ligne).
- Carte « 📚 Base de chansons » : « 🔗 Vérifier les liens » (lecteur caché, toute la base, note la durée des vidéos), « ⏱ Vérifier les durées » (étendu aux chansons retirées), vue « Tous les jeux », filtres de problèmes, état du lien sur chaque chanson.
- Corrections : 🪄 remplace les liens absents ou bloqués (listes fournies puis audio officiel avec la clé, gardé seulement s'il se lit) et ajoute / remplace les paroles ; « ✓ Garder » (`s.dureeOk`) ; champ « Décalage paroles » dans ✎. `propager` recopie séparément lien et paroles/décalage.
- Correctif : un lien changé efface l'ancienne durée mesurée (`ytDuree`).
- Test : `docs/test-e2e-controle-base.mjs`.

## Session 47 — 26/12/2026 (une chanson corrigée sort des problèmes)
- Demande de LiLoo : une fois corrigée, la chanson doit disparaître de la liste des problèmes.
- ✎ « Enregistrer » vaut vérification (`aRegler` effacé) ; un décalage réglé (✎ ou pendant la chanson) valide l’écart de durée ; « ✓ C’est bon » aussi pour les nouveaux liens. Vaut pour les copies réglées pareil.
- « à re-régler » renommé « 👂 nouveau lien : à vérifier » dans la base.
- Branche `corrections-sortent-des-problemes`, à fusionner dans `main`.

## Session 48 — 26/12/2026 (l’écart de durée validé ne revient plus)
- LiLoo : une chanson corrigée restait dans les durées incohérentes.
- « Enregistrer » dans ✎ vaut validation de l’écart (`dureeOk` = « vu:lien|durée des paroles ») ; la base affiche « ⏱ écart accepté ».
- `dureeOk` et `ytDuree` sont synchronisés (ils étaient perdus) ; une vérification faite ailleurs efface bien `aRegler`.
- Des paroles corrigées remplacent aussi les paroles absentes ou incohérentes des copies sur la même vidéo.
- Branche `ecart-valide-reste`, à fusionner dans `main`.

## Session 49 — 26/12/2026 (une chanson supprimée ne revient plus avec une liste)
- LiLoo : une chanson supprimée de la base revenait en chargeant une liste qui la contient.
- `data.bannies` (titre + artiste, `on`, `maj`), synchronisé dans `listes.json` : thèmes et listes collées écartent ces chansons ; suppression appliquée aux autres appareils.
- Réglages › « 🗑 Chansons supprimées » : « ♻ Autoriser à nouveau ». Un ajout par ✎ ou une proposition de joueur l’autorise aussi.
- Test `docs/test-e2e-suppression.mjs`. Branche `suppression-definitive-listes` (contient aussi `ecart-valide-reste`).

## Session 50 — 27/12/2026 (une fiche unique par chanson, vérification une par une)
- LiLoo : système de corrections peu clair, beaucoup de chansons à vérifier, parfois en double ; les mutualiser.
- Fiche unique (titre + artiste) : `harmoniser` / `aligner` (remote.js) alignent les copies sur la version vérifiée (nouveau champ synchronisé `verif`), au démarrage, après un chargement de liste, une synchro, 🪄 et chaque validation. Deux versions non vérifiées différentes : rien n'est écrasé, « ⚖ Choisir ».
- Base : une ligne par chanson, compteurs par chanson, bouton « 👀 Vérifier une par une ».
- Publié sur `main`. Test : `docs/test-e2e-fiche-unique.mjs`.

## Session 51 — 27/12/2026 (écouter directement le début d'un extrait)
- Demande de LiLoo : vérifier plus vite le début des extraits du blind test.
- Base et « une par une » : boutons « ▶ Extrait m:ss » et « ▶ Refrain m:ss » (lien YouTube avec `?t=`).

## Session 52 — 27/12/2026 (fusion des doublons et restauration des listes)
- LiLoo : 511 chansons sur 575 « hors liste » ; « Vider la liste » sert à y voir clair, pas à sortir des chansons du jeu.
- Bouton « ♻ Fusionner les doublons et restaurer les listes » (`fusionnerDoublons`, `restaurerListes` dans remote.js) : export automatique, une copie par chanson et par jeu, chansons retirées remises dans leur jeu.

## Session 53 — 27/12/2026 (mémoire pleine à la restauration)
- LiLoo : « ♻ Restaurer les listes » ne faisait qu'exporter. Cause : quota `localStorage` dépassé (3,1 M caractères avant restauration, sans message).
- Au-delà de 1,5 M caractères, `tclp-data-v1` n'écrit chaque texte de paroles qu'une fois (`textes` + renvois « \u0001n ») ; l'export reste inchangé. Mémoire pleine désormais signalée par une alerte.
- Vérifié sur l'export réel de LiLoo : 575 chansons, 0 hors liste, 1,9 M caractères.

## Session 54 — 27/12/2026 (P9 : listes écoutées et validées)
- LiLoo a écouté tous les choix de `docs/VIDEOS_A_VERIFIER.md` et les a validés : 43 cases cochées, aucun lien changé (donc rien dans `anciens-liens.tsv` ni `durees.tsv`, `make_listes.py` inutile).
- À la demande de LiLoo, les 5 titres de blind test sans lien sont retirés des listes (Être et avoir, Ça se fait, Juste un peu d'amour, Laissez-nous respirer, Finesse ; thèmes 32 à 36), puis `make_listes.py` relancé.

## Session 55 — 27/12/2026 (P12 : tests e2e réparés, lanceur commun)
- Tous les tests e2e lancés un par un : 36 réussis, 4 en échec (`-connexion`, `-liens`, `-reprise`, `-synchro`), tous à cause des tests, pas de l'appli. Réparés, 40/40 réussis (hors `-chrome-micro`, vrai micro).
- Nouveau lanceur `docs/test-tout.mjs` (filtres par nom, serveurs démarrés seuls, photo factice pour `-joueurs`).
- Les tests `-joueurs`, `-media`, `-quiz` et `test-e2e` cités comme cassés passaient déjà.

## Session 56 — 27/12/2026 (prompts P13 à P18)
- Ajout dans `docs/PROMPTS.md` des prompts P13 (mode soirée), P14 (minuteur TCLP), P15 (IndexedDB), P16 (découpage de remote.js), P17 (buzzer), P18 (vote karaoké). Aucun code modifié.

## Session 57 — 27/12/2026 (P13 : mode soirée de la télécommande)
- Bouton « 🎉 Soirée » en haut de la télécommande : masque Préparer, la base, le journal et les réglages avancés ; garde jeux, scores, « Sur la TV », effets, connexion/QR/relais (état et test), décalage et correction des points, alertes. Gardé au rechargement (`tclp-soiree`), sortie avec confirmation, aucune donnée touchée.
- En-tête : sur téléphone, « Réglages » devient ⚙️ seul pour laisser la place.
- Test : `docs/test-e2e-soiree.mjs`. Captures : dossier du projet `tclp/captures/soiree/`.

## Session 58 — 27/12/2026 (P14 : minuteur du candidat TCLP)
- Minuteur visible sur la TV (en haut à droite) et sur le téléphone du candidat quand la chanson s'arrête sur la ligne cachée ; boutons Pause/Relancer et +15 s chez l'animateur ; réglage dans ⚙️ Réglages (30 s, 0 = aucun).
- À zéro : son « temps » (bips synthétisés) et « Temps écoulé ! », rien révélé ni retiré. Arrêt sur Vérifier, Suite, autre ligne, autre chanson. Reprise juste après rechargement de l'animateur.
- `TCLP.VERSION` = 2026-12-27a. Test : `docs/test-e2e-minuteur.mjs` (et 7 tests TCLP relancés, tous réussis).

## Session 59 — 28/12/2026 (P17 : buzzer du blind test, avatar du candidat TCLP)
- Mode buzzer facultatif du blind test (désactivé par défaut) : bouton 🔔 sur la page joueur habituelle, premier buzz = pause + son « buzzer » (synthétisé, js/sons.js) + grand avatar sur la TV ; ✓ Juste (points du barème : titre + artiste + bonus du 1er, avatar vert) / ✗ Faux (avatar rouge, reprise, joueur bloqué jusqu'à la chanson suivante) chez l'animateur ; ordre décidé par l'animateur à la réception ; proposeur exclu ; état gardé au rechargement de l'animateur et des joueurs.
- Demande de LiLoo (28/12/2026) : l'avatar du candidat TCLP s'affiche sur la TV, entouré de vert (bonne réponse) ou de rouge (mauvaise). Au blind test sans buzzer, les bulles vertes/rouges de chaque joueur qui répond existaient déjà ; un faux au buzzer y ajoute une bulle rouge.
- `TCLP.VERSION` = 2026-12-28a. Test : `docs/test-e2e-buzzer.mjs` (nouveau, OK) ; `-blind-auto`, `-proposeur`, `-candidat`, `-minuteur`, `-soiree`, `-joueurs`, `-sons`, `-session8`, `-niveaux-mots`, `-reprise`, `-decalage`, `test-e2e` OK ; `-quiz` échoue avec et sans ce changement (aussi sur main).

## Session 60 — 28/12/2026 (annonce du jeu et du thème sur la TV, animateur joueur au blind test)
- « ▶ Démarrer la session » : la TV joue le jingle E tout de suite et affiche une annonce plein écran aux couleurs du jeu (jeu, puis « Thème » et son nom sur le grand accord, puis le nombre de chansons). Le 1er morceau n'a plus de jingle (sauf session démarrée avant la mise à jour). Le bouton 🎺 rejoue l'annonce de la session en cours.
- `TCLP.VERSION` changée. Test `docs/test-e2e-jingle.mjs` réécrit (12/12) ; `-pauses`, `-session9`, `-themes-proposees`, `-soiree`, `-blind-auto` relancés, réussis. Capture : dossier du projet `tclp/captures/annonce/`.
- Étude (sans code) : choix et lancement des thèmes depuis la TV avec les flèches de la télécommande Freebox → faisable, voir prompt P19 dans PROMPTS.md.
- **Animateur joueur au blind test** (demande de LiLoo, 28/12) : case « 🙋 Je joue aussi » ; titres et réponses cachés sur la télécommande jusqu'à la révélation, réponse de l'animateur comptée comme celle d'un joueur, extrait suivant enchaîné tout seul (10 s par défaut). Test `docs/test-e2e-animateur-joueur.mjs` (16/16) ; `-blind-auto`, `-buzzer`, `-soiree`, `-jingle`, `-propositions` relancés, réussis. Capture : dossier du projet `tclp/captures/animateur-joueur/`.

## Session 61 — 28/12/2026 (choix du thème en tuiles sur la télécommande)
- Demande de LiLoo (« tous les points ») : tuiles de thèmes par familles repliables, recherche, filtre « pas encore joués », 🎲 au hasard, ⭐ programme de la soirée (ordre, thème suivant choisi en fin de session), avancement et date, aperçu des artistes (jamais en « Je joue aussi »). Thème choisi et ▶ Démarrer en haut de la carte.
- `TCLP.VERSION` = 2026-12-28c (theme.css). Test `docs/test-e2e-themes-tuiles.mjs` ; `-pauses`, `-session9`, `-themes-proposees`, `-jingle`, `-soiree`, `-animateur-joueur` relancés, réussis. Capture : dossier du projet `tclp/captures/themes/`.
- L'aperçu devait être réservé au mode Préparer, mais la carte des sessions n'existe qu'en mode Animer : il y est donc, sauf en blind test « Je joue aussi ».
- Vérification des fichiers de reprise après les PR #39 à #41 (demande de LiLoo) : FAIT, A_VERIFIER et ECHECS ont les sessions 59 à 61 ; PROMPTS (P17 coché, P19 ajouté) ; A_FAIRE et A_FAIRE_LILOO remis à jour (éléments faits cochés, prochaines évolutions, programme ⭐ et « Je joue aussi » avant la soirée).

## Session 62 — 28/12/2026 (P19 : choisir et lancer les thèmes depuis la TV)
- Bouton « 📺 Choisir sur la TV » dans la carte 🎬 : la TV affiche les thèmes en grandes tuiles aux couleurs du jeu (familles, ⭐ programme en tête, 🎲 au hasard, état et avancement). Flèches pour se déplacer (tuile la plus proche dans la direction), OK pour lancer (la télécommande démarre la session : annonce + jingle), Retour pour annuler ; clic et toucher sur le téléphone possibles.
- `TCLP.VERSION` = 2026-12-28d. Test `docs/test-e2e-themes-tv.mjs` ; `-themes-tuiles`, `-jingle`, `-session9`, `-pauses`, `-soiree`, `-animateur-joueur`, `-buzzer` relancés : 8/8. Capture : dossier du projet `tclp/captures/themes/tuiles-tv.png`.
- PR #43 fusionnée le 28/12. LiLoo confirme que le navigateur de la Freebox fonctionne avec les flèches (A_VERIFIER mis à jour).

## Session 63 — 28/12/2026 (10 thèmes mélangés par décennie et par style)
- Demande de LiLoo : nouvelles listes à partir des chansons déjà dans les listes (ex. chansons d'un artiste reprises dans un thème décennie ou style).
- Thèmes 41 à 50 (30 blind test, 5 karaoké, 5 TCLP), mêmes liens : années 70, 80 (vol. 2), 90 (vol. 2), 2000 (vol. 2), international 2000 et 2010-2019 (vol. 2), rock français, prénoms, tour du monde, grandes voix féminines. Familles « Mélanges par décennie » et « Mélanges par style et par idée ».
- Une chanson déjà dans la base rejoint aussi le nouveau thème sans être copiée (champ `aussi`) ; avant, elle était ignorée et le thème restait incomplet.
- Vérifié dans le navigateur : chargement de Goldman puis Années 80 vol. 2 (30 titres, 7 reprises). Tests e2e non relancés (serveur `peer` absent du bac à sable).

## Session 64 — 28/12/2026 (on ne revérifie plus ce qui est vérifié)
- Demande de LiLoo : la vérification des liens et des durées ne doit concerner que les titres nouveaux ou jamais vérifiés.
- « 🔗 Vérifier les liens » et « 🔍 Tester les vidéos » sautent les liens déjà testés avec succès ou validés (`lienOk`, synchronisé) ; les liens bloqués sont retestés. Nouveau bouton « ↻ Retester tous les liens ».
- Un titre validé ne revient plus dans les durées incohérentes ; « ✓ C'est bon » valide toutes ses copies d'un coup. Changer le lien ou les paroles efface la validation. « ⏱ Vérifier les durées » ne recherche qu'une fois par titre (`dureeVue`).
- « Sans paroles » reste signalé (ce n'est pas une vérification).

## Session 65 — 28/12/2026 (8 thèmes « Idées de soirée »)
- Demande de LiLoo : encore de nouvelles thématiques avec les chansons existantes. Thèmes 51 à 58 (30 blind test, 5 karaoké, 5 TCLP, mêmes liens) : soleil et vacances, chansons d'amour, grandes voix masculines, groupes mythiques, musique et danse, titres en un seul mot, à chanter à tue-tête, soleil pluie et clair de lune. Famille « Idées de soirée ». Aucun code de l'appli modifié (`js/listes.js` régénéré).

## Session 66 — 28/12/2026 (« Charger une liste » plus lisible)
- Demande de LiLoo (capture d'écran) : la liste déroulante des thèmes était illisible sur téléphone (chaque thème en double).
- Remplacée par des familles repliables avec grandes lignes, bouton « Sélection courte / Tous les titres » (Karaoké et TCLP), recherche, thème choisi et « Ajouter » toujours visibles en bas ; la zone de texte (voir / coller) est repliée.
- `TCLP.VERSION` = 2026-12-28e. Test `docs/test-e2e-charger-liste.mjs` ; 12/12 tests liés aux listes et thèmes réussis (Chrome de test).

## Session 67 — 29/12/2026 (tuiles de thèmes affichées seules sur la TV)
- Demande de LiLoo : les tuiles s'affichent d'elles-mêmes sur la TV quand aucune session n'est en cours pour le jeu de l'onglet ouvert sur le téléphone animateur (à la connexion, au changement d'onglet, par « Accueil TV »). Retour sur la TV rend l'écran d'accueil. QR des joueurs et code de la salle visibles sur l'écran des tuiles. Le téléphone reste nécessaire (les chansons y sont).
- `TCLP.VERSION` = 2026-12-29a. Test `docs/test-e2e-themes-tv.mjs` complété.

## Session 68 — 29/12/2026 (télécommande et joueur dans deux onglets)
- Demande de LiLoo : l'animateur ouvre un onglet télécommande et un onglet joueur ; la télécommande continue en arrière-plan.
- Bouton 🎮 Jouer (`#btn-joueur`) ; `js/fond.js` double les minuteries de la télécommande par un Web Worker ; journal du joueur séparé (`tclp-journal-joueur`) ; « Je joue aussi » : réponse possible dans l'onglet joueur (`settings.hostTab`) ; bilan provisoire sans question si l'onglet est caché.
- Test `docs/test-e2e-onglet-joueur.mjs` (10 vérifications réussies).

## Session 69 — 29/12/2026 (journal des problèmes envoyé sur GitHub)
- Demande de LiLoo : centraliser les journaux sur GitHub, avec un bouton d'envoi sur chaque interface.
- Destination : dépôt **privé** `tclp-paroles`, dossier `journaux/` (un fichier par jour et par téléphone animateur), car ce dépôt-ci est public et le journal contient des pseudos.
- Bouton 🐞 : animateur (en-tête + Réglages › Journal), joueur (écran d'inscription + en-tête), TV (coin haut gauche). La TV et les joueurs passent par l'animateur, seul à avoir la clé ; sans liaison, la demande attend la prochaine connexion.
- Envoi automatique (`js/rapport.js`) : seulement après un nouveau problème, au plus toutes les 10 min.
- `TCLP.VERSION` = 2026-12-29b. Test `docs/test-e2e-rapport.mjs` (PeerJS et GitHub simulés).

## Session 70 — 29/12/2026 (retours du test du 29/12 rangés en prompts)
- LiLoo a testé sur sa TV avec plusieurs téléphones et envoyé ses observations en vrac : rangées en 8 prompts indépendants P20 à P27 dans `docs/PROMPTS.md` (pistes tirées du code, sans reproduction). Aucun changement de code.
- Bouton « 🙈 Cacher » du blind test expliqué à LiLoo : il remasque la réponse après « Révéler » ; renommage prévu en P21.

## Session 71 — 29/12/2026 (P20 : le candidat TCLP répond depuis son téléphone)
- Panne du 29/12 (le candidat ne pouvait répondre ni en dictée ni par écrit). Journaux du dépôt privé `tclp-paroles` **non lus** : ce fil n'y avait pas accès. Panne non reproduite telle quelle avec le serveur PeerJS local (l'ancien chemin marchait dans Chrome de test) ; causes probables corrigées : bouton 🎤 sans `touch-action:none` (sur Android, l'appui long est pris pour un geste : `pointercancel` coupe la dictée aussitôt), saisie écrite cachée dans un volet replié, erreurs du micro muettes (seul « refusé » était signalé), et chez l'animateur une proposition retouchée bloquait les mots suivants du candidat.
- Nouvelle zone candidat (player.html) : la dictée (bouton maintenu, `continuous = false` relancé tant que le doigt est posé, pour éviter les répétitions de Chrome Android) **remplit un champ** que le candidat corrige à la main (ou il écrit directement), puis « 📤 Envoyer à l'animateur » ; il peut corriger et renvoyer tant que l'animateur n'a pas vérifié. Accusé de réception « ✔ Reçue par l'animateur » (ou raison du refus) ; alerte si pas de réponse en 6 s.
- Messages clairs : navigateur sans dictée (iPhone, Firefox, page non https), micro refusé, Siri/Dictée coupés sur iPhone, pas de micro, pas d'Internet, rien entendu. Les erreurs de dictée vont dans le journal du joueur.
- Animateur : la réponse envoyée remplace la « Proposition du candidat » ; « 📝 Bob a envoyé … » + alerte « touchez 📺 Afficher » (sauf Envoi direct).
- Cas de l'animateur candidat dans son onglet joueur (session 68) : testé, il fonctionne comme un joueur ordinaire.
- `TCLP.VERSION` = 2026-12-29c (css). Test `docs/test-e2e-candidat-tel.mjs` (Alice sans dictée, Lili = onglet joueur de l'animateur avec micro refusé, Bob en dictée simulée corrigée à la main ; espion des messages PeerJS : jamais la solution) ; `-candidat` adapté ; `-minuteur`, `-niveaux-mots`, `-paroles`, `-onglet-joueur`, `-session8`, `-quiz`, `-joueurs` relancés : 9/9.

## Session 72 — 29/12/2026 (P21 : extrait, buzzer et « Masquer la réponse »)
- Blind test : à la fin de l'extrait la musique continue, rien n'est dévoilé. Révélation par les bonnes réponses (3 ont tout trouvé, tous ont fini), l'animateur, ou une limite réglable dans ⚙️ Réglages (60 s, 0 = jamais).
- Buzzer : 8 s pour répondre (réglable), décompte sur la TV et le téléphone ; reprise automatique à zéro ou sur « faux » ; on peut rebuzzer après 3 s, priorité à qui n'a pas encore eu la main ; titre et artiste jugés et comptés séparément ; révélation quand tout est trouvé ; l'avatar quitte la TV dès la reprise.
- Boutons de jugement en haut de l'onglet : ils étaient sous la barre fixe du téléphone, il fallait défiler.
- Animateur qui joue : par défaut il répond sur la télécommande, où aucun bouton de buzz n'existait (le code l'interdisait, car il juge). Bouton ajouté ; la réponse reste masquée jusqu'à « 👁 Voir la réponse pour juger », qui lui retire ses buzz sur ce titre. Le buzz depuis l'onglet joueur est maintenant testé aussi.
- « 🙈 Cacher » devient « 🙈 Masquer la réponse », grisé si rien n'est révélé.
- `TCLP.VERSION` = 2026-12-29d. Tests complétés : `-buzzer`, `-blind-auto`, `-saut`, `-onglet-joueur`.

## Session 73 — 29/12/2026 (P22 : listes par jeu, vidage sans coupure, artistes espacés)
- Charger ou vider une liste dans un seul onglet ne touchait déjà qu'un jeu (vérifié, tuiles de la TV comprises). Deux cas reproduits où un autre jeu changeait : **télécommande ouverte dans deux onglets** (chacun réécrivait toutes les données depuis sa copie) et **synchro entre deux appareils** (un détail recopié d'un jeu à l'autre, lien ou durée, faisait passer une vieille liste pour la plus récente). Les deux sont corrigés. Cause exacte du test du 29/12 non confirmée (journaux non lus).
- « 🗑 Vider la liste » ne met plus la TV en pause : la chanson en cours continue et « Révéler », points et décalage marchent encore, même après un rechargement du téléphone.
- Blind test : jamais deux titres de suite du même artiste (accents, casse, « feat. », duos). 33 thèmes de `docs/listes/` réordonnés par `tools/make_listes.py`, sans titre perdu ; même règle au chargement, à « Démarrer la session », à « 🔀 Mélanger » et à « Suivant ». Exception : les 14 thèmes « Spécial … » d'un seul artiste, joués seuls.
- Test `docs/test-e2e-listes-jeu.mjs` ; ses vérifications sur le vidage, les deux onglets et la synchro échouent bien sur l'ancien code. `TCLP.VERSION` inchangé (rien de nouveau sur la TV).

## Session 74 — 29/12/2026 (P23 : lecture plus réactive)
- Causes trouvées dans le code (pas mesurées sur la Freebox, YouTube étant bloqué ici) : chaque appui ⏪ / ⏩ faisait un saut, donc un rechargement YouTube ; « Suivant » chargeait toujours la vidéo depuis zéro ; au TCLP, « Lancer » rechargeait une vidéo déjà préparée. `seekTo(s, true)` était déjà utilisé, et aucun message n'était envoyé en double.
- Appuis rapprochés (moins de 0,3 s entre deux) regroupés en un seul saut : trois appuis = +30 s. Contrepartie : un appui seul part 0,3 s plus tard. La TV affiche tout de suite « ⏩ +30 s », puis « ⏳ Chargement… » si l'attente dépasse 0,7 s.
- Chanson suivante préparée dans un second lecteur caché et muet après 6 s de lecture (karaoké, blind test, TCLP). La TV y renonce toute seule jusqu'à son rechargement si la chanson en cours est gênée ou si la chanson préparée ne démarre pas. Case à cocher « ⚡ Chanson suivante préparée d'avance » dans ⚙️ Réglages.
- Journal : « Lancement : musique repartie en 1,6 s (préchargée / chargement complet / déjà chargée / fichier) », « ⏩ +30 s (3 appuis) : musique repartie en … », alerte après 20 s sans reprise, et trajet téléphone ↔ TV noté s'il dépasse 1 s.
- `TCLP.VERSION` = 2026-12-29e. Nouveau test `docs/test-e2e-reactif.mjs` (faux lecteur YouTube lent).

## Session 75 — 29/12/2026 (P24 : sons, réactions et jingle)
- Réactions des joueurs : « Cœur » devient 😘 Bisou (son et emoji), « Se moquer » devient 😜 Flop ; « N'abusez pas des Wizz ! » pendant les 10 s d'attente et si un autre son est en cours. Sons coupés par l'animateur ou extrait de blind test : anciens messages, car ce n'est pas un abus.
- Tambour : roulement qui monte, puis cymbale. Tous les sons à 3 s au plus, jingle compris ; de la fanfare (7 s) il reste la fin.
- TCLP : un « ding » par mot juste, en même temps que le vert.
- Jingle avec les scores en fin de session (à la place du son « bonne réponse ») et quand la liste est finie sans session (les scores s'affichent alors tout seuls) ; jingle avant une chanson d'un autre jeu que le dernier lancé. Gros bouton doré dans la barre « Sur la TV ».
- Choix de LiLoo : cymbale B (orchestre) et bisou G, un gros bisou long de 1 s (après essai de six autres).
- `TCLP.VERSION` = 2026-12-29i. Tests complétés : `-sons`, `-jingle`, `-candidat`.

## Session 76 — 29/12/2026 (P25 : orthographe souple et dictée en 3 langues)
- Blind test : réponses écrites et dictées plus tolérantes (lettres doublées ou inversées, « & » / « et » / « and », chiffres en lettres dans les trois langues, articles portugais, parenthèses, « Céline Dion » suffit pour un duo, « AC/DC »). Un mauvais nombre est désormais refusé (« Song 3 » pour « Song 2 » passait).
- TCLP : un mot presque juste compte juste, jamais un autre mot réel. Trois dictionnaires (780 000 formes, 760 Ko en tout, chargés par la télécommande). Apostrophe oubliée (« jai ») acceptée.
- Dictée en français, anglais ou portugais selon la chanson, boutons FR / EN / PT chez le joueur, jusqu'à 3 écoutes comparées. 313 chansons des listes en anglais, 32 en portugais ; les chansons déjà enregistrées sont reconnues sans rien refaire. Champ « Langue de la chanson » dans la fiche.
- Choix faits : règle « jamais un autre mot réel » appliquée à la lettre, donc « chanter » pour « chantez » reste faux ; les chansons en espagnol ou en coréen restent en français (trois langues demandées).
- `TCLP.VERSION` = 2026-12-29j. Nouveaux tests `docs/test-ortho.mjs` (166 vérifications) et `docs/test-e2e-langues.mjs`.

## Session 77 — 29/12/2026 (P26 : note du karaoké sur 20)
- « ⭐ Noter le chanteur » visible en haut de l'onglet Karaoké, à la place du vote à étoiles qui ne s'ouvrait que pour un chanteur reconnu : chanteur au choix parmi les joueurs, minuteur réglable (30 s), note de 0 à 20 d'un toucher, modifiable jusqu'à la fin, animateur compris.
- TV : minuteur et nombre de notes, puis moyenne au demi-point (« 14,5 / 20 ») ajoutée au score karaoké. Clore ou annuler à tout moment.
- Choix faits : la notation ne se ferme pas toute seule quand tout le monde a noté (la note reste modifiable) ; les notes de chacun restent secrètes ; noter deux fois le même passage remplace ; passer à la suite pendant la notation compte les notes reçues.
- Demande de LiLoo pendant la session : avertissement « Attention, la notation doit être honnête… » sur les téléphones, pas sur la TV.
- `TCLP.VERSION` = 2026-12-29k. Nouveau test `docs/test-e2e-note-karaoke.mjs`, qui remplace `test-e2e-session10.mjs` (vote à étoiles).

## Session 78 — 29/12/2026 (P27 : écrans agrandis, catalogue, télécommande sur tablette)
- Téléphones des joueurs : textes agrandis (consignes 13 → 16 ou 18 px, réponses du quiz 21 px, score 32 px), rien ne dépasse sur 360 px.
- Catalogue dans l'onglet Proposer : familles puis catégories en pilules, recherche, « Proposer » une chanson ou toute la catégorie ; formulaire libre avec catégorie facultative. Titres et artistes seulement, demandés à l'animateur au fur et à mesure.
- Télécommande sur tablette (SM-T510) : paysage en trois zones, portrait en grands boutons, 48 px au moins, mode soirée compris. Vaut aussi sur PC et Chromebook (≥ 1000 px). Affichage du téléphone comparé avant/après : identique.
- Chrome ancien : couleurs de secours pour les navigateurs sans `color-mix` (avant la version 111), où le bandeau devenait transparent et où le masque du blind test aurait pu laisser voir la vidéo. Essayé en entier sur Chromium 88.
- Choix faits : une catégorie entière ne marque pas ses chansons comme « proposées » (sinon son proposeur n'aurait aucun point sur tout le thème) ; une par joueur en attente ; oubliée après 12 h. Une chanson proposée avec une catégorie passe comme les autres propositions, et reste aussi rangée dans cette catégorie.
- `TCLP.VERSION` = 2026-12-29l (la TV relaie deux nouveaux messages). Nouveau test `docs/test-e2e-ecrans.mjs`.

## Session 79 — 29/12/2026 (retours de la soirée d'essai : blind test, propositions, 12 joueurs, TCLP à plusieurs, fin de soirée)
Demandes de LiLoo après un vrai essai à 4 joueurs (fil « P27 »). Version `2026-12-29m`.
- **Blind test** : la vidéo ne se voit plus au début de l'extrait. Le masque arrivait en fondu (0,8 s) ; il est maintenant immédiat, et l'image de la vidéo est coupée (`#player-wrap.cache`) jusqu'à la révélation.
- **Score total** : les notes de karaoké comptent. Les scores déjà enregistrés sont corrigés une seule fois (`p.k20`).
- **12 joueurs** : pastilles du bas de la TV en colonnes égales, une seule ligne jusqu'à 14 joueurs (7 % de la hauteur environ), deux au-delà.
- **Propositions, joueur** : au karaoké, « Qui va chanter ? » (moi, d'autres joueurs, tout le monde). **Animateur** : carte « 🙋 Propositions des joueurs » en tête de chaque liste (qui propose, qui chante, vidéo et paroles trouvées ou non), compteur sur l'onglet, bouton sous le gros bouton ; « 🔎 Trouver la vidéo » (5 choix, avec la clé YouTube), lien à coller, « 📝 Trouver les paroles ».
- **Karaoké à plusieurs** : note unique donnée à chaque chanteur ; « 👥 Plusieurs » pour cocher les chanteurs à la main.
- **TCLP** : à chaque chanson, un candidat, une équipe (une réponse, points pour chaque membre) ou chacun pour soi (chacun écrit ou dicte, réponses montrées ensemble après « Vérifier », corrigeables d'un toucher). Choix de LiLoo : le mode se décide à chaque chanson, avec dictée.
- **Fin de soirée** (onglet Scores) : remerciements, podium, meilleurs de chaque jeu, chiffres sur la TV ; tableau souvenir en image ou PDF, fabriqué sur chaque téléphone (`js/souvenir.js`).
- Test `docs/test-e2e-douze.mjs` : 12 joueurs, tout ce qui précède ; vérifié qu'il échoue bien avec l'ancien masque.

## Session 80 — 29/12/2026 (lancer et terminer une partie, avec nom et date)
Demande de LiLoo. Version `2026-12-29n`.
- Bouton **▶ Partie** en haut à gauche de la télécommande et carte « 🎉 La partie » en tête de l'onglet Scores : nom facultatif, date (celle du jour par défaut), remise à zéro des scores cochée d'avance.
- Au lancement : sessions fermées, jingle au nom de la partie, nom et date sur l'accueil et le salon de la TV, nom sur les téléphones des joueurs. Nom et date modifiables en cours de partie.
- **🏁 Terminer la partie** : écran de fin sur la TV et tableau souvenir sur les téléphones, avec nom et date ; « ↩ Reprendre la dernière partie » en cas d'erreur.
- **🗂 Parties précédentes** (onglet Scores) : les 20 dernières, avec leur souvenir en image ou PDF. Des scores jamais terminés y sont aussi gardés avant une remise à zéro.
- Test `docs/test-e2e-partie.mjs`.

## Session 81 — 29/12/2026 (équipes sur les téléphones, avatars en volets, dates JJ/MM/AAAA)
Demande de LiLoo. Version `2026-12-29o`.
- **Dates en JJ/MM/AAAA partout**, saisie comprise, quelle que soit la langue du téléphone ; 📅 ouvre le calendrier.
- **Avatars** rangés par thème dans des volets à déplier et replier (6 thèmes).
- **Équipes** : à l'arrivée, le joueur crée ou rejoint une équipe, ou reste en solo. Une ligne en haut de l'onglet Jeu permet de choisir solo ou équipe pour chaque jeu, à tout moment ; la question est rappelée à chaque nouvelle session.
- **Points en équipe** (choix de Claude, à confirmer) : une seule réponse par équipe au blind test (les trouvailles des membres s'additionnent), au TCLP et au quiz ; chaque membre gagne les points, le score de l'équipe les compte une fois. Karaoké : la note va au chanteur et s'ajoute au score de son équipe.
- **Animateur** : au TCLP, un bouton par équipe ; onglet Scores, membres sous chaque équipe. **TV** : couleur de l'équipe autour de l'avatar, classement des équipes, équipe de la soirée sur l'écran de fin et le souvenir.
- Test `docs/test-e2e-equipes.mjs`. Les autres tests choisissent l'avatar même si son volet est replié.

## Session 82 — 30/12/2026 (modes de partie, mises au TCLP, karaoké sur 100)
Demandes de LiLoo du 30/12 (règles des points validées par LiLoo, points du TCLP doublés, karaoké sur 100).
- **Équipes** : chacun répond et marque comme en solo, puis chaque membre reçoit la moyenne de l'équipe (blind test, TCLP chacun pour soi, mises, quiz). Un membre connecté qui ne répond pas compte 0 ; un membre déconnecté, ou celui qui a proposé le titre du blind test, ne compte pas. Équipe entière désignée au TCLP : une seule réponse, points du niveau pour chacun.
- **Mode de la partie** au lancement (modifiable en cours) : solo, équipes, binômes aléatoires. Binômes tirés au début de chaque session de blind test ou de TCLP, une fois de plus à la moitié des titres d'une session de blind test, ou avec « 🎲 Tirer de nouveaux binômes » (Scores › Équipes). Les duos déjà vus sont évités ; nombre impair : un trio.
- **Karaoké** : plusieurs chanteurs, une note chacun ; score = moyenne de toutes ses notes, ramenée sur 100.
- **TCLP, mises** : chacun mise sur un niveau avant la chanson, qui s'arrête une fois par niveau misé. Mode choisi d'office au lancement d'une partie, à côté de « Un candidat », « Une équipe » et « Chacun pour soi ». Départ automatique 3 s après la dernière mise.
- **Niveaux** renommés Facile, Moyen, Difficile, Maîtrise : 2, 4, 10 et 20 points.
- **Score final** arrondi au point supérieur (écran de fin, souvenir, parties précédentes) ; les décimales s'additionnent pendant la partie.
- Anciennes sauvegardes converties au chargement (karaoké additionné sur 20 → moyenne sur 100).
- Test : `docs/test-e2e-mises.mjs` ; attentes de `equipes`, `note-karaoke`, `douze`, `quiz`, `proposeur` et `niveaux-mots` adaptées aux nouvelles règles.

## Session 83 — 30/12/2026 (chacun retrouve son équipe après les binômes)
Demande de LiLoo.
- Quand on quitte les binômes aléatoires (ou à la fin de la partie), chaque joueur retrouve l'équipe et les choix solo / équipe qu'il avait avant le tirage.
- Partie finie en solo ou en binômes : l'écran de fin ne classe que les équipes qui ont marqué des points ensemble.
- Joueur arrivé après le tirage : il joue seul jusqu'au tirage suivant, même s'il avait une équipe.
- Seule la télécommande change (`VERSION` inchangée). Test complété : `docs/test-e2e-mises.mjs` ; `equipes`, `partie` et `douze` relancés, réussis.

## Session 84 — 30/12/2026 (bilan : fait et reste à faire)
Demande de LiLoo. Aucun changement du code de l'appli.
- Série complète des tests sur la session 83 : 55 sur 57 (voir ECHECS).
- `A_VERIFIER.md` : liste ⭐ de 10 essais à faire avant la soirée, lignes réglées ou sans objet cochées. `A_FAIRE.md` : partie « Avant la soirée » refaite. `A_FAIRE_LILOO.md` et `PROMPTS.md` remis à jour.

## Session 85 — 30/12/2026 (point sur la qualité du code)
Demande de LiLoo. Aucun code modifié. Rapport : https://claude.ai/artifact/7BaCdaeSDXbvfcc4vfe7Au
- Presque aucun doublon (un passage de 3 lignes) et une dizaine de lignes mortes : `incoherentes`, `logReady`, `click` (remote.js), `candPrev` (remote.js) et `answeredKey` (player.js) écrits mais jamais lus, `avatarName` (avatars.js, généré), `.gsl` (style.css).
- Téléphone simulé (processeur 6 fois plus lent), 12 joueurs, 300 chansons par jeu : `render()` 1,3 s, dont `renderBase()` 0,5 s et `renderList()` 0,26 s par jeu, même cachés ; `pstate` 38 Ko par joueur, à cause de la file du karaoké. Avec 60 chansons : 0,4 s et 9 Ko.
- Essai hors du dépôt (listes et base dessinées seulement si leur onglet est affiché, file limitée à 40) : 0,12 s et 7 Ko.
- TV : environ 9 % du processeur simulé au blind test, rien à alléger.

## Session 86 — 30/12/2026 (les 7 améliorations de la revue du code)
Demande de LiLoo : toutes, l'une après l'autre, avant la soirée. Aucun changement d'aspect ni de règle du jeu. `VERSION` = 2026-12-30b.
- **P30** : la télécommande ne dessine que l'onglet affiché. **P31** : la file du karaoké envoyée aux joueurs est limitée à 40 chansons, plus les leurs avec leur vrai rang, puis « … et N autres ».
- **P15** : `js/stock.js`. Au-delà d'environ 1,5 million de caractères, les paroles vont dans IndexedDB ; l'ancienne copie n'est retirée qu'après relecture identique. En dessous du seuil, rien ne change. Export JSON et synchro identiques.
- **P16** : `js/remote.js` remplacé par 12 fichiers dans `js/animateur/`, même code, même ordre.
- **P33** : `css/appli.css` remplace `style.css` et `theme.css` (162 déclarations ou règles sans effet retirées) ; code mort retiré ; `__pycache__` ignoré ; planche d'avatars et journal du 24/12 retirés du dépôt (copies dans la Bibliothèque du projet, `tclp/archives-depot/`).
- **P32** : `-liens`, `-saut`, `-blind-auto` et `-themes-proposees` réparés (les tests étaient en tort, pas l'appli) ; `-listes-jeu`, `-proposeur` et `-reactif` ouvrent l'onglet avant de lire la liste. Nouveaux : `-longue-liste` et `-stock`.
- Corrigé en passant : l'animateur ou un joueur pouvait se déconnecter puis se reconnecter aussitôt après l'ouverture de sa page, et perdre un ordre donné à ce moment (voir ECHECS).
- Série complète sur la version finale : 58 réussis sur 59 ; `-journal` lisait « copié » trop tôt, attente corrigée puis 6 lancements réussis sur 6.

## Session 87 — 30/12/2026 (nouvelles demandes rangées en prompts P34 à P43)
Demande de LiLoo. Aucun code modifié. Prompts P34 à P43 en tête de `docs/PROMPTS.md`. `CLAUDE.md` : version française pour les chansons de films.

## Session 88 — 30/12/2026 (thème « Chansons Disney », P40)
- Thème 59 « Chansons Disney » (`docs/listes/59-chansons-disney.md`, famille « Écran et scène ») : 38 titres de blind test, 8 karaoké, 8 TCLP, tous en version française ; 28 nouvelles chansons, 10 déjà dans la liste 08 (mêmes liens). L'« artiste » est le film.
- Chaque lien contrôlé sur sa fiche YouTube : titre, film (album), chaîne, durée, disponible en France. `durees.tsv` complété, `js/listes.js` régénéré. Aucune parole ajoutée, aucun code de l'appli modifié.
- Introuvables et choix particuliers : `docs/VIDEOS_A_VERIFIER.md`.

## Session 89 — 30/12/2026 (chansons françaises 2000, 2010, 2020, P41)
Demande de LiLoo. Aucun code de l'appli modifié (`VERSION` inchangée) : seules les listes changent.
- Thèmes **60** (années 2000 : 41 blind test, 11 karaoké, 12 TCLP), **61** (années 2010 : 36, 11, 11) et **62** (années 2020 : 31, 9, 9), dans la famille « Français : années 90 à aujourd'hui ». 108 chansons absentes de l'appli, jamais deux titres de suite du même artiste, durées ajoutées.
- Audio officiel pour chaque titre (notice « Provided to YouTube by », chaîne de l'artiste).
- Dates : année lue sur la notice de l'audio, sinon Wikipédia ou NRJ. Une seule sans source lue : Comme des enfants (Cœur de pirate, premier album, 2008 de mémoire).
- Titres de 2024 et 2025 laissés à P43 (Ceux qu'on était, Recommence-moi, Ma meilleure ennemie, Imagine, maman).
- Tests : `listes`, `listes-jeu`, `listes-complet`, `themes-tuiles` et `charger-liste` réussis (les autres non relancés, à la demande de LiLoo de réduire les tests).

## Session 90 — 30/12/2026 (listes « suite » karaoké et TCLP, 2000, 2010, 2020)
Demande de LiLoo : le blind test avait plus de chansons que les autres jeux.
- Thèmes **75**, **76** et **77** : « Chansons françaises des années 2000 / 2010 / 2020 (suite) ». Karaoké 30, 25 et 22 titres, TCLP 29, 25 et 22 : toutes les chansons du blind test absentes de la liste courte du même jeu, dans un ordre différent pour chaque jeu. Même famille, juste après le thème d'origine.
- Une liste « (suite) » a un bloc « Blind test (0 titres) » vide : `js/animateur/listes.js` la masque quand on charge une liste pour le blind test. `VERSION` inchangée (télécommande seule).
- Même forme pour les suites des thèmes P40, P42 et P43 (numéros réservés : 70 à 74 Disney, 78 à 81 années 2020 à 2023, 82 à 84 années 2024 à 2026).
- Tests : `charger-liste` (complété), `listes`, `listes-jeu`, `listes-complet`, `themes-tuiles` réussis.

## Session 91 — 30/12/2026 (liste « Chansons Disney (suite) »)
- Thème 70 (`docs/listes/70-chansons-disney-suite.md`, sans blind test, famille « Écran et scène ») : 30 karaoké et 30 TCLP, les chansons du blind test 59 absentes de ses listes courtes (demande de LiLoo). `js/listes.js` régénéré.

## Session 92 — 30/12/2026 (P34 : « +10 s » en haut du blind test, nom proposé)
Demande de LiLoo (reprise d'une session coupée, dont rien n'avait été envoyé). `VERSION` = 2026-12-30c.
- **Télécommande, Blind test** : tout le bloc de l'extrait (réponse, ▶ Extrait, ↺ Réécouter, +10 s, Révéler, Suivant, Masquer, points à la main) est en haut de l'onglet, visible sans défiler. Quand un joueur buzze, la carte de jugement passe devant, puis le bloc reprend sa place.
- **Joueurs** : le nom proposé à la première connexion est « Jean Bonnot » (il n'apparaissait que dans `player.html`).
- Nouveau test `docs/test-e2e-blind-boutons.mjs` : téléphone 360×640 et 390×844, tablette 800×1280 et 1280×800, avec et sans buzzer, animateur joueur, mode soirée.
- Consigne de LiLoo : tests réduits à ce qui change (`CLAUDE.md`). Lancés sur la version finale : `blind-boutons`, `buzzer`, `blind-auto`, `animateur-joueur`, `onglet-joueur`, `ecrans` et `soiree`, tous réussis.

## Session 93 — 30/12/2026 (années 2020 à 2023, P42)
Demande de LiLoo. Aucun code de l'appli modifié (`VERSION` inchangée) : seules les listes changent.
- Thèmes **63** à **66** : « Année 2020 » à « Année 2023 » (21, 21, 21 et 22 titres de blind test ; 5 ou 6 karaoké et TCLP chacun), et leurs suites **78** à **81** (« Année 2020 (suite) »… : 15 à 17 karaoké et TCLP, sans blind test). Nouvelle famille « Année par année » (`tools/make_listes.py`), à compléter par P43 (67 à 69, suites 82 à 84).
- Une seule chanson déjà dans l'appli : Bad Habits (2021). Les autres sont nouvelles.
- **32 titres sans lien**, sur demande de LiLoo (recherche des liens dans l'appli) ; liste dans `docs/VIDEOS_A_VERIFIER.md`. Les listes courtes karaoké et TCLP n'ont que des titres avec lien.
- Liens fournis : audio officiel (chaîne « - Topic » ou Art Track). Durées ajoutées quand elles ont été lues.
- Années : lues sur la notice de l'audio, Wikipédia ou Deezer pour une partie ; les autres sont de mémoire (liste dans `docs/VIDEOS_A_VERIFIER.md`).
- Tests : `listes`, `listes-jeu`, `listes-complet`, `themes-tuiles`, `charger-liste` réussis (tests réduits, demande de LiLoo).

## Session 94 — 30/12/2026 (années 2024 à 2026, P43)
Demande de LiLoo. Aucun code de l'appli modifié (`VERSION` inchangée) : seules les listes changent.
- Thèmes **67** « Année 2024 » (24 blind test, 8 karaoké, 9 TCLP), **68** « Année 2025 » (30, 6, 7) et **69** « Année 2026 » (24, 6, 7), ajoutés à la famille « Année par année ».
- Suites **82** à **84** (sans blind test) : 14, 23 et 18 karaoké ; 9, 19 et 15 TCLP.
- 2024 : tous les liens. 2025 : 12 titres sans lien. 2026 : 10 titres sans lien (LiLoo les cherche dans l'appli). Avec un lien vérifié, 2025 a donc 18 titres et 2026 en a 14. Les listes courtes karaoké et TCLP n'ont que des titres avec lien.
- Succès et dates cherchés sur le web (classements, notices YouTube, articles) ; dates déduites : voir `docs/VIDEOS_A_VERIFIER.md`.
- Tests : `listes`, `listes-jeu`, `listes-complet`, `themes-tuiles`, `charger-liste` réussis (tests réduits, demande de LiLoo).

## Session 95 — 30/12/2026 (P35 à P39 : réactions, « Préparez-vous », chanter la suite, propositions)
Une seule branche et une seule fusion pour les cinq prompts (choix de LiLoo).
- P35 : huit nouvelles réactions (enregistrements libres, sources dans `sons/SOURCES.md`), grille de 12 boutons ; « Caliméro » et « Mais what ? » en voix de synthèse provisoires. ⚙️ Réglages › « 🎙 Mes sons » : LiLoo peut enregistrer sa voix à la place.
- Retours de LiLoo (30/12, 21 h 53) : prout B, peut-être C, « What » et colère fournis par LiLoo ; klaxon D (« bip biiip »), woohoo D et paillettes E (chimes) choisis par LiLoo ; « 📁 Fichier » dans « Mes sons ». `VERSION` 2026-12-30i.
- P36 : 🔇 Verrou de 5 minutes sur les réactions d'un joueur ; réaction envoyée à un seul joueur.
- P37 : « Préparez-vous ! » à chaque session, solo ou équipe en plein écran, dernier choix encadré. Remplace la ligne « Nouvelle session : tu joues comment ? ».
- P38 : « 🎤 Chanter la suite » et « 🎵 Depuis le refrain » après la révélation, avec réglage du décalage.
- P39 : propositions ouvertes à qui a fini de jouer, onglet ouvert tout seul, réponses qui ne dévoilent rien.
- Recharger la TV, la télécommande et les téléphones.
- Tests : nouveaux `reactions` et `chanter` ; `equipes`, `propositions`, `jingle`, `ecrans`, `themes-proposees` mis à jour ; tests des écrans touchés réussis (série complète non lancée, tests réduits).

## Session 96 — 30/12/2026 (génériques de dessins animés, famille « Films, TV, scène »)
- Demande de LiLoo : quatre thèmes « Génériques de dessins animés » en version française, sans chercher les liens YouTube. 71 (années 80 : 47 blind test, 8 karaoké, 8 TCLP), 72 (années 90 : 27, 6, 6), 73 (années 2000 : 33, 7, 7), 74 (années 2020 : 10, 10, 10).
- Suites karaoké et TCLP avec les autres titres du blind test : 85 (années 80 : 39 et 39), 86 (années 90 : 21 et 21), 87 (années 2000 : 26 et 26). Pas de suite pour 2020 : tout est dans le thème 74.
- 5 titres reprennent les liens du thème 08 ; les 112 autres n'ont pas de lien.
- Famille « Écran et scène » renommée « Films, TV, scène » (`tools/make_listes.py`), avec les sept nouveaux thèmes.
- Tests lancés : listes, listes-complet, charger-liste, themes-tuiles (4/4).

## Session 97 — 31/12/2026 (rap et R'n'B français, années 2010 et 2020)
- Demande de LiLoo : de nouvelles chansons rap et R'n'B français des années 2010 et 2020 dans la famille « Hits récents, rap et R&B ». Quatre thèmes, 101 titres absents des autres listes : 88 (rap 2010, 31), 89 (rap 2020, 22), 90 (R'n'B 2010, 28), 91 (R'n'B 2020, 20). Mêmes chansons au blind test, au karaoké et au TCLP : pas de « suite » à charger.
- Aucun lien YouTube (LiLoo les cherche dans l'appli).
- Vote pour la prochaine chanson de karaoké (P18) commencé puis annulé par LiLoo le 30/12 : aucun code gardé.
- Test `listes-jeu` corrigé : il échouait depuis la session 96, car il prenait « Générique » (interprète non confirmé) pour un artiste.
- Tests lancés : listes, listes-complet, listes-jeu, charger-liste, themes-tuiles (5/5).

## Session 98 — 31/12/2026 (83 avatars créés avec Canva)
Demande de LiLoo : les avatars dessinés étaient trop abstraits. `VERSION` = 2026-12-31a.
- 65 avatars refaits avec Canva, en caricature dessinée (LiLoo a comparé avec un style 3D), planche validée par LiLoo. Mêmes identifiants : les joueurs déjà enregistrés gardent leur personnage.
- Nouvelle catégorie « Contes et K-pop » : 9 personnages de contes et 9 personnages K-pop inventés, en 3D. Dessins originaux, rien de Disney ni de « KPop Demon Hunters » (protégés, site public).
- Images `avatars/*.webp` (320×320, 1,5 Mo en tout). `tools/make_avatars.py` ne dessine plus : il contient la liste et génère `js/avatars.js`. Consignes Canva et découpe : `tools/avatars_canva/`. Voir docs/AVATARS.md.
- Les anciens `avatars/*.svg` et `tools/avatar_parts.py` sont restés dans le dépôt, sans être utilisés.
- Test : `equipes` réussi (choix de l'avatar, TV, scores).

## Session 99 — 31/12/2026 (🪄 ne touche plus aux chansons corrigées)
- Demande de LiLoo : « 🪄 Corriger automatiquement » remettait à zéro des paroles et des décalages déjà réglés. Il complète maintenant seulement ce qui manque (liens absents ou bloqués, paroles absentes).
- Le remplacement des paroles de mauvaise durée passe dans un bouton à part, « ⏱ Remplacer les paroles de mauvaise durée », qui ignore les chansons protégées (`protegee` : titre validé, décalage réglé, écart accepté, paroles saisies à la main).
- Vidéo bloquée : seul le lien change ; paroles et décalage gardés, chanson marquée « à vérifier ». Nouveau champ synchronisé `texteOk`.
- Télécommande seulement : `VERSION` (TV) inchangée. Tests : nouveau `auto-protege` ; `controle-base`, `fiche-unique`, `liens`, `propositions`, `synchro`, `relais-synchro` réussis (7/7, tests réduits).

## Session 100 — 01/01/2027 (retours de la soirée : propositions, buzzer, points, réactions, TCLP)
Douze demandes de LiLoo, une seule pull request.
- **Listes** : « 🗑 Vider la liste » garde les propositions des joueurs non jouées (`aGarder`, `garderProposition`) ; 🗑 sur le titre d'un thème (mode Préparer, annulable) ; carte « Mes propositions » sur le téléphone, chaque joueur retire les siennes ; l'animateur les retire une par une comme avant.
- **Buzzer** : file d'attente dans l'ordre des buzz (TV, télécommande, téléphones). Mauvaise réponse : la main passe au suivant, musique toujours en pause.
- **Réactions** : 35 % du volume des chansons, curseur dans 📊 Réactions (`settings.reactVol`). Statistiques par joueur (`p.rx`), affichables sur la TV ; avertissements et sanctions (modèles ou texte libre), avec points retirés et réactions coupées 5 min au choix.
- **Points** : boutons − à côté des + (pendant le jeu et onglet Scores, pas de 0,5 à 10).
- **Bilan provisoire** : classement de la soirée, ▲ vert et ▼ rouge avec le nombre de places.
- **TCLP** : indice « 🔤 Initiales » (sauf Maîtrise) ; choix entre 2 chansons avant les mises (vote, majorité, hasard à égalité, l'animateur peut trancher, case pour le couper) ; l'autre chanson part à la fin de la liste.
- **Tic-tac** pendant les 5 dernières secondes (chrono TCLP, quiz, buzzer, limite du blind test), puis un seul bip à zéro.
- **Blind test, « Chanter la suite »** : notation des chanteurs sur 20 comme au karaoké.
- Téléphone : la page remonte quand un vote s'ouvre. Tests réduits : nouveau `session100`, `mises`, `chanter`, `buzzer`, `sons`, `minuteur` adaptés ; 25 tests concernés réussis ; `session8` échoue déjà sur main (voir A_FAIRE).

## Session 101 — 01/01/2027 (ni chanson ni artiste répétés, session retrouvée)
Demandes de LiLoo. Télécommande seulement : `VERSION` (TV) inchangée.
- **Chanson jamais rejouée** dans une partie, quels que soient le jeu, le mode ou la liste (rapprochement par lien YouTube, ou titre + artiste). Seul « Lancer une partie » remet tout en jeu, pas « Scores à 0 ». Une chanson déjà passée est grisée dans la liste ; proposée par un joueur, elle est refusée (sans dévoiler la chanson en cours).
- **Artiste absent pendant 5 chansons**, tous jeux confondus. S'il ne reste que des artistes trop récents (thème « Spécial … »), celui qui attend depuis le plus longtemps passe.
- ▶ à la main sur une chanson bloquée : une question avant de la lancer.
- **Session retrouvée** : au rechargement, la télécommande rouvre l'onglet de la session en cours (avant : toujours Karaoké) ; le bilan provisoire affiché est repris ; rappel « En cours … ↩ Y revenir » dans les autres onglets ; « ▶ Continuer la session » ne remet plus le compteur à zéro ; « ↩ Reprendre la session » après un 🏁 Terminer par erreur ; un onglet touché par erreur n'efface plus « Préparez-vous ! » de la TV.
- Le premier extrait d'un blind test est pris dans le thème choisi (avant : toujours la 1re chanson de la liste, même d'un autre thème).
- Tests : nouveau `repetitions` ; `equipes` et `jingle` adaptés (ils rejouaient les mêmes chansons dans une partie) ; 26 tests des écrans touchés réussis (série complète non lancée).

## Session 102 — 01/01/2027 (buzzer : le temps de juger ; blind test : le temps d'écrire)
- Demande de LiLoo : à la fin des 8 s du buzzer, le tour se fermait tout seul (« Temps écoulé », musique relancée) avant que l'animateur ait jugé. Maintenant le joueur ne peut plus répondre, la musique reste en pause et le tour attend le jugement, sans limite de temps (TV et téléphone : « l'animateur juge »).
- Bouton « ✗ Tout faux ou pas de réponse » : juge titre et artiste d'un seul toucher.
- Saisie (demande de LiLoo) : quand la révélation automatique arrive et qu'un joueur a commencé à écrire sans envoyer, elle attend 15 s au plus (`SAISIE_MAX`). Décompte ✍️ sur la TV et sur le téléphone ; à zéro, le texte part tout seul. Plus personne n'écrit : révélation tout de suite. « Révéler » n'attend jamais.
- Dictée : corrigée par l'appli dès qu'elle est entendue, sans attendre ; un micro tenu à la limite a le même délai.
- Tests réduits : `buzzer` et `blind-auto` (adaptés), `blind-boutons`, `animateur-joueur`, `candidat-tel` réussis.

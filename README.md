# 🎤 Tu connais les paroles ?

Site web gratuit pour animer une soirée avec trois jeux : **Karaoké**, **Blind test** et **Tu connais les paroles ?**.
Un écran (la télé) affiche, un téléphone (l'animateur) commande. Aucune installation, aucun compte.

> **Développeurs / sessions Claude** : lisez d'abord [`CLAUDE.md`](CLAUDE.md), puis les fichiers de suivi dans [`docs/`](docs/) :
> [descriptif](docs/DESCRIPTIF.md) · [fait](docs/FAIT.md) · [à vérifier](docs/A_VERIFIER.md) · [échecs](docs/ECHECS.md) · [à faire](docs/A_FAIRE.md) · [**à faire par LiLoo**](docs/A_FAIRE_LILOO.md) · [prochains prompts](docs/PROMPTS.md).

## ⚠️ Usage strictement privé

Cette application est destinée à un **usage strictement personnel et privé** (soirées entre proches), **non commercial** et **sans diffusion publique**.

- Elle ne fournit ni paroles, ni fichiers `.lrc`, ni musique : l'utilisateur apporte lui-même ses contenus (liens YouTube, fichiers `.lrc`).
- Chaque utilisateur reste **seul responsable** du respect des droits d'auteur et des conditions d'utilisation de YouTube pour les contenus qu'il utilise.
- Le code n'est pas publié sous licence libre : **tous droits réservés**. Il ne doit pas être redistribué, hébergé publiquement ni utilisé hors du cadre privé décrit ci-dessus sans l'accord de son auteur.

## 1. Mettre le site en ligne (une seule fois)

Le site doit être ouvert depuis une **adresse web** (https://…), pas en double-cliquant sur le fichier :
YouTube refuse de lire les vidéos sur une page ouverte en local, et le QR code ne marcherait pas.

Solutions gratuites :
- **GitHub Pages** : mettre ce dossier dans un dépôt GitHub public, puis *Settings → Pages → Deploy from branch*.
- **Netlify Drop** : aller sur https://app.netlify.com/drop et glisser ce dossier (compte gratuit pour garder le site).
- Pour un essai sur le réseau de la maison : `python3 -m http.server 8080` dans ce dossier, puis `http://IP-du-PC:8080`.

## 2. Le jour J

1. **Écran TV** : ouvrez `…/tv.html` sur l'appareil relié à la télé, puis appuyez sur **Démarrer** (le navigateur exige un clic pour le son). Touche `F` = plein écran.
   - PC ou Chromebook branché en HDMI : le plus fiable.
   - Freebox Pop (Android TV) : fonctionne avec un navigateur installé sur la box (ex. TV Bro), à l'adresse `…/tv.html`. **Si les vidéos ne s'ouvrent pas, désactivez le bloqueur de pubs** du navigateur pour ce site.
   - Ou caster l'onglet Chrome d'un PC vers la Freebox Pop (Chromecast intégré) : menu ⋮ → Caster → Caster l'onglet.
2. **Télécommande** : scannez le QR code affiché sur la télé avec votre téléphone (ou ouvrez `…/remote.html` et tapez le code à 4 caractères).
3. En haut de la télécommande, le bouton affiche **TV** avec un point **vert** quand c'est connecté.

Les écrans restent allumés pendant la partie (si le navigateur le permet). Si le téléphone de l'animateur recharge la page, la manche en cours est retrouvée.

## 3. Préparer ses listes (avant la soirée)

Tout se prépare sur la télécommande, et reste enregistré dans le navigateur du téléphone.
Pensez à **Exporter** (bouton ⚙️ Réglages, en haut) pour garder une sauvegarde.

- **Karaoké** : ＋ Ajouter → lien d'une vidéo YouTube « karaoké » (paroles incrustées). Champ *Chanteur* facultatif (affiché à la télé).
  Vous pouvez aussi mettre une vidéo normale + un fichier `.lrc` : les paroles s'affichent par-dessus.
- **Blind test** : ＋ Ajouter ou 📋 *Charger une liste* (`lien | titre | artiste | début`). Le *début* (ex. `0:45`) évite les intros trop longues.
- **Tu connais les paroles ?** : lien YouTube (version originale, pas karaoké) + paroles synchronisées `.lrc` (importer le fichier ou coller le texte).
  📋 *Charger une liste* → choisir un thème : les chansons sont ajoutées et les paroles cherchées automatiquement sur LRCLIB puis, à défaut, sur Megalobiz, lrcmux, LyricsPlus et LrcApi (gardées sur votre appareil). **⬇ Paroles manquantes** relance la recherche.
  Touchez la ligne à faire trouver dans la liste des paroles. Sans lien YouTube, les paroles défilent avec une horloge (pratique si quelqu'un joue la musique à côté).
- Bouton **🔍 Tester les vidéos** : vérifie depuis le téléphone que chaque vidéo YouTube accepte d'être intégrée. Remplacez celles marquées *bloquée*.
- **Thèmes tout prêts** (📋 *Charger une liste*) : voir [docs/listes](docs/listes/README.md). 18 thèmes mélangés par décennie, style et idée (familles « Mélanges… » et « Idées de soirée ») : une chanson déjà dans votre base figure aussi dans le nouveau thème, sans doublon. Derniers ajouts : chansons pleines d'émotion, pour mettre l'ambiance et en duo (famille « Émotion, ambiance et duos »). 14 thèmes « Spécial artiste » (familles « Spécial artistes français » et « Spécial stars internationales ») : 205 titres sur 210 ont leur audio officiel (les 5 autres : `docs/VIDEOS_A_VERIFIER.md`). Les thèmes sont rangés par familles repliables, avec une recherche. En Karaoké et TCLP, le bouton **Tous les titres** charge les thèmes en entier (titres du blind test compris) au lieu de la sélection courte.
- **Un jeu à la fois** : charger ou vider une liste ne change que le jeu affiché, même avec la télécommande ouverte dans deux onglets. « 🗑 Vider la liste » laisse la chanson en cours continuer. Au blind test, deux titres qui se suivent ne sont jamais du même artiste (sauf dans un thème « Spécial … » joué seul).

Sous chaque chanson (Karaoké et Paroles), une pastille indique **✓ Paroles** ou **✗ Sans paroles** ; touchez-la pour les ajouter (chercher en ligne, **📋 Coller**, Lyricsify ou fichier .lrc), puis « Enregistrer ».

Dans la même fenêtre, ou via ✎ : **🔎 Chercher en ligne** propose les résultats de LRCLIB, Megalobiz, lrcmux, LyricsPlus et LrcApi (touchez celui qui convient) ; **↗ Lyricsify** ouvre la recherche du site : ouvrez la chanson, « Copy », puis collez dans le champ des paroles. Après **⬇ Paroles manquantes**, chaque chanson introuvable a un lien direct vers Lyricsify. Les services en ligne reçoivent le titre et l'artiste cherchés.

**Sessions et pauses** : chaque liste chargée forme une session. En mode **Préparer**, la liste est rangée par session : touchez un titre de session pour la replier. Pendant une session, **⏸ Bilan provisoire** affiche les scores sur la TV sans la terminer ; l'appli le propose aussi toutes les 10 chansons (réglable dans ⚙️ Réglages → Pauses).

**🔎 Recherche automatique** (⚙️ Réglages, facultatif) : clé gratuite « YouTube Data API v3 » (console.cloud.google.com : créer un projet, activer l'API, créer une clé API) à coller sur le téléphone de l'animateur. Sans clé, seules la base et les listes fournies donnent un lien.

**🛰 Relais de connexion** (⚙️ Réglages, conseillé) : pour les téléphones en 4G/5G ou sur un Wi-Fi invité, collez le lien de l'API d'un relais gratuit Metered (compte sur metered.ca). Il est envoyé à la TV, synchronisé entre vos appareils, et « Tester les relais » vérifie qu'il répond (ligne « 📺 TV : ✓ relais joignable »).

**🐞 Signaler un problème** : bouton sur la télécommande, la TV et le téléphone des joueurs. Le journal est envoyé dans le dossier `journaux/` du dépôt privé `tclp-paroles` (clé GitHub de la synchronisation, sur le téléphone animateur). Il part aussi tout seul après un problème, au plus toutes les 10 minutes.

**Réglages** : Écran TV, Pauses et Barème en haut ; la base de chansons et le journal se replient.

**🩺 Contrôler et corriger la base** (⚙️ Réglages › 📚 Base de chansons) :
- **🔗 Vérifier les liens** : lance en muet chaque vidéo de la base sur le téléphone, repère les liens bloqués ou supprimés et mesure les durées (jusqu'à 12 s par lien ; « ✋ Arrêter » à tout moment). Gardez la page affichée.
- **⏱ Vérifier les durées** : compare la durée de chaque vidéo à celle de ses paroles (écart de plus de 3 s signalé).
- **Une fiche par chanson** (même titre et même artiste) : lien, paroles, décalage et vérification sont communs aux trois jeux et à toutes les listes ; une liste chargée reprend la version déjà vérifiée. Restent à part le début et le refrain du blind test, et la vidéo karaoké à paroles incrustées. La base affiche **une ligne par chanson**.
- **👀 Vérifier une par une** : une chanson à problème à la fois (▶ écouter, ▶ Extrait / Refrain pour écouter directement à partir du début réglé au blind test, ✓ C’est bon, ✎ Corriger, ⏭ Passer). Quand deux versions différentes existent et qu’aucune n’est vérifiée, **⚖** vous demande laquelle garder.
- **Filtres** : tous les problèmes, sans lien ou bloqué, durées incohérentes, sans paroles, nouveau lien à vérifier (le lien a changé : le décalage, le début ou le refrain réglés sur l’ancienne vidéo sont peut-être faux). Une chanson corrigée ou validée (« Enregistrer » dans ✎ ou « ✓ C’est bon ») sort de la liste, écart de durée compris.
- **Corrections** : 🪄 automatique (liens et paroles) ; ✎ Corriger (lien, titre, artiste, paroles, décalage, début, refrain) ; ✓ C’est bon (chanson vérifiée à l’oreille) ; ▶ écouter, 🔎 chercher. Une correction vaut pour toutes les copies de la chanson.

**Contrôles** : seuls les liens et les durées jamais vérifiés sont contrôlés. Un titre validé ne revient plus, sauf si sa vidéo est bloquée ou si son lien ou ses paroles changent ; « ↻ Retester tous les liens » force un contrôle complet (par exemple avant une soirée).

**♻ Fusionner les doublons et restaurer les listes** (Base de chansons) : réunit les copies d’une même chanson (nom d’artiste abrégé, « Remaster »…) et remet toutes les chansons dans la liste de leur jeu. Une sauvegarde est téléchargée avant.

**📚 Base de chansons** (⚙️ Réglages) : « Vider la liste » (jeu affiché seulement) et 🗑 retirent les chansons de la liste sans les perdre. La base montre toutes les chansons : on y reprend les retirées, ou on supprime définitivement une chanson (avec ses paroles), ce qui la retire aussi des listes des trois jeux (même titre et même artiste). Charger une liste ne la ramène pas ; « 🗑 Chansons supprimées » › ♻ pour l’autoriser à nouveau. La base est synchronisée.

**☁️ Synchronisation** (⚙️ Réglages) : les listes (chansons, sessions, liens, ordre) et les paroles sont gardées dans un dépôt GitHub **privé** et retrouvées sur vos autres appareils et aux soirées suivantes (rapprochement par titre + artiste).
Pour chaque jeu, la liste modifiée en dernier gagne (« Vider la liste » vide donc ce jeu aussi sur les autres appareils, mais les chansons restent dans la base) ; à la première synchro d'un appareil, les deux listes sont réunies. Joueurs, scores et sessions en cours restent propres à chaque appareil.
Une seule fois : 1. créer un dépôt privé `tclp-paroles` sur https://github.com/new ; 2. créer une clé sur https://github.com/settings/personal-access-tokens/new (*Only select repositories* → `tclp-paroles` ; *Repository permissions → Contents : Read and write*) ; 3. coller la clé dans ⚙️ Réglages sur chaque appareil, puis « Enregistrer ».
Une copie reste sur l'appareil pendant la soirée ; « Retirer les paroles de cet appareil » l'efface (elles restent en ligne, « Synchroniser » les fait revenir).

Où trouver des `.lrc` ? Beaucoup de lecteurs de musique et de sites en proposent ; le format est simple :
`[01:23.45]La ligne chantée à 1 min 23,45 s`. Le site n'en fournit pas (droits d'auteur), à part deux comptines du domaine public en démo.

## 3 bis. Les joueurs avec leur smartphone

Chaque joueur scanne le **QR code « Joueurs »** affiché sur la télé (ou ouvre `…/player.html` et tape le code), choisit un **pseudo** et un **avatar** (une caricature de personnalité parmi 65, ou sa **propre photo** prise avec l'appareil photo ou choisie dans la galerie), et c'est tout : Android ou iPhone, sans application.
- **Blind test** : le joueur tape le titre et l'artiste sur son téléphone. Après la révélation, la réponse est corrigée automatiquement (vous pouvez corriger d'un toucher) : **1 point pour le titre, 1 point pour l'artiste**. Renseignez bien titre et artiste dans vos chansons de blind test.
- **Qui va chanter ?** Au karaoké, le joueur coche lui-même, d'autres joueurs ou « Tout le monde ». Chaque chanteur reçoit la même note.
- **Proposer une chanson** (Karaoké, Blind test ou Tu connais les paroles ?) : chaque joueur choisit le jeu, puis cherche dans le **catalogue** (listes fournies et base de l'animateur) : une famille, une catégorie, ou un mot dans la recherche. Il propose **une chanson** ou **toute la catégorie**. Si la chanson n'y est pas : titre, artiste (lien facultatif) et, s'il veut, une catégorie. Une catégorie entière apparaît chez l'animateur dans la carte 🎬 (« Catégories demandées ») : 🎯 pour la choisir, ＋ Charger si la liste n'est pas encore là, ✖ pour la refuser ; elle ne change pas les points de celui qui la demande (une seule en attente par joueur). Le catalogue est caché pendant une manche de blind test ou de paroles. L'appli cherche l'**audio officiel** (base et listes fournies d'abord, puis YouTube avec la clé) et les **paroles .lrc** (sauf blind test). Si quelque chose manque : 🔎 puis ✎, ou ⚙️ Réglages → « ⟳ Compléter les propositions ». 3 chansons en attente maximum par joueur. Le joueur qui propose connaît la réponse au blind test. Si la chanson est déjà dans une thématique de la liste, le joueur l'apprend et l'animateur voit le rappel « 🙋 Thématique(s) à lancer » dans la carte 🎬 Session.
- Un joueur ouvert sur deux onglets ou deux téléphones : le premier affiche « Ta partie est ouverte ailleurs » (touchez pour la reprendre).
- Sans joueurs, l'appli fonctionne comme avant avec des équipes.

## 4. Pendant le jeu

Chaque jeu a deux modes, en haut de l'écran : **▶ Animer** (jouer) et **🛠 Préparer** (ajouter, charger, tester, supprimer, réglages). En mode Animer, **le gros bouton donne l'étape suivante** ; les autres boutons restent disponibles en dessous.

- **Tablette** (ex. Samsung Galaxy Tab A 10.1) : la télécommande s'adapte toute seule. En **paysage** : barre « Sur la TV » et effets à gauche, boutons du jeu au milieu, liste à droite ; seule la liste défile. En **portrait** : grands boutons, tous les effets, le jingle, ∓10 s et le volume visibles sans déplier. Pendant une session en paysage, **🎬 Changer de thème** rouvre le choix des thèmes.
- En bas de la télécommande, au-dessus des onglets, la barre **« Sur la TV »** : ce qui passe, ⏯ Pause / lecture · 🏠 Accueil TV · ⏭ Chanson suivante, et le gros bouton doré **🎺 Jingle**. **▲ Plus** déplie ⏪ / ⏩ 10 s et le volume. Plusieurs appuis rapprochés font un seul saut (trois appuis = 30 s), affiché tout de suite sur la TV. Pendant une chanson, la TV prépare la suivante pour qu'elle démarre plus vite (⚙️ Réglages › « ⚡ Chanson suivante préparée d'avance », à décocher si la lecture saccade). Après un saut, la lecture continue (elle reste en pause si vous l'aviez mise en pause) ; ⏪ après un arrêt automatique relance la chanson, et ⏩ ne saute pas la ligne à trouver. Juste dessous, toujours visibles, les **effets sonores** (Bonne / Mauvaise réponse, applaudissements, rires, huées, tambour, suspense, fanfare, « oh non » ; 3 s au plus chacun) et l'interrupteur des sons des joueurs. Les joueurs ont 4 réactions : 👏 Bravo, 😜 Flop, 😂 Rire, 😘 Bisou (une toutes les 10 s, sinon « N'abusez pas des Wizz ! » ; coupées pendant un extrait de blind test).
- En haut : **Connecter la TV** (affiche **TV** avec un point vert une fois connecté), **🎉 Soirée** et **⚙️ Réglages**.
- **🎉 Mode soirée** : un toucher sur « 🎉 Soirée » simplifie l'écran pour animer. Il masque le mode Préparer, la base de chansons, le journal et les réglages avancés (synchro, clé YouTube, configuration du relais, barème, import/export). Restent : les jeux en mode Animer, les scores, la barre « Sur la TV », les effets sonores, la connexion à la TV (QR code, code de salle, état et test du relais), le décalage des paroles et la correction des points. Les alertes (TV déconnectée, version de la TV, mémoire pleine) restent affichées. Le mode est gardé si la page est rechargée ; pour en sortir, retoucher « 🎉 Soirée » et confirmer. Rien n'est modifié ni effacé. En bas : Karaoké, Blind test, Paroles, Scores.
- **Blind test** : ▶ Extrait (la vidéo est cachée, compte à rebours ; à zéro, la musique continue et rien n'est dévoilé) → les joueurs répondent sur leur téléphone (bulles vertes/rouges sur la TV) → révélation automatique (3 joueurs ont tout trouvé, tous ont une réponse validée, ou limite de temps réglable dans ⚙️ Réglages, 60 s par défaut, 0 = jamais) ou 👁 Révéler → ⏭ Suivant. « 🙈 Masquer la réponse » remet la réponse en mode caché sur la TV après une révélation. Sans téléphones : +1 à l'équipe.
  Les fautes ne pénalisent pas : accents, majuscules, articles, lettres doublées ou oubliées, petites fautes de frappe, « & » = « et » = « and », chiffres ou lettres (« Song two » = « Song 2 »).
- **🙋 Je joue aussi** (blind test) : l'animateur joue avec les autres, sans maître du jeu à part. Sur la télécommande, les titres de la liste et le texte des réponses sont cachés jusqu'à la révélation (on voit seulement qui a répondu et si c'est juste). L'animateur tape sa réponse dans la carte 🙋 : elle est corrigée et comptée comme celle d'un joueur (points, rapidité, bulle sur la TV). Après la révélation, l'extrait suivant part tout seul (10 s par défaut, réglable sous ⚙️ dans la carte, 0 = à la main ; « ⏸ Rester sur ce titre » pour attendre). Pseudo et avatar se choisissent dans la même carte. Avec le mode buzzer, il a aussi un bouton 🔔 BUZZ ! (sur la télécommande ou dans son onglet joueur) ; pour juger une réponse, il touche « 👁 Voir la réponse pour juger », ce qui arrête le décompte et l'empêche de buzzer ensuite sur ce titre. Changer d'animateur en cours de soirée = passer ce téléphone (les listes y sont enregistrées).
- **🎮 Jouer dans un 2e onglet** : en haut de la télécommande, **🎮 Jouer** ouvre la page joueur dans un autre onglet du même navigateur, sur la bonne salle. La télécommande continue dans le sien (révélation automatique, extrait suivant, minuteurs). Au blind test, cochez « 🙋 Je joue aussi » puis, sous ⚙️, « Je réponds dans mon onglet joueur » : titres et réponses restent cachés sur la télécommande, et vous répondez au micro comme les autres. Pour le bilan provisoire, si la télécommande est en arrière-plan, il s'affiche sans demander. **iPhone** : Safari peut suspendre l'onglet caché ; revenez alors de temps en temps sur la télécommande, ou gardez « Je réponds ici ».
- **🔔 Mode buzzer** (facultatif, case à cocher dans l'onglet Blind test, désactivé par défaut) : les joueurs ont un gros bouton 🔔 BUZZ ! sur leur page habituelle. Le premier qui buzze met la musique en pause et a **8 s** (réglable sous la case) pour répondre à voix haute : compte à rebours sur la TV et sur son téléphone. L'animateur juge séparément **🎵 Titre** et **🎤 Artiste** (✓ Juste / ✗ Faux, en haut de l'onglet) ; le décompte s'arrête dès le premier jugement. Chaque élément trouvé rapporte ses points du barème, plus le bonus de rapidité. S'il reste un élément, ou si c'est faux, ou à zéro, l'extrait reprend tout seul et l'avatar quitte la TV ; ce qui reste peut être pris par un autre buzz. On peut rebuzzer après quelques secondes ; si deux joueurs buzzent en même temps, la priorité va à celui qui n'a pas encore eu la main sur ce titre. Quand tout est trouvé, la réponse est révélée. Le joueur qui a proposé la chanson ne peut pas buzzer. Un animateur qui ne joue pas ne buzze pas, car il voit la réponse. Tout tient après un rechargement.
- **Tu connais les paroles ?** : choisissez le **candidat** → ▶ Depuis le début → la chanson s'arrête toute seule sur la ligne cachée → le candidat dicte (bouton maintenu : le texte s'écrit dans un champ qu'il peut corriger) ou écrit sur son téléphone, puis touche « Envoyer » ; ses mots arrivent dans « Proposition du candidat », corrigez-les si besoin → 📺 Afficher (les mots remplissent les blancs un par un ; ou cochez « Envoi direct ») → ✔ Vérifier (vert/rouge) → ▶ Suite. Vous pouvez aussi taper la proposition vous-même.
  ✏️ *Fautes de frappe* : un mot presque juste compte juste (« toujour » pour « toujours »), mais jamais un autre mot qui existe (« voie » pour « voix » reste faux, « chanter » pour « chantez » aussi).
  🗣 *Dictée en français, anglais ou portugais* (blind test et candidat) : elle suit la langue de la chanson ; le joueur peut en changer avec les boutons **FR / EN / PT** au-dessus du micro, jusqu'à la chanson suivante. La langue est connue pour les listes fournies ; pour les autres chansons c'est le français, sauf si vous la choisissez dans la fiche ✎ (« Langue de la chanson »).
  💡 *Indice : 1 mot* aide le candidat. *Décalage des paroles* (−5 s, −0,25, 0, +0,25, +5 s) : paroles en avance sur le chant → +, en retard → −.
  📱 *Quiz à 4 choix* (facultatif) : activez « Quiz à l'arrêt » ; les joueurs retrouvent le mot caché sur leur téléphone (4 mots de même longueur). Niveau 1 : 1 point, 2 pour le plus rapide ; aides 50/50 et « 1er mot » (la 1re lettre quand un seul mot est caché), une fois chacune par soirée. La bonne réponse s'affiche quand tous ont répondu ou à la fin du temps.
- **Avatar du candidat sur la TV** : en Tu connais les paroles ?, l'avatar du candidat s'affiche en haut à gauche de la TV ; après ✔ Vérifier, il est entouré de **vert** (bonne réponse) ou de **rouge** (mauvaise réponse). Pendant la vérification, chaque mot juste fait un petit « ding » en passant au vert.
- **⏱ Minuteur du candidat** : quand la chanson s'arrête sur la ligne cachée, un minuteur s'affiche en haut à droite de la TV et sur le téléphone du candidat (30 s par défaut, réglable dans ⚙️ Réglages ; 0 = pas de minuteur). L'animateur peut le mettre en pause, le relancer ou ajouter 15 s. À zéro : un son et « Temps écoulé ! », sans rien révéler ni retirer de points (l'animateur reste juge). Il s'arrête sur ✔ Vérifier, ▶ Suite ou un changement de chanson, et reste juste si la page de l'animateur est rechargée. Le quiz à 4 choix garde son propre temps.
- **Niveaux** (communs à toute la partie) : les mots cachés sont toujours **à la fin** de la ligne choisie. 1 = **le dernier mot** (**1 point**, quiz possible, pas d'indice) · 2 = **les 3 derniers mots** (**2 points**, indice) · 3 = **la ligne entière** (**5 points**, indice) · Finale = **2 lignes entières**, la ligne choisie et la suivante (**10 points**, sans aide). Une ligne trop courte est cachée entière. L'appli propose une ligne ; touchez-en une autre dans la liste pour la choisir. La chanson s'arrête au début de la ligne choisie ; la TV montre les mots visibles suivis des blancs. Un indice ne donne jamais toute la réponse. On monte après 2 chansons (réglable de 1 à 5) ; niveau modifiable à la main, ou « Sans niveaux » (ligne entière, 1 point).
- **Choisir le thème** (carte 🎬 en mode Animer) : les thèmes sont des tuiles rangées par familles repliables (celles des listes fournies, plus 🙋 Propositions des joueurs et 📋 Mes listes). Chaque tuile montre le nombre de chansons, l'état (✨ neuf, ▶ en cours, ✔ joué le …) et l'avancement (7/12 jouées). En haut : le thème choisi et ▶ Démarrer, une recherche, le filtre « Pas encore joués » et 🎲 Au hasard (parmi les thèmes pas encore joués). ☆ ajoute un thème au **⭐ Programme de la soirée**, affiché en tête dans l'ordre (↑ pour monter) : à la fin d'une session, le thème suivant du programme est choisi tout seul. 👁 montre quelques artistes du thème (masqué en blind test avec « 🙋 Je joue aussi »).
- **📺 Choisir sur la TV** (automatique dès que le téléphone animateur est relié et qu'aucune session n'est en cours pour le jeu de son onglet ; aussi par « Accueil TV » ou le bouton de la carte 🎬 ; le QR des joueurs reste affiché) : les thèmes du jeu s'affichent en grandes tuiles sur la TV (mêmes familles, programme ⭐ en tête, 🎲 Au hasard). On se déplace avec les flèches de la télécommande de la TV (ou du clavier), OK lance la session (annonce + jingle), Retour annule. On peut aussi cliquer avec le pointeur, ou toucher une tuile sur le téléphone : elle est marquée sur la TV. L'animateur garde la main sur les chansons ensuite.
- **Annonce de la session** : « ▶ Démarrer la session » fait jouer tout de suite le jingle sur la TV, avec une animation plein écran aux couleurs du jeu qui annonce le jeu, puis le thème et le nombre de chansons (environ 3 s). Le premier morceau part ensuite normalement, sans second jingle. Le bouton 🎺 Jingle rejoue cette annonce. Le jingle part aussi tout seul quand vous lancez une chanson d'un **autre jeu** que le dernier joué (la chanson démarre juste après), et avec l'affichage des **scores** quand il n'y a plus de chanson ou que la session se termine. Si l'animateur affiche « rechargez la page de la TV », c'est que la TV a encore l'ancienne version du site.
- **🙋 Propositions des joueurs** : un compteur sur l'onglet du jeu et une carte en tête de la liste montrent qui propose, qui chante et ce qui manque. *🔎 Trouver la vidéo* donne quelques choix (avec la clé YouTube ; sinon YouTube s'ouvre et vous collez le lien), *📝 Trouver les paroles* lance la recherche.
- **TCLP à plusieurs** : à chaque chanson, choisissez **🎤 Un candidat**, **👥 Une équipe** (une seule réponse, points pour chaque membre) ou **⚔️ Chacun pour soi** (tout le monde écrit ou dicte ; les réponses s'affichent ensemble après ✔ Vérifier ; touchez une réponse pour la corriger).
- **▶ Partie** (en haut de la télécommande, ou onglet Scores) : lancez la partie avec un nom d'événement et une date ; la TV les affiche avec le jingle et les scores repartent de zéro. **🏁 Terminer la partie** montre l'écran de fin. Les anciennes parties restent dans « Parties précédentes ».
- **👥 Équipes** : à son arrivée, chaque joueur crée ou rejoint une équipe, ou reste en solo. En haut de l'onglet Jeu, il choisit *Solo* ou *Équipe* pour chaque jeu, et change quand il veut (au blind test, à partir de l'extrait suivant). Une équipe donne une seule réponse ; chaque membre gagne les points et l'équipe les compte une fois. Au karaoké, la note du chanteur s'ajoute aussi au score de son équipe.
- **🎉 Écran de fin** (onglet Scores) : remerciements, podium, meilleurs de chaque jeu et chiffres sur la TV. Chaque joueur garde le **tableau souvenir** (image ou PDF) depuis l'onglet Scores de son téléphone ; il contient les photos choisies par les joueurs.
- **Scores** : équipes, +/−, 📺 afficher le classement en grand sur la télé.

### Qui donne les points ?
- 🎧 **Blind test** : l'appli, dès qu'une réponse arrive : titre + artiste, et bonus aux 3 plus rapides (barème dans ⚙️ Réglages). L'animateur corrige d'un toucher, même après la révélation.
- 📝 **Tu connais les paroles ?** : l'appli, au candidat, si tous les mots cachés sont justes après ✔ Vérifier (points du niveau). L'animateur peut annuler. Sans candidat choisi : boutons verts. Quiz à 4 choix : l'appli.
- 🙈 **Chanson proposée par un joueur** : il connaît la réponse. Blind test : aucun point pour lui sur ce titre, ni bonus de rapidité (les bonus vont aux autres) ; il ne compte pas pour la révélation automatique, et son téléphone affiche « C'est ta chanson : pas de points pour toi ». Tu connais les paroles ? : il peut être candidat et répondre au quiz, mais avec la moitié des points (niveaux 1, 2, 3, Finale = 0,5 · 1 · 2,5 · 5) et sans bonus du plus rapide (il va au plus rapide des autres) ; l'animateur et le joueur sont prévenus. Karaoké : inchangé.
- 🎤 **Karaoké** (compte dans le score total) : tout le monde, animateur compris, sauf ceux qui chantent. Dans l'onglet Karaoké, vérifiez le chanteur (proposé tout seul s'il est connecté) et touchez **⭐ Noter le chanteur** : chacun a 30 s (durée réglable à côté) pour toucher une note de 0 à 20 sur son téléphone, et peut la changer jusqu'à la fin. La TV montre le temps et le nombre de notes, puis la moyenne arrondie au demi-point, ajoutée au score karaoké. Vous pouvez clore plus tôt ou annuler ; noter à nouveau le même passage remplace la note. Un petit avertissement d'honnêteté s'affiche sur les téléphones.

## Repères de couleur

Chaque jeu a sa couleur, sur la TV, la télécommande et les téléphones : **rose** = Karaoké · **turquoise** = Blind test · **ambre** = Tu connais les paroles ? · **violet** = Scores.

## Limites connues
- Internet obligatoire (YouTube + service de connexion PeerJS gratuit).
- Un joueur en 4G/5G ne passe que si la TV a un relais qui marche (voir 🛰 Relais de connexion) ; sinon, le connecter au Wi-Fi de la maison.
- Certaines vidéos YouTube interdisent l'intégration, ou affichent des pubs.
- Les fichiers `.kar` / `.mid` ne sont pas encore pris en charge (voir `docs/A_FAIRE.md`).

## Fichiers audio / vidéo à vous + paroles `.lrc`
Dans la télécommande, ＋ Ajouter → « 🎵 Choisir un fichier » (MP3, M4A, MP4…) et « 📂 Importer un .lrc » : le fichier part vers la TV par le Wi-Fi et y reste. À préparer **avant** la soirée, téléphone et TV connectés. Sur une TV PC/Chromebook, on peut aussi ajouter le fichier depuis l'écran d'accueil de la TV.
Où trouver des fichiers légalement : vos propres CD/achats (MP3, sans DRM) ; musique libre (Free Music Archive, Jamendo, Internet Archive, YouTube Audio Library, domaine public) ; paroles `.lrc` de vos propres morceaux ou de chansons libres. Les `.lrc` de chansons commerciales restent protégés : usage privé uniquement, sans diffusion.

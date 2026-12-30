# Ce que LiLoo doit faire (actions manuelles)

Liste des actions que Claude ne peut pas faire à votre place. Cochez au fur et à mesure,
et dites à la prochaine session ce qui est fait (ou cochez directement ici).

## Paroles en ligne (23/12)
- [x] (23/12) Créer le dépôt **privé** `tclp-paroles` : https://github.com/new
- [x] (23/12) Créer la clé : https://github.com/settings/personal-access-tokens/new (seulement ce dépôt, *Contents : Read and write*, expiration après la soirée).
- [x] (23/12) La coller dans ⚙️ Réglages sur chaque appareil. Ne pas l'envoyer à Claude ni l'écrire dans un dépôt.

## 0. Avant tout
- [ ] Revérifier le **bloqueur de pubs** du navigateur de la Freebox (le désactiver pour le site), puis relancer une vidéo.
- [x] (21/12) Sur la TV : page `…/tv.html`. Dépôt gardé **public** pour l'instant.

## 1. Dépôt GitHub (plus tard, seulement si vous le voulez privé)
- [ ] Passer le dépôt en **privé** (compte ConcertinaDijon) : *Settings → tout en bas, Danger Zone → Change visibility → Make private*.
      ⚠ Ensuite le site `concertinadijon.github.io/tu-connais-les-paroles` ne marchera plus (GitHub Pages gratuit = dépôts publics).
- [ ] Vérifier que le compte **LiLoopops** reste collaborateur et que l'appli **Claude** (GitHub App) a toujours accès au dépôt,
      sinon les sessions Claude ne pourront plus pousser de code.

## 2. Remettre le site en ligne avec Cloudflare Pages (gratuit, marche avec un dépôt privé)
- [ ] Sur dash.cloudflare.com : *Workers & Pages → Create → Pages → Connect to Git*.
- [ ] Autoriser Cloudflare sur GitHub (compte ConcertinaDijon) et choisir `tu-connais-les-paroles`.
- [ ] Réglages du build : *Framework preset* = **None**, *Build command* = **vide**, *Build output directory* = **/** (racine).
- [ ] *Save and Deploy* → noter l'adresse obtenue (du type `https://tu-connais-les-paroles.pages.dev`).
- [ ] Donner cette adresse à la prochaine session Claude pour qu'elle mette à jour README.md et docs/FAIT.md.
      Chaque envoi sur `main` mettra ensuite le site à jour automatiquement.

## 3. Tests avant la soirée
> 30/12 : suivre d'abord la liste ⭐ en tête de `docs/A_VERIFIER.md`, plus à jour que celle-ci.
- [x] (21/12, marche avec un navigateur intégré) **Freebox Pop** : installer un navigateur depuis le Play Store (ex. TV Bro), ouvrir `…/tv.html`, appuyer sur Démarrer avec la télécommande Freebox.
      Vérifier : QR code lisible, vidéo YouTube qui se lit avec le son, plein écran.
- [ ] Si la Freebox ne convient pas : essayer un PC en HDMI, ou caster l'onglet Chrome d'un PC vers la Freebox (Chromecast intégré).
- [ ] **Téléphone** : scanner le QR code, point vert = connecté. Tester aussi en 4G (Wi-Fi coupé) pour savoir si ça passe.
- [ ] **Blind test** : ajouter 2-3 vidéos, lancer un extrait, révéler, passer au suivant.
- [ ] **Karaoké** : lancer une vidéo karaoké, passer à la suivante.
- [ ] **Tu connais les paroles ?** : une chanson avec vidéo YouTube + fichier `.lrc`, vérifier que l'arrêt tombe au bon moment (régler avec « Décalage paroles »).
- [ ] Noter tout ce qui coince et le donner à la prochaine session (prompt « Retours de test » dans docs/PROMPTS.md).

## 4. Valider les avatars
- [x] (20/12, 65 avatars validés) Regarder la planche d'avatars (dans le fil du projet ou `avatars/*.svg` dans le dépôt) et dire lesquels garder, remplacer ou ajouter. Liste : docs/AVATARS.md.

## 5. Préparer le contenu
- [ ] Choisir les chansons karaoké. Chaînes YouTube de versions karaoké souvent citées (à vérifier : certaines vidéos refusent d'être intégrées,
      utilisez le bouton « 🔍 Tester les vidéos » de la télécommande) : **Sing King**, **KaraFun**, **Karaoke Version**, **Stingray Karaoke**.
      Les vidéos « paroles » (lyrics) classiques peuvent aussi servir en karaoké, mais avec la voix du chanteur.
- [ ] **USDB** (base de chansons UltraStar) : fichiers texte avec paroles et notes, pas des vidéos ; pas encore lisibles par l'appli (amélioration possible).
- [ ] Préparer la liste du **blind test** (lien | titre | artiste | début) et la coller dans la télécommande. **Le titre et l'artiste sont indispensables** : ils servent à corriger les réponses des joueurs (variantes possibles avec « / », ex. `Daft Punk / Thomas Bangalter`).
- [ ] Compléter avec « ⬇ Paroles manquantes », puis trouver ou créer les fichiers **.lrc** restants pour Tu connais les paroles ? (une ligne = `[mm:ss.xx]texte`).
- [ ] Lancer la soirée avec **▶ Partie** et choisir le mode : solo, équipes ou binômes aléatoires. En équipes, chacun crée ou rejoint la sienne sur son téléphone (sessions 81 à 83).
- [ ] Préparer le **⭐ programme de la soirée** : dans chaque jeu, carte 🎬, toucher ☆ sur les thèmes voulus puis ↑ pour les ranger (session 61).
- [ ] Pour jouer au blind test sans maître du jeu : cocher « 🙋 Je joue aussi » et choisir pseudo et avatar (session 60).
- [ ] **Exporter** les données (bouton ⚙️ Réglages) et garder le fichier `.json` en sauvegarde (le programme ⭐ et l'avancement des thèmes y sont inclus).

## Relais de connexion (25/12)
- [x] (25/12) Compte gratuit metered.ca, lien de l'API collé dans ⚙️ Réglages › 🛰 Relais (synchronisé vers les autres appareils et envoyé à la TV).
- [ ] Vérifier dans ⚙️ Réglages › 🛰 Relais la ligne « 📺 TV : ✓ relais joignable », puis faire rejoindre un joueur en 4G/5G (Wi-Fi coupé).
- [ ] Après chaque mise à jour du site : **recharger la page de la TV** (l'animateur affiche « rechargez la page de la TV » sinon).

## Recherche automatique des vidéos (session 35)
Fait le 25/12 (clé restreinte à YouTube Data API v3 et à `https://concertinadijon.github.io/*`, enregistrée sur le téléphone de l'animateur). Sur un autre appareil animateur, il faudra la recoller (elle n'est ni exportée ni synchronisée).
- [x] (25/12, avec Claude) Sur console.cloud.google.com : créer un projet, activer « YouTube Data API v3 », créer une clé API (gratuite), la coller dans ⚙️ Réglages → Recherche automatique. Conseil : restreindre la clé à cette API et à l'adresse du site. Ne jamais la mettre dans le dépôt.

## Répétition avant le 31/12/2026 (sessions 79 à 83)
Recharger d'abord la page de la TV, la télécommande et tous les téléphones. Les 4 essais essentiels ; la liste complète (10 essais) est en tête de `docs/A_VERIFIER.md` (⭐).
- [ ] **TCLP avec des mises**, une vraie chanson YouTube, sur la vraie TV : les arrêts tombent-ils au bon moment, la chanson repart-elle ?
- [ ] **Karaoké à deux** : chaque chanteur reçoit sa propre note.
- [ ] **Équipes, binômes, puis équipes** (▶ Partie › ✔ Enregistrer) : chacun retrouve son équipe.
- [ ] **🏁 Terminer la partie** : écran de fin sur la TV, tableau souvenir sur les téléphones.

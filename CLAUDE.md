# CLAUDE.md — consignes pour toute session Claude sur ce dépôt

Ce projet est développé par LiLoo avec **plusieurs comptes Claude et plusieurs sessions**. Aucune session ne se souvient des autres :
**tout ce qu'il faut savoir doit être écrit dans ce dépôt.**

## En début de session (obligatoire)
1. Lire `docs/DESCRIPTIF.md` (architecture, protocole TV ↔ télécommande, format des données).
2. Lire `docs/FAIT.md`, `docs/A_VERIFIER.md`, `docs/ECHECS.md`, `docs/A_FAIRE.md`, `docs/A_FAIRE_LILOO.md` (actions manuelles de LiLoo : demander lesquelles sont faites).
3. Pour analyser une panne : les journaux envoyés par l'appli sont dans le dépôt privé `ConcertinaDijon/tclp-paroles`, dossier `journaux/` (à ajouter à la session ; ne pas les recopier dans ce dépôt public).
4. Regarder `docs/PROMPTS.md` : si LiLoo demande « le prochain prompt », exécuter le premier prompt non coché.

## En fin de session (obligatoire, avant le dernier commit)
- Numéro de session : plusieurs fils travaillent en parallèle. Juste avant le dernier commit, refaire `git fetch` + fusion de `main` et prendre **le plus grand numéro de `docs/FAIT.md` + 1** (renuméroter si un autre fil a pris le même entre-temps). Mettre le même titre de section dans FAIT, A_VERIFIER et ECHECS.
- `README.md` : mettre à jour si une fonction visible par LiLoo ou les joueurs change.
- `docs/FAIT.md` : ajouter une section « Session N — date » avec ce qui a été fait.
- `docs/A_VERIFIER.md` : ajouter ce qui n'a pas pu être testé ; cocher ce qui a été vérifié (et par qui : LiLoo ou test auto).
- `docs/ECHECS.md` : noter toute impasse ou erreur rencontrée et sa solution, pour ne pas la refaire.
- `docs/A_FAIRE.md` et `docs/PROMPTS.md` : mettre à jour la suite (cocher les prompts exécutés, en ajouter si utile).
- `docs/DESCRIPTIF.md` : mettre à jour si l'architecture, le protocole ou le format de données changent.

## Règles du projet
- Langue : **français** (interface, commentaires, docs, messages de commit).
- Nom de l'appli : **« Tu connais les paroles ? »** (demande de LiLoo, 24/12/2026). Le 3e jeu s'écrit **TCLP**, jamais NOPLP ni NPLP.
- **Site statique**, sans build ni framework : HTML + CSS + JavaScript simple. Les librairies sont copiées dans `vendor/` (pas de CDN obligatoire).
- **Tout doit rester gratuit** (hébergement, services, librairies).
- **Usage strictement privé** : l'appli est réservée à un usage personnel, non commercial, sans diffusion publique (mention dans `README.md`). Ne pas ajouter de licence libre ni de promotion publique du site sans l'accord de LiLoo.
- Ne jamais ajouter de paroles protégées par le droit d'auteur dans le dépôt : l'utilisateur importe ses `.lrc` (la synchro écrit dans un dépôt **privé** distinct, jamais dans celui-ci). Démo = domaine public uniquement.
- Compatibilité des données : la clé `localStorage` `tclp-data-v1` et le format JSON d'export doivent continuer à se charger (convertir si le format change).
- Écran TV : pensé pour une télé 16:9 (unités `vw`/`vh`), utilisable sans souris (un seul bouton « Démarrer », focus visible).
- Télécommande : pensée pour un téléphone (gros boutons).
- Branche : on travaille sur `main` (le site est publié depuis `main`). Petits commits clairs.

- Avatars : ne pas éditer `js/avatars.js` à la main, passer par `tools/make_avatars.py` ; les images `avatars/*.webp` viennent de Canva (voir docs/AVATARS.md). Les photos des joueurs sont privées : jamais dans l'export JSON, jamais envoyées à un serveur. Les réponses des joueurs ne doivent jamais contenir la solution avant la révélation (voir `pstate` dans docs/DESCRIPTIF.md).

- Listes de chansons : liens YouTube **audio officiel** uniquement (chaîne de l'artiste, « - Topic » / Art Track, ou à défaut l'audio original) ; jamais de clip, de vidéo avec paroles, de reprise, de karaoké ni de live (demande de LiLoo, 23/12/2026, qui remplace celle du 21/12). Vérifier que titre et artiste concordent ; noter les introuvables dans `docs/VIDEOS_A_VERIFIER.md`. Un lien remplacé va dans `docs/listes/anciens-liens.tsv` (mise à jour des chansons déjà enregistrées) et sa durée dans `docs/listes/durees.tsv`, puis `python3 tools/make_listes.py`.

- Chansons de films : **version française** quand elle existe (demande de LiLoo).

- Version : changer `VERSION` dans `js/common.js` à chaque changement du code de la TV (tv.js, sons.js, css, sons/) ; l'animateur prévient alors si la page de la TV n'a pas été rechargée.

## Tester
- Serveur local : `python3 -m http.server 8080` à la racine, puis `http://localhost:8080/tv.html` et `remote.html?room=CODE`.
- Bac à sable Claude sans accès à YouTube ni à `0.peerjs.com` : `npm i playwright-core peer` à la racine, puis `node docs/test-tout.mjs` (tous les tests e2e, un par un, serveurs lancés tout seuls ; `node docs/test-tout.mjs quiz media` pour quelques-uns). **Tests réduits (demande de LiLoo, 30/12/2026)** : ne lancer que les tests des écrans ou fonctions modifiés (chercher les identifiants touchés dans `docs/test-e2e*.mjs`), une seule fois à la fin. La série complète (environ 15 min) seulement si LiLoo la demande ou si le changement touche tout (liaison, format des données, chargement des fichiers). Voir `docs/DESCRIPTIF.md` § « Tester en local ».
- Vérifier la syntaxe : `for f in js/*.js js/animateur/*.js; do node --check "$f" || echo "KO $f"; done`. La télécommande est découpée en `js/animateur/*.js` (ordre fixé par `remote.html`, noms globaux partagés).
- Ce qui dépend de YouTube, de PeerJS public ou de la Freebox doit être testé par LiLoo : l'écrire dans `docs/A_VERIFIER.md`.

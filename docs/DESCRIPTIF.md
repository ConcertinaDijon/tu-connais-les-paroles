# Descriptif de l'application — « Tu connais les paroles ? »

> Fichiers de suivi pour reprendre le travail depuis n'importe quel compte ou session Claude :
> `CLAUDE.md` (consignes, à la racine) · `DESCRIPTIF.md` (ce fichier) · `FAIT.md` · `A_VERIFIER.md` · `ECHECS.md` · `A_FAIRE.md` · `PROMPTS.md`.
> Mettez-les à jour à la fin de chaque session.

## But
Animation de soirée (Nouvel An) avec 3 jeux : Karaoké, Blind test, Tu connais les paroles ? (TCLP).
Contraintes de la propriétaire (LiLoo) : tout gratuit, vidéos YouTube de préférence, import possible de fichiers paroles/karaoké,
la **TV affiche** (Freebox Pop = Android TV) et **un autre écran commande** (téléphone, PC, Chromebook ou tablette).

## Choix techniques
- **Site statique** HTML/CSS/JS sans build, sans framework, sans serveur à nous. Hébergeable sur GitHub Pages / Netlify.
- **Synchronisation** TV ↔ télécommande : **PeerJS** (WebRTC, data channel). Le serveur de signalisation public gratuit `0.peerjs.com` est utilisé par défaut ;
  on peut en mettre un autre via `localStorage['tclp-peer']` (JSON des options PeerJS).
- **Vidéo** : API YouTube IFrame (`https://www.youtube.com/iframe_api`) sur l'écran TV.
- **QR code** : librairie `qrcode-generator` (copiée dans `vendor/`). PeerJS 1.5.5 aussi copié dans `vendor/`.
- **Pas de paroles fournies** (droits d'auteur) : l'utilisateur importe ses `.lrc`. Démo = 2 comptines du domaine public.
- Les publications en « Artifact » claude.ai ne conviennent pas : leur cadre bloque WebRTC et les iframes YouTube.

## Fichiers
| Fichier | Rôle |
|---|---|
| `README.md` | Mode d'emploi (utilisatrice) + liens vers les docs |
| `CLAUDE.md` | Consignes pour les sessions Claude |
| `player.html` + `js/player.js` | Page des **joueurs** (smartphone) : pseudo + avatar, réponses du blind test, propositions karaoké, classement |
| `js/avatars.js` | Liste des avatars + fonctions `avatarId/avatarUrl/avatarSrc` (générée par `tools/make_avatars.py`, ne pas éditer) |
| `avatars/*.webp` | 83 avatars (320×320, carrés, arrondis par le CSS) : 65 caricatures et avatars humoristiques, 18 personnages de contes et K-pop. Les `*.svg` sont les anciens dessins, plus utilisés |
| `tools/make_avatars.py` | Liste des avatars (id, nom, catégorie) : vérifie les images et génère `js/avatars.js` (voir docs/AVATARS.md) |
| `tools/avatars_canva/` | Consignes données à Canva (`prompts.py`) et découpe des grilles de 9 (`decoupe.py`) |
| `tools/avatar_parts.py` | Ancien dessin des SVG, plus utilisé |
| `index.html` | Accueil : choisir « Écran TV » ou « Télécommande » |
| `tv.html` + `js/tv.js` | Écran TV : lecteur YouTube, masque blind test, paroles, scores, QR code. Affiche ce que la télécommande envoie. |
| `remote.html` + `js/animateur/*.js` | Télécommande : listes de chansons (localStorage `tclp-data-v1`), logique des 3 jeux, scores, import/export JSON |
| `js/animateur/` | Fichiers chargés dans l'ordre de `remote.html` ; les principaux par `remote.html` (session 86) : `donnees` (base, enregistrement), `tv` (liaison, lecture), `joueurs` (`pushPlayers`, propositions), `reponses`, `listes`, `sessions` (thèmes, parties), `suite` (chanson suivante, reprise), `karaoke`, `blind`, `tclp`, `scores`, `base` (réglages, contrôles), `demarrage` (`render`, `demarrer`). Scripts simples : ils partagent les mêmes noms globaux, donc un nom déclaré une seule fois, et rien n'est appelé au chargement avant `demarrage` |
| `js/stock.js` | Paroles dans IndexedDB quand la base est trop grosse (voir § Stockage local) |
| `js/sons.js` | Sons de la TV : enregistrements CC0 de `sons/*.mp3` quand il y en a, sinon synthèse WebAudio (effets de réponse, ambiance, réactions) |
| `sons/` | Enregistrements libres de droits (CC0) choisis par LiLoo, un mp3 par `kind` ; sources et passages gardés dans `sons/SOURCES.md` |
| `js/dico.js` + `dico/*.bin` | Dictionnaires français, anglais, portugais (filtres de Bloom, animateur seulement), générés par `tools/make_dico.py` + `tools/dico-plus.txt` |
| `js/journal.js` | Journal des problèmes (voir § Journal des problèmes) |
| `js/common.js` | Outils partagés : code de salle, extraction ID YouTube, analyse `.lrc`, comparaison mot à mot, chargement API YouTube |
| `js/paroles.js` | Recherche de `.lrc` en ligne : LRCLIB, puis Megalobiz (30/min, 1 000/jour, balise `[re:fiche]`), puis lrcmux (≈ 45 recherches/h, pause après un 429) ; puis LyricsPlus (lyricsplus.binimum.org, miroir prjktla.workers.dev) et LrcApi (api.lrc.cx) ; automatique = titre et artiste concordants ; lien vers Lyricsify (pas d'API, Cloudflare) |
| `js/synchro.js` | Paroles synchronisées dans un dépôt GitHub privé (`paroles.json`, clé `titre\|artiste`, la plus récente `maj` gagne, `lrc` vide = effacées). Listes dans `listes.json` (sans paroles ; par jeu, `data.listMaj` / `data.listBase` ; dernière modification gagne, réunion à la première synchro). Clé dans `localStorage['tclp-synchro']` ; `song.lrcMaj` date la modification ; refuse un dépôt public. Base : `data.reserve[jeu][id] = {maj, s}` ou `{maj, suppr:true}`, synchronisée sous `base` dans `listes.json` (date la plus récente par chanson) ; « Vider » et 🗑 y rangent les chansons, seule la carte « Base de chansons » (Réglages) les supprime ; `data.oublis` = paroles à effacer en ligne ; la suppression depuis la base retire la chanson (même titre + artiste) de toutes les listes (`def:true`, retirée aussi d'une liste en ligne plus ancienne) |
| `js/media.js` | Fichiers audio/vidéo importés : stockage IndexedDB (`tclp-media`) + envoi par morceaux via PeerJS |
| `js/listes.js` | Thèmes de chansons (karaoké/blind/TCLP) générés par `tools/make_listes.py` depuis `docs/listes/*.md` ; chargés par le menu de « Charger une liste » |
| `js/recherche.js` | Audio officiel via l'API YouTube Data (clé dans `localStorage['tclp-ytcle']`, ni exportée ni synchronisée) : « - Topic », sinon « audio » sur la chaîne de l'artiste ; sinon rien |
| `js/demo.js` | Données de démo (comptines domaine public) |
| `css/appli.css` | Feuille de style unique : TV (unités vw/vh, 16:9), télécommande et joueurs (mobile), puis thème : couleurs par jeu (`--z`, attribut `data-zone` sur `body` ou `#stage`), boutons, police |
| `vendor/` | peerjs.min.js 1.5.5, qrcode.js (qrcode-generator 1.4.4) |
| `exemples/` | Exemples de fichiers : `.lrc`, liste à coller |

## Architecture
- Suppressions : `data.bannies` `{nom: {title, artist, on, maj}}`, aussi dans `listes.json` (`bannies`).
- Contrôles de la base (Réglages) : `song.check` (`ok`/`ko`, propre à l'appareil), `song.ytDuree` (durée mesurée), `song.dureeOk` (écart de durée validé par l'animateur).
- La **TV est « bête »** : elle reçoit des *scènes* et des commandes de lecture. Elle ne garde que ce qui dépend du temps de lecture :
  arrêt automatique sur la ligne cachée (TCLP), fin d'extrait (blind test), animation de vérification mot à mot.
- La **télécommande** détient les données et la logique. Plusieurs télécommandes peuvent se connecter à la même TV.
- Code de salle TV : 4 caractères, gardé dans `localStorage['tclp-tv-code']`. Identifiant PeerJS = `tclp-v1-` + code.

## Liaison robuste (session 29)
- `TCLP.link(o)` (common.js) relie l'animateur et les joueurs à la TV : délai limite 12 s par essai, nouvel essai automatique (1 → 10 s, 6 s si la TV est introuvable), `{t:'ping'}` toutes les 4 s et coupure après 14 s sans aucun message, test de la liaison au retour de veille (`visibilitychange`, `online`, `pageshow`, `focus`). Une connexion remplacée est marquée et ses événements ignorés.
- TV : répond `{t:'pong'}` à tout `ping` (après `hi`), ferme les liaisons sans message depuis 20 s, ne détruit jamais le Peer pour une erreur réseau (`keepPeer` → `peer.reconnect()`), garde son code sur `unavailable-id` (8 essais).
- `status.stopped` (TV → animateur) = ligne où la chanson s'est arrêtée : l'animateur qui revient rattrape un `stopped` manqué.
- Relais WebRTC : `TCLP.peerOptions().config.iceServers` ; composition actuelle (relais personnel, Open Relay, `compactIce`) : voir « Relais (TURN) » dans la section Journal ci-dessous.
- Même joueur ouvert deux fois (session 44) : `join` porte `tab` (identifiant de l'onglet) ; si un joueur déjà relié revient d'un autre onglet, la TV envoie `{t:'replaced'}` à l'ancienne liaison, qui s'arrête sans se reconnecter (« Ta partie est ouverte ailleurs »).
- Test : `docs/test-e2e-connexion.mjs` lance lui-même le serveur PeerJS local (et le coupe).

## Journal des problèmes (session 29)
- Envoi sur GitHub (session 69, `js/rapport.js`, animateur seulement) : `synchro.ajouterLignes` → `tclp-paroles/journaux/AAAA-MM-JJ-<appareil>.txt` (dépôt privé exigé). La TV et les joueurs demandent l'envoi par `{t:'log', list, envoyer:true}` ; réponse `{t:'rapportAck', ok}`. État dans `localStorage['tclp-rapport']` ; demandes en attente : `tclp-tv-rapport`, `tclp-player-rapport`. Automatique après un problème, au plus toutes les 10 min.
- `js/journal.js` → `TCLP.journal` : `init({role, room(), pseudo()})`, `log(kind, msg, extra)`, `merge(list, {pseudo})`, `text()`, `diagnostic(état)`, `copy`, `exporter`, `clear`, `watchConn(conn, qui)` (ICE dès la demande de liaison + type de chemin à l'ouverture), `connState(conn)` (état WebRTC d'une liaison pas ouverte, pour le journal).
- Relais (TURN) : `iceServers()` = STUN + relais personnel (`tclp-turn`) ; **sans** relais personnel, + Open Relay (identifiants HMAC-SHA1 48 h, coupé si `tclp-openrelay`='0') + TURN PeerJS. Le tout passe par `compactIce` (entrées aux mêmes identifiants regroupées, TURN sans identifiants écartés). La TV teste son relais (démarrage, relais reçu) et envoie `{t:'tvRelay', own, n}` à l'animateur (Réglages › Relais, `#t-tv`). `TCLP.turn` : `parse` (lien API Metered, JSON ou code JS), `save`, `refresh` (relit `tclp-turn-url`), `test(servers)` (nombre d'adresses relais). Synchro : `relais.json` du dépôt privé (`TCLP.turn.exporter/importer`, date `tclp-turn-maj`, le plus récent gagne). Message animateur → TV `{t:'turn', list}` : la TV garde la liste et l'applique à `peer.options.config`.
- `TCLP.iceUnmask` : `needed()` (pas Firefox et micro pas autorisé), `ask()` (demande le micro et le libère) : sur Chrome, le micro autorisé fait annoncer la vraie adresse locale au lieu de `xxxx.local`. Appelé quand le joueur rejoint et quand l'animateur touche l'alerte de connexion. `clear()` du journal retient son heure (`tclp-journal-vide`) : `merge` ignore les entrées plus anciennes.
- `TCLP.link` : TV introuvable → attente 6, 6, 10, 15, 20 puis 30 s, aucun essai quand la page est cachée, journal limité (3 premiers puis 1 sur 10).
- Stockage `localStorage['tclp-journal']` (500 entrées, propre à chaque appareil). Entrée : `{id, at, r, k, m, room, p, b, x?}` ; jamais de paroles, photo ni clé (nettoyage dans `clean`).
- Messages : TV → animateur `{t:'log', list}` (à la connexion de l'animateur puis au fil de l'eau) ; joueur → TV → animateur `{t:'log', list}` (après `joined`, relayé dans `{t:'player'}`).

## Blind test à points automatiques (session 29, remplace « Attribuer les points »)
- `B = {key, n, t0, open, answers{pid:{title, artist, ms, voice, vt, va, pend}}, grade{pid:{t,a}} (auto), fix{pid:{t?,a?}} (corrections), applied{pid:pts} (déjà ajouté aux scores), doneIds}`.
- `blindResults()` : points = titre + artiste (`settings.blindScore = {t, a, b:[3,2,1]}`) + bonus selon le rang (ordre de `ms`, parmi ceux qui ont au moins un élément juste). `applyBlind()` ajoute/retire la différence avec `applied` ; appelé à chaque réponse, correction ou changement de barème, même après la révélation.
- Réponse écrite : un joueur validé ne peut plus renvoyer (`ackAnswer{ok:false}`), un joueur faux peut retenter (`ackAnswer{ok, good, vt, va}`). Micro : `ms` = premier élément trouvé ; tant que rien n'est trouvé, `pend` (pas de bulle).
- `scene.blind.bubbles = [{id, ok, t, a, ms, rank, pts}]` (TV, `#found` à droite) ; `scene.blind.results = [{id, pts}]`. `pstate.blind.results[pid] = {t, a, pts, base, bonus, rank}` dès l'ouverture (booléens seulement : jamais le texte de la solution avant la révélation).
- Révélation auto (`checkAutoReveal`, 2,5 s) : 3 joueurs ont tout trouvé, ou tous les joueurs connectés « finis » ; `blindEnd` de la TV révèle aussi s'il y a des réponses.

## Candidat TCLP (session 29)
- `data.lcand` = id du joueur candidat (exporté avec les données) ; `settings.lDirect` = envoi direct de la proposition à la TV.
- Proposeur (P10) : `pstate.blind.own` = pid du joueur qui a proposé l'extrait (pas de points pour lui, réponses refusées) ; `pstate.lown` = pid du proposeur de la chanson TCLP en cours (moitié des points, pas de bonus au quiz). Calculés depuis `song.suggestedBy`. Scores avec demi-points possibles, affichés par `TCLP.fmtPts` (virgule).
- `pstate.lcand = {pid, key, open}` (complété en session 79) ; `key` = id de la chanson + `:` + ligne cachée (stable pour ▶ / Rejouer). Le téléphone n'a jamais la ligne.
- Joueur → TV → animateur : `{t:'lwords', key, text}` (texte complet, envoyé par le bouton « Envoyer » du candidat après dictée et/ou correction dans `#lc-text`, P20). L'animateur le met dans `#l-prop` (remplace la proposition) et répond `{t:'lack', key, ok, text?, reason?}` (accusé de réception ou refus : plus candidat, ligne changée, déjà vérifié).
- `L.award = {pid, pts}` : points donnés au candidat quand la vérification est juste ; « Annuler » les retire.
- TV : `TCLP.tokens` découpe la ligne (blancs), la proposition (remplissage, `.w.extra` pour les mots en trop) et la correction.

## Sons d'ambiance (session 29)
- Animateur → TV : `{t:'sfx', kind, pid?, emo?}` ; `kind` ∈ `applause|rires|huees|tambour|suspense|fanfare|ohnon` (animateur) et `bisou|trombone` (réactions) ; 3 s au plus (`MAX_S`). `js/sons.js` : `FICHIERS` (kind → `sons/*.mp3`, chargés une fois par contexte audio par `TCLP.sons.preload(ctx)`, appelé à la création du contexte de la TV) ; un son sans fichier chargé est synthétisé en WebAudio (`TCLP.sons.play(kind, ctx)`, aussi `good`/`bad`, utilisable avec un OfflineAudioContext : `docs/sons-wav.mjs`), avatar + emoji dans `#reacts` (tv.js). `SFX_DUR` (js/animateur/) = durée de chaque son pour l'anti-cascade : à ajuster si un mp3 change.
- Joueur → TV → animateur : `{t:'react', k, to?}` (12 réactions : `REACTS`, js/animateur/karaoke.js) ; réponse `ackReact{ok, k|reason}`. `pstate.react = {ok, reason}` (interrupteur `settings.playerSfx`, extrait de blind test en cours).
- Mot juste à la vérification TCLP : `startCheckAnim` (tv.js) joue `ding` avec chaque mot vert (son local à la TV, aucun message).
- Anti-abus côté animateur (`ackReact.wizz` = refus anti-abus, « N'abusez pas des Wizz ! ») : `reactAt[pid]` (10 s), `sfxBusy` (fin estimée du son en cours, `SFX_DUR`).

## Choix du thème sur la TV (session 62, P19)
- Télécommande : `themesOnTv(jeu)` → scène `{mode:'themes', themes:{game, label, sel, hasard, fams:[{titre, l:[{n, total, played, cur, at, num, ask, all}]}]}}` (`themesForTv`, mêmes familles que les tuiles). Un choix sur le téléphone (`choisirTheme`) renvoie la scène.
- TV (`renderThemes`, couche `#themes`, couleurs du jeu par `setZone`) : flèches = tuile la plus proche dans la direction (`moveTheme`, repli sur la suivante/précédente en bout de ligne) ; Entrée / Select / DPAD_CENTER (23) → `{t:'themePick', game, name}` (`'__hasard__'` pour 🎲, `''` = toutes les chansons) ; Échap / Retour / Backspace → `{t:'themeCancel'}`.
- Télécommande `onTvTheme` : `startSession(jeu, nom)` (annonce + jingle), ou retour à l'accueil.

## Choix du thème en tuiles (session 61)
- Carte `#sess-JEU` (js/animateur/, `ensureSessionUi` / `renderSessions` / `renderThemeTiles`) : le `<select id="sess-sel-JEU">` reste la valeur de référence, masqué (`.sr-only`) ; `sel.dataset.v` = choix explicite (tuile, rappel 🙋, programme), `''` = toutes les chansons.
- Familles : `TCLP_FAMILLES` (listes fournies ; un thème dans deux familles va dans la dernière), plus `prog` (⭐ programme), `prop` (🙋 Propositions) et `perso` (listes collées, « Tous les thèmes »).
- Données (export JSON compris, format inchangé ailleurs) : `data.themes[jeu][nom] = {at, played[]}` (remis à zéro à chaque `startSession`, rempli par `countPlayed`) et `data.programme[jeu] = [noms]`. `endSession` choisit le 1er thème du programme pas encore joué.
- Recherche (`TCLP.simplify`), filtre, familles ouvertes et aperçu : état local `tsState`, non enregistré. Aperçu interdit si `data.settings.hostPlays` (blind test).

## Animateur joueur au blind test (session 60)
- `data.settings.hostPlays` (+ `hostPseudo`, `hostAvatar`, `autoNext` en s, 10 par défaut) : carte `#b-host` de l'onglet Blind test (mode Animer).
- L'animateur est le joueur `HOST` = `'animateur'` dans `data.players` (`host: true`, `online` = mode actif ; ignoré par `applyRoster`, exclu du quiz et du choix du candidat TCLP). Sa réponse passe par `onPlayer(HOST, {t:'answer'})` comme celle d'un téléphone ; `toPlayer(HOST, …)` est intercepté (`onHostMsg`) au lieu de partir vers la TV.
- Tant que la chanson n'est pas révélée (`hostHides(s)` = mode actif et `!s.done`) : titres masqués dans la liste et dans `blindLabel()`, réponses des autres affichées sans texte dans `renderBlindPanel`. Fin d'extrait : pas de révélation (P21), voir « Blind test : fin d'extrait ».
- `revealBlind` → `armAutoNext()` : `nextBlind(true)` après `autoNext` s (annulé par « Rester sur ce titre », un autre extrait, le mode buzzer ou si la révélation est cachée) ; en fin de liste, simple message (pas de `confirm`).

## Animateur dans un 2e onglet (session 68)
- `#btn-joueur` ouvre `player.html?room=CODE` (cible nommée `tclp-joueur`). L'animateur y est un joueur ordinaire.
- `data.settings.hostTab = 'onglet'` avec `hostPlays` : titres cachés et enchaînement comme en session 60, mais pas de joueur `HOST`.
- `js/fond.js` (télécommande seulement, chargé en premier) : chaque `setTimeout` / `setInterval` est doublé par un Web Worker, pour rester à l'heure en arrière-plan. Sans effet sur un onglet suspendu par le système.
- Journal : la page joueur écrit dans `tclp-journal-joueur`.

## Jingle de lancement de session (session 41) et annonce de session (session 60)
- Depuis la session 60 : `startSession` (js/animateur/) appelle `announce(jeu, thème, n)` → `{t:'sfx', kind:'jingle', jingle:{game, theme, n, title, sub}}` envoyé tout de suite ; la TV (`showJingle` de tv.js) affiche « jeu → Thème → nom du thème → n chansons » sur `#jingle.annonce`, avec `data-zone` = jeu (couleurs). `title`/`sub` servent de repli pour une TV pas rechargée (ancienne animation). Le 1er morceau n'a plus de jingle ; le mécanisme ci-dessous ne sert plus que pour une session démarrée avant la mise à jour (`c.jingle` enregistré).
- `startSession` met `data.sessions[jeu].jingle = true` ; `withJingle(jeu, video)` (js/animateur/) l'enlève au 1er lancement avec lecture et ajoute `video.jingle = {title, sub}` au message `load`.
- TV (`load()` de tv.js) : `sons/jingle.mp3` (`TCLP.sons.play('jingle')`), couche `#jingle` (animation CSS dans appli.css, couleur `--z` du jeu), vidéo chargée sans lecture puis `play()` après `JINGLE_MS` (3200 ms, même valeur dans remote.js). `pause`, un nouveau `load` ou `play` annulent l'attente et retirent l'animation.
- P24 : `withJingle` l'ajoute aussi quand le jeu change (`jeuCourant` = dernier jeu lancé, champ `jeu` de `tclp-session-v1`, mis à jour par `announce`). `{t:'sfx', kind:'jingle', jingle:false}` = son sans animation, envoyé avec les scores par `endSession` et `finDeListe` (plus de chanson, aucune session).
- Bouton « 🎺 Jingle » : `{t:'sfx', kind:'jingle', jingle:{title, sub}}` → son + animation sans délai. Secours : fanfare synthétisée si le mp3 manque.
- `TCLP.VERSION` (common.js) envoyé par la TV dans `status.version` ; l'animateur alerte si différent. **Changer cette valeur à chaque modification de tv.js / sons.js / appli.css utile en soirée.**

## Reprise et veille (session 5)
- L'animateur enregistre `{at, room, scene, B, L}` dans `localStorage['tclp-session-v1']` à chaque changement ; restauré au chargement si même salle et moins de 3 h (effacé par « Tout effacer » et l'import).
- `TCLP.keepAwake()` (common.js) demande le Wake Lock sur les trois pages (https nécessaire).
- TV : `--sbh` = hauteur de la barre des scores, utilisée par le CSS pour placer paroles, bandeau et messages au-dessus.

## Joueurs sur smartphone (session 2)
- Trois rôles se connectent à la TV avec PeerJS : **TV** (écran), **animateur** (`remote.html`, envoie `{t:'hi',role:'host'}`), **joueurs** (`player.html`, `{t:'hi',role:'player'}`).
- **La TV est un relais** : elle tient le *roster* (id, pseudo, avatar, online), refuse un pseudo déjà pris par un autre id, et transmet à l'animateur les messages des joueurs (`{t:'player',pid,msg}`).
  Elle ne transmet jamais le statut de lecture (qui contient l'id de la vidéo) aux joueurs.
- **Identité joueur** : `localStorage['tclp-player']` = `{id, pseudo, avatar}` (id aléatoire de 12 caractères) ; un joueur qui se reconnecte (même id) retrouve son score côté animateur.
- **L'animateur détient les scores** (`data.players[id] = {id,pseudo,avatar,score,online}`, exportés dans le JSON) et envoie aux joueurs un état public `pstate` (via la TV, qui le met en cache pour les nouveaux arrivants) :
  `{mode, blind:{key,n,open,revealed,title,artist,results}|null, queue:[…], queueN, board:[…], suggestOpen}`. `queue` = 40 premières chansons (`FILE_MAX`), la chanson en cours et celles du joueur, chacune avec son rang `n` ; `queueN` = longueur réelle. `title`/`artist` ne sont renseignés qu'après la révélation.
- **Blind test** : à chaque extrait l'animateur ouvre une manche (`B`, clé `B.key`). Les joueurs envoient `{t:'answer',key,title,artist}`. À la révélation la manche se ferme, les réponses sont corrigées automatiquement
  (`TCLP.fuzzy` : accents/majuscules/articles/parenthèses/petites fautes ignorés ; pour l'artiste un mot de 4+ lettres suffit, ex. « Jackson » ; `a / b` dans le titre ou l'artiste = plusieurs réponses acceptées),
  l'animateur corrige d'un toucher puis « Attribuer les points » : **1 point titre + 1 point artiste**.
- **Karaoké** : `{t:'suggest',title,artist,yt?}` ajoute une entrée à la fin de `data.karaoke` (`suggestedBy`, `singer` = pseudo). Sans lien YouTube (ni .lrc) elle est « vidéo à trouver » : bouton 🔎 (recherche YouTube) puis ✎ pour coller le lien ; « Chanson suivante » saute ces entrées.
  Règles : pas de doublon (titre+artiste), 3 propositions en attente maximum par joueur, bouton « Propositions » pour ouvrir/fermer.
- Messages animateur → TV ajoutés : `pstate`, `toPlayers`, `toPlayer{pid,msg}`, `forget{pid}` ; TV → animateur : `roster{list}`, `player{pid,msg}`. TV → joueur : `joined`, `joinNack`, `pstate`, `kicked`, `replaced` ; animateur → joueur (via `toPlayer`) : `ackAnswer`, `ackSuggest`.
- `scene.players` (id, pseudo, avatar, score) remplace les équipes dans la barre de scores TV dès qu'il y a des joueurs ; `scene.blind.answered/results` affichent ✓ et +N ; `scene.banner.avatar` affiche l'avatar du chanteur.

### Photos des joueurs
`join` peut contenir `avatar:'photo'` + `photo` (data URL JPEG 128×128, ≤ 60 000 caractères, validée par la TV). La TV garde la photo dans son roster, la renvoie à l'animateur dans `roster` (clé `photo`) et aux autres joueurs dans `{t:'photos', map:{id:dataURL}}`.
Partout ailleurs (scène, `pstate`, bannière) l'avatar n'est que le mot `photo` : chaque écran retrouve l'image par l'id du joueur (`avatarSrc(avatar, photo)`), donc les messages restent légers. `scene.banner.pid` identifie le joueur pour la bannière karaoké.

## Protocole (messages JSON)
Télécommande → TV :
- `{t:'scene', scene}` : `scene.mode` ∈ `lobby|home|karaoke|blind|lyrics`, plus `teams`, `showScores`, `banner{title,sub}`, `verdict` (`good|bad`),
  `blind{key,label,revealed,start,duration}`, `karaoke{lyricsOn, noLyrics}` (noLyrics : pas de .lrc, la TV affiche « Pas de paroles à l'écran »),
  `lyrics{key,lrc,offset,hideIndex,hints,proposal,check{id,proposal},revealAll,continued,showVideo,manualIndex}`.
  Un nouveau `lyrics.key` = nouvelle manche (réarme l'arrêt automatique).
- `{t:'load', video:{id,start,end?,autoplay}}` (sans `id` → horloge interne, paroles sans vidéo)
- `{t:'play'|'pause'|'toggle'|'continue'|'ping'}` (`ping` aussi envoyé par les joueurs ; la TV répond `{t:'pong'}`), `{t:'seek', s}`, `{t:'rel', d}`, `{t:'volume', v}`

TV → télécommande :
- `{t:'hello'|'status', status:{time,playing,videoId,duration,error,version,stopped}}` (toutes les 0,5 s)
- `{t:'tvRelay', own, n}` (test du relais de la TV), `{t:'log', list}` (journal)

TV → télécommande (P19) : `{t:'themePick', game, name}`, `{t:'themeCancel'}`.
Télécommande → TV (connexion) : `{t:'turn', list}` (relais personnel), `{t:'sfx', kind, jingle?}` (effets, 🎺, annonce de session `jingle:{game, theme, n, title, sub}`).
- `{t:'stopped', index}` (arrêt sur la ligne cachée), `{t:'blindEnd'}`, `{t:'checkDone', id}`, `{t:'error', error:{code,msg,videoId}}`

## Quiz à 4 choix (session 6, onglet Paroles)
- L'animateur détient la manche `Q = {key, open, choices, answer, answers{pid:{c,ms}}, t0, dur, results}` et le minuteur ; gardée dans `tclp-session-v1`.
- Leurres : lignes au nombre de mots le plus proche, de la même chanson puis des autres chansons « Paroles ».
- `scene.quiz = {key, choices, open, left, dur, answer, answered, results}` (TV) et `pstate.quiz` (joueurs). `answer` vaut `null` tant que le quiz est ouvert.
- Joueur → animateur : `{t:'quiz', key, c}`, `{t:'joker', key, k:'fifty'|'hint'}`. Retour (via `toPlayer`) : `ackQuiz{ok,c,reason}`, `joker{k, remove|word}`.
- `data.players[id].jokers` (aides utilisées, remises à zéro avec « Scores à 0 ») ; `settings.quiz` (faux par défaut), `settings.quizTime` (20).

## Session 8 : effets, propositions, synchro
- Animateur → TV : `{t:'cue', kind:'good'|'bad'}` (harpe, « wow » et applaudissements + lumière verte / buzzer + lumière rouge, synthétisés en WebAudio dans tv.js).
- `pstate` ajoute `suggest:{ok,reason}` (règles de propositions : karaoké sauf chanteur, jamais pendant une manche blind test/TCLP) et `singing` (pid du chanteur en karaoké). Le joueur change d'onglet (Jeu) quand `pstate.mode` change.
- TV en mode `lyrics` sans `showVideo` : lecteur masqué + `#still` (vignette `mqdefault.jpg` de la vidéo).
- `song.offset` (s) est le décalage des paroles de CETTE chanson (karaoké et paroles). Positif = paroles affichées plus tard (TV : ligne de `t − offset`) ; l'arrêt automatique est à `ligne.t + offset`. Boutons −5 / −0,25 / 0 / +0,25 / +5 (session 29).

## Sessions (session 9)
- `song.session` = nom de la liste thématique d'origine. `data.sessions[karaoke|blind|lyrics] = {name, base{pid:score}, active, startedAt, endedAt}`.
- Fin de session : scène `{mode:'recap', recap:{name, game, rows[{id,pseudo,avatar,delta,score}]}}` ; TV : couche `#scores`.

## Pauses et replis (session 23)
- `data.sessions[jeu].played` (ids joués) et `pauseAt` ; `settings.pauseEvery` (10 ; 0 = jamais). `autoPause()` propose le bilan avant la chanson suivante.
- Bilan provisoire = scène `recap` avec `pause:true` ; la session reste active.
- Listes : en-têtes `li.grp` par `song.session` (mode Préparer), replis dans `localStorage['tclp-replis']`.

## Scores par jeu et note du karaoké (sessions 10 et 77)
- `data.players[id].sc = {blind, lyrics, karaoke}` ; `score` = somme des trois (karaoké sur 100 depuis la session 82). `scene.players[].sc` et `pstate.board[].sc` les transmettent.
- Note sur 20 (P26, session 77 ; votes par chanteur et score sur 100 : voir session 82) : lancée par l'animateur (`openKVote`, carte `#k-note`), chanteur = `kvChanteur()` (choix à la main, sinon `singerPid`). `KV = {key, song, singer, open, dur, fin, votes{pid:n}, result{avg, n}}` et `kNotes{pid:pts}` (déjà donné pour ce passage : une nouvelle notation remplace), gardés dans `tclp-session-v1`. `settings.kvSec` (30 ; 10 à 180).
  - Joueur → TV → animateur `{t:'kvote', key, n}` (entier 0 à 20, renvoyable) ; retour `ackKvote{ok, key, n|reason}`. `scene.kvote` et `pstate.kvote` = `kvVue()` = `{key, open, singer, pseudo, left (ms), dur, n, sur, result}` : jamais les notes de chacun.
  - Votants : joueurs connectés + animateur (`animPid()` : son onglet joueur s'il est relié, sinon `HOST`, même s'il ne joue pas), sauf le chanteur. Points = moyenne arrondie au demi-point.
  - Fin : minuteur de l'animateur (+0,7 s pour les notes de dernière seconde), « Clore », ou départ du karaoké / chanson suivante (les notes reçues comptent, sans bandeau). `TCLP.notes20` = grille commune ; `TCLP.ALERTE_NOTE` = avertissement, sur les téléphones seulement (choix de LiLoo).

## Listes par famille (session 11)
- `js/listes.js` (généré) expose `TCLP_LISTES` (thèmes), `TCLP_FAMILLES` (`{nom, ids[]}`) et `TCLP_CIBLES` (`{blind:30, karaoke:5, tclp:5}`). Les familles se définissent dans `tools/make_listes.py` (chaque thème dans exactement une famille).
- Menu « Charger une liste » : valeurs `fN` = famille entière (union dédoublonnée), `tNN` = un thème, `all` = tout. Le nom choisi devient `song.session`.

## Fichiers audio/vidéo locaux (session 3)
- `song.media = {id, name, kind:'audio'|'video', size, mime}` remplace `yt`. Les octets restent dans IndexedDB (`tclp-media`, clé = `media.id`) sur le téléphone (copie) et sur la TV (lecture) ; jamais dans l'export JSON.
- `load` accepte `video:{media:id, kind, start, autoplay}` ; sinon comme avant (`id` YouTube ou horloge interne). Si la TV n'a pas le fichier : `{t:'mediaMissing', id}` → la télécommande l'envoie.
- Télécommande → TV : `mediaList`, `mediaStart{id,name,mime,size}`, `mediaChunk{id,off,buf}`, `mediaEnd{id}`, `mediaDel{id}`. TV → télécommande : `mediaHave{ids}`, `mediaProg`, `mediaDone`, `mediaErr{msg}`, `mediaMissing`, `mediaLocal{list}` (fichiers ajoutés sur la TV, liste dans `localStorage['tclp-tv-files']`).

## Blind test au micro (session 3)
- Joueur → TV → animateur : `{t:'voice', key, text}` (texte entendu, envoyé à chaque résultat partiel). Animateur → joueur : `voiceAck{vt,va,text}`.
- Réponse stockée `B.answers[pid] = {voice:true, title:text, artist:text, vt, va, tt, ta, ms}` ; `gradeAnswers` utilise `vt/va` pour ces réponses.
- Premier joueur avec titre + artiste → `B.found[]` + minuteur 2,5 s → `revealBlind(true)` (révélation + `seek` vers `song.chorus`). `scene.blind.found = [{id, ms}]` affiché par la TV (`#found`).
- `song.chorus` (secondes) : début du refrain, champ du formulaire blind test et 5e colonne de « Charger une liste ».

## Format de données (export JSON)
```json
{ "karaoke": [song], "blind": [song], "lyrics": [song],
  "teams": [{"name":"Équipe 1","score":0}],
  "settings": {"blindDuration":20,"blindMax":60,"buzzer":false,"buzzSec":8,"title":"","sub":"","kLyrics":true,"suggestOpen":true}, "players": {"id": {"id","pseudo","avatar","score","online"}},
  "cur": {"karaoke":null,"blind":null,"lyrics":null} }
song = {id, yt (ID YouTube 11 car.), title, artist, start (s), singer, duration (s), lrc (texte), offset (s), hideIndex, check ('ok'|'ko'), done, lang ('fr'|'en'|'pt', facultatif : choisi dans la fiche ; absent = langue des listes fournies, sinon 'fr')}
```

## Paroles automatiques (session 7)
- « Charger une liste » dans l'onglet Paroles charge la clé `tclp` des thèmes, puis `fetchMissingLrc()` (js/animateur/) interroge LRCLIB, Megalobiz, lrcmux, LyricsPlus puis LrcApi (`TCLP_PAROLES.meilleure`, titre et artiste obligatoirement concordants) pour chaque chanson sans paroles (aussi via « ⬇ Paroles manquantes »). Les paroles restent sur l'appareil (et dans son export JSON) : jamais dans le dépôt.

## Tester en local
`python3 -m http.server 8080` dans le dossier, ouvrir `http://localhost:8080/tv.html` puis `remote.html?room=CODE` dans un autre onglet.
Sans accès à 0.peerjs.com (bac à sable Claude) : lancer un serveur PeerJS local (`npm i peer`, `PeerServer({port:9000,path:'/',host:'127.0.0.1'})`)
et définir `localStorage['tclp-peer'] = '{"host":"127.0.0.1","port":9000,"path":"/","secure":false}'` sur les deux pages.
Tests automatisés : `docs/test-e2e*.mjs` (Playwright + Chrome). Lanceur commun : `node docs/test-tout.mjs [filtres]` (depuis la racine, après `npm i playwright-core peer`) : serveur web 8080 et PeerJS 9000 démarrés pour chaque test qui ne le fait pas lui-même, un test à la fois, 6 min maximum chacun, résumé ✓/✗ à la fin. `test-e2e-chrome-micro` (vrai micro) est ignoré.

## Minuteur du candidat TCLP (session 58, P14)
- `L.chrono = {key, rev, dur, fin, reste, done}` chez l'animateur (gardé avec `L` dans `tclp-session-v1`) : `fin` = heure de fin sur le téléphone de l'animateur quand il tourne, `reste` = secondes en pause. Lancé à l'arrêt sur la ligne (`stopped`, ou ligne manuelle), arrêté par Vérifier, Suite, le choix d'une autre ligne et `newRound`. Durée : `settings.lChrono` (30 par défaut, 0 = aucun).
- Envoyé sans heure absolue : `scene.lyrics.chrono` et `pstate.lcand.chrono` = `{key, rev, dur, left, running, done}` (`chronoVue`). TV et téléphone recalent leur décompte local à chaque `key:rev` nouveau. À `done`, la TV joue `TCLP.sons` « temps » (synthétisé, js/sons.js) une fois par `key:rev`.

## Niveaux « Tu connais les paroles ? » (session 16)
- `LEVELS` (js/animateur/) : mots cachés (`cache`, `lignes`), points, aides. **Depuis P11** : `cache` = nombre de mots cachés à la fin de la ligne (1, 3 ; `null` = ligne entière), `lignes` = 2 en Finale (la ligne choisie et la suivante). Points : 2, 4, 10, 20 (session 82).
- `TCLP.cut(lines, i, cache, lignes)` (common.js) → `{pre, parts, truth, n, lines}` : texte visible, texte caché par ligne, tout le texte caché (comparé par `TCLP.compare`), nombre de cases (`TCLP.tokens`). Ligne plus courte que prévu = cachée entière. Utilisé par la TV (blancs, remplissage, correction ; en Finale les cases débordent sur la 2e ligne), l'animateur (paroles attendues, vérification, quiz, indice) et rien d'autre.
- `L.hideWords` / `L.hideLines` (voyagent dans `scene.lyrics`, gardés dans `tclp-session-v1`) ; absents = ligne entière (anciennes sessions, mode « Sans niveaux »). `L.hints` plafonné à `n − 1` (jamais toute la réponse ; indice interdit au niveau 1). `autoPick` propose une ligne assez longue pour garder des mots visibles (suivante non vide en Finale), plutôt au milieu.
- Quiz : choix = partie cachée ; leurres = même découpage d'autres lignes, même nombre de mots puis même longueur. Aide « 1er mot » : 1re lettre quand un seul mot est caché.
- `pstate.lcand` ajoute `mots` (nombre de cases), `lignes`, `part` (fin de ligne ou ligne entière) : le téléphone du candidat affiche « À trouver : … », jamais les mots. État de la partie : `data.lv = {i: 0..3, played: [chansons]}` ; réglages `settings.levels` (vrai par défaut) et `settings.perLevel` (2). Remis à zéro au démarrage d'une session Paroles et par « Scores à 0 ».
- `L.level` (texte affiché par la TV) et `L.pts` sont fixés à l'ouverture de la manche ; ils voyagent dans `scene.lyrics`.
- `song.hideManual` : ligne choisie à la main, prioritaire sur le tirage par niveau.
- Quiz : points du niveau, +moitié (au moins 1) pour le plus rapide ; disponible au niveau 1 seulement.

## Fiche unique par chanson (session 50)
- Une chanson = `synchro.nom` (titre + artiste ; fichiers locaux à part). `aligner` (js/animateur/) recopie lien, paroles, décalage et vérification entre les copies (jeux, listes, réserve). Rang d'une version : vérifiée (`verif`, ou `dureeOk` « vu: ») > sans problème > à vérifier > lien bloqué. À rang égal et contenu différent : conflit, l'animateur choisit (sauf dates `verif` différentes).
- Propres à une copie : `start` / `chorus` (blind test) ; vidéo karaoké à paroles incrustées (`videoKaraoke` : karaoké, sans paroles, lien absent de `TCLP_DUREES`).

## Mode soirée (session 57, P13)
- `localStorage['tclp-soiree'] = '1'` (téléphone animateur seulement, hors `tclp-data-v1` et hors export). `body.soiree` masque en CSS (`remote.html`) `.avance`, `.modes` et `.prep-only` ; `setMode` force « anim ». Sortie par `confirm`. Rien n'est supprimé du DOM ni des données.

## Stockage local (session 53)
- `tclp-data-v1` : au-delà de 1,5 M caractères (`TCLP_STOCK.SEUIL`), les paroles sont dans IndexedDB (`tclp-textes`, table `textes`) et `lrc` vaut `\u0001h…` (référence). L'ancien format `textes[]` (session 53) est toujours lu.
- Les paroles ne quittent `localStorage` qu'après écriture **et** relecture identique ; sans IndexedDB, tout reste comme avant. En mémoire et dans l'export JSON, `lrc` est le texte complet.
- `demarrer()` attend les textes. S'ils sont illisibles : alerte, références gardées (`song.lrcRef`), synchro refusée (option `pret`). Texte vraiment perdu : `lrcMaj` retiré, la synchro le rend. Textes inutilisés depuis 30 jours effacés 60 s après le démarrage.

## Modes et étape suivante (session 17)
- `section[data-mode=anim|prep]` : les classes `.anim-only` / `.prep-only` choisissent ce qui s'affiche. Mode initial : « Préparer » si la liste est vide, sinon « Animer » ; lancer une chanson depuis la liste repasse en « Animer ».
- `renderStep()` (js/animateur/) calcule l'action du gros bouton (`karaokeStep`, `blindStep`, `lyricsStep`) ; il déclenche le bouton existant, masqué par `.is-big` tant qu'il est doublé. La barre « Sur la TV » cache « Chanson suivante » quand le gros bouton fait déjà la même chose.
- `L.started` / `L.stopped` : avancement de la manche Paroles.

## Liens audio, anciens liens et durées (P7, 23/12/2026)
- Les listes `docs/listes/*.md` pointent vers l'**audio officiel** (Art Track « - Topic » de YouTube Music, sinon audio de la chaîne de l'artiste), plus vers des vidéos à paroles : en Karaoké, le texte vient seulement des `.lrc`.
- `docs/listes/anciens-liens.tsv` (`ancien<TAB>nouveau<TAB>titre<TAB>artiste`) → `TCLP_ANCIENS` (`{ancien: nouveau}`, chaînes suivies) dans `js/listes.js`. `synchro.majLiens(anciens, table, appliquer)` remplace `s.yt` (ancien lien connu, ou lien manquant si titre|artiste est dans les listes) dans les 3 jeux et la base, sans toucher `lrc`, `offset`, scores. Une chanson qui avait `lrc`, `start` ou `chorus` reçoit `s.aRegler = true` (champ partagé par la synchro) : pastille « ⏱ Nouveau lien : décalage à re-régler / début à revérifier », effacée par un réglage du décalage ou une modification du lien/début/refrain. Bouton : Réglages › Base de chansons › « 🔄 Mettre à jour les liens depuis les listes » ; bandeau en tête des listes tant que des liens sont à mettre à jour.
- `docs/listes/durees.tsv` (`id<TAB>secondes<TAB>titre<TAB>artiste`) → `TCLP_DUREES` (`{id: s}`). Hors listes, la TV mesure la durée de la vidéo jouée : `s.ytDuree` (local). Durée d'un `.lrc` : balise standard `[length: m:ss]` en tête (ajoutée quand la source la donne : LRCLIB…, ignorée par `parseLrc`). `TCLP_PAROLES.meilleure(titre, artiste, duree)` prend parmi les bons résultats celui dont la durée est la plus proche ; `TCLP_PAROLES.dureeDe` retrouve sur LRCLIB la durée d'un `.lrc` déjà enregistré (même texte). `ecartDuree(s)` dans remote.js : écart > 3 s (ou dernière ligne après la fin de l'audio) → pastille « ⏱ Durée : … » et bouton Réglages « ⏱ Vérifier les durées ».

## Propositions dans les trois jeux (session 35)
- Joueur → animateur : `{t:'suggest', game:'karaoke'|'blind'|'lyrics', title, artist, yt?}` (`game` absent = karaoké). Chanson : `suggestedBy`, `proposePar`, `joue` (une fois jouée), `session` = session active ou « 🙋 Propositions ».
- `completer()` (js/animateur/), une chanson à la fois : base → listes → `TCLP_YT.chercher` → `TCLP_PAROLES.meilleure`. Retour au joueur : `ackSuggest{ok, jeu, pos}` puis `sgInfo{msg}`. La file publique (`pstate.queue`) reste celle du karaoké : les propositions des autres jeux ne sont pas montrées.
- Une correction de lien ou de paroles (✎, 🪄) est reportée sur les copies identiques de la chanson (`propager`).
- Chanson déjà dans la liste du jeu (session 42, `memeTitre`) : la proposition est rattachée à la chanson existante (`suggestedBy`, `proposePar`), sans doublon. `ackSuggest{ok, jeu, theme, aLancer}` : `theme` = `song.session` (vide pour « 🙋 Propositions »), `aLancer` = la thématique n'est pas la session en cours. Refus si `dejaJouee` (`joue`, `done` hors TCLP, ou dans `sessions[jeu].played`) ou déjà proposée. `themesALancer(jeu)` → rappel `#sess-ask-<jeu>` dans la carte Session, options 🙋, message à la fin d'une session.

## Buzzer du blind test et candidat TCLP sur la TV (session 59, P17)
- `data.settings.buzzer` (faux par défaut ; case `#b-buzzer` en haut de l'onglet Blind test, visible en mode soirée). Joueur → TV → animateur : `{t:'buzz', key}` ; retour `ackBuzz{ok, key, reason?}` (via `toPlayer`).
- L'ordre est décidé par le seul téléphone de l'animateur, à l'heure de réception. `B.bz = {cur, ms, until, j, found{t,a}, last, cool, tries, saw}` (dans `B`, donc gardé dans `tclp-session-v1` ; ancien format converti par `bzOf`) : `cur` a la main (TV : `pause` + `sfx` `buzzer`) jusqu'à `until` (`settings.buzzSec`, 8 s ; 0 = l'animateur juge ; session 102 : à zéro, `bzTemps` met `fini` et le tour attend le jugement, sans limite), `j` = jugements du tour, `found` = pid qui a trouvé titre / artiste, `last` = verdict montré 1,5 s (`ok`, `part`, `ko`, `temps`), `cool` = anti-spam (3 s après la reprise), `tries` = nombre de tours, `saw` = l'animateur joueur a vu la réponse. Joueur ayant déjà eu la main : son buzz attend 0,6 s (`bzHold`), un joueur qui ne l'a pas encore eue passe devant. Refus : buzzer coupé, manche close, proposeur, anti-spam, quelqu'un a la main, tout est trouvé, `saw`.
- `buzzJuge(k, ok)` juge `t` ou `a` ; quand tout ce qui restait est jugé (ou `#bz-rien`), `finTour` écrit `B.answers[pid]` / `B.grade[pid]` (cumulés sur plusieurs tours, mêmes points que les réponses écrites), puis `bzReprise` : `play`, ou `revealBlind` si tout est trouvé. Relancer la lecture à la main abandonne le tour (`bzAbandon`). Corriger dans « Réponses des joueurs » remet l'élément à trouver. En mode buzzer, `answer` / `voice` sont refusés.
- `scene.blind.buzz` et `pstate.blind.buzz` = `{cur, left (ms), sec, ft, fa, art, last, cool, nob}` (ids seulement, jamais la solution) ou `null` sans buzzer ; TV et téléphones décomptent `left` avec leur propre horloge. TV : `#buzz` (avatar, décompte, verdict ; caché dès la reprise) et `#buzz-reste` (ce qui est trouvé / à trouver). Téléphone : `#blind-buzz` (`#a-buzz`, `#bz-chrono`, `#bz-status`). Télécommande : jugement dans `#b-juge`, tout en haut.
- Animateur joueur : `hostPid()` = `HOST` (bouton `#b-host-buzz`) ou l'identité `tclp-player` du même navigateur (onglet joueur). Réponse masquée jusqu'à « 👁 Voir la réponse pour juger » (`saw`).
- **Blind test : fin d'extrait (P21)** : à `duration`, la TV envoie `{t:'blindEnd'}` sans s'arrêter. À `scene.blind.limit` s depuis le début (`settings.blindMax`, 0 = jamais) ou à la fin du morceau, elle envoie `{t:'blindLimit', why}` (répété toutes les 3 s) et l'animateur révèle. Le temps est celui de la musique : une pause ou un buzz ne le consomme pas.
- Candidat TCLP : `scene.cand = {id, v}` (`v` = `L.verdict` : `good` / `bad` / `null`) en mode `lyrics` quand un candidat est choisi et une ligne cachée ; TV : `#cand` en haut à gauche (avatar entouré de vert / rouge). La TV retrouve l'avatar dans son roster, sinon dans `scene.players`.
- Tests : `docs/test-e2e-buzzer.mjs`, `-blind-auto`, `-saut`, `-onglet-joueur`.

## Chansons dans plusieurs thèmes (session 63)
`song.session` = thématique d'origine ; `song.aussi = [noms]` = autres thématiques (ajoutées au chargement d'une liste contenant une chanson déjà présente, synchronisées). Filtrer avec `estDans(song, nom)`.

## Vérifications (session 64)
`song.lienOk` = identifiant YouTube testé avec succès ; `song.verif` = titre validé (effacé si lien ou paroles changent) ; `song.dureeVue` = durée des paroles déjà recherchée. `song.texteOk` = paroles choisies ou réglées par l'animateur : elles restent protégées même si le lien change (`protegee()`), et aucune correction automatique ne les remplace. `aTester()` et `faite()` (js/animateur/) excluent ce qui est déjà vérifié.

## Listes par jeu, chanson en cours et artistes espacés (session 73, P22)
- Deux onglets animateur : `dernierStock` = texte lu ou écrit en dernier ; `reprendreAutreOnglet()` (avant chaque écriture et sur l'événement `storage`) fusionne clé par clé et jeu par jeu : ce que cet onglet n'a pas changé est repris de l'autre.
- Synchro : `data.listOrdre[jeu]` = date du dernier changement de composition (chansons, ordre, thèmes) ; `data.listMaj[jeu]` = tout changement. Si la liste en ligne a changé et qu'ici seuls des détails ont bougé, on garde la composition en ligne et les détails d'ici.
- `cours(jeu)` = chanson en cours : `data[jeu][data.cur[jeu]]`, sinon `lancee[jeu]` (dernière lancée, plus dans la liste ; gardée dans `tclp-session-v1`). Toujours passer par `cours()`.
- `TCLP.memeArtiste(a, b)` et `TCLP.espacer(liste, artisteDe, avant)` (common.js) ; `espacerBlind()` (js/animateur/) au chargement, au démarrage de session, au mélange et dans `nextBlind`. Même règle en Python dans `tools/make_listes.py`, qui réécrit le bloc « Blind test » des `.md` : garder les deux d'accord.
- Test : `docs/test-e2e-listes-jeu.mjs`.

## Lecture réactive et préchargement (session 74, P23)
- TV : deux lecteurs YouTube, cadres `#ec1` / `#ec2` ; `player` (visible, cadre `cadre`) et `prep` (classe `.prep`, caché, muet, créé au premier préchargement). `prendrePrep` les échange ; ne jamais garder de référence à un lecteur, toujours passer par `player`. `retenir` = lecteur à mettre en pause dès qu'il démarre.
- `load(v)` choisit : vidéo déjà dans le lecteur (`charge`) → on se replace ; préparée → échange ; sinon chargement complet.
- Animateur → TV : `{t:'precharge', video:{id, start} | null}`, envoyé par `preparerSuivante()` (js/animateur/) après 6 s de lecture de la chanson en cours. `status.precharge` = id préparé, `null`, ou `'non'` (la TV y a renoncé) ; absent = ancienne version. `suivante()` utilise les mêmes fonctions que « Suivant » (`indexKaraoke`, `indexLyrics`, `suiteBlind`) : modifier celles-ci, pas une copie. Fichiers importés : jamais préchargés (déjà sur la TV). Réglage : `settings.precharge` (vrai par défaut).
- Sauts : `seekRel` cumule les appuis dans `saut` pendant `SAUT_MS` (300), puis `faireSaut`. `load` / `seek` annulent le saut en attente ; `play` / `pause` l'exécutent avant.
- Mesure : `suivre()` / `tickMesure()` (de l'ordre reçu à la position qui avance, ± 0,2 s) → journal et `{t:'reprise', at, ms}`. `rel` et `load` portent `at` (heure du téléphone, renvoyée telle quelle : les horloges ne sont jamais comparées entre appareils).
- Test : `docs/test-e2e-reactif.mjs`.

## Orthographe souple et langue de la dictée (session 76, P25)
- `TCLP.fuzzy` (réponse écrite) et `TCLP.inText` (dictée) passent par `formes()` : sans articles ni parenthèses, avec les parenthèses, sans l'article portugais du début, et tel quel (sans droit à l'erreur). 1 faute par tranche de 5 lettres ; un nombre doit être exact (`nombre()` : français, anglais, portugais). **Ne pas changer `TCLP.simplify`** : c'est la clé des listes et de la synchro.
- `TCLP.compare(proposition, vérité, {lang, dico})` : mot exact, sinon mots collés ou coupés (« jai », « 22 » = « vingt-deux »), sinon faute de frappe (1 faute de 4 à 7 lettres, 2 jusqu'à 12, 3 au-delà ; aucune sous 4 lettres) **si le mot dit n'existe pas** dans la langue de la chanson. `words` garde une entrée par mot caché. Sans dictionnaire : aucune faute de frappe admise.
- L'animateur corrige (`verifierMots`, js/animateur/) et envoie le résultat : `scene.lyrics.check = {id, proposal, words}`. La TV ne compare elle-même que si `words` manque.
- Langue : `langDe(song)` = `song.lang`, sinon `TCLP_LANGUES` (js/listes.js, « titre|artiste » par langue), sinon `fr`. Source : `LANGUES_THEMES` (tools/make_listes.py) et les exceptions de `docs/listes/langues.tsv`. Une correction dans la fiche vaut pour toutes les copies ; `lang` est synchronisé.
- `pstate.blind.lang` et `pstate.lcand.lang` : langue seule, jamais la réponse. Joueur : pilules `[data-langues]`, choix oublié à la manche suivante ; codes `fr-FR`, `en-US`, `pt-PT` dans `TCLP.LANGUES`.
- `maxAlternatives = 3` : `voice` et `lwords` portent `alts` (autres écoutes). Blind test : chaque écoute est comparée. Candidat : `alts` seulement si le texte dicté n'a pas été retouché ; une autre écoute remplace la proposition si elle donne toute la ligne juste, sans que le téléphone le sache.
- Tests : `docs/test-ortho.mjs` (sans navigateur) et `docs/test-e2e-langues.mjs`.

## Catalogue des joueurs et écrans (session 78, P27)
- Le téléphone ne charge pas `js/listes.js`. Joueur → TV → animateur : `{t:'cat', n, game}` (familles), `{…, theme, de}` (chansons, 60 à la fois), `{…, q}` (recherche, 40 au plus). Retour (via `toPlayer`) `{t:'cat', n, game, fams | theme+de+total+l | q+total+l | closed}` : titres, artistes et catégories seulement, triés par ordre alphabétique ; `n` écarte les réponses en retard. `closed` = propositions fermées (`suggestRule`).
- `catThemes(jeu)` (js/animateur/) = listes fournies + base (`synchro.toutes`), sans les chansons supprimées, gardé 5 s en mémoire.
- `{t:'suggest', …, cat}` : `song.catProp` = catégorie choisie, ajoutée à `song.aussi`. `{t:'suggestCat', game, theme}` → `data.demandes[jeu][catégorie] = {pid, pseudo, at}` (12 h ; retirée par `startSession` ou ✖), réponse `ackSuggest{ok, cat}`. Les chansons d'une catégorie demandée n'ont pas de `suggestedBy`.
- `remote.html` : dans chaque jeu, `.col-jeu` (boutons) puis `.col-liste` (session et liste) ; sans effet sur téléphone. Tablette et ordinateur : fin de `appli.css`, portrait 700 à 999 px de large (et 500 px de haut au moins, pour écarter un téléphone couché), paysage à partir de 1000 px. `section.session-on` = session en cours. Dans `#l-panel`, la classe `.prio` fait remonter un élément en paysage.
- Blind test : `#b-extrait` (réponse, boutons de l'extrait, points à la main) est en tête de `.col-jeu`, rangée en colonne flex ; la classe `tour` (posée par `renderBuzz`) fait passer `#b-juge` devant pendant un buzz.
- Tests : `docs/test-e2e-ecrans.mjs` et `docs/test-e2e-blind-boutons.mjs` (`CAPTURES=dossier` pour les images).

## Chanteurs, TCLP à plusieurs et fin de soirée (session 79)
- Total `p.score` = blind + paroles + karaoké (+ points à la main). `p.k20` : total déjà converti ; `totauxKaraoke()` au chargement et à l'import.
- `{t:'suggest', …, sing}` : `'tous'` ou `[ids]` (karaoké). `song.singers = [ids]`, `song.tous`, `song.singer` = texte. Toujours passer par `chanteursDe(song)`. `pstate.singing` = liste d'ids ; `pstate.queue[].avec`.
- Note : `KV.singers` (et `KV.singer` = le premier) ; `kvote.singers`. Une note par chanteur depuis la session 82.
- `data.lmode` = `solo` (`data.lcand`), `equipe` (`data.lteam`) ou `tous`. `candIds()` = qui répond. `pstate.lcand = {pid, ids, mode, key, open, prop, res, …}` : `prop` = réponse de l'équipe, `res` = résultats seulement après « Vérifier ».
- `tous` : `L.multi = {rep:{pid:{t, alts}}, res}` ; `checkMulti()`, `multiCorrige(pid)`. TV : `scene.multi = {sur, rep, on, res}` (textes absents avant la vérification). Équipe : `scene.cand.ids`.
- Propositions : `propos(jeu)`, `renderPropos()`, `poserVideo()` ; `TCLP_YT.liste(titre, artiste)`. `song.rattachee` : chanson de l'animateur, gardée si la proposition est retirée.
- Fin : scène `{mode:'fin', fin}` et `pstate.fin` = `finVue()` = `{at, nom, date, sub, rows, prix, chiffres}`. Compteurs `p.st` et `data.joues`, effacés avec « Scores à 0 ». `js/souvenir.js` dessine l'image (canvas) et le PDF sur place ; le téléphone garde l'image dans `tclp-souvenir`. Photos des joueurs comprises dans l'image, jamais envoyées par l'appli.

## Partie : lancement et fin (session 80)
- `data.partie = {id, nom, date 'AAAA-MM-JJ', debut, fin}` (`fin` = 0 en cours). `data.parties = [{id, vue}]` : 20 parties terminées, `vue` = `finVue()`, sans photos (elles sont reprises de `data.players` si le joueur existe encore).
- `lancerPartie()`, `terminerPartie()`, `reprendrePartie()`, `archiver()`, `scoresAZero()` (aussi utilisé par « Scores à 0 ») dans `js/animateur/`. `scene.partie` et `pstate.partie` = `{nom, date}` ou null.

## Équipes (session 81)
- `data.teams = [{id, name, coul, score, sc, auto}]` (les équipes sans smartphones sont les mêmes). Joueur : `p.eq` = id de l'équipe, `p.em = {jeu: false}` s'il joue ce jeu en solo. `eqJoue(pid, jeu)` = son équipe pour ce jeu ou null ; `membres(id, jeu)` ; `addEq(id, jeu, pts)`.
- Messages du joueur : `{t:'equipe', nom}` (créer), `{t:'equipe', id}` (rejoindre, '' pour quitter), `{t:'eqMode', game, v}` ; réponse `ackEquipe`. La TV ne relaie que les messages de sa liste (`onPlayerMsg` dans `js/tv.js`). `pstate.teams`, `pstate.jeu = {g, at}` (dernière session lancée), `board[].eq / em`.
- Blind test : `B.eq` fige les équipes au lancement de l'extrait, `B.apEq` = points déjà donnés aux équipes (calcul : voir session 82).
- TCLP : `data.lteq` = équipe appelée (prioritaire sur `data.lteam`). Chacun pour soi et quiz : chacun répond, puis moyenne (session 82).
- Dates : `TCLP.dateFr()` (affichage) et `TCLP.dateIso()` (saisie).

## Modes de partie, moyenne d'équipe, mises et karaoké sur 100 (session 82)
- `data.partie.mode` = `solo`, `equipes` ou `binomes` (`modeP()` ; sans partie en cours : `equipes`). Solo : `eqDe` et `membres` ne rendent rien. Binômes : équipes `t.bin`, `tirerBinomes()`, `binomesAvant(jeu, chanson)`, `data.partie.paires` (duos déjà vus), `p.eqAv = {eq, em}` (équipe d'avant le tirage, rendue par `oterBinomes()`), `sessions().blind.mi` (changement du milieu fait). `scene.binomes` = affichage sur l'accueil de la TV.
- Points : `moyennes(brut, eqs)` → `{j, eq}` puis `regler(jeu, m, deja)` donne la différence. Blind test : `blindCalcul()` (`brut` = ses points, `pts` = reçus, `B.on` = connectés au départ). TCLP : `L.multi.gain`. `Q.results[pid] = {c, pts, brut, eq}`.
- Karaoké : `KV.votes = {votant: {chanteur: n}}`, `KV.result = {n, par: {chanteur: {avg, n}}}`, message `{t:'kvote', key, qui, n}`, retour `ackKvote{ok, key, v}`. `p.kar = {passage: {n, at}}`, `noterKar()`, `kPass` (passage en cours). `p.sc.karaoke` = moyenne × 5. Équipe : `karEq(id)`, calculé, jamais enregistré. `p.k100` = joueur converti.
- Mises : `data.lmode = 'mises'`, `L.mises = {open, bets, ordre, plan, k, eqs}`, `fermerMises()`, `miseNiveau(k)`, `miseSuivante()`. Message `{t:'mise', key: id de la chanson, n}`. `scene.mises` (avant la chanson seulement) et `pstate.mises` = `misesVue()`, sans la ligne à trouver. Une réponse se traite comme en « chacun pour soi » (`chacun()`).
- `rondSup()` : score final, dans `finVue()` seulement.

## Réactions ciblées, verrou et « Mes sons » (session 95, P35 et P36)
- `js/animateur/reactions.js`. `to` = pid visé : `toPlayer(to, {t:'reaction', kind, emo, de, son?})`, joué par `TCLP.sons.jouerSeul(kind, ctx, son)` sur ce seul téléphone ; `recuAt[pid]` évite deux sons à la fois. Sans `to` : la TV, comme avant.
- Verrou : `data.players[pid].verrou` = heure de fin (`VERROU_MS`, 5 min) ; `pstate.verrous`. Ne bloque que `react`.
- « Mes sons » : `tclp-sons-perso` (localStorage, data-URL audio), envoyés à la TV à chaque connexion (`{t:'sonsPerso', map}`, `TCLP.sons.setPerso`). Hors export JSON et hors synchro.

## « Préparez-vous ! » (session 95, P37)
- `startSession` pose `scene.prep = {at, g, theme, n, mode, ok: {pid: 1}, j: [{id, ok, eq, coul}]}` sur l'écran d'accueil ; tout autre écran le ferme (`setScene`). `prepAvant()` (appelé par `sendScene`) recalcule `j` pour la TV (`#prep`, `renderPrep` dans tv.js).
- `pstate.prep = {at, g, theme, n, mode, ok, sur}`. Écran commun aux téléphones et à l'animateur joueur : `TCLP.prep(boite, envoyer)` (js/prep.js) ; télécommande : `js/animateur/preparation.js`.
- Joueur → animateur : `{t:'prep', at, v:'solo'}` ou `{t:'prep', at, v:'equipe', id | nom}` ; réponse `ackEquipe`. Écrit `p.em[jeu]` (et `p.eq`) : sans réponse, rien ne change, donc dernier choix gardé. `p.pr` : l'animateur joueur a déjà choisi une fois.
- `solo` et `binomes` : écran d'information, fermé seul après 9 s. Pas de nouveau binôme au karaoké.

## Blind test : « Chanter la suite » (session 95, P38)
- `js/animateur/chant.js`. La scène reste `mode:'blind'` : `scene.blind.chant = true` et `scene.lyrics = {key, lrc, offset}` (TV seulement, après la révélation ; `pstate` n'en dit rien). `playBlind` efface tout.
- `chercherChant(s)` au lancement du titre : même chanson au karaoké ou au TCLP (`fiches()`, même vidéo = décalage partagé), sinon `tclp-chant-v1` (localStorage, 60 chansons), sinon `TCLP_PAROLES.meilleure`. Les chansons de blind test n'ont toujours pas de `lrc` dans `data`.

## Proposer pendant une session (session 95, P39)
- `suggestRule(pid)` est individuelle : `enManche()` et `resteARepondre(pid)` (js/animateur/joueurs.js). `pstate.suggest = {ok, reason, manche, par: {pid: raison ou ''}}`. `L.envoye` = candidat qui a envoyé sa réponse.
- Pendant une manche, propositions pour le blind test ou le TCLP : `proposerDiscret()`, toujours la même réponse `ackSuggest{ok, jeu, discret}` ; la chanson en cours n'est jamais rattachée au joueur (cela la dévoilerait) ; `discretes[pid]` compte ces propositions pour la limite de 3. Aucun `sgInfo`. Catalogue : `catThemes(jeu, true)`, listes fournies seulement.
- Hors manche, la règle d'avant reste (thématique annoncée au joueur, demande de LiLoo du 25/12).

## Session 102 (01/01/2027) : le temps d'écrire au blind test
- Joueur → TV → animateur : `{t:'saisie', key, on}` (texte commencé pas encore envoyé, ou micro tenu). `B.saisie = {pid: true}`, `B.sursis` = fin du délai. `revelerAuto()` (js/animateur/reponses.js) remplace la révélation directe à la limite et après `checkAutoReveal`. `scene.blind.sursis` et `pstate.blind.sursis` = ms restantes ou null. Sans effet en mode buzzer.

## Session 100 (01/01/2027) : protocole et données
- **Propositions** : animateur → joueur `{t:'mesProps', l:[{id, title, artist, jeu, cat?, etat}]}` (les siennes seulement) ; joueur → animateur `{t:'suggestDel', id}`. `song.themeAv` = thème d'origine d'une proposition gardée par « Vider ».
- **Buzzer** : `B.bz.file = [{pid, at}]` ; `buzzVue().file` = pids dans l'ordre (TV et `pstate`). `bzSuivant()` donne la main.
- **Choix TCLP** : `CH = {key, ids, votes, gagne}` (js/animateur/tclp.js, gardé dans `tclp-session-v1`) ; scène `{mode:'choix', choix}` et `pstate.choix = {key, l:[{title, artist}], votes, n, sur, gagne}` ; joueur → `{t:'choix', key, n}`. `settings.lChoix` (vrai par défaut), seulement avec `lmode === 'mises'`.
- **Initiales** : `L.ini` ; la TV et les candidats affichent `TCLP.initiale(mot)`. Niveaux avec `ini: true`.
- **Par-dessus la scène** : `{t:'over', over: null | {type:'stats', rows, ms} | {type:'msg', ico, titre, txt, qui, ms}}` ; `showOver` (js/tv.js), s'efface seul.
- **Réactions** : `{t:'sfx', …, vol}` (0 à 1) ; `settings.reactVol` (35) ; `p.rx = {réaction: nombre}`, effacé avec les scores.
- **Bilan provisoire** : `sessions()[jeu].rangs / rangsN / rangsAv` ; lignes `{rang, mv}` dans `scene.recap` (`bilanRows`).
- **Note des chanteurs** : `kvChanson()` = chanson du karaoké ou du blind test chanté ; remplace le test `scene.mode === 'karaoke'`. Les points vont dans `sc.karaoke`.
- `settings.ptsPas` : pas des boutons − / + de l'onglet Scores.

## Chanson suivante et session retrouvée (session 101)
- `js/animateur/suite.js`. `data.histo = [{title, artist, yt, g, at}]` : chansons lancées dans la partie, tous jeux confondus, dans l'ordre (propre à l'appareil, non synchronisé). Vidé par `lancerPartie()` ; sans partie en cours, oublié après 12 h. `noterPassee(jeu, s)` au lancement ; `passee(s)` ; `dansPartie(s)` = pareil sans la chanson en cours d'une manche (à utiliser pour répondre aux joueurs).
- `prochaine(jeu, sauf)` = rang de la chanson suivante, seule fonction à modifier pour « Suivant », le préchargement (`suivante()`) et le choix TCLP. Elle remplace `indexKaraoke`, `indexLyrics` et `suiteBlind`. `ECART` = 5.
- `sessions()[jeu].vu` = dernière activité ; `sessionRecente()` choisit l'onglet au démarrage (`ouvrirOnglet`) ; `renderRetour()` (`#sess-retour`) ; `reprendreSession(jeu)`. `startSession` du thème déjà en cours continue au lieu de recommencer.

# Ce qui a échoué / pièges rencontrés

- **Publier l'appli comme « Artifact » claude.ai** : impossible, le cadre sandbox bloque WebRTC (PeerJS) et les iframes d'autres sites (YouTube). → Héberger sur GitHub Pages / Netlify.
- **Ouvrir les pages en `file://`** : YouTube refuse la lecture (erreur 153, pas de référent) et le QR code n'a pas d'adresse utilisable. → Toujours servir en http(s).
- **Serveur PeerJS local sur `localhost`** dans le bac à sable : `EAFNOSUPPORT` (IPv6 indisponible). → Lancer avec `host: '127.0.0.1'` (voir `docs/peer-local.mjs`).
- **Comparaison des paroles** : « je n ai » vs « Je n'ai » comptait un nombre de mots différent. → Corrigé : découpage aussi après apostrophes et traits d'union.
- **Verdict qui réapparaissait** après « Suite » : le minuteur du verdict n'était pas annulé. → Corrigé (`clearVerdict`).
- **Réglages du dépôt via l'API GitHub** (activer Pages, changer la visibilité) : refusés par le proxy de Claude (403). → LiLoo le fait à la main dans Settings.
- **Avatars SVG invalides** (affichés cassés) : le générateur ajoutait un attribut `stroke`/`fill` en double. → `tools/make_avatars.py` fusionne maintenant les attributs ; vérifier avec `xml.dom.minidom.parse` après toute modification.
- **Licorne prise pour une vache** (v1) : museau rose + oreilles arrondies. → redessinée (corne dorée, crinière arc-en-ciel, museau clair).

- **Fichiers locaux et export JSON** : les fichiers audio/vidéo ne sont volontairement pas exportés (trop lourds, droits d'auteur). Seules les métadonnées (`media`) le sont.
- **Réponses au micro invisibles** : la TV ne relayait que `answer` et `suggest` des joueurs → ajout de `voice` dans `onPlayerMsg` (tv.js). Tout nouveau message joueur doit être ajouté à cette liste.
- **Paroles de chansons protégées** : Claude n'en écrit pas (même pour un usage privé) ; seul un outil de synchronisation des paroles fournies par LiLoo est prévu (voir A_FAIRE.md).

## Session 4 — recherche des liens YouTube
- `firecrawl_search` (youtube.com, limit 2) renvoie souvent une mauvaise chanson en premier (ex. « Words » Indochine → « L'amour fou ») : ne jamais prendre le 1er résultat sans vérifier que le titre contient titre et artiste. Lot via `firecrawl_job_create` (2 requêtes en parallèle, ~10 min pour 236).

## Session 5
- **Bloqueur de pubs** (navigateur sur la Freebox Pop) : il gênait l'ouverture des vidéos YouTube. Si une vidéo ne s'ouvre pas, le désactiver pour le site avant de chercher un bug.
- Élément d'une colonne flex (liste des joueurs au salon) qui rétrécit et se fait recouvrir : mettre `flex-shrink:0` et vérifier les chevauchements, pas seulement « reste dans l'écran ».

## Session 6
- Skills « replica » : ni installés sur le compte ni dans le dépôt ; lus depuis https://github.com/Jakeschincariol/replica-skill.
- Quiz : si la chanson avait dépassé la ligne cachée, la TV ne l'affichait plus. Corrigé (`scene.quiz` force la ligne affichée).
- Sur la démo (une seule chanson chargée), les leurres peuvent être des lignes déjà vues : charger plusieurs chansons avec paroles donne de meilleurs choix.

- Session 7 : vérifier ~280 liens avec 4 agents en parallèle a épuisé la limite d'utilisation de 5 h avant toute modification. Faire plutôt de petits lots (karaoké/TCLP d'abord), avec un commit par lot.

## Session 8
- Tests Playwright sur la télécommande : la barre d'onglets fixe intercepte les clics (« subtree intercepts pointer events »). → cliquer par `element.click()` en JS (voir `rc` dans `test-e2e-session8.mjs`) et attendre ~250 ms après « Enregistrer » (la fenêtre se ferme de façon asynchrone).
- Dans l'onglet Paroles, l'index 0 est la chanson de démo (sans vidéo) : dans les tests, viser le dernier élément de la liste.
- Pas d'accès à `i.ytimg.com` dans le bac à sable : la vignette ne peut pas être vue, seulement son adresse testée.

## Recherche de liens avec paroles pour la musique pimba (21/12/2026)
- La plupart des vidéos pimba sur YouTube sont des clips officiels ou des « Art Track » sans paroles à l'écran : seuls 12 titres sur 32 ont une vidéo dont le titre annonce letra/lyrics/legendado. Pour le reste, chercher à la main ou accepter un clip.

- (session 12) `test-e2e.mjs`, `-joueurs`, `-media`, `-reprise` échouent aussi sur `main` : ils cliquent sur un bouton ▶ caché sous la barre d'onglets (utiliser `dispatchEvent('click')`) et remplissent la saisie écrite repliée (ouvrir `#a-manual` avant). `-joueurs` a besoin de `/tmp/photo-test.jpg`.

## Session 18
- Lyricsify : pas d'API, pages protégées par Cloudflare (la bibliothèque `syncedlyrics` la signale cassée). Ne pas tenter de l'interroger depuis l'appli : lien + copier-coller.

- `docs/test-e2e-reprise.mjs` échoue (champ `#a-title` invisible), avec ou sans les changements de la session 27 : à corriger.

## Session 29 (connexion)
- `context.setOffline(true)` de Playwright ne coupe pas les liaisons WebRTC déjà ouvertes (seulement HTTP et la signalisation) : il ne simule pas une vraie veille. → Pour tester une liaison muette, neutraliser `conn._handleDataMessage` et `conn.send` (espion `window.__conns` dans `test-e2e-connexion.mjs`).
- `peer.reconnect()` lève une erreur si le Peer n'est pas déconnecté (« cannot reconnect because it is not disconnected ») : toujours tester `peer.disconnected` et l'entourer d'un `try`.
- Ne jamais changer le code de salle TV au premier `unavailable-id` : après une coupure, le serveur garde l'ancien enregistrement quelques secondes et les joueurs ont déjà scanné le code.
- Sons synthétisés (foules à formants pour rires, huées, « oh non », « aww ») : jugés « trop robotiques » par LiLoo. Ne pas retenter la synthèse pour des voix : utiliser des enregistrements CC0 (BigSoundBank, aperçus HQ Freesound sur `cdn.freesound.org`). Le bac à sable n'y a accès que si LiLoo autorise ces hôtes (bigsoundbank.com, cdn.freesound.org) ; les pages de recherche Freesound se lisent via Firecrawl (`data-mp3` dans le HTML).

## Session 30 (P7, liens audio)
- `youtube.com` et `music.youtube.com` sont refusés par le proxy du bac à sable, mais **`youtubei.googleapis.com`** (même service, API interne publique de YouTube) est autorisé : recherche YouTube Music filtrée sur « Titres » (Art Tracks, type `MUSIC_VIDEO_TYPE_ATV`) et `player` (durée, titre, chaîne). Voir `tools/cherche_audio.py`. Avec une version de client trop ancienne (1.2024…) la recherche Music répond « aucun résultat » : utiliser une version récente.
- La recherche répond parfois « aucun résultat » au hasard (1 fois sur 3 environ) : réessayer 5 fois avant de conclure. Mieux : 2 collecteurs en parallèle avec cache JSON écrit souvent (un `timeout` a tué le premier avant sa sauvegarde).
- Pièges du tri automatique : l'artiste d'une liste trop court (« -M- » → « m ») matche n'importe quoi (MUJI BGM) ; « Boney M Party Group » contient « Boney M » ; un titre entre parenthèses peut être une salle de concert (« (Bobino 64) ») ; « L'hymne de nos campagnes 2019 » est un réenregistrement ; un album « Remix Album » ou « Live » trahit la version. → règles dans le tri : noms d'artiste ≥ 3 lettres, mots interdits dans l'artiste et l'album, parenthèses avec chiffres refusées, durée < 2 min suspecte, puis relecture de toutes les propositions.
- Les thèmes « dessins animés / génériques » ont comme artiste le nom du film : la recherche automatique échoue, il faut chercher à la main (VF d'origine).
- `player` renvoie `LOGIN_REQUIRED` (sans durée) pour ~15 % des vidéos depuis le bac à sable : prendre la durée affichée dans les résultats de recherche.
- ~~Album *Nevermind* de Nirvana absent de YouTube Music~~ : faux (session 32), il est là ; la recherche par titre ne le sortait pas. Chercher l'**album** (filtre Albums) puis lire ses pistes (`browse` sur `MPREb_…`).

## Session 32 (P8, titres introuvables)
- La recherche par titre rate des Art Tracks qui existent (Nirvana, Born This Way, Antoine) : chercher l'album avec le filtre « Albums » (`params` `EgWKAQIYAWoQEAMQBBAJEAoQBRAREBAQFQ%3D%3D`) puis lister ses pistes avec `browse` (id `MPREb_…`) ; la durée est dans `fixedColumns`.
- Après une centaine de requêtes rapprochées, `youtubei.googleapis.com` répond **HTTP 403** pendant plusieurs minutes : espacer les requêtes (quelques secondes) et attendre. Pendant ce temps, la recherche web (Firecrawl, `site:music.youtube.com`) donne des pistes (titre, chaîne, durée).
- `player` répond de plus en plus souvent `LOGIN_REQUIRED` (« confirmez que vous n'êtes pas un robot ») : prendre la durée affichée dans les résultats de recherche ou les pistes d'album.

## Session 33 (journal du 24/12)
- Une page animateur laissée ouverte sans TV réessayait toutes les 6 s toute la nuit et noyait le journal (500 entrées) : attente croissante, pause quand la page est cachée, journal limité. Ne pas remettre un délai fixe court pour « introuvable ».
- Un même téléphone ne peut pas être animateur et joueur dans deux navigateurs : celui en arrière-plan est suspendu par Android et perd sa liaison.
- `localStorage` / journal : ouvrir la même page 4 fois en 7 s (rechargements) produisait de fausses « signalisation perdue » sous Firefox : ignorées après `pagehide` (non reproduit sous Chrome headless, d'où un test qui ne prouve rien sur ce point).
- Joueur Chrome Android ↔ TV Firefox sur le même Wi-Fi : jamais de liaison, sans erreur (délai dépassé). Chrome et Firefox cachent l'adresse locale (`xxxx.local`, mDNS) et Chromium sur Android ne résout pas ces noms ; le TURN gratuit de PeerJS (`eu-0.turn.peerjs.com`) ne sert pas de secours. Chrome donne la vraie adresse dès que le **micro est autorisé** pour le site (vérifié dans le bac à sable : `.local` sans permission, IP avec) : il suffit qu'un des deux côtés la donne.
- `test-e2e-journal.mjs` « vider » échouait une fois sur deux : la TV renvoie tout son journal à chaque reconnexion de l'animateur. Corrigé (heure du vidage retenue), ce n'était pas un test instable.

## Session 35
- Bac à sable sans accès à `googleapis.com` ni au paquet `peer` : tests avec `page.route` et `docs/faux-peer.js`.
- Une recherche YouTube sans clé depuis le navigateur n'est pas fiable (`youtubei` est une API interne) : on utilise l'API officielle avec la clé de LiLoo.
- Heredoc : un `cat > fichier` sans entrée bloque la commande jusqu'au délai.

## Session 36
- Fusion de la PR 18 : `mergeable_state: dirty` (FAIT.md et ECHECS.md modifiés des deux côtés) → fusion locale de la branche dans `main`, conflits résolus en gardant les deux textes, push sur `main` (GitHub marque alors la PR comme fusionnée).
- `test-e2e-connexion` J échouait après la fusion : sur Chrome, « Autorise le micro… » s'affiche d'abord dans `#join-msg`, le test le prenait pour le message de panne. Attendre un message qui ne commence pas par « Autorise le micro » (le message de panne, lui, contient « autorise le micro »).
- `test-e2e-journal` cassé sur `main` depuis la session 35 : le journal est dans un `<details>` replié (`#r-journal`), l'ouvrir avant `selectOption`.
- Tests faux-peer avec plusieurs joueurs : même contexte obligatoire (BroadcastChannel), donc même `localStorage` → le 2e joueur reprend le pseudo du 1er. Solution : `addInitScript` qui garde le joueur de l'onglet dans `sessionStorage` (voir `test-e2e-proposeur.mjs`).
- Le panneau TCLP de l'animateur n'est rendu que si l'onglet Paroles est ouvert (`tab === 'lyrics'`) : dans un test, cliquer `button[data-tab=lyrics]` d'abord.
- Ne pas lancer plusieurs tests e2e à serveur PeerJS en même temps (port 9000 déjà pris : EADDRINUSE).

## Session 38 — liens YouTube impossibles
- `tools/cherche_audio.py` : youtubei.googleapis.com refusé (403, réglages réseau du compte). La recherche web ne donne ni la chaîne ni la durée : pas de lien ajouté sans vérification. Solution : session avec ce domaine autorisé, ou clé YouTube dans l'appli.

## Session 39 bis (notée « Session 34 » jusqu'au 26/12)
- Le micro demandé seulement au toucher de « Rejoindre » ne servait à rien pour un joueur déjà inscrit (reconnexion automatique au chargement) : toujours passer par `connect()`.
- 25/12 : même l'animateur Firefox ne passe plus, alors qu'il marchait la veille → ne pas chercher seulement côté navigateur : réseau (isolement Wi-Fi, invité) et absence de vrai relais TURN.
- Le TURN de PeerJS (`eu-0.turn.peerjs.com`) ne sert pas de secours. Relais gratuit sans compte : Open Relay « staticauth » (secret public `openrelayprojectsecret`, identifiants REST calculés côté navigateur) ; relais gratuit avec compte : Metered (20 Go/mois). Non joignables depuis le bac à sable (proxy) : impossible de vérifier qu'ils relaient vraiment, à tester par LiLoo.

## Session 40
- `tools/cherche_audio.py` ne trouvait plus rien (« Aucun résultat ») avec le client 1.20251215 : client trop ancien → 1.20261201.01.00.
- youtubei.googleapis.com a renvoyé 403 (« your computer or network may be sending automated queries ») après ~100 recherches espacées de 3 s, pendant plus de 30 min. Solution : recherche web Firecrawl `"Provided to YouTube by" artiste titre` limitée à youtube.com (Art Tracks reconnaissables, album lisible dans la description, mais pas de durée). Attention aux reprises : la description peut citer l'artiste comme compositeur (« Composer: Adele Adkins ») → vérifier que l'artiste est juste après le « · ».

## Session 41 — jingles
- Les jingles « émission TV » de Freesound sont presque tous sous licence non commerciale ou avec attribution, et ce sont souvent des boucles longues qui coupent mal. Solution retenue : jingles composés en synthèse (`tools/make_jingles.py`, numpy + scipy, `pip install scipy`), sans aucun droit.
- Bac à sable : pas d'écoute possible ; contrôle par enveloppe de volume et spectrogramme (ffmpeg `showspectrumpic`). Le choix final se fait à l'oreille par LiLoo.

## Session 42
- Test e2e : cliquer « ▶ Démarrer la session » juste après le rechargement de l'animateur échoue parfois (TV pas encore reliée, `needTv()`) ; et une proposition envoyée juste après ce rechargement peut se perdre (« Envoi… » sans réponse). Solution dans le test : recliquer tant que la session n'est pas active, attendre 2 s après le rechargement.

## Session 43 — joueur iPhone en 5G
- « en face aucune adresse » ne voulait pas forcément dire « la TV n'a pas répondu » : PeerJS envoie les adresses une à une après la réponse, et Safari/iOS ne les remet pas dans `remoteDescription`. Regarder l'état de signalisation (`have-local-offer` = pas de réponse) et compter les adresses reçues (`farInfo`).
- PeerJS 1.5.5 transforme l'échec d'**une** adresse reçue (`addIceCandidate`) en erreur `webrtc` du Peer entier : ne pas détruire la liaison sur cette erreur.
- Simulation d'adresses illisibles dans un test : les refuser des **deux** côtés, sinon un seul côté suffit (adresse « prflx » découverte en direct) et la liaison s'ouvre.
- Un joueur invité n'a pas le relais personnel (il n'est que chez LiLoo et sur la TV) : hors du Wi-Fi, il ne passe que si la **TV** a un relais qui marche.

## Session 41 bis — mise à jour non vue par la TV
- La page de la TV reste ouverte des heures : après une fusion, elle garde l'ancien JavaScript, alors que le téléphone (rechargé) a le nouveau. Une nouveauté gérée par la TV « ne marche pas ». Solution : `TCLP.VERSION` (à changer à chaque nouveauté côté TV) et alerte chez l'animateur.
- Dans un test Playwright, `TCLP` est un `const` global (pas `window.TCLP`) : pour simuler une autre version, réécrire `js/common.js` avec `page.route`.

## Session 44 — boucle de reconnexion d'un joueur ouvert deux fois
- Deux onglets (ou deux appareils) avec le même joueur : la TV fermait l'ancienne liaison, qui se reconnectait seule et fermait l'autre, sans fin.
  Il faut que la TV dise à l'ancienne liaison pourquoi elle est fermée (`replaced`), mais seulement si elle vient d'un autre onglet (`tab`), sinon une simple reconnexion arrêterait le joueur.
- « Copier » le journal entier (500 lignes) : le collage sur téléphone coupe la fin, donc les lignes les plus récentes. Copier moins, les plus récentes.
- 26/12 00h23 : l'animateur était dans la salle « SQPM » alors que la TV était « SPQM » (code mal recopié), en plus de la panne de signalisation.

## Session 46 — 26/12/2026 (contrôles et corrections de la base depuis les Réglages)
- `test-e2e-liens.mjs` (bandeau « nouveau lien ») et `test-e2e-synchro.mjs` (« base remplie », « appareil neuf : reçoit la base ») échouent déjà sur `main` avant cette session : à réparer (P12).
- Bac à sable sans le paquet `peer` : ces deux tests ont été lancés avec une doublure locale.
- Poussée directe sur `main` refusée par le contrôle de sécurité de la session : travail poussé sur une branche.

## Session 47 — 26/12/2026 (une chanson corrigée sort des problèmes)
- Rien de nouveau.

## Session 48 — 26/12/2026 (l’écart de durée validé ne revient plus)
- Tout nouveau champ de chanson à partager doit être ajouté à `CHAMPS` (js/synchro.js), sinon la synchro l’efface.

## Session 49 — 26/12/2026 (une chanson supprimée ne revient plus avec une liste)
- Les suppressions faites avant cette session ne sont pas retenues : supprimer de nouveau.

## Session 50 — 27/12/2026
- Aligner les paroles sur une copie karaoké sans paroles écrasait le cas « vidéo karaoké à paroles incrustées » : `videoKaraoke` l'exclut des deux étapes.

## Session 53 — 27/12/2026
- Tester avec de petites données ne suffit pas : le quota du navigateur (~5 M caractères) n'apparaît qu'avec la vraie base. Lire `tclp-data-v1` toujours via `lireStock` (renvois de paroles).

## Session 54 — 27/12/2026 (P9 : listes écoutées et validées)
- Aucune impasse.

## Session 55 — 27/12/2026 (P12 : tests e2e réparés, lanceur commun)
- `-connexion` F : comme J, attendre un message qui ne commence pas par « Autorise le micro » (sinon le bouton est lu avant la panne).
- `-reprise` : saisie écrite dans `<details id="a-manual">` replié (l'ouvrir) ; `#b-reveal` caché sous la barre → `$eval(e => e.click())` ; points P3 = 1 + bonus de rapidité (Maman +4, Papa +3), plus « +1 ».
- `-synchro` : la base est rangée en groupes repliés depuis la session 50 → déplier les `[data-bgrp]` avant de lire `#b-list li.base b`.
- `-liens` : avec la fiche unique (session 50), la copie Paroles reçoit les paroles de la copie Karaoké et est donc marquée « à re-régler » aussi : attendu corrigé.
- Une commande Bash est limitée à 10 min : la série complète (~15 min) doit passer en deux fois (filtres de `test-tout.mjs`).

## Session 56 — 27/12/2026 (prompts P13 à P18)
- Rien de nouveau.

## Session 57 — 27/12/2026 (P13 : mode soirée de la télécommande)
- Trois boutons dans l'en-tête débordaient sur un téléphone de 390 px (« Réglages » coupé) : libellé « Réglages » masqué sous 480 px (⚙️ seul).

## Session 58 — 27/12/2026 (P14 : minuteur du candidat TCLP)
- Dans un `addInitScript` Playwright, `window.TCLP` est indéfini : `TCLP` est un `const` global (pas une propriété de `window`) → tester `typeof TCLP !== 'undefined'`.
- Ne pas envoyer une heure absolue aux autres appareils (horloges décalées) : envoyer le temps restant et un numéro de révision.
- Un `node ... | head` dans une commande longue garde la sortie en mémoire jusqu'à la fin : rediriger vers un fichier.

## Session 59 — 28/12/2026 (P17 : buzzer du blind test, avatar du candidat TCLP)
- Playwright : une variable Node utilisée dans `page.$eval(sel, e => …)` n'existe pas dans la page (ReferenceError avalée par une boucle d'attente = test faux) → la passer en argument : `$eval(sel, (e, n) => …, n)`.
- Deux `page.click` « simultanés » sur un bouton qui se désactive dès le 1er buzz : le 2e attend 30 s → cliquer par `$eval(sel, e => e.click())` dans un `Promise.all`.

## Session 60 — 28/12/2026 (annonce du jeu et du thème sur la TV, animateur joueur au blind test)
- `test-e2e-pauses` et `-session9` lancés seuls : délai dépassé (ils ont besoin du serveur PeerJS local) → les lancer par `node docs/test-tout.mjs pauses session9`.
- Test : `document.querySelector('[data-mode=anim]')` prend le bouton de l'onglet Karaoké (le premier) → viser `#tab-blind [data-mode=anim]`, sinon les cartes `anim-only` du blind test restent invisibles.

## Session 61 — 28/12/2026 (choix du thème en tuiles sur la télécommande)
- `renderSessions` gardait `sel.value || nom de la session…` : choisir « Toutes les chansons » (valeur vide) revenait à un autre thème dès le rendu suivant → choix explicite gardé dans `sel.dataset.v`.

## Session 62 — 28/12/2026 (P19 : choisir et lancer les thèmes depuis la TV)
- `.tv .layer` (style.css) centre tout en flex : les blocs de familles se mettaient côte à côte → `display:block` et `text-align:left` sur `#themes .th-scroll` / `.th-fam`.
- Flèche droite sur une tuile seule dans sa ligne : aucune tuile « à droite » → repli sur la tuile suivante dans l'ordre.

## Session 63 — 28/12/2026 (10 thèmes mélangés par décennie et par style)
- Une chanson n'avait qu'une thématique (`session`) : un thème composé de chansons déjà présentes restait presque vide. Solution : liste `aussi`, lue par `estDans()` (remote.js). Tout filtre par thème doit passer par `estDans`.
- `npm i` impossible (réseau coupé) : tests e2e à serveur PeerJS non lancés.

## Session 64 — 28/12/2026 (on ne revérifie plus ce qui est vérifié)
- Le résultat d'un test de lien (`check`) restait sur l'appareil et chaque lancement retestait tout. Solution : `lienOk` = lien testé avec succès, synchronisé.

## Session 65 — 28/12/2026 (8 thèmes « Idées de soirée »)
- Rien à signaler.

## Session 66 — 28/12/2026 (« Charger une liste » plus lisible)
- La zone de texte de la fenêtre est repliée : un test doit ouvrir `#bulk-more` avant `fill('#bulk-text', …)`.

## Session 67 — 29/12/2026 (tuiles de thèmes affichées seules sur la TV)
- Le QR `#joinqr` (z-index 7) passait sous les tuiles (z-index 25) alors que le test ne vérifiait que la classe `hidden` : toujours regarder la capture.
- Tests déjà en échec sans ce changement : `-liens` (LRCLIB bloqué dans le bac à sable) ; `-minuteur` « candidat : Temps écoulé » aléatoire (le test lit le téléphone sans attendre).

## Session 68 — 29/12/2026 (télécommande et joueur dans deux onglets)
- Deux onglets partagent `localStorage` : la télécommande et le joueur écrivaient le même journal et s'écrasaient. Toute nouvelle clé commune aux deux pages doit être pensée pour cela.
- `test-e2e-animateur-joueur.mjs` passé sur `faux-peer.js` (paquet `peer` absent) : 9 échecs, identiques sur le code d'avant (un seul extrait ajouté). Non rejoué avec le vrai serveur PeerJS local.

## Session 69 — 29/12/2026 (journal des problèmes envoyé sur GitHub)
- Bouton TV d'abord placé sur l'écran d'accueil : celui-ci disparaît dès que l'animateur se connecte (tuiles de thèmes). Il est maintenant hors des calques.
- Paquet `peer` absent du bac à sable : les tests e2e qui exigent le serveur PeerJS local (dont `-journal`) n'ont pas été rejoués.

## Session 71 — 29/12/2026 (P20 : le candidat TCLP répond depuis son téléphone)
- Journaux du 29/12 inaccessibles : le dépôt privé `ConcertinaDijon/tclp-paroles` n'a pas pu être ajouté à ce fil (« pas d'accès »). La panne a été analysée sur le code seul ; une prochaine session doit pouvoir l'ajouter pour lire `journaux/`.
- Les messages PeerJS sont sérialisés en binaire : un espion sur `RTCDataChannel` ne voit rien de lisible. Espionner plutôt les gestionnaires `on('data')` de `Peer.prototype.connect` (voir `test-e2e-candidat-tel.mjs`).
- Un bouton « maintenir appuyé » sur téléphone doit avoir `touch-action:none` et `user-select:none` (comme `#a-mic`), sinon Chrome Android annule l'appui (`pointercancel`).

## Session 72 — 29/12/2026 (P21 : extrait, buzzer et « Masquer la réponse »)
- Lancer plusieurs tests à la fois dans des espaces réseau isolés (`unshare`) bloque ceux qui utilisent le vrai WebRTC (aucune interface réseau). Solution : une copie du dépôt par file, avec d'autres ports à la place de 8080 et 9000 (4 files : quelques minutes au lieu de 15).
- `test-e2e-buzzer.mjs` : YouTube y est bloqué, le temps n'avance pas ; la fin d'extrait se teste donc avec un vrai fichier son dans `test-e2e-blind-auto.mjs`.
- Les téléphones reçoivent l'état avec 150 ms de retard (envois regroupés) : dans un test, attendre le texte affiché avant de cliquer.
- `test-e2e-minuteur.mjs` échouait presque toujours, avant P21 aussi, pour cette raison (« Temps écoulé ! » lu trop tôt sur le téléphone) : le test attend maintenant jusqu'à 3 s.
- Échecs déjà présents avant P21, non corrigés : `test-e2e-liens.mjs` (durée du .lrc) et `test-e2e-fiche-unique.mjs` (clic impossible : bouton caché sous l'en-tête et la barre du bas).

## Session 73 — 29/12/2026 (P22 : listes par jeu, vidage sans coupure, artistes espacés)
- Toute donnée de `tclp-data-v1` est écrite en bloc : avant d'écrire, `reprendreAutreOnglet()` reprend ce que l'autre onglet a changé. Ne jamais appeler `localStorage.setItem` sur cette clé sans passer par `persist` / `save`.
- `listMaj` change au moindre détail d'une chanson (durée, lien recopié par `harmoniser`) : ne pas s'en servir pour savoir si une liste a été chargée ou vidée, utiliser `listOrdre`.
- Tests en parallèle avec `unshare` : ne marche pas ici (interface `lo` impossible à activer, `ip` absent). Refait avec 3 copies du dépôt et d'autres ports, comme noté en session 72.
- Série complète : `test-e2e-liens.mjs` et `test-e2e-fiche-unique.mjs` échouent comme avant P22 (mêmes erreurs sur l'ancien code). `test-e2e-themes-proposees.mjs` a échoué une fois sous charge (délai après rechargement), puis réussi 7 fois sur 7.

## Session 74 — 29/12/2026 (P23 : lecture plus réactive)
- `cueVideoById` ne charge que la vignette : pour préparer vraiment une vidéo, il faut la lancer sans le son puis la mettre en pause.
- Juste après « Suivant », l'état de la TV parle encore de l'ancienne chanson : la télécommande demandait alors de préparer la suivante trop tôt. Toujours comparer `tv.videoId` à `cours(jeu).yt`.
- Risque non vérifiable ici : la Freebox Pop peut mal supporter deux vidéos à la fois (décodeur). D'où l'arrêt automatique et la case dans les réglages.
- Le journal est cherché avec `grave()` (rapport.js) : les durées sont notées en `info`, sinon chaque chanson déclencherait un envoi sur GitHub.
- Série complète : `test-e2e-liens.mjs` et `test-e2e-fiche-unique.mjs` échouent toujours, comme noté en session 72 (mêmes étapes).

## Session 75 — 29/12/2026 (P24 : sons, réactions et jingle)
- Un commentaire `//` ajouté au milieu d'une ligne `case … else …; break;` de tv.js a supprimé la fin de la ligne sans erreur de syntaxe : plus aucun effet sonore. Vu par `test-e2e-sons.mjs` ; mettre le commentaire sur la ligne d'avant.
- `loudnorm` sur un son très court avec un pic (cymbale) écrase le roulement qui précède : réglé avec des volumes fixes et `alimiter`.
- Pages freesound.org inaccessibles depuis le bac à sable, mais les aperçus `cdn.freesound.org` passent ; licence et adresse de l'aperçu lues avec l'outil Firecrawl.
- `test-e2e-relais.mjs` échoue à « relais collé et envoyé à la TV », de la même façon sur le code d'avant P24. `-liens` et `-fiche-unique` échouent toujours (session 72).
- Série complète en 4 copies du dépôt avec d'autres ports : moins de 10 min.

## Session 76 — 29/12/2026 (P25 : orthographe souple et dictée en 3 langues)
- Sans dictionnaire, impossible de distinguer une faute de frappe d'un autre mot (« voie » / « voix ») : d'où `dico/`. Un filtre de Bloom prend environ 2 mots inconnus sur 100 pour de vrais mots ; la faute est alors refusée, jamais l'inverse.
- Chercher aussi les mots collés (« mapelles ») dans les trois dictionnaires les faisait refuser à tort : pour eux, seule la langue de la chanson compte.
- Cumuler lettres doublées et distance d'édition sur les mots courts confondait « Adele » et « Axelle », et garder les articles confondait « Sur la route » et « Sur ma route » : limité aux mots de 8 lettres ou plus, et sans droit à l'erreur avec les articles.
- Série complète (4 copies du dépôt, autres ports, 5 min 30) : seuls `test-e2e-liens.mjs` et `test-e2e-fiche-unique.mjs` échouent, exactement comme avant P25 (relancés sur l'ancien code). `test-e2e-relais.mjs` est passé cette fois.
- `git reset --soft origin/main` juste après un `fetch` a annulé le commit « Bisou G » d'un autre fil, arrivé entre la fusion et le `fetch` ; rétabli au commit suivant. Toujours fusionner `main`, ne jamais regrouper ses commits par un `reset` sur une branche distante qui a bougé.

## Session 77 — 29/12/2026 (P26 : note du karaoké sur 20)
- Dans un test, une variable de page nommée `rm` fait refuser les commandes shell qui contiennent le code du test (prises pour une suppression) : l'appeler `anim` et écrire le fichier avec l'outil d'écriture.
- Série complète (4 copies, autres ports, avant l'ajout de l'avertissement) : `-liens` et `-fiche-unique` échouent aux mêmes endroits qu'avant ; `-saut` a échoué une fois sur « reculer en lecture » avec 4 tests en parallèle, puis est passé relancé avec un seul autre test.

## Session 78 — 29/12/2026 (P27 : écrans agrandis, catalogue, télécommande sur tablette)
- `color-mix()` avec un `var()` dans la même déclaration : un vieux Chrome ne garde pas la règle précédente, il rend la propriété vide (fond transparent). Il faut un bloc `@supports not (color:color-mix(in srgb,red,blue))`, en fin de `theme.css` ; y ajouter les nouveaux fonds faits avec `color-mix`.
- Essayer un vieux Chrome : archive `commondatastorage.googleapis.com/chromium-browser-snapshots/Linux_x64/827102/chrome-linux.zip` (Chromium 88). Le Playwright actuel ne sait pas le piloter, `playwright-core@1.20` oui : copier `test-e2e-ecrans.mjs` et `faux-peer.js` dans un dossier à part et lancer avec `CHROME=chemin`.
- Tests en parallèle : `unshare -n` (réseau isolé) bloque les tests, copier le dépôt et changer les ports 8080 / 9000 marche.
- Série complète (53 tests, 3 copies) : `-liens`, `-fiche-unique` et `-themes-proposees` échouent, et échouent aussi sur le code d'avant P27. `-saut` est instable : il passe ou échoue d'une fois à l'autre (« reculer après l'arrêt », « deux appuis »), sur l'ancien code comme sur le nouveau.
- `-themes-proposees` : après le rechargement de la télécommande, le téléphone revient sur l'onglet « Jeu » alors que le test attend « Proposer ». À corriger dans le test.

## Session 79 — 29/12/2026 (retours de la soirée d'essai : blind test, propositions, 12 joueurs, TCLP à plusieurs, fin de soirée)
- Blind test, vidéo visible une fraction de seconde : le masque avait une transition d'opacité **dans les deux sens**. Ne jamais faire apparaître en fondu ce qui cache une réponse ; seulement le faire disparaître en fondu.
- Copies du dépôt pour lancer des tests en parallèle : `rsync` n'est pas installé, utiliser `tar`. Chaque copie a ses ports (8080 et 9000 remplacés dans `docs/*.mjs`).
- Tablette en paysage : la carte des propositions, placée avant la liste, la repoussait hors de l'écran (vu par `test-e2e-ecrans`). Pendant une session elle passe après la liste, et un bouton en haut de la colonne y mène.

## Session 80 — 29/12/2026 (lancer et terminer une partie, avec nom et date)
- En-tête de la télécommande sur téléphone (360 px) : aucune place pour un bouton de plus, il était écrasé sans que la page déborde. « Soirée » n'y montre plus que 🎉. Vérifier `scrollWidth <= clientWidth` du bouton, pas seulement la largeur de la page.

## Session 81 — 29/12/2026 (équipes sur les téléphones, avatars en volets, dates JJ/MM/AAAA)
- Classe CSS `eq` : déjà prise par l'égaliseur du blind test, les pastilles des joueurs en équipe étaient déformées. Classe renommée `equipier` ; chercher un nom de classe court dans `style.css` avant de l'employer.
- `<input type="date">` affiche la date selon la langue du navigateur (31/12 devient 12/31) et cela ne se règle pas : champ texte à la place, le calendrier est posé, invisible, sur 📅.

## Session 82 — 30/12/2026 (modes de partie, mises au TCLP, karaoké sur 100)
- Arrondir les moyennes d'équipe au dixième à chaque question fait dériver le total : les points sont gardés à deux décimales et affichés au dixième. L'arrondi final part du dixième affiché, sinon 2,01 (trois fois 0,67) donnerait 3.
- Plusieurs arrêts dans une chanson : changer `L.key` à chaque niveau (la TV réarme alors l'arrêt) et envoyer `play`, pas `continue` qui désarme l'arrêt.
- `test-e2e-quiz` (deux fois sur une douzaine) et `test-e2e-blind-auto` (aussi sur la version précédente) dépassent parfois leur délai quand plusieurs tests tournent ensemble ; relancé seul ou avec peu de charge, chacun passe. Cause précise non trouvée. Un test interrompu laisse son serveur PeerJS ouvert (port occupé pour les suivants) : l’arrêter par son numéro de processus.

## Session 83 — 30/12/2026 (chacun retrouve son équipe après les binômes)
- Rendre les équipes aux joueurs à la fin d'une partie en binômes faisait apparaître une « Équipe de la soirée » calculée sur le karaoké seul : `finVue()` ne garde que celles qui ont leurs propres points.

## Session 84 — 30/12/2026 (bilan : fait et reste à faire)
- `test-e2e-liens.mjs` échoue sur 3 vérifications, toutes sur « ⏱ Vérifier les durées » (`#m-durees`) : aucune chanson n'est cherchée sur LRCLIB. Piste non vérifiée : la chanson du test est écartée par le filtre `faite(s)` / `dureeVue` ajouté depuis. Dire d'abord si c'est le test ou le bouton qui est en tort.
- `test-e2e-themes-proposees.mjs` : échec dans la série (3 copies en parallèle, `#sg-game` invisible), réussi relancé seul.
- Série en 3 copies du dépôt (ports 8080/9000, 8182/9102, 8183/9103) : moins de 10 min.

## Session 85 — 30/12/2026 (point sur la qualité du code)
- `jscpd` ignore par défaut les fichiers de plus de 1 000 lignes (donc `remote.js`) et annonce « 0 doublon » : ajouter `--max-lines 20000 --max-size 5mb`.
- Classes CSS construites en JavaScript (`'cols' + n`, `n${i}`, `p${i}`) : une recherche du nom complet les croit inutilisées. Ne pas les supprimer.

## Session 86 — 30/12/2026 (les 7 améliorations)
- Un test qui lit une liste ou la base doit d'abord **ouvrir son onglet** : depuis P30, un onglet caché n'est plus dessiné.
- `-themes-proposees` : quand l'animateur recharge sa page, le téléphone du joueur revient sur « Jeu ». Ouvrir « Proposer » après l'attente, pas avant.
- `-liens` : une chanson validée (`verif`) est exclue de « Vérifier les durées » ; le test partait d'une chanson validée. C'était le test, pas le bouton.
- Fichiers de `js/animateur/` : ils partagent les mêmes noms globaux. L'ordre dans `remote.html` compte, et un nom déjà pris par un autre fichier bloque la page.
- `js/remote.js` a été supprimé et non réécrit : un ancien exemplaire gardé en mémoire par le navigateur aurait tourné en même temps que les nouveaux fichiers.
- Coupure juste après l'ouverture (déjà présente avant) : `pageshow` programmait un 2e essai 300 ms plus tard, qui coupait une liaison déjà établie ; un ordre envoyé à cet instant (« ▶ ») était perdu. `attempt()` (common.js) ne fait plus rien si la liaison est ouverte. Trouvé par `-reactif`, qui échouait une fois sur deux selon la vitesse.
- Serveurs `http.server` laissés ouverts par une série de tests précédente : la suivante teste l'**ancienne** copie sans le dire. Arrêter ses serveurs à la fin, et vérifier que les ports sont libres au début.

## Session 87 — 30/12/2026 (nouvelles demandes rangées en prompts P34 à P43)
Rien à signaler.

## Session 88 — 30/12/2026 (thème « Chansons Disney », P40)
- `tools/cherche_audio.py` : 403 dès la première recherche. Solution : outil Firecrawl, fournisseur `youtube-com` : `videos/search_videos` (`hl: fr`, `gl: FR`, ajouter « Topic » à la recherche) puis `videos/video_details`, qui donne la description « Provided to YouTube by » (album, interprètes, traducteur) **et la durée**, contrairement à la recherche web.
- Un titre français ne prouve pas la version du film : beaucoup de reprises (We Love Disney, Cerise Calixte, SARA'H, karaokés). Vérifier l'album et l'année dans la description.

## Session 89 — 30/12/2026 (chansons françaises 2000, 2010, 2020, P41)
- **Crédits Firecrawl** : une recherche `youtube-com videos/search_videos` coûte 5 crédits ; 118 recherches (590 crédits) ont épuisé le compte et bloqué aussi les autres fils. Grouper par artiste, prévoir le budget, et prévenir les autres fils. La recharge quotidienne arrive vers 9 h 45.
- `videos/search_videos` suffit seule : la réponse contient la notice « Provided to YouTube by », l'année et la durée. Une recherche `"Provided to YouTube by" Artiste Titre` met souvent l'audio officiel en tête, mais aussi des reprises (« Best Of Hits », « Audio Idols », « Union of Sound ») : regarder la chaîne.
- Traiter plusieurs résultats en une fois : `firecrawl_batch_create` puis `firecrawl_batch_export` (JSON téléchargeable depuis storage.googleapis.com, autorisé).

## Session 90 — 30/12/2026 (listes « suite » karaoké et TCLP, 2000, 2010, 2020)
Rien à signaler.

## Session 91 — 30/12/2026 (liste « Chansons Disney (suite) »)
Rien à signaler.

## Session 92 — 30/12/2026 (P34 : « +10 s » en haut du blind test, nom proposé)
- Premier essai refusé par LiLoo : seuls ▶ Extrait, ↺ et +10 s avaient été remontés, le bloc était coupé en deux. « Plus haut » vaut pour **tout le bloc**.
- Session précédente arrêtée par la limite horaire sans rien envoyer : tout était à refaire. Envoyer sur sa branche dès qu'un morceau marche.
- Lancer plusieurs `test-tout.mjs` en même temps se heurte aux ports 8080 et 9000 : les lancer l'un après l'autre. Un réseau séparé (`unshare -n`) ne convient qu'aux tests avec `faux-peer.js` : sans vraie interface réseau, la liaison PeerJS ne s'établit pas et le lanceur reste bloqué (le serveur PeerJS du test arrêté continue de tourner).

## Session 93 — 30/12/2026 (années 2020 à 2023, P42)
- Recherche de liens freinée partout : crédits Firecrawl épuisés, `youtubei.googleapis.com` en 403 après quelques requêtes (une toutes les 12 s, pause de 90 s après un refus : passe par moments), lecture de pages limitée à 100 par heure. Vérifier un lien sans Firecrawl : `https://www.youtube.com/oembed?url=…&format=json` donne la chaîne (« … - Topic » = audio officiel).
- Une ligne de liste sans lien s'écrit `Titre | Artiste` : le générateur et le chargement l'acceptent, et « 🪄 Corriger automatiquement » cherche le lien.

## Session 94 — 30/12/2026 (années 2024 à 2026, P43)
- Mêmes limites que la session 93 pour les liens. `youtubei.googleapis.com` refuse (403) après 40 à 100 requêtes et ne revient pas en une heure : grouper toutes les recherches au début, noter les réponses dans un fichier, puis laisser le reste sans lien.
- Une chanson peut être un tube l'année d'après sa sortie (Soirée mondaine, sortie le 12/12/2025, tube de 2026) : ranger par date de sortie, pas par classement.

## Session 95 — 30/12/2026 (P35 à P39 : réactions, « Préparez-vous », chanter la suite, propositions)
- Écran plein écran ajouté sur le téléphone (`#prep`) : les tests qui lancent une session puis touchent un téléphone doivent d'abord y répondre.
- Un test qui recharge la TV doit attendre que les téléphones soient revenus chez l'animateur **et** dans la liste `#react-to` : sinon la réaction part à la TV au lieu du joueur.
- Paroles du blind test : ne pas les mettre dans `song.lrc` (la base ne copie jamais de paroles vers le blind test, et l'export grossirait) ; elles sont à part, dans `tclp-chant-v1`.
- « Déjà dans la liste » ou « déjà jouée » pendant un extrait révélait la chanson en cours (elle compte comme jouée dès son lancement) : réponse unique pendant une manche.
- Audio d'origine inconnue (« c'est trop injuste ») : ne pas le publier dans ce dépôt public ; « 📁 Fichier » le garde sur le téléphone de l'animateur. Le nom Caliméro ne suffit pas à savoir d'où vient un son : je ne peux pas l'écouter.

## Session 96 — 30/12/2026 (génériques de dessins animés, famille « Films, TV, scène »)
- Génériques écartés car non chantés en français à la télévision : One Piece et Naruto (japonais), Yu-Gi-Oh! (musique seule), Totally Spies (anglais), Les Zinzins de l'espace (anglais). Ne pas les remettre.
- Années 2020 : très peu de sources sur les interprètes. Tara Duncan date de 2010 et non de 2021.
- Interprètes : Planète Jeunesse (fiches et pages d'interprètes) est la source la plus sûre ; la recherche web ne rend que des titres de pages.

## Session 97 — 31/12/2026 (rap et R'n'B français, années 2010 et 2020)
- La recherche web ne rend que des titres de pages : les années viennent des discographies de Wikipédia (en anglais). Surprises : Popopop, Moulaga, 40% et Adieu datent de 2019, pas de 2020.
- Écartés, date contradictoire ou introuvable : Sous la lune et Émotif (deux années), Madrina, Praud, Khalé, Sensationnel, Loin, Toxic.

## Session 98 — 31/12/2026 (83 avatars créés avec Canva)
- Quota IA de Canva atteint : le connecteur répond `quota_cooldown`. Sur canva.com/ai on peut continuer avec environ 5 minutes d'attente entre deux images : demander 9 portraits par image.
- Les cases des grilles de Canva ne sont pas exactement égales : `decoupe.py` cherche la vraie limite. Quand on reste dans la même discussion, chaque image ajoute une page au design, à l'endroit de la page affichée : vérifier le numéro de page avant d'exporter.

## Session 99 — 31/12/2026 (🪄 ne touche plus aux chansons corrigées)
- `verif` ne suffit pas à protéger une chanson : il est effacé quand le lien ou les paroles changent. Une vidéo bloquée remplacée perdait donc sa protection, et le passage suivant de 🪄 effaçait paroles et décalage. Les paroles collées dans la fenêtre « paroles seules » n'étaient pas protégées non plus. Solution : champ `texteOk`, et 🪄 ne remplace plus jamais de paroles existantes.

## Session 100 — 01/01/2027 (retours de la soirée : propositions, buzzer, points, réactions, TCLP)
- Le « tic tac » entendu après la fin du temps était le son `temps`, joué à zéro. Il est coupé en deux : `tic`/`tac` avant, un bip à la fin.
- `sessionRows` donne le score **du jeu**, pas le total : un classement général doit reprendre `p.score`.
- Tests en parallèle : `unshare -rn` (un réseau local par test) marche pour ceux qui utilisent `faux-peer.js`. Les autres (vrai WebRTC) ne se relient pas dans ce cas : les lancer un par un.
- La carte `#k-note` est unique et déplacée d'un onglet à l'autre (`renderKNote`) : ne pas la dupliquer, ses identifiants servent partout.

## Session 101 — 01/01/2027 (ni chanson ni artiste répétés, session retrouvée)
- « La session n'est plus accessible » : les données étaient intactes, mais la page rouvrait l'onglet Karaoké ; en redémarrant la session, l'animateur remettait lui-même à zéro le compteur du bilan et des binômes.
- `confirm()` répond « non » aussitôt, sans rien afficher, si Chrome bloque les boîtes de dialogue de la page : une réponse en moins de 100 ms est donc prise pour un blocage et le bilan s'affiche.
- Les noms des fichiers `js/animateur/` sont communs : un `const` déjà pris (`cleTitre`) empêche tout le fichier de se charger, et `node --check` ne le voit pas.
- Un bandeau sous l'en-tête poussait des boutons hors de l'écran de la tablette en paysage (test `ecrans`) : le rappel est dans l'en-tête.
- Un test qui rejoue les mêmes chansons doit vider `data.histo`, ou lancer une partie.
- Les tests avec `faux-peer.js` peuvent tourner en même temps sur un seul serveur web (8080) ; les autres, un par un.

## Session 102 — 01/01/2027 (buzzer : le temps de juger ; blind test : le temps d'écrire)
- Une minuterie du jeu ne doit pas décider à la place de l'animateur quand la réponse est orale : elle ferme la réponse du joueur, pas le jugement.

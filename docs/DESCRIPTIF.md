# Descriptif de l'application — « Tu connais les paroles ? »

> Fichiers de suivi pour reprendre le travail depuis n'importe quel compte ou session Claude :
> `CLAUDE.md` (consignes, à la racine) · `DESCRIPTIF.md` (ce fichier) · `FAIT.md` · `A_VERIFIER.md` · `ECHECS.md` · `A_FAIRE.md` · `PROMPTS.md`.
> Mettez-les à jour à la fin de chaque session.

## But
Animation de soirée (Nouvel An) avec 3 jeux : Karaoké, Blind test, N'oubliez pas les paroles (NOPLP).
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
| `index.html` | Accueil : choisir « Écran TV » ou « Télécommande » |
| `tv.html` + `js/tv.js` | Écran TV : lecteur YouTube, masque blind test, paroles, scores, QR code. Affiche ce que la télécommande envoie. |
| `remote.html` + `js/remote.js` | Télécommande : listes de chansons (localStorage `tclp-data-v1`), logique des 3 jeux, scores, import/export JSON |
| `js/common.js` | Outils partagés : code de salle, extraction ID YouTube, analyse `.lrc`, comparaison mot à mot, chargement API YouTube |
| `js/demo.js` | Données de démo (comptines domaine public) |
| `css/style.css` | Styles TV (unités vw/vh, 16:9) et télécommande (mobile) |
| `vendor/` | peerjs.min.js 1.5.5, qrcode.js (qrcode-generator 1.4.4) |
| `exemples/` | Exemples de fichiers : `.lrc`, liste à coller |

## Architecture
- La **TV est « bête »** : elle reçoit des *scènes* et des commandes de lecture. Elle ne garde que ce qui dépend du temps de lecture :
  arrêt automatique sur la ligne cachée (NOPLP), fin d'extrait (blind test), animation de vérification mot à mot.
- La **télécommande** détient les données et la logique. Plusieurs télécommandes peuvent se connecter à la même TV.
- Code de salle TV : 4 caractères, gardé dans `localStorage['tclp-tv-code']`. Identifiant PeerJS = `tclp-v1-` + code.

## Protocole (messages JSON)
Télécommande → TV :
- `{t:'scene', scene}` : `scene.mode` ∈ `lobby|home|karaoke|blind|lyrics`, plus `teams`, `showScores`, `banner{title,sub}`, `verdict` (`good|bad`),
  `blind{key,label,revealed,start,duration}`, `karaoke{lyricsOn}`,
  `lyrics{key,lrc,offset,hideIndex,hints,proposal,check{id,proposal},revealAll,continued,showVideo,manualIndex}`.
  Un nouveau `lyrics.key` = nouvelle manche (réarme l'arrêt automatique).
- `{t:'load', video:{id,start,end?,autoplay}}` (sans `id` → horloge interne, paroles sans vidéo)
- `{t:'play'|'pause'|'toggle'|'continue'|'ping'}`, `{t:'seek', s}`, `{t:'rel', d}`, `{t:'volume', v}`

TV → télécommande :
- `{t:'hello'|'status', status:{time,playing,videoId,duration,error}}` (toutes les 0,5 s)
- `{t:'stopped', index}` (arrêt sur la ligne cachée), `{t:'blindEnd'}`, `{t:'checkDone', id}`, `{t:'error', error:{code,msg,videoId}}`

## Format de données (export JSON)
```json
{ "karaoke": [song], "blind": [song], "lyrics": [song],
  "teams": [{"name":"Équipe 1","score":0}],
  "settings": {"blindDuration":20,"title":"","sub":"","kLyrics":true},
  "cur": {"karaoke":null,"blind":null,"lyrics":null} }
song = {id, yt (ID YouTube 11 car.), title, artist, start (s), singer, duration (s), lrc (texte), offset (s), hideIndex, check ('ok'|'ko'), done}
```

## Tester en local
`python3 -m http.server 8080` dans le dossier, ouvrir `http://localhost:8080/tv.html` puis `remote.html?room=CODE` dans un autre onglet.
Sans accès à 0.peerjs.com (bac à sable Claude) : lancer un serveur PeerJS local (`npm i peer`, `PeerServer({port:9000,path:'/',host:'127.0.0.1'})`)
et définir `localStorage['tclp-peer'] = '{"host":"127.0.0.1","port":9000,"path":"/","secure":false}'` sur les deux pages.
Script de test automatisé utilisé : voir `docs/test-e2e.mjs` (Playwright + Chrome).

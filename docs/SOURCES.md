# Où trouver gratuitement des fichiers karaoké, des .lrc et de la musique

> Recherche faite le 20/12/2026 (Claude, session 3). Usage strictement privé : voir README. Vérifier les conditions de chaque site avant de télécharger.

## Paroles synchronisées (.lrc)
- **LRCLIB** — https://lrclib.net : base ouverte et gratuite de paroles synchronisées, API publique (`https://lrclib.net/api/get?artist_name=…&track_name=…` renvoie `syncedLyrics` au format LRC), sauvegardes de la base téléchargeables (https://lrclib.net/db-dumps). Le logiciel **LRCGET** (https://github.com/tranxuanthang/lrcget) télécharge les .lrc pour toute une bibliothèque de fichiers audio. Source n°1 pour les .lrc de la plupart des chansons ; fournies par la communauté, pas de garantie d'exactitude ni de droits.
- **Éditeurs de .lrc** pour fabriquer ou recaler ses fichiers : KaraLyric Editor (https://sourceforge.net/projects/karlyriceditor/), ou à la main (format `[mm:ss.xx]texte`).

- **lrcmux** — https://lrcmux.dev (code : https://github.com/f1nniboy/lrcmux) : API sans clé, appelable depuis le navigateur, interroge plusieurs services ; utilisée par l'appli en secours depuis la session 18.
- **Megalobiz** — https://megalobiz.com/developers : API gratuite sans clé (30 requêtes/min, 1 000/jour par IP), usage personnel et non commercial, lien vers la fiche demandé, pas de téléchargement en masse ; ajoutée en session 19 (CORS non testé).
- **Lyricsify** — https://www.lyricsify.com : bouton dans l'appli, copier-coller à la main (pas d'API, protection anti-robots).
- **LyricsPlus** (https://github.com/ibratabian17/lyricsplus) et **LrcApi** (https://github.com/HisAtri/LrcApi, api.lrc.cx) : secours ajoutés à la session 21.
- Non retenus : NetEase (pas d'API officielle), Better Lyrics (clé exigée hors cache), Unison (format à convertir), LastWave (gain sans doute limité).

## Fichiers karaoké (.kar / .mid / .cdg / .kfn)
- **Le répertoire du karaoké** — https://www.lerepertoiredukaraoke.ca : annonce plus de 62 000 titres .kar/.mid et 21 000 .cdg/.kfn à usage personnel ; inscription gratuite requise, recherche réservée aux membres, règles à respecter ; certains packs semblent payants (« prix abordable ») : à vérifier à l'inscription. **L'appli ne lit pas encore les .kar/.mid** (voir A_FAIRE.md).
- **KaraFun** (https://www.karafun.fr) et **Version Karaoké** (https://www.version-karaoke.fr) : catalogues très grands, mais **payants** (abonnement ou achat de playbacks MP3) ; leurs chaînes YouTube (KaraFun, Sing King, Karaoke Version…) donnent des versions karaoké gratuites à intégrer par lien.
- **Lecteurs** utiles pour tester un .kar : KaraFun Player, VanBasco's Karaoke Player.

## Musique libre de droits (audio importable dans l'appli)
Free Music Archive, Jamendo, Internet Archive, YouTube Audio Library, domaine public.

## Liens YouTube des listes
`docs/listes/*.md` : pour les 5 titres karaoké/TCLP de chaque thème (et les mêmes titres dans les blind tests), un lien vers une vidéo « paroles/lyrics » trouvée par recherche (version originale avec la voix du chanteur, pas une version karaoké instrumentale). Liens non testés dans l'appli : certaines vidéos refusent l'intégration, utiliser « 🔍 Tester les vidéos ». Les ~300 autres titres de blind test n'ont pas de lien (🔎 dans l'appli).

## Dictionnaires (correction des fautes au TCLP, session 76)
Paquets npm sous licence MIT : `an-array-of-french-words` 2.0.0, `an-array-of-english-words` 2.0.0, `an-array-of-portuguese-words` 1.2.0. Transformés en `dico/*.bin` par `tools/make_dico.py`.

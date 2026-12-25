# Listes de soirée (20 minutes par jeu et par thème)

Chaque fichier contient 3 blocs à coller dans « 📋 Charger une liste » de l'onglet correspondant (une chanson par ligne : `lien | titre | artiste | début | refrain` ou `titre | artiste | refrain`).
Les chansons qui commencent par un lien `https://youtu.be/…` pointent vers l'**audio officiel** (demande de LiLoo du 23/12/2026) : Art Track « - Topic » de YouTube Music, ou audio de la chaîne de l'artiste ; jamais de clip, de vidéo à paroles, de reprise, de karaoké ni de live (sauf chanson qui n'existe qu'en public, signalée dans `docs/VIDEOS_A_VERIFIER.md`). Les paroles à l'écran viennent donc des `.lrc` (« ⬇ Paroles manquantes ») : en Karaoké, une chanson sans `.lrc` n'affiche aucun texte. Quelques titres sans audio officiel en ligne pointent vers l'audio original mis en ligne par un particulier ou vers un enregistrement officiel en public : voir `docs/VIDEOS_A_VERIFIER.md` (bouton 🔎 puis ✎ pour coller un lien). Certaines vidéos refusent l'intégration : utiliser « 🔍 Tester les vidéos » avant la soirée.
`anciens-liens.tsv` garde la correspondance ancien lien → nouveau (bouton « 🔄 Mettre à jour les liens depuis les listes » de l'appli) et `durees.tsv` la durée de chaque audio (comparée à celle des `.lrc`).
Le moment du **refrain** (m:ss) est à renseigner par vous après avoir trouvé la vidéo. Aucune parole n'est fournie ici (droits d'auteur).

- [Tubes français des années 80](01-francais-annees-80.md) : 29 blind test, 5 karaoké, 5 TCLP
- [Variété française 90-2000](02-francais-90-2000.md) : 30 blind test, 5 karaoké, 5 TCLP
- [Tubes internationaux des années 80](03-tubes-internationaux-80s.md) : 29 blind test, 5 karaoké, 5 TCLP
- [Pop et rock 90s-2000s](04-pop-rock-90-2000.md) : 30 blind test, 5 karaoké, 5 TCLP
- [Disco, funk et soul](05-disco-funk-soul.md) : 30 blind test, 5 karaoké, 5 TCLP
- [Grands classiques de la chanson française](06-classiques-francais.md) : 30 blind test, 5 karaoké, 5 TCLP
- [Rock légendaire](07-rock-legendaire.md) : 30 blind test, 5 karaoké, 5 TCLP
- [Dessins animés, films et génériques](08-dessins-animes-et-films.md) : 28 blind test, 5 karaoké, 5 TCLP
- [Hits des années 2010-2020](09-hits-2010-2020.md) : 30 blind test, 5 karaoké, 5 TCLP
- [Soirée, danse et réveillon](10-soiree-et-danse.md) : 30 blind test, 5 karaoké, 5 TCLP

> **Après toute modification d'un fichier de cette liste, relancer `python3 tools/make_listes.py`** : il régénère `js/listes.js`, utilisé par le menu « charger un thème » de l'appli.
- [Noël et réveillon](11-noel-et-reveillon.md) : 21 blind test, 5 karaoké, 5 TCLP
- [Années 60 et yéyé](12-annees-60-yeye.md) : 18 blind test, 5 karaoké, 5 TCLP
- [Comédies musicales françaises](13-comedies-musicales.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Tubes français des années 2000](14-francais-annees-2000.md) : 20 blind test, 5 karaoké, 5 TCLP
- [Les classiques du rap français](15-rap-francais.md) : 10 blind test, 5 karaoké, 5 TCLP
- [R&B des années 2000](16-rnb-annees-2000.md) : 10 blind test, 5 karaoké, 5 TCLP
- [Variété française années 1990](17-variete-annees-90.md) : 9 blind test, 5 karaoké, 5 TCLP
- [Variété française années 2000](18-variete-annees-2000.md) : 10 blind test, 5 karaoké, 5 TCLP
- [Variété française années 2010](19-variete-annees-2010.md) : 10 blind test, 5 karaoké, 5 TCLP
- [Variété française années 2020](20-variete-annees-2020.md) : 10 blind test, 5 karaoké, 5 TCLP
- [Génériques de séries cultes](21-series-cultes.md) : 10 blind test, 5 karaoké, 5 TCLP
- [Pimba portugais des années 1990](22-pimba-annees-90.md) : 16 blind test, karaoké et TCLP (tous avec lien : 6 paroles, 10 audios officiels ; .lrc via LRCLIB)
- [Pimba portugais des années 2000](23-pimba-annees-2000.md) : 16 blind test, karaoké et TCLP (tous avec lien : 5 paroles, 11 audios officiels ; .lrc via LRCLIB)
- [Chansons pleines d'émotion](24-chansons-emotion.md) : 30 blind test, 5 karaoké, 5 TCLP
- [Chansons pour mettre l'ambiance](25-mettre-l-ambiance.md) : 30 blind test, 5 karaoké, 5 TCLP
- [Chansons en duo](26-chansons-en-duo.md) : 30 blind test, 5 karaoké, 5 TCLP
- [Spécial Jean-Jacques Goldman](27-jean-jacques-goldman.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Johnny Hallyday](28-johnny-hallyday.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Michel Berger](29-michel-berger.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Francis Cabrel](30-francis-cabrel.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial France Gall](31-france-gall.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Zazie](32-zazie.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Pascal Obispo](33-pascal-obispo.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Florent Pagny](34-florent-pagny.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Mylène Farmer](35-mylene-farmer.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Bruno Mars](36-bruno-mars.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Ed Sheeran](37-ed-sheeran.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Adele](38-adele.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Rihanna](39-rihanna.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)
- [Spécial Beyoncé](40-beyonce.md) : 15 blind test, 5 karaoké, 5 TCLP (liens YouTube à ajouter)

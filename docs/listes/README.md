# Listes de soirée (20 minutes par jeu et par thème)

Chaque fichier contient 3 blocs à coller dans « 📋 Charger une liste » de l'onglet correspondant (une chanson par ligne : `lien | titre | artiste | début | refrain` ou `titre | artiste | refrain`).
Les chansons qui commencent par un lien `https://youtu.be/…` pointent vers l'**audio officiel** (demande de LiLoo du 23/12/2026) : Art Track « - Topic » de YouTube Music, ou audio de la chaîne de l'artiste ; jamais de clip, de vidéo à paroles, de reprise, de karaoké ni de live (sauf chanson qui n'existe qu'en public, signalée dans `docs/VIDEOS_A_VERIFIER.md`). Les paroles à l'écran viennent donc des `.lrc` (« ⬇ Paroles manquantes ») : en Karaoké, une chanson sans `.lrc` n'affiche aucun texte. Quelques titres sans audio officiel en ligne pointent vers l'audio original mis en ligne par un particulier ou vers un enregistrement officiel en public : voir `docs/VIDEOS_A_VERIFIER.md` (bouton 🔎 puis ✎ pour coller un lien). Certaines vidéos refusent l'intégration : utiliser « 🔍 Tester les vidéos » avant la soirée.
`anciens-liens.tsv` garde la correspondance ancien lien → nouveau (bouton « 🔄 Mettre à jour les liens depuis les listes » de l'appli) et `durees.tsv` la durée de chaque audio (comparée à celle des `.lrc`).
`langues.tsv` donne la langue de la dictée (fr, en, pt) des chansons qui ne suivent pas celle de leur thème.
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

> **Après toute modification d'un fichier de cette liste, relancer `python3 tools/make_listes.py`** : il range le blind test pour que deux titres de suite ne soient pas du même artiste (il réécrit le `.md`), puis il régénère `js/listes.js`, utilisé par le menu « charger un thème » de l'appli.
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
- [Spécial Jean-Jacques Goldman](27-jean-jacques-goldman.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Spécial Johnny Hallyday](28-johnny-hallyday.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Spécial Michel Berger](29-michel-berger.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Spécial Francis Cabrel](30-francis-cabrel.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Spécial France Gall](31-france-gall.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Spécial Zazie](32-zazie.md) : 15 blind test, 5 karaoké, 5 TCLP (1 ou 2 titres de blind test sans lien : voir VIDEOS_A_VERIFIER.md)
- [Spécial Pascal Obispo](33-pascal-obispo.md) : 15 blind test, 5 karaoké, 5 TCLP (1 ou 2 titres de blind test sans lien : voir VIDEOS_A_VERIFIER.md)
- [Spécial Florent Pagny](34-florent-pagny.md) : 15 blind test, 5 karaoké, 5 TCLP (1 ou 2 titres de blind test sans lien : voir VIDEOS_A_VERIFIER.md)
- [Spécial Mylène Farmer](35-mylene-farmer.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Spécial Bruno Mars](36-bruno-mars.md) : 15 blind test, 5 karaoké, 5 TCLP (1 ou 2 titres de blind test sans lien : voir VIDEOS_A_VERIFIER.md)
- [Spécial Ed Sheeran](37-ed-sheeran.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Spécial Adele](38-adele.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Spécial Rihanna](39-rihanna.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Spécial Beyoncé](40-beyonce.md) : 15 blind test, 5 karaoké, 5 TCLP
- [Chanson française des années 70](41-annees-70-francais.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Années 80 en français, volume 2](42-annees-80-francais-vol2.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Années 90 en français, volume 2](43-annees-90-francais-vol2.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Années 2000 en français, volume 2](44-annees-2000-francais-vol2.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Hits internationaux des années 2000](45-international-annees-2000.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Hits internationaux 2010-2019, volume 2](46-international-annees-2010-vol2.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Rock et pop-rock à la française](47-rock-francais.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Les prénoms en chanson](48-les-prenoms.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Tour du monde : villes et pays](49-tour-du-monde.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Les grandes voix féminines](50-grandes-voix-feminines.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Soleil et vacances](51-soleil-et-vacances.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Chansons d'amour à la française](52-chansons-d-amour.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Les grandes voix masculines françaises](53-voix-masculines.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Les groupes mythiques](54-groupes-mythiques.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Ça parle de musique et de danse](55-musique-et-danse.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Des titres en un seul mot](56-un-seul-mot.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [À chanter à tue-tête](57-a-tue-tete.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Soleil, pluie et clair de lune](58-ciel-et-meteo.md) : 30 blind test, 5 karaoké, 5 TCLP (chansons reprises des autres listes)
- [Chansons françaises des années 2000](60-chansons-francaises-2000.md) : 41 blind test, 11 karaoké, 12 TCLP
- [Chansons françaises des années 2010](61-chansons-francaises-2010.md) : 36 blind test, 11 karaoké, 11 TCLP
- [Chansons françaises des années 2020](62-chansons-francaises-2020.md) : 31 blind test, 9 karaoké, 9 TCLP
- [Chansons Disney](59-chansons-disney.md) : 38 blind test, 8 karaoké, 8 TCLP (version française ; l'artiste est le film)
- [Chansons Disney (suite)](70-chansons-disney-suite.md) : 30 karaoké, 30 TCLP (les autres chansons du blind test Disney)
- [Chansons françaises des années 2000 (suite)](75-chansons-francaises-2000-suite.md) : 30 karaoké, 29 TCLP (les autres chansons du blind test de la liste 60)
- [Chansons françaises des années 2010 (suite)](76-chansons-francaises-2010-suite.md) : 25 karaoké, 25 TCLP (les autres chansons du blind test de la liste 61)
- [Chansons françaises des années 2020 (suite)](77-chansons-francaises-2020-suite.md) : 22 karaoké, 22 TCLP (les autres chansons du blind test de la liste 62)
- [Année 2020](63-annee-2020.md) : 21 blind test, 6 karaoké, 6 TCLP
- [Année 2021](64-annee-2021.md) : 21 blind test, 6 karaoké, 6 TCLP
- [Année 2022](65-annee-2022.md) : 21 blind test, 5 karaoké, 5 TCLP
- [Année 2023](66-annee-2023.md) : 22 blind test, 5 karaoké, 5 TCLP
- [Année 2020 (suite)](78-annee-2020-suite.md) : 15 karaoké, 15 TCLP (les autres chansons du blind test de la liste 63)
- [Année 2021 (suite)](79-annee-2021-suite.md) : 15 karaoké, 15 TCLP (les autres chansons du blind test de la liste 64)
- [Année 2022 (suite)](80-annee-2022-suite.md) : 16 karaoké, 16 TCLP (les autres chansons du blind test de la liste 65)
- [Année 2023 (suite)](81-annee-2023-suite.md) : 17 karaoké, 17 TCLP (les autres chansons du blind test de la liste 66)
- [Année 2024](67-annee-2024.md) : 24 blind test, 8 karaoké, 9 TCLP
- [Année 2024 (suite)](82-annee-2024-suite.md) : 14 karaoké, 9 TCLP (les autres chansons du blind test de la liste 67)
- [Année 2025](68-annee-2025.md) : 30 blind test, 6 karaoké, 7 TCLP
- [Année 2025 (suite)](83-annee-2025-suite.md) : 23 karaoké, 19 TCLP (les autres chansons du blind test de la liste 68)
- [Année 2026](69-annee-2026.md) : 24 blind test, 6 karaoké, 7 TCLP
- [Année 2026 (suite)](84-annee-2026-suite.md) : 18 karaoké, 15 TCLP (les autres chansons du blind test de la liste 69)
- [Génériques de dessins animés : années 80](71-generiques-dessins-animes-80.md) : 47 blind test, 8 karaoké, 8 TCLP (versions françaises, liens à chercher dans l'appli)
- [Génériques de dessins animés : années 80 (suite)](85-generiques-dessins-animes-80-suite.md) : 39 karaoké, 39 TCLP
- [Génériques de dessins animés : années 90](72-generiques-dessins-animes-90.md) : 27 blind test, 6 karaoké, 6 TCLP
- [Génériques de dessins animés : années 90 (suite)](86-generiques-dessins-animes-90-suite.md) : 21 karaoké, 21 TCLP
- [Génériques de dessins animés : années 2000](73-generiques-dessins-animes-2000.md) : 33 blind test, 7 karaoké, 7 TCLP
- [Génériques de dessins animés : années 2000 (suite)](87-generiques-dessins-animes-2000-suite.md) : 26 karaoké, 26 TCLP
- [Génériques de dessins animés : années 2020](74-generiques-dessins-animes-2020.md) : 10 blind test, 10 karaoké, 10 TCLP

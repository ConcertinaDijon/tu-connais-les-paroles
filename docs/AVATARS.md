# Avatars des joueurs : 83 images créées avec Canva (31/12/2026)

Statut : les 65 caricatures sont **validées par LiLoo le 31/12/2026**. LiLoo a demandé d'intégrer aussi les contes et la K-pop (sans avoir vu la planche de ces 18-là avant).
Les dessins SVG d'avant étaient trop abstraits. Style : **caricature dessinée à l'encre** pour les personnalités, **3D façon film d'animation** pour les contes et la K-pop.

| Catégorie | Avatars |
|---|---|
| Chanteurs (12) | Johnny Hallyday, Édith Piaf, Dalida, Mylène Farmer, Michael Jackson, Elvis Presley, Freddie Mercury, Claude François, Charles Aznavour, Jacques Brel, Céline Dion, Jean-Jacques Goldman |
| Compositeurs classiques (9) | Mozart, Beethoven, Bach, Verdi, Vivaldi, Debussy, Ravel, Berlioz, Satie |
| Hommes et femmes politiques (13) | de Gaulle, Mitterrand, Chirac, Macron, Simone Veil, Merkel, Obama, Trump, Sarkozy, Hollande, Giscard d'Estaing, Marine Le Pen, Mélenchon (fond rouge) |
| Personnages historiques (14) | Jésus, Cléopâtre, Jules César, Charlemagne, Jeanne d'Arc, Louis XIV, Napoléon, Marie-Antoinette, Einstein, Neil Armstrong, Vercingétorix, Victor Hugo, Pasteur, Marie Curie |
| Acteurs et actrices (11) | Louis de Funès, Brigitte Bardot, Omar Sy, Charlie Chaplin, Marilyn Monroe, Schwarzenegger, Mr. Bean, Gabin, Bourvil, Deneuve, Jean Reno |
| Avatars humoristiques (6) | Monsieur Patate, Le Chat cool, Le Robot rigolo, L'Extraterrestre, La Licorne, La Boule disco |
| Contes et K-pop (18) | Blanche-Neige, Cendrillon, La Belle, La Bête, La Petite Sirène, Aladdin, Le Génie, Peter Pan, Pinocchio ; Hana, Sora, Mina, Le Chanteur démon, Le Tigre rigolo, Le Renard à neuf queues, Le Lutin coréen, Le Lapin de lune, Le Dragon |

**Contes et K-pop : dessins originaux.** LiLoo voulait des personnages Disney et « KPop Demon Hunters » ; ils sont protégés et le site est public. On a donc pris des personnages de contes et des chanteuses inventées, sans reprendre les costumes, coiffures ni noms des films. Garder cette règle.

## Ajouter ou remplacer un avatar
1. Canva IA (canva.com/ai) avec les consignes de `tools/avatars_canva/prompts.py` : une grille de 3 × 3 par image, car le quota est mensuel et, une fois atteint, Canva impose environ 5 minutes entre deux images.
2. Mettre la grille en PNG dans `tools/avatars_canva/grilles/` (non versionné ; les originaux sont dans la Bibliothèque du projet, `tclp/avatars-v3/grilles/`), puis `python3 tools/avatars_canva/decoupe.py` : écrit `avatars/<id>.webp` et `planche.png`. Une image carrée de 320×320 en WebP convient aussi.
3. Ajouter l'identifiant et le nom dans `tools/make_avatars.py`, puis `python3 tools/make_avatars.py` (régénère `js/avatars.js`). Changer `VERSION`.

Ne pas donner à un nouvel avatar un identifiant de la table `ALIASES` (`genie` mène à Einstein, d'où `genie-lampe`). Un identifiant inconnu donne `patate`.
Supprimés à la demande de LiLoo : David Bowie, Serge Gainsbourg, Chopin, Churchill, Audrey Hepburn, Belmondo, Dujardin.
Les anciens `avatars/*.svg` et `tools/avatar_parts.py` ne servent plus ; à retirer quand LiLoo sera d'accord.

## Photos
Un joueur peut aussi utiliser **sa propre photo** (appareil photo ou galerie) : recadrée en carré sur son téléphone (zoom + déplacement), réduite à 128×128 en JPEG (~5 Ko). L'avatar vaut alors `"photo"` et l'image est envoyée une fois à la TV (`join.photo`).
Vie privée : la photo reste sur la TV (mémoire), sur le téléphone de l'animateur (`localStorage`) et sur celui du joueur ; elle n'est jamais envoyée à un serveur ; l'export JSON de l'animateur ne contient pas les photos ; « Tout effacer » et « Retirer le joueur » les suppriment.

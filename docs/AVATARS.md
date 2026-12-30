# Avatars des joueurs — statut : **validés par LiLoo le 20/12/2026** (65 avatars)

Dessins SVG originaux dans `avatars/`, générés par `tools/make_avatars.py` (qui réutilise les pièces de dessin de `tools/avatar_parts.py`).
**Pour modifier un avatar** : éditer son dessin dans `tools/make_avatars.py`, lancer `python3 tools/make_avatars.py` (régénère `avatars/*.svg` et `js/avatars.js`), vérifier le rendu (ouvrir les SVG dans une page HTML).
Style : caricatures bon enfant de personnes connues, désignées par leur nom, + 6 avatars humoristiques. Planche de référence : `tclp/archives-depot/planche-v2.png` dans la Bibliothèque du projet, retirée du dépôt en session 86 (elle contient encore Dujardin, supprimé depuis).

| Catégorie | Avatars |
|---|---|
| Chanteurs (12) | Johnny Hallyday, Édith Piaf, Dalida, Mylène Farmer, Michael Jackson, Elvis Presley, Freddie Mercury, Claude François, Charles Aznavour, Jacques Brel, Céline Dion, Jean-Jacques Goldman |
| Compositeurs classiques (9) | Mozart, Beethoven, Bach, Verdi, Vivaldi, Debussy, Ravel, Berlioz, Satie |
| Hommes et femmes politiques (13) | de Gaulle, Mitterrand, Chirac, Macron, Simone Veil, Merkel, Obama, Trump, Sarkozy, Hollande, Giscard d'Estaing, Marine Le Pen, Mélenchon (fond rouge) |
| Personnages historiques (14) | Jésus, Cléopâtre, Jules César, Charlemagne, Jeanne d'Arc, Louis XIV, Napoléon, Marie-Antoinette, Einstein, Neil Armstrong, Vercingétorix, Victor Hugo, Pasteur, Marie Curie |
| Acteurs et actrices (11) | Louis de Funès, Brigitte Bardot, Omar Sy, Charlie Chaplin, Marilyn Monroe, Schwarzenegger, Mr. Bean, Gabin, Bourvil, Deneuve, Jean Reno |
| Avatars humoristiques (6) | Monsieur Patate, Le Chat cool, Le Robot rigolo, L'Extraterrestre, La Licorne, La Boule disco |

Retours de LiLoo déjà pris en compte : supprimés David Bowie, Serge Gainsbourg, Chopin, Churchill, Audrey Hepburn, Belmondo, Dujardin ; Chirac redessiné ; Macron et Sarkozy plus ridicules ; Mélenchon sur fond rouge ; « un peu plus de français » → ajout de personnalités françaises.
Anciens identifiants (v1) : `avatarId()` les convertit (king→elvis, moonwalker→mj, general→degaulle, pucelle→jeanne, roi-soleil→louis14, empereur→napoleon, genie→einstein) ; un identifiant inconnu donne `patate`.

## Photos
Un joueur peut aussi utiliser **sa propre photo** (appareil photo ou galerie) : recadrée en carré sur son téléphone (zoom + déplacement), réduite à 128×128 en JPEG (~5 Ko). L'avatar vaut alors `"photo"` et l'image est envoyée une fois à la TV (`join.photo`).
Vie privée : la photo reste sur la TV (mémoire), sur le téléphone de l'animateur (`localStorage`) et sur celui du joueur ; elle n'est jamais envoyée à un serveur ; l'export JSON de l'animateur ne contient pas les photos ; « Tout effacer » et « Retirer le joueur » les suppriment.

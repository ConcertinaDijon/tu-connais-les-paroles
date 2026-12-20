# Avatars des joueurs (30) — statut : **à valider par LiLoo**

Dessins SVG originaux dans `avatars/`, générés par `tools/make_avatars.py` (modifier la fonction du personnage, puis `python3 tools/make_avatars.py`).
Les personnages s'inspirent de figures connues mais restent des dessins génériques (costumes et accessoires reconnaissables, pas de portraits réalistes ni de visuels officiels).
Planche d'aperçu : /mnt/project-files/tclp/avatars-v1.png (fil du projet) ; à regénérer avec le script de planche de `docs/` si besoin (ouvrir les SVG dans une page HTML).

| Catégorie | Avatars |
|---|---|
| Chanteurs | Le King du rock, La Diva, Le Moonwalker, Le Rappeur, La Punkette, Le Crooner |
| Politiques | Le Président, La Présidente, Le Général, Le Maire, Le Révolutionnaire, Le Candidat |
| Personnages historiques | L'Empereur, La Reine du Nil, Le Roi Soleil, La Guerrière d'Orléans, Le Conquérant romain, Le Génie farceur |
| Cinéma & dessins animés | L'Apprenti sorcier, Le Pirate, Le Chevalier de l'espace, L'Agent secret, Le Super-héros, L'Ogre au grand cœur |
| Avatars humoristiques | Monsieur Patate, Le Chat cool, Le Robot rigolo, L'Extraterrestre, La Licorne, La Boule disco |

Retours de LiLoo : *(à compléter)*

## Proposition v2 (20/12/2026) — **en attente de validation, pas encore intégrée à l'appli**
LiLoo préfère des **caricatures bon enfant de personnes connues, désignées par leur nom** (le style graphique des v1 lui convient ; les avatars humoristiques sont conservés).
Planche : `docs/avatars-v2/planche-v2.png` ; générateur : `docs/avatars-v2/make_v2.py` (`cd docs/avatars-v2 && python3 make_v2.py` → `avatars/*.svg` + `avatars.json`).
Catégories (66 avatars après les retours de LiLoo du 20/12) : Chanteurs (12), Compositeurs classiques (9), Hommes et femmes politiques (13), Personnages historiques (14, de Jésus à Neil Armstrong), Acteurs et actrices (12), Avatars humoristiques (6).
Retours déjà pris en compte : supprimés David Bowie, Serge Gainsbourg, Chopin, Churchill, Audrey Hepburn, Belmondo ; Chirac et Dujardin redessinés (ne ressemblaient pas) ; Macron et Sarkozy rendus plus ridicules ; Mélenchon sur fond rouge.
Ajout du 20/12 (demande « un peu plus de français ») : plus de chanteurs, compositeurs, politiques, personnages historiques et acteurs français.
Une fois validée : intégrer dans `tools/make_avatars.py` (remplacer la liste `AV`, garder les ids humoristiques), régénérer `avatars/` et `js/avatars.js`, retirer les anciens SVG inutilisés, et conserver une valeur de repli dans `avatarUrl` (actuellement `patate`). Les joueurs déjà inscrits avec un ancien id retomberont sur `patate` : prévenir ou prévoir une table de correspondance.
Retours de LiLoo sur la v2 : *(à compléter)*

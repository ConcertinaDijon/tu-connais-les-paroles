# Sons de la TV : enregistrements libres de droits (CC0, domaine public)

Choisis à l'écoute par LiLoo (23/12/2026). Coupés, fondu de fin et volume égalisé avec ffmpeg (`loudnorm=I=-16:TP=-1.5`), mp3.
Depuis le 29/12/2026 (P24) : **3 s au plus** pour chaque son, avec un fondu de fin ; `js/sons.js` coupe aussi à 3 s un fichier plus long.
Si un fichier manque ou ne se charge pas, `js/sons.js` joue l'ancienne synthèse à la place. Pour changer un son : remplacer le mp3 (même nom), noter la source ici, ajuster `SFX_DUR` dans `js/animateur/karaoke.js`.

| Fichier | Son | Source (CC0) | Passage gardé |
|---|---|---|---|
| applause.mp3 | Applaudissements (aussi « Bravo » des joueurs) | BigSoundBank n°2363 « Applause #1 », Joseph Sardin — https://bigsoundbank.com/s2363.html | 0,25 → 2,75 s |
| rires.mp3 | Fou rire (aussi « Rire » des joueurs) | Freesound n°274153 « Hysterical Laughter » — https://freesound.org/s/274153/ | 2,75 → 5,7 s |
| huees.mp3 | Huées | Freesound n°324893 « Crowd Boo.wav » — https://freesound.org/s/324893/ | 0,6 → 3,55 s |
| tambour.mp3 | Roulement de tambour qui monte, puis cymbales d'orchestre à 1,7 s (choix B de LiLoo, 29/12/2026) | BigSoundBank n°2402 « Drum Roll 1 L », Joseph Sardin — https://bigsoundbank.com/s2402.html + Freesound n°634852 « crash1.wav », collinb1000 — https://freesound.org/s/634852/ | 2,3 → 4,2 s + 0 → 1,25 s |
| suspense.mp3 | Suspense | Freesound n°879275 « Suspense Sting Cellos » — https://freesound.org/s/879275/ | 0 → 2,95 s |
| fanfare.mp3 | Fanfare | Freesound n°350428 « Trumpet Fanfare » — https://freesound.org/s/350428/ | 3,62 → 6,56 s (fin de la fanfare, avec son accord final) |
| ohnon.mp3 | Oh non (foule déçue) | Freesound n°619007 « crowd oh - disappointed » — https://freesound.org/s/619007/ | 0,2 → 2,4 s |
| bisou.mp3 | Bisou (réaction des joueurs, choix G de LiLoo, 29/12/2026 ; remplace « aww ») | Freesound n°730936 « Kisses », SoundBiterSFX — https://freesound.org/s/730936/ | 9,1 → 10,2 s |
| prout.mp3 | Prout (P35) | BigSoundBank n°0111 « Flatulence 1 », Joseph Sardin — https://bigsoundbank.com/flatulence-1-s0111.html | en entier |
| peutetre.mp3 | Peut-être : « hmmm » (P35) | Freesound n°678493 « hmmmm.wav », adamcreeper — https://freesound.org/s/678493/ | en entier |
| klaxon.mp3 | Klaxon ancien « ahouga » (P35) | BigSoundBank n°0679 « Ooogah Horn », Joseph Sardin — https://bigsoundbank.com/ooogah-horn-s0679.html | 2,3 → 3,29 s |
| woohoo.mp3 | Woohoo (P35) | Freesound n°242656 « WOOH.wav », Reitanna — https://freesound.org/s/242656/ | 0 → 0,8 s |
| paillettes.mp3 | Paillettes : carillon (P35) | BigSoundBank n°2079 « Chimes Dream 1 », Joseph Sardin — https://bigsoundbank.com/chimes-dream-1-s2079.html | en entier |
| colere.mp3 | Colère : « grrr » (P35) | Freesound n°713755 « Angry Grr », kanyonwyvern — https://freesound.org/s/713755/ | 0,53 → 1,68 s |
| calimero.mp3 | « Oh. C'est trop injuste ! » (P35, provisoire) | Voix de synthèse fabriquée par Claude avec SVOX Pico (logiciel libre, licence Apache 2.0), aucun extrait de dessin animé | hauteur × 1,32 |
| what.mp3 | « Mais what ? » (P35, provisoire) | Voix de synthèse, comme ci-dessus | hauteur × 0,92 |

Pour remplacer un son par votre voix sans toucher au dépôt : télécommande › ⚙️ Réglages › « 🎙 Mes sons pour les réactions ». Autres choix proposés le 30/12/2026 : dossier partagé du projet `tclp/sons/p35/` : prout B = BigSoundBank n°1031, C = n°0866 ; klaxon B = n°0972 ; paillettes B = n°2090 ; woohoo B = Freesound n°449824 ; colère B = Freesound n°427972 ; peut-être B = voix de synthèse, C = Freesound n°170779.

Restent synthétisés (validés par LiLoo) : trombone (« Flop »), bonne réponse, mauvaise réponse. Aussi synthétisés : buzzer, temps écoulé, « ding » d'un mot juste (P24).

Autres choix proposés le 29/12/2026 (dossier partagé du projet `tclp/sons/p24/`, tous CC0 ; bisous D à I dans son `SOURCES.md`) : bisou A = Freesound n°486626 « Kiss sound effect », cabled_mess ; bisou B = Freesound n°630496 « Kissing.wav », jimbo555, joué deux fois ; bisou C = Freesound n°506336 « Male kisses », MagnumDaFolf, trois bisous (0,28, 2,98 et 4,4 s) ; cymbale A = Freesound n°315625 « CymbalHit1.wav », ceich93 ; cymbale C = Freesound n°40158 « crash.wav », moxobna, à partir de 2,6 s.

## Jingle de lancement de session
`jingle.mp3` (4,4 s à l'origine, coupé à 3 s avec un fondu le 29/12/2026 ; « fanfare synthé ») : création originale, composée en synthèse par Claude avec `tools/make_jingles.py` (jingle E), donc sans aucun droit. Choisi par LiLoo le 25/12/2026 parmi 7 propositions. Volume égalisé avec ffmpeg (`loudnorm=I=-16:TP=-1.5`).

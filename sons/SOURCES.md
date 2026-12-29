# Sons de la TV : enregistrements libres de droits (CC0, domaine public)

Choisis à l'écoute par LiLoo (23/12/2026). Coupés, fondu de fin et volume égalisé avec ffmpeg (`loudnorm=I=-16:TP=-1.5`), mp3.
Depuis le 29/12/2026 (P24) : **3 s au plus** pour chaque son, avec un fondu de fin ; `js/sons.js` coupe aussi à 3 s un fichier plus long.
Si un fichier manque ou ne se charge pas, `js/sons.js` joue l'ancienne synthèse à la place. Pour changer un son : remplacer le mp3 (même nom), noter la source ici, ajuster `SFX_DUR` dans `js/remote.js`.

| Fichier | Son | Source (CC0) | Passage gardé |
|---|---|---|---|
| applause.mp3 | Applaudissements (aussi « Bravo » des joueurs) | BigSoundBank n°2363 « Applause #1 », Joseph Sardin — https://bigsoundbank.com/s2363.html | 0,25 → 2,75 s |
| rires.mp3 | Fou rire (aussi « Rire » des joueurs) | Freesound n°274153 « Hysterical Laughter » — https://freesound.org/s/274153/ | 2,75 → 5,7 s |
| huees.mp3 | Huées | Freesound n°324893 « Crowd Boo.wav » — https://freesound.org/s/324893/ | 0,6 → 3,55 s |
| tambour.mp3 | Roulement de tambour qui monte, puis cymbales d'orchestre à 1,7 s (choix B de LiLoo, 29/12/2026) | BigSoundBank n°2402 « Drum Roll 1 L », Joseph Sardin — https://bigsoundbank.com/s2402.html + Freesound n°634852 « crash1.wav », collinb1000 — https://freesound.org/s/634852/ | 2,3 → 4,2 s + 0 → 1,25 s |
| suspense.mp3 | Suspense | Freesound n°879275 « Suspense Sting Cellos » — https://freesound.org/s/879275/ | 0 → 2,95 s |
| fanfare.mp3 | Fanfare | Freesound n°350428 « Trumpet Fanfare » — https://freesound.org/s/350428/ | 3,62 → 6,56 s (fin de la fanfare, avec son accord final) |
| ohnon.mp3 | Oh non (foule déçue) | Freesound n°619007 « crowd oh - disappointed » — https://freesound.org/s/619007/ | 0,2 → 2,4 s |
| bisou.mp3 | Bisou (réaction des joueurs, choix A de LiLoo, 29/12/2026, sans le gémissement ; remplace « aww ») | Freesound n°486626 « Kiss sound effect », cabled_mess — https://freesound.org/s/486626/ | 0,575 → 0,78 s (le « smack » seul), joué deux fois à 0,35 s d'écart, graves coupés sous 700 Hz |

Restent synthétisés (validés par LiLoo) : trombone (« Flop »), bonne réponse, mauvaise réponse. Aussi synthétisés : buzzer, temps écoulé, « ding » d'un mot juste (P24).

Autres choix proposés le 29/12/2026 (dossier partagé du projet `tclp/sons/p24/`, tous CC0) : bisou B = Freesound n°630496 « Kissing.wav », jimbo555, joué deux fois ; bisou C = Freesound n°506336 « Male kisses », MagnumDaFolf, trois bisous (0,28, 2,98 et 4,4 s) ; cymbale A = Freesound n°315625 « CymbalHit1.wav », ceich93 ; cymbale C = Freesound n°40158 « crash.wav », moxobna, à partir de 2,6 s.

## Jingle de lancement de session
`jingle.mp3` (4,4 s à l'origine, coupé à 3 s avec un fondu le 29/12/2026 ; « fanfare synthé ») : création originale, composée en synthèse par Claude avec `tools/make_jingles.py` (jingle E), donc sans aucun droit. Choisi par LiLoo le 25/12/2026 parmi 7 propositions. Volume égalisé avec ffmpeg (`loudnorm=I=-16:TP=-1.5`).

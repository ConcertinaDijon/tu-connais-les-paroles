#!/usr/bin/env python3
"""Génère les avatars de l'appli (caricatures bon enfant de personnes connues + avatars humoristiques) :
avatars/*.svg et js/avatars.js. Usage : python3 tools/make_avatars.py   (depuis n'importe où)
Pour modifier un avatar : éditer son dessin ci-dessous, relancer le script, vérifier le rendu."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import avatar_parts as m
from avatar_parts import P, L, E, C, R, star, body, head, eyes, brows, mouth, cheeks, sun, roundglasses, sash, shade, INK, SK1, SK2, SK3, SK4, SK5
SK6 = '#6b4226'
old = {a['id']: a for a in m.AV}
NEW = []
def av2(id, name, cat, bg, svg): NEW.append(dict(id=id, name=name, cat=cat, bg=bg, svg=svg))
def reuse(oldid, id, name, cat, bg=None):
    a = dict(old[oldid]); a.update(id=id, name=name, cat=cat)
    if bg: a['bg'] = bg
    NEW.append(a)
def cap(color, y=40): return P(f'M28 {y} Q26 14 50 14 Q74 14 72 {y} Q64 24 50 24 Q36 24 28 {y}Z', color)
lashes = L('M38 41 L36 39 M46 41 L47 39 M54 41 L53 39 M62 41 L64 39', INK, 1.4)
def lips(c='#d6203f'): return P('M42 56 Q50 52 58 56 Q50 64 42 56Z', c)

# ================= Chanteurs =================
CAT = 'Chanteurs'
av2('johnny', 'Johnny Hallyday', CAT, '#2d3436',
    body('#1b1b22') + P('M38 70 L50 84 L62 70Z', '#e8e8ee') + L('M30 74 L36 100 M70 74 L64 100', '#777', 1.6) + head(SK2) +
    P('M30 54 Q50 76 70 54 Q62 66 50 66 Q38 66 30 54Z', '#8a6a4a', 'stroke="none" opacity=".35"') +
    P('M25 46 Q18 18 40 12 L38 22 L48 10 L50 22 L60 8 L62 22 L74 12 Q82 26 76 46 Q72 30 64 28 L58 36 L50 28 L42 36 L36 28 Q30 36 27 50Z', '#e9c46a') +
    L('M36 41 L46 42 M54 42 L64 41', INK, 2.6) + E(42, 45, 2.2, 1.6, INK, 'stroke="none"') + E(58, 45, 2.2, 1.6, INK, 'stroke="none"') +
    L('M35 48 L32 50 M65 48 L68 50', '#00000055', 1.4) + mouth('smirk'))
av2('piaf', 'Édith Piaf', CAT, '#6c5ce7',
    body('#15121c') + P('M40 70 Q50 78 60 70', '#15121c', 'stroke="#fff"') + head(SK5) +
    ''.join(C(x, y, r, '#3a2414') for x, y, r in [(30, 34, 8), (38, 24, 9), (50, 20, 9), (62, 24, 9), (70, 34, 8), (26, 46, 6), (74, 46, 6), (44, 31, 7), (56, 31, 7)]) +
    L('M35 38 Q41 31 47 37 M53 37 Q59 31 65 38', INK, 2) + eyes('dot') + P('M44 57 Q50 52 56 57 Q50 65 44 57Z', '#c0183a') + cheeks())
av2('dalida', 'Dalida', CAT, '#fd79a8',
    P('M22 78 Q8 42 26 22 Q50 2 74 22 Q92 42 78 78 Q68 62 68 46 L32 46 Q32 62 22 78Z', '#f2d27a') + body('#e6b422') + star(34, 88, 3, '#fff') + star(66, 90, 3, '#fff') + head(SK2) +
    P('M28 40 Q30 16 52 18 Q74 18 72 40 Q60 24 44 30 Q34 32 28 40Z', '#f2d27a') + eyes('dot') + lashes + brows(36, '#b8860b') + lips() + C(60, 52, 1.2, INK, 'stroke="none"') + cheeks() +
    C(28, 58, 4.5, 'none', 'stroke="#ffd04a" stroke-width="2.4"') + C(72, 58, 4.5, 'none', 'stroke="#ffd04a" stroke-width="2.4"'))
av2('mylene', 'Mylène Farmer', CAT, '#2d3436',
    P('M24 84 L18 34 Q20 10 50 10 Q80 10 82 34 L76 84 Q68 68 68 46 L32 46 Q32 68 24 84Z', '#c0392b') + body('#15121c') + head('#fdeee0') +
    P('M30 40 Q34 18 50 20 Q66 18 70 40 Q60 26 50 30 Q40 26 30 40Z', '#c0392b') + eyes('dot') + L('M35 43 L31 41 M65 43 L69 41', INK, 2.2) + brows(36, '#7a2418') + mouth('lips').replace('#d6203f', '#a81830') + L('M30 60 Q34 66 40 66', '#c0392b', 1.4, 'opacity="0"'))
reuse('moonwalker', 'mj', 'Michael Jackson', CAT)
reuse('king', 'elvis', 'Elvis Presley', CAT)
av2('freddie', 'Freddie Mercury', CAT, '#ffd04a',
    body('#f4f4f8') + P('M10 100 Q10 74 34 70 L38 100Z', '#2d3436') + P('M90 100 Q90 74 66 70 L62 100Z', '#2d3436') + head(SK3) + cap('#15121c') + eyes('dot') + brows(36, '#15121c') +
    P('M34 54 Q42 47 50 51 Q58 47 66 54 Q58 59 50 56 Q42 59 34 54Z', '#15121c') + P('M39 58 Q50 72 61 58Z', '#7a1f2b') + R(42, 58, 16, 4, '#fff', 1, 'stroke-width="1"') + cheeks())
# ================= Compositeurs classiques =================
CAT = 'Compositeurs classiques'
wigw = '#f4f1ea'
av2('mozart', 'Mozart', CAT, '#a29bfe',
    P('M64 58 Q82 68 78 98 Q70 80 58 68Z', wigw) + C(63, 60, 3.4, '#15121c') + body('#c0392b') + P('M38 70 L50 92 L62 70Z', '#fff') + L('M44 76 L50 86 L56 76', '#cfd2dc', 1.4) + C(32, 88, 1.8, '#ffd04a') + C(68, 88, 1.8, '#ffd04a') +
    head(SK5, ears=False) + P('M24 54 Q16 18 50 12 Q84 18 76 54 Q74 32 50 28 Q26 32 24 54Z', wigw) + ''.join(C(x, y, 6.5, wigw) for x, y in [(23, 54), (23, 65), (77, 54), (77, 65)]) +
    eyes('dot') + brows(36, '#bdbdc6') + mouth('smile') + cheeks())
av2('beethoven', 'Beethoven', CAT, '#2d3436',
    body('#3a2a1c') + P('M36 68 L50 88 L64 68 L56 62Z', '#fff') + head(SK1) +
    P('M22 56 Q10 38 22 26 Q18 8 38 12 Q50 0 62 12 Q82 6 78 26 Q92 38 78 56 Q74 36 66 30 L58 40 L50 28 L42 40 L34 30 Q26 38 22 56Z', '#c4c4cc') +
    L('M34 42 L46 36 M54 36 L66 42', INK, 3) + E(41, 45, 2.4, 2.8, INK, 'stroke="none"') + E(59, 45, 2.4, 2.8, INK, 'stroke="none"') + L('M42 60 Q50 54 58 60', INK, 2.4) + L('M44 50 Q50 54 56 50', INK, 1.4))
av2('bach', 'Jean-Sébastien Bach', CAT, '#fdcb6e',
    body('#1b1b22') + P('M36 68 L50 90 L64 68Z', '#fff') + head(SK1) + E(36, 54, 7, 6, SK1, 'stroke="none"') + E(64, 54, 7, 6, SK1, 'stroke="none"') +
    P('M26 50 Q18 16 50 10 Q82 16 74 50 Q72 30 50 26 Q28 30 26 50Z', wigw) + ''.join(C(x, y, 6.2, wigw) for x, y in [(21, 44), (20, 56), (22, 68), (79, 44), (80, 56), (78, 68), (36, 14), (50, 10), (64, 14)]) +
    eyes('happy') + brows(37, '#bdbdc6') + mouth('smile') + cheeks())
av2('verdi', 'Giuseppe Verdi', CAT, '#6c5ce7',
    body('#2b2230') + P('M34 70 Q50 82 66 70 L66 80 Q50 92 34 80Z', '#d6203f') + head(SK1) +
    P('M28 50 Q30 80 50 84 Q70 80 72 50 Q62 66 50 64 Q38 66 28 50Z', '#f1f1f1') + P('M36 54 Q43 50 50 53 Q57 50 64 54 Q57 58 50 56 Q43 58 36 54Z', '#f1f1f1') +
    eyes('dot') + brows(37, '#ddd') + E(50, 28, 34, 6, '#15121c') + R(34, 8, 32, 20, '#15121c', 6) + R(34, 20, 32, 5, '#6c5ce7'))
av2('vivaldi', 'Antonio Vivaldi', CAT, '#d63031',
    P('M20 90 Q4 56 18 28 Q50 -2 82 28 Q96 56 80 90 Q72 70 70 48 L30 48 Q28 70 20 90Z', '#d35400') + body('#1b1b22') + P('M42 68 L58 68 L56 76 L44 76Z', '#fff') +
    head(SK5, ears=False) + P('M28 40 Q32 20 50 22 Q68 20 72 40 Q60 28 50 32 Q40 28 28 40Z', '#d35400') + eyes('dot') + brows(36, '#a84300') + mouth('smile') + cheeks() +
    E(80, 90, 11, 6, '#a0522d', 'transform="rotate(-30 80 90)"') + L('M70 96 L92 82', '#6b3f1f', 2) + L('M84 94 L74 84', '#ffd04a', 1.2))

# ================= Politiques =================
CAT = 'Hommes et femmes politiques'
reuse('general', 'degaulle', 'Charles de Gaulle', CAT)
av2('mitterrand', 'François Mitterrand', CAT, '#e84393',
    body('#2b2b3a') + P('M34 70 Q50 82 66 70 L68 100 L56 100 L52 84 L44 100 L32 100Z', '#f4f1ea') + head(SK2) +
    P('M27 40 Q24 14 50 12 Q76 14 73 40 Q68 24 50 22 Q34 24 27 40Z', '#c9c9d1') + L('M30 30 Q40 20 56 22', '#fff', 1.4) +
    E(42, 44, 3, 1.8, INK, 'stroke="none"') + E(58, 44, 3, 1.8, INK, 'stroke="none"') + L('M36 40 L46 40 M54 40 L64 40', '#9a9aa5', 2.2) + L('M50 46 Q45 54 52 54', INK, 2) + L('M43 59 Q50 61 57 59', INK, 2) +
    L('M82 100 L78 82', '#4caf50', 2.4) + C(78, 80, 5, '#d6203f') + L('M75 80 Q78 76 81 80', INK, 1.2))
av2('veil', 'Simone Veil', CAT, '#e17055',
    C(50, 64, 10, '#d8d8de') + body('#233567') + C(36, 78, 2.6, '#ffd04a') + head(SK1) + P('M27 42 Q26 14 50 14 Q74 14 73 42 Q66 22 50 24 Q34 22 27 42Z', '#d8d8de') + P('M30 36 Q50 26 70 36 Q50 30 30 36Z', '#d8d8de') +
    eyes('dot') + brows(36, '#9a9aa5') + mouth('smile') + cheeks() + C(29, 54, 2, '#fff') + C(71, 54, 2, '#fff'))
av2('merkel', 'Angela Merkel', CAT, '#636e72',
    body('#2db7c9') + P('M38 70 L50 80 L62 70', '#fff') + L('M36 72 Q50 90 64 72', '#15121c', 2.4) + head(SK1) +
    P('M25 56 Q20 14 50 12 Q80 14 75 56 L68 60 Q70 36 50 30 Q30 36 32 60Z', '#c8a971') + eyes('dot') + brows(36, '#9c8350') + L('M42 58 Q50 56 58 58', INK, 2) + cheeks() +
    P('M43 90 L50 82 L57 90 L50 98Z', SK1, 'stroke-width="2.4"'))
av2('obama', 'Barack Obama', CAT, '#2d3436',
    body('#1f2d5a') + P('M40 70 L50 100 L60 70Z', '#fff') + P('M48 74 L52 74 L53 92 L50 96 L47 92Z', '#74b9ff') + E(27, 46, 6, 7.5, SK4) + E(73, 46, 6, 7.5, SK4) + head(SK4, ears=False) +
    P('M29 40 Q28 18 50 18 Q72 18 71 40 Q64 28 50 28 Q36 28 29 40Z', '#15121c') + P('M29 40 L30 46 L33 40Z', '#bbb', 'stroke="none"') + P('M71 40 L70 46 L67 40Z', '#bbb', 'stroke="none"') +
    eyes('dot') + brows(36, '#15121c') + mouth('grin') + cheeks() + C(32, 82, 2.4, '#d6203f'))
av2('trump', 'Donald Trump', CAT, '#74b9ff',
    body('#1f2d5a') + P('M40 70 L50 100 L60 70Z', '#fff') + P('M47 72 L53 72 L56 92 L50 104 L44 92Z', '#d6203f') + head('#f3a45c') +
    P('M24 44 Q14 12 46 10 Q82 2 84 30 Q86 42 76 46 Q70 28 54 28 Q36 26 30 38 Q26 42 24 44Z', '#f2c94c') + P('M32 30 Q50 18 74 28', '#e0a800', 'fill="none"') +
    L('M36 40 L46 38 M54 38 L64 40', '#d9b13b', 3) + E(42, 45, 2.2, 2, INK, 'stroke="none"') + E(58, 45, 2.2, 2, INK, 'stroke="none"') + E(50, 59, 4, 2.6, '#a0301e') + C(36, 52, 4, '#fff', 'stroke="none" opacity=".35"'))

# ================= Personnages historiques =================
CAT = 'Personnages historiques'
av2('jesus', 'Jésus de Nazareth', CAT, '#ffeaa7',
    C(50, 38, 35, '#fff6c9', 'stroke="none"') + P('M24 80 L22 34 Q24 12 50 12 Q76 12 78 34 L76 80 Q68 64 68 46 L32 46 Q32 64 24 80Z', '#6b4226') +
    body('#f4efe4') + P('M24 76 L36 70 L66 100 L48 100Z', '#c9a46a', 'opacity=".85"') + head(SK3) +
    P('M30 40 Q34 20 50 22 Q66 20 70 40 Q60 28 50 32 Q40 28 30 40Z', '#6b4226') + P('M30 52 Q32 76 50 80 Q68 76 70 52 Q62 64 50 62 Q38 64 30 52Z', '#6b4226') + L('M42 57 Q50 59 58 57', '#3a2414', 1.8) +
    eyes('dot') + brows(37, '#3a2414', -1) + C(50, 38, 35, 'none', 'stroke="#ffd04a" stroke-width="2.2" opacity=".9"'))
reuse('cleopatre', 'cleopatre', 'Cléopâtre', CAT)
reuse('cesar', 'cesar', 'Jules César', CAT)
av2('charlemagne', 'Charlemagne', CAT, '#2455c7',
    P('M16 100 Q14 72 50 68 Q86 72 84 100Z', '#c0392b') + P('M34 70 Q50 84 66 70 L66 78 Q50 92 34 78Z', '#f4f1ea') + ''.join(C(x, y, 1.4, INK, 'stroke="none"') for x, y in [(40, 78), (50, 84), (60, 78)]) +
    head(SK2) + P('M26 50 Q22 18 50 14 Q78 18 74 50 Q74 34 50 30 Q26 34 26 50Z', '#cfcfd6') + P('M28 52 Q30 82 50 86 Q70 82 72 52 Q62 68 50 66 Q38 68 28 52Z', '#e8e8ee') + P('M36 55 Q43 51 50 54 Q57 51 64 55 Q57 59 50 57 Q43 59 36 55Z', '#e8e8ee') +
    eyes('dot') + brows(36, '#bdbdc6') + P('M32 26 L34 6 L42 16 L50 2 L58 16 L66 6 L68 26Z', '#ffd04a') + C(50, 12, 2, '#d6203f') + C(40, 20, 1.6, '#2455c7') + C(60, 20, 1.6, '#2455c7'))
reuse('pucelle', 'jeanne', "Jeanne d'Arc", CAT)
reuse('roi-soleil', 'louis14', 'Louis XIV', CAT)
reuse('empereur', 'napoleon', 'Napoléon', CAT)
av2('marie-antoinette', 'Marie-Antoinette', CAT, '#fab1a0',
    P('M22 52 Q14 30 28 24 Q22 6 42 4 Q50 -4 60 4 Q78 6 72 24 Q86 30 78 52 Q72 36 50 34 Q28 36 22 52Z', '#ece7de') + ''.join(C(x, y, 5.5, '#ece7de') for x, y in [(22, 40), (21, 52), (78, 40), (79, 52), (36, 8), (64, 8)]) +
    body('#f78fb3') + P('M30 70 Q50 88 70 70 L66 66 Q50 80 34 66Z', '#fff') + C(50, 84, 4, '#d6203f') + head(SK5, ears=False) +
    P('M28 40 Q34 24 50 26 Q66 24 72 40 Q60 30 50 32 Q40 30 28 40Z', '#ece7de') + eyes('dot') + lashes + brows(36, '#bdbdc6') + lips() + C(60, 52, 1.2, INK, 'stroke="none"') + cheeks() +
    ''.join(C(36 + i*4.2, 72 + [0, 2, 3.4, 4, 4, 3.4, 2, 0][i], 1.8, '#fff') for i in range(8)) + P('M62 6 Q78 -4 80 12 Q70 6 62 12Z', '#f78fb3'))
reuse('genie', 'einstein', 'Albert Einstein', CAT)
av2('armstrong', 'Neil Armstrong', CAT, '#1b1f3a',
    ''.join(C(x, y, 1.2, '#fff', 'stroke="none"') for x, y in [(12, 14), (30, 8), (70, 12), (88, 30), (14, 40), (92, 56)]) + C(80, 18, 8, '#2db7c9') + P('M74 14 Q80 10 84 14 Q80 20 74 18Z', '#4caf50', 'stroke="none"') +
    P('M0 88 Q50 76 100 88 L100 100 L0 100Z', '#9aa0ad') + body('#f4f4f8') + R(22, 82, 14, 10, '#d6203f', 2) + R(64, 82, 14, 10, '#2455c7', 2) + R(40, 80, 20, 14, '#cfd2dc', 3) +
    R(44, 64, 12, 12, '#cfd2dc', 3) + C(50, 44, 30, '#f4f4f8') + C(50, 44, 30, 'none', 'stroke="#9aa0ad" stroke-width="3"') + E(50, 44, 22, 19, '#d8a93a') + P('M34 38 Q40 28 52 28', '#fff', 'fill="none" opacity=".8" stroke-width="3"') + P('M42 50 Q50 58 62 50', '#ffffff55', 'fill="none" stroke-width="2.4"') +
    R(24, 84, 6, 4, '#fff', 0, 'stroke-width="1"'))
# ================= Acteurs =================
CAT = 'Acteurs et actrices'
av2('defunes', 'Louis de Funès', CAT, '#e17055',
    body('#4a4a5a') + P('M40 70 L50 100 L60 70Z', '#fff') + P('M48 74 L52 74 L53 92 L50 96 L47 92Z', '#d6203f') + head(SK1) +
    P('M28 38 Q28 26 36 22 Q30 30 30 42Z', '#9a9aa5', 'stroke="none"') + P('M72 38 Q72 26 64 22 Q70 30 70 42Z', '#9a9aa5', 'stroke="none"') +
    C(32, 53, 6, '#ff7a7a', 'stroke="none" opacity=".5"') + C(68, 53, 6, '#ff7a7a', 'stroke="none" opacity=".5"') +
    E(41, 45, 5, 5.6, '#fff') + E(59, 45, 5, 5.6, '#fff') + C(41, 46, 2.2, INK, 'stroke="none"') + C(59, 46, 2.2, INK, 'stroke="none"') +
    P('M32 38 Q40 28 49 37 L49 40 Q40 34 32 41Z', '#2b2230') + P('M68 38 Q60 28 51 37 L51 40 Q60 34 68 41Z', '#2b2230') + E(50, 53, 3, 3.6, shade(SK1, .93)) + P('M38 58 Q50 70 62 58 Q50 62 38 58Z', '#7a1f2b'))
av2('bardot', 'Brigitte Bardot', CAT, '#fd79a8',
    P('M22 60 Q12 22 30 12 Q50 -2 70 12 Q88 22 78 60 Q72 44 68 44 L32 44 Q28 44 22 60Z', '#f2d27a') + body('#fff') +
    ''.join(R(14 + i*12, 72, 6, 30, '#f78fb3', 0, 'stroke="none" opacity=".8"') for i in range(7)) + head(SK2) +
    P('M28 38 Q34 18 52 20 Q72 18 72 38 Q60 26 46 30 Q36 32 28 38Z', '#f2d27a') + R(28, 28, 44, 5, '#f78fb3', 2) + eyes('dot') + L('M33 44 L29 41 M67 44 L71 41', INK, 2.4) + brows(35, '#b8860b') +
    P('M42 56 Q46 53 50 55 Q54 53 58 56 Q50 65 42 56Z', '#d6203f') + cheeks())
av2('omarsy', 'Omar Sy', CAT, '#00b894',
    body('#f4f4f8') + P('M12 100 Q14 74 40 70 L36 100Z', '#2d3436') + P('M88 100 Q86 74 60 70 L64 100Z', '#2d3436') + head(SK6) +
    P('M29 38 Q30 18 50 18 Q70 18 71 38 Q62 26 50 26 Q38 26 29 38Z', '#15121c') + eyes('happy') + brows(35, '#15121c', -1) + P('M36 52 Q50 74 64 52Z', '#fff') + L('M37 54 L63 54', '#d8d8de', 1.2) + P('M33 52 Q37 56 40 52', '#15121c', 'fill="none" opacity=".4"') + cheeks())
av2('chaplin', 'Charlie Chaplin', CAT, '#b2bec3',
    body('#2b2b36') + P('M40 70 L50 80 L60 70Z', '#fff') + P('M50 76 L42 73 L42 79Z', '#15121c') + P('M50 76 L58 73 L58 79Z', '#15121c') + head('#f1e6dc') +
    P('M27 50 Q24 34 30 30 Q28 42 30 54Z', '#15121c') + P('M73 50 Q76 34 70 30 Q72 42 70 54Z', '#15121c') + E(50, 27, 24, 4, '#15121c') + P('M34 26 Q36 6 50 6 Q64 6 66 26Z', '#15121c') +
    eyes('dot') + brows(36, '#15121c', -2) + P('M43 53 L57 53 L56 57 L44 57Z', '#15121c') + L('M44 61 Q50 64 56 61', INK, 1.8) + cheeks() +
    L('M84 100 L84 74', '#6b4a2a', 3) + L('M84 74 Q84 68 90 70', '#6b4a2a', 3))
av2('marilyn', 'Marilyn Monroe', CAT, '#e84393',
    P('M20 80 Q8 48 24 28 Q40 6 50 10 Q62 6 76 28 Q92 48 80 80 Q74 60 68 46 L32 46 Q26 60 20 80Z', '#f6e7a1') + body('#f8f8fb') + P('M30 70 Q50 96 70 70 L66 68 Q50 86 34 68Z', '#e8e8ee') + head(SK5) +
    ''.join(C(x, y, 7, '#f6e7a1') for x, y in [(30, 30), (42, 22), (54, 22), (66, 30), (26, 42), (74, 42)]) + P('M30 42 Q38 24 54 26 Q66 28 70 42 Q60 32 44 34Z', '#f6e7a1') +
    P('M36 44 Q42 41 47 44', INK, 'fill="none"') + P('M53 44 Q58 41 64 44', INK, 'fill="none"') + L('M35 42 L32 40 M65 42 L68 40', INK, 1.6) + brows(35, '#c9b86a') + lips() + C(61, 53, 1.2, INK, 'stroke="none"') + cheeks())
av2('schwarzy', 'Arnold Schwarzenegger', CAT, '#2d3436',
    P('M2 100 Q2 70 36 66 L64 66 Q98 70 98 100Z', '#e9b48d') + P('M30 66 L36 100 L64 100 L70 66 Q50 76 30 66Z', '#2b2b36') + R(41, 56, 18, 14, shade(SK2), 4) + head(SK2) + P('M28 50 Q32 74 50 76 Q68 74 72 50 Q66 62 50 64 Q34 62 28 50Z', SK2, 'stroke="none"') +
    P('M28 40 L28 24 Q50 16 72 24 L72 40 Q64 30 50 30 Q36 30 28 40Z', '#5a3622') + sun() + L('M42 60 Q50 64 58 60', INK, 2.2) + L('M32 62 Q50 82 68 62', INK, 1.8, 'opacity=".5"') + C(50, 51, 1, INK))
av2('mrbean', 'Mr. Bean', CAT, '#55efc4',
    body('#8a6a3a') + P('M40 70 L50 100 L60 70Z', '#fff') + P('M48 74 L52 74 L53 92 L50 96 L47 92Z', '#d6203f') + head(SK1) + E(50, 56, 17, 14, SK1, 'stroke="none"') +
    P('M27 38 Q26 16 48 14 Q74 14 73 36 Q66 22 48 24 Q34 26 27 38Z', '#3a2414') + L('M30 30 Q40 20 56 22', '#6b4a2a', 1.4) + eyes('dot') + L('M35 37 L46 36', INK, 2.4) + L('M54 31 Q60 31 65 35', INK, 2.4) + E(50, 53, 2.4, 3, shade(SK1, .9)) + L('M43 61 Q50 59 58 62', INK, 2) +
    E(80, 86, 10, 11, '#a0522d') + C(73, 78, 4, '#a0522d') + C(87, 78, 4, '#a0522d') + C(77, 84, 1.2, INK, 'stroke="none"') + C(83, 84, 1.2, INK, 'stroke="none"') + E(80, 90, 4, 3, '#d9a273') + C(80, 88.6, 1.2, INK, 'stroke="none"'))


# ================= Ajouts français (v2b) =================
def frown(): return L('M42 60 Q50 55 58 60', INK, 2.2)
def dark_suit(tie='#d6203f'):
    return body('#1f2d5a') + P('M40 70 L50 100 L60 70Z', '#fff') + P('M48 74 L52 74 L53 92 L50 96 L47 92Z', tie)
CAT = 'Chanteurs'
av2('claude-francois', 'Claude François', CAT, '#fdcb6e',
    body('#f1c40f') + P('M30 70 L44 66 L46 90Z', '#ffe066') + P('M70 70 L56 66 L54 90Z', '#ffe066') + star(30, 88, 3.5, '#fff') + star(70, 90, 3.5, '#fff') + star(50, 96, 3, '#fff') +
    head(SK2) + P('M26 42 Q22 16 48 12 Q78 10 76 38 Q74 44 72 48 Q70 28 54 24 Q40 24 32 36 L30 52Z', '#2b1a10') + eyes('dot') + brows(36, '#2b1a10') + mouth('grin') + cheeks())
av2('aznavour', 'Charles Aznavour', CAT, '#a29bfe',
    dark_suit('#2455c7') + head(SK1) + P('M27 44 Q24 24 36 18 Q30 30 30 50Z', '#2b2230') + P('M73 44 Q76 24 64 18 Q70 30 70 50Z', '#2b2230') + P('M34 22 Q50 12 66 22 Q50 18 34 22Z', '#2b2230') +
    E(42, 45, 3, 3.6, INK, 'stroke="none"') + E(58, 45, 3, 3.6, INK, 'stroke="none"') + L('M35 38 L46 37 M54 37 L65 38', '#2b2230', 3) + L('M50 46 Q46 53 52 53', INK, 2) + L('M43 59 Q50 63 57 59', INK, 2))
av2('brel', 'Jacques Brel', CAT, '#636e72',
    body('#3a3a4a') + P('M38 70 L50 82 L62 70Z', '#fff') + head(SK1) + P('M27 42 Q26 14 52 14 Q76 14 73 38 Q66 22 46 24 Q34 28 27 42Z', '#2b1a10') +
    eyes('dot') + L('M34 36 L46 35 M54 35 L66 36', '#2b1a10', 3.4) + P('M36 56 Q50 74 64 56 Q50 60 36 56Z', '#7a1f2b') + R(40, 56, 20, 5, '#fff', 1, 'stroke-width="1"') + L('M30 52 Q32 60 36 62 M70 52 Q68 60 64 62', '#00000033', 1.6))
av2('celine-dion', 'Céline Dion', CAT, '#e84393',
    P('M24 80 Q16 40 28 22 Q50 6 72 22 Q84 40 76 80 Q68 62 68 46 L32 46 Q32 62 24 80Z', '#b5835a') + body('#c0c0d8') + star(34, 88, 3, '#fff') + star(66, 86, 3, '#fff') + head(SK1) +
    P('M28 40 Q32 18 52 20 Q72 20 72 40 Q60 26 46 30 Q34 32 28 40Z', '#b5835a') + eyes('happy') + brows(36, '#8a5a35') + mouth('grin') + cheeks() + L('M80 98 L72 80', '#555', 3) + C(70, 77, 5, '#9aa0ad'))
av2('goldman', 'Jean-Jacques Goldman', CAT, '#0984e3',
    body('#8a8fa0') + head(SK1) + ''.join(C(x, y, 7, '#2b1a10') for x, y in [(30, 34), (38, 24), (50, 20), (62, 24), (70, 34), (27, 46), (73, 46), (44, 28), (56, 28)]) +
    roundglasses('#2b2230') + eyes('dot') + brows(35, '#2b1a10') + mouth('smile') + cheeks())

CAT = 'Compositeurs classiques'
av2('debussy', 'Claude Debussy', CAT, '#00cec9',
    body('#1b1b22') + P('M38 68 L50 82 L62 68Z', '#fff') + P('M50 76 L40 72 L40 80Z', '#2455c7') + P('M50 76 L60 72 L60 80Z', '#2455c7') + head(SK5) +
    ''.join(C(x, y, 7, '#15121c') for x, y in [(30, 30), (40, 20), (52, 17), (64, 22), (71, 32), (27, 44), (73, 44)]) + P('M28 50 Q30 78 50 82 Q70 78 72 50 Q62 66 50 64 Q38 66 28 50Z', '#15121c') +
    eyes('sleepy') + brows(37, '#15121c') + L('M44 58 Q50 60 56 58', '#fff', 1.6))
av2('ravel', 'Maurice Ravel', CAT, '#74b9ff',
    dark_suit('#c0392b') + head(SK1) + P('M28 40 Q26 14 52 14 Q74 14 72 40 Q70 30 62 26 Q44 20 32 34 L30 52 L28 40Z', '#2b2230') + R(28, 44, 4, 12, '#2b2230', 1) + R(68, 44, 4, 12, '#2b2230', 1) +
    eyes('dot') + brows(36, '#2b2230') + mouth('flat') + cheeks())
av2('berlioz', 'Hector Berlioz', CAT, '#d63031',
    body('#3a2a1c') + P('M36 66 L50 86 L64 66 L56 62Z', '#fff') + head(SK5) + P('M22 50 Q12 28 24 22 Q18 8 32 10 Q38 -2 52 8 Q70 0 72 14 Q88 20 78 36 Q80 44 76 52 Q72 32 64 28 L56 38 L50 26 L42 38 L34 30 Q28 38 22 50Z', '#c0603a') +
    eyes('dot') + L('M34 41 L46 38 M54 38 L66 41', '#c0603a', 3) + E(50, 53, 4, 7, shade(SK5, .93)) + L('M43 61 Q50 59 57 61', INK, 2))
av2('satie', 'Erik Satie', CAT, '#b2bec3',
    body('#4a3a2a') + P('M40 70 L50 80 L60 70Z', '#fff') + head(SK1) + P('M40 58 Q50 76 60 58 Q50 62 40 58Z', '#4a3a2a') + roundglasses('#15121c') + eyes('dot') + mouth('flat').replace('M43 58 L57 58', 'M45 57 L55 57') +
    E(50, 28, 28, 5, '#15121c') + P('M34 26 Q36 8 50 8 Q64 8 66 26Z', '#15121c') + R(34, 20, 32, 4, '#6b6b78', 0))

CAT = 'Hommes et femmes politiques'
av2('hollande', 'François Hollande', CAT, '#e84393',
    dark_suit('#74b9ff') + E(50, 46, 26, 24, SK2) + R(43, 56, 14, 16, shade(SK2), 5) + E(50, 46, 24, 24, SK2) + P('M28 40 Q28 20 50 18 Q72 20 72 40 Q64 28 50 28 Q36 28 28 40Z', '#bdbdc6') +
    R(32, 38, 15, 11, '#ffffff44', 3, 'stroke-width="2.2"') + R(53, 38, 15, 11, '#ffffff44', 3, 'stroke-width="2.2"') + L('M47 42 L53 42') + E(40, 44, 2.2, 2.8, INK, 'stroke="none"') + E(60, 44, 2.2, 2.8, INK, 'stroke="none"') + mouth('grin') + cheeks())
av2('giscard', "Valéry Giscard d'Estaing", CAT, '#74b9ff',
    dark_suit('#2455c7') + head(SK1) + P('M28 38 Q27 16 48 14 Q70 14 72 36 Q66 24 52 22 Q38 22 30 40Z', '#9a9aa5') + R(33, 39, 14, 10, '#ffffff44', 3, 'stroke-width="2"') + R(53, 39, 14, 10, '#ffffff44', 3, 'stroke-width="2"') + L('M47 43 L53 43', INK, 2) +
    eyes('dot') + mouth('smile') + L('M42 52 Q50 50 58 52', '#9a9aa5', 1.6))
av2('lepen', 'Marine Le Pen', CAT, '#b2bec3',
    P('M22 66 Q16 20 50 14 Q84 20 78 66 Q72 46 68 44 L32 44 Q28 46 22 66Z', '#e6c36b') + body('#1b1b22') + P('M40 70 L50 86 L60 70Z', '#fff') + head(SK1) +
    P('M28 42 Q30 20 50 22 Q70 20 72 42 Q62 26 50 30 Q38 26 28 42Z', '#e6c36b') + eyes('dot') + brows(36, '#b8963f') + mouth('flat') + cheeks())
CAT = 'Personnages historiques'
av2('vercingetorix', 'Vercingétorix', CAT, '#55efc4',
    P('M22 84 Q14 44 26 28 Q50 10 74 28 Q86 44 78 84 Q70 64 68 48 L32 48 Q30 64 22 84Z', '#e0b04a') + body('#8b5a2b') + L('M32 72 Q50 92 68 72', '#ffd04a', 4) + head(SK2) +
    P('M28 38 Q34 22 50 24 Q66 22 72 38 Q60 28 50 30 Q40 28 28 38Z', '#e0b04a') + eyes('dot') + brows(36, '#b8860b') + P('M32 54 Q42 50 50 54 Q58 50 68 54 Q72 66 66 74 Q62 62 50 60 Q38 62 34 74 Q28 66 32 54Z', '#e0b04a') + cheeks() +
    P('M30 26 Q34 10 50 10 Q66 10 70 26Z', '#b7773a') + R(28, 24, 44, 5, '#8a5a2b', 2) + P('M30 22 Q16 20 12 6 Q26 6 34 16Z', '#fff') + P('M70 22 Q84 20 88 6 Q74 6 66 16Z', '#fff'))
av2('hugo', 'Victor Hugo', CAT, '#341f97',
    body('#1b1b22') + P('M38 68 L50 82 L62 68Z', '#fff') + head(SK1) + P('M28 44 Q26 30 32 24 Q30 36 30 48Z', '#f1f1f1') + P('M72 44 Q74 30 68 24 Q70 36 70 48Z', '#f1f1f1') + P('M30 40 Q50 22 70 40 Q50 30 30 40Z', '#f6d0a8', 'stroke="none"') +
    P('M28 50 Q30 80 50 86 Q70 80 72 50 Q62 66 50 64 Q38 66 28 50Z', '#f1f1f1') + P('M36 55 Q43 51 50 54 Q57 51 64 55 Q57 59 50 57 Q43 59 36 55Z', '#f1f1f1') + eyes('dot') + brows(35, '#ddd'))
av2('pasteur', 'Louis Pasteur', CAT, '#fdcb6e',
    body('#2b2230') + P('M38 68 L50 80 L62 68Z', '#fff') + head(SK1) + P('M28 50 Q30 80 50 84 Q70 80 72 50 Q62 66 50 64 Q38 66 28 50Z', '#d8d8de') + P('M36 54 Q43 51 50 54 Q57 51 64 54 Q57 58 50 56 Q43 58 36 54Z', '#d8d8de') +
    eyes('dot') + brows(36, '#bbb') + P('M30 30 Q32 10 50 10 Q68 10 70 30 Q50 22 30 30Z', '#15121c') + P('M74 100 L74 84 L70 74 L84 74 L80 84 L80 100Z', '#ffffff66') + P('M72 92 L82 92 L82 100 L72 100Z', '#5cff7a', 'stroke="none" opacity=".8"'))
av2('curie', 'Marie Curie', CAT, '#a29bfe',
    C(50, 22, 12, '#5a3622') + body('#15121c') + R(40, 66, 20, 6, '#fff', 2) + head('#fdeee0') + P('M28 44 Q26 16 50 16 Q74 16 72 44 Q68 26 50 24 Q32 26 28 44Z', '#5a3622') + eyes('dot') + brows(36, '#5a3622') + mouth('flat') +
    E(82, 86, 9, 10, '#5cff7a', 'opacity=".55" stroke="none"') + R(78, 76, 8, 10, '#e8e8ee', 2) + star(82, 90, 3, '#fff'))

CAT = 'Acteurs et actrices'
av2('gabin', 'Jean Gabin', CAT, '#636e72',
    body('#3a3a4a') + P('M34 70 Q50 82 66 70 L66 80 Q50 92 34 80Z', '#f1ece0') + head(SK1) + P('M30 36 Q50 26 70 36 L72 30 Q50 18 28 30Z', '#7a7a86') + E(50, 32, 30, 6, '#7a7a86') + P('M30 32 Q34 12 56 12 Q72 12 72 32Z', '#7a7a86') +
    eyes('dot') + L('M34 38 L46 38 M54 38 L66 38', '#4a4a56', 3.6) + L('M33 52 Q34 58 38 62 M67 52 Q66 58 62 62', '#00000033', 1.6) + frown() + L('M50 46 Q45 54 52 54', INK, 2))
av2('bourvil', 'Bourvil', CAT, '#55efc4',
    body('#6b6b78') + P('M40 70 L50 84 L60 70Z', '#fff') + E(26, 48, 6, 8, SK1) + E(74, 48, 6, 8, SK1) + head(SK1, ears=False) + P('M28 40 Q30 28 50 28 Q70 28 72 40 Q60 34 50 36 Q38 34 28 40Z', '#4a2a16') +
    P('M28 36 Q34 12 56 14 Q74 16 72 36Z', '#8a6a3a') + P('M26 36 Q50 42 74 30 L74 36 Q50 46 26 40Z', '#6b4a2a') + eyes('happy') + brows(40, '#4a2a16', -1) + mouth('grin') + C(34, 54, 5, '#ff7a96', 'stroke="none" opacity=".5"') + C(66, 54, 5, '#ff7a96', 'stroke="none" opacity=".5"'))
av2('deneuve', 'Catherine Deneuve', CAT, '#fd79a8',
    C(50, 14, 10, '#f2d27a') + body('#15121c') + L('M36 72 Q50 88 64 72', '#fff', 2.4) + head(SK5) + P('M27 44 Q24 18 50 16 Q76 18 73 44 Q68 26 50 24 Q32 26 27 44Z', '#f2d27a') + P('M30 38 Q50 26 70 38 Q50 32 30 38Z', '#f2d27a') +
    eyes('sleepy') + L('M34 41 L31 40 M66 41 L69 40', INK, 1.6) + brows(37, '#b8860b') + lips('#e17a8d') + cheeks())
av2('reno', 'Jean Reno', CAT, '#2d3436',
    body('#3a3a4a') + P('M38 70 L50 84 L62 70Z', '#d9d9e0') + head(SK1) + P('M30 54 Q50 76 70 54 Q62 66 50 66 Q38 66 30 54Z', '#6b6b78', 'stroke="none" opacity=".4"') +
    P('M27 36 Q28 8 50 8 Q72 8 73 36 Q64 26 50 26 Q36 26 27 36Z', '#15121c') + R(26, 30, 48, 8, '#2b2b36', 3) +
    '<circle cx="41" cy="44" r="7" fill="#15121c" stroke="#2b2230" stroke-width="2.2"/><circle cx="59" cy="44" r="7" fill="#15121c" stroke="#2b2230" stroke-width="2.2"/>' + L('M48 43 L52 43') + L('M43 59 Q50 61 57 59', INK, 2))

# ---- refaits / modifiés selon les retours de LiLoo ----
CAT = 'Hommes et femmes politiques'
av2('chirac', 'Jacques Chirac', CAT, '#0984e3',
    body('#1f2d5a') + P('M42 70 L50 100 L58 70 L50 66Z', '#fff') + P('M48 74 L52 74 L53 92 L50 96 L47 92Z', '#2455c7') +
    E(24, 46, 8, 11, SK1) + E(76, 46, 8, 11, SK1) + E(24, 46, 4, 7, '#ff9aa8', 'stroke="none"') + E(76, 46, 4, 7, '#ff9aa8', 'stroke="none"') +
    E(50, 46, 22, 25, SK1) + R(43, 66, 14, 8, shade(SK1), 4) +
    P('M30 34 Q32 16 50 16 Q68 16 70 34 Q62 24 50 26 Q38 24 30 34Z', '#b9bcc6') + L('M33 28 Q40 20 50 22', '#fff', 1.2) +
    L('M33 36 L47 33 M53 33 L67 36', '#7a7a86', 4.4) + E(41, 43, 3.6, 3.6, '#fff', 'stroke-width="1.4"') + E(59, 43, 3.6, 3.6, '#fff', 'stroke-width="1.4"') + C(41, 43.4, 1.5, INK, 'stroke="none"') + C(59, 43.4, 1.5, INK, 'stroke="none"') +
    E(50, 51, 4.6, 5.6, shade(SK1, .94)) + P('M34 56 Q50 80 66 56 Q50 62 34 56Z', '#7a1f2b') + R(38, 57, 24, 5, '#fff', 2, 'stroke-width="1"') + C(31, 55, 5, '#ff7a96', 'stroke="none" opacity=".5"') + C(69, 55, 5, '#ff7a96', 'stroke="none" opacity=".5"') +
    P('M76 100 Q80 88 88 86 Q94 86 94 92 Q94 96 90 98Z', '#d6203f', 'opacity="0"'))
av2('macron', 'Emmanuel Macron', CAT, '#2455c7',
    # tête surdimensionnée, houppe immense, sourcils très haussés, sourire satisfait, éclair « Jupiter »
    P('M22 100 Q22 76 50 74 Q78 76 78 100Z', '#1f2d5a') + P('M42 74 L50 88 L58 74Z', '#fff') + R(44, 66, 12, 10, shade(SK1), 4) +
    P('M64 6 L52 22 L58 22 L50 36 L68 16 L61 16Z', '#ffe066', 'stroke-width="1.6"') +
    E(50, 44, 26, 28, SK1) + E(24, 46, 4, 7, SK1) + E(76, 46, 4, 7, SK1) +
    P('M22 40 Q14 6 44 4 Q80 -4 80 32 Q82 40 76 44 Q74 22 56 18 Q34 16 26 40Z', '#5a3622') + P('M30 22 Q44 6 66 12', '#7a4a2e', 'fill="none" stroke-width="3"') +
    L('M30 28 Q38 18 47 26 M53 26 Q62 18 70 28', '#5a3622', 3.4) + E(40, 40, 4.6, 5, '#fff', 'stroke-width="1.6"') + E(60, 40, 4.6, 5, '#fff', 'stroke-width="1.6"') + C(41, 40.5, 2, INK, 'stroke="none"') + C(61, 40.5, 2, INK, 'stroke="none"') +
    L('M50 44 Q47 52 52 52', INK, 2) + P('M34 56 Q50 72 66 56 Q50 62 34 56Z', '#fff') + L('M34 56 Q50 62 66 56', INK, 2) + C(30, 54, 4.5, '#ff7a96', 'stroke="none" opacity=".5"') + C(70, 54, 4.5, '#ff7a96', 'stroke="none" opacity=".5"'))
av2('sarkozy', 'Nicolas Sarkozy', CAT, '#2455c7',
    # grosse tête sur petit costume, sourcils furieux, regard intense, nez pointu, sourire de travers
    P('M28 100 Q28 82 50 80 Q72 82 72 100Z', '#1f2d5a') + P('M44 80 L50 92 L56 80Z', '#fff') + P('M48 82 L52 82 L52.6 94 L50 98 L47.4 94Z', '#d6203f') + R(45, 70, 10, 12, shade(SK1), 4) +
    E(50, 46, 28, 28, SK1) + E(23, 48, 5, 8, SK1) + E(77, 48, 5, 8, SK1) +
    P('M24 40 Q24 16 50 15 Q76 16 76 40 Q66 26 50 26 Q34 26 24 40Z', '#3a2414') +
    L('M28 34 L47 40 M72 34 L53 40', '#3a2414', 5) + E(40, 45, 3.8, 3.4, '#fff', 'stroke-width="1.4"') + E(60, 45, 3.8, 3.4, '#fff', 'stroke-width="1.4"') + C(41, 45.4, 1.8, INK, 'stroke="none"') + C(61, 45.4, 1.8, INK, 'stroke="none"') +
    L('M50 46 L45 58 L52 58', INK, 2.4) + P('M34 62 Q42 70 56 64 Q64 62 68 56 Q60 74 44 74 Q36 72 34 62Z', '#fff') + L('M34 62 Q44 68 58 63 Q64 60 68 56', INK, 2) + C(30, 56, 4, '#ff7a96', 'stroke="none" opacity=".45"'))
av2('melenchon', 'Jean-Luc Mélenchon', CAT, '#d63031',
    dark_suit('#fff') + head(SK1) + P('M28 38 Q26 14 50 12 Q76 14 72 38 Q68 24 50 22 Q34 24 28 38Z', '#e8e8ee') + eyes('dot') + L('M33 34 L46 36 M54 36 L67 34', '#bbb', 3) + P('M42 56 Q50 68 58 56Z', '#7a1f2b') + R(44, 56, 12, 3, '#fff', 1, 'stroke-width="1"') + cheeks() +
    P('M84 72 L84 52 M80 56 L80 50 M88 56 L88 50', SK1, 'fill="none" stroke-width="5"') + R(79, 66, 11, 14, SK1, 4))

CAT = 'Acteurs et actrices'
CAT = 'Acteurs et actrices'

# ================= Humour (inchangé) =================
for i in ['patate', 'chat-cool', 'robot', 'alien', 'licorne', 'boule-disco']:
    NEW.append(dict(old[i]))

ALIASES = {'king': 'elvis', 'moonwalker': 'mj', 'general': 'degaulle', 'pucelle': 'jeanne', 'roi-soleil': 'louis14', 'empereur': 'napoleon', 'genie': 'einstein',
           'president': 'patate', 'presidente': 'patate'}   # anciens identifiants (v1) -> nouveaux

def main():
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    out = os.path.join(root, 'avatars'); os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith('.svg'): os.remove(os.path.join(out, f))
    for a in NEW:
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256"><title>{a["name"]}</title>'
               f'<defs><clipPath id="c"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#c)"><rect width="100" height="100" fill="{a["bg"]}"/>{a["svg"]}</g>'
               f'<circle cx="50" cy="50" r="48.8" fill="none" stroke="#2b2230" stroke-width="2.4"/></svg>')
        open(os.path.join(out, a['id'] + '.svg'), 'w', encoding='utf-8').write(svg)
    cats = []
    for a in NEW:
        if a['cat'] not in cats: cats.append(a['cat'])
    js = ('/* Généré par tools/make_avatars.py : ne pas modifier à la main. */\n'
          'const TCLP_AVATARS = ' + json.dumps([{k: a[k] for k in ('id', 'name', 'cat')} for a in NEW], ensure_ascii=False, indent=1) + ';\n'
          'const TCLP_AVATAR_CATS = ' + json.dumps(cats, ensure_ascii=False) + ';\n'
          'const TCLP_AVATAR_ALIASES = ' + json.dumps(ALIASES) + ';\n'
          '// identifiant valide d\'un avatar dessiné (anciens identifiants convertis, inconnu -> patate)\n'
          'const avatarId = id => { id = TCLP_AVATAR_ALIASES[id] || id; return TCLP_AVATARS.some(a => a.id === id) ? id : "patate"; };\n'
          'const avatarUrl = id => "avatars/" + avatarId(id) + ".svg";\n'
          'const avatarName = id => (TCLP_AVATARS.find(a => a.id === avatarId(id)) || {}).name || "";\n'
          '// source d\'image d\'un joueur : sa photo (data:image/jpeg) s\'il en a une, sinon son avatar dessiné\n'
          'const avatarSrc = (avatar, photo) => (avatar === "photo" && photo) ? photo : avatarUrl(avatar === "photo" ? "patate" : avatar);\n')
    open(os.path.join(root, 'js', 'avatars.js'), 'w', encoding='utf-8').write(js)
    print(len(NEW), 'avatars')

if __name__ == '__main__': main()

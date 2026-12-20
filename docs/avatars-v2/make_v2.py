#!/usr/bin/env python3
"""Avatars v2 : caricatures bon enfant de personnes connues (proposition, pas encore intégrée à l'appli).
Réutilise les outils de dessin de tools/make_avatars.py. Sortie : ./avatars/*.svg et ./avatars.json"""
import sys, os, json
sys.path.insert(0, os.environ.get('TCLP_TOOLS', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools')))
import make_avatars as m
from make_avatars import P, L, E, C, R, star, body, head, eyes, brows, mouth, cheeks, sun, roundglasses, sash, shade, INK, SK1, SK2, SK3, SK4, SK5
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
av2('bowie', 'David Bowie', CAT, '#d63031',
    body('#2455c7') + L('M30 76 L26 100 M50 80 L50 100 M70 76 L74 100', '#fff', 2) + head(SK5) +
    P('M24 44 Q16 16 34 12 L38 2 L46 12 L54 0 L60 12 L72 6 L72 18 Q84 28 76 48 Q70 30 50 28 Q32 30 26 50Z', '#e8541e') +
    eyes('dot') + brows(36, '#e8541e') + P('M60 20 L46 46 L53 46 L44 68 L64 40 L56 40Z', '#e63946', 'stroke-width="1.6"') + C(41, 44, 4, 'none', 'stroke="#37d6c8" stroke-width="2"') + mouth('smile'))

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
av2('chopin', 'Frédéric Chopin', CAT, '#74b9ff',
    body('#15121c') + P('M36 68 L50 80 L64 68 L50 64Z', '#fff') + P('M50 74 L38 70 L38 80Z', '#fff') + P('M50 74 L62 70 L62 80Z', '#fff') + C(50, 74, 3, '#15121c') +
    head('#fdeee0') + P('M26 50 Q22 18 50 14 Q78 18 74 50 Q74 64 70 74 Q70 54 66 44 L34 44 Q30 54 30 74 Q26 64 26 50Z', '#3a2414') +
    P('M30 38 Q40 20 62 22 Q70 30 70 42 Q56 26 30 38Z', '#3a2414') + eyes('sleepy') + brows(37, '#3a2414', 1) + mouth('flat') + cheeks())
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
av2('chirac', 'Jacques Chirac', CAT, '#0984e3',
    body('#1f2d5a') + P('M42 70 L50 100 L58 70 L50 66Z', '#fff') + P('M48 74 L52 74 L53 92 L50 96 L47 92Z', '#2455c7') + E(27, 47, 6, 8, SK1) + E(73, 47, 6, 8, SK1) + head(SK1, ears=False) +
    P('M28 40 Q28 14 50 14 Q72 14 72 40 Q68 24 50 24 Q32 24 28 40Z', '#a9acb8') + eyes('happy') + brows(35, '#8a8d99') + mouth('grin') + cheeks())
av2('macron', 'Emmanuel Macron', CAT, '#2455c7',
    body('#1f2d5a') + P('M38 70 L50 86 L62 70Z', '#fff') + C(34, 82, 3, '#fff') + P('M32 80 L36 80 L36 84 L32 84Z', '#2455c7', 'stroke="none"') + head(SK1) +
    P('M28 40 Q26 14 52 12 Q76 14 72 38 Q66 22 46 24 Q34 26 28 40Z', '#5a3622') + eyes('dot') + L('M36 37 L46 35 M54 35 L64 37', '#5a3622', 2.4) + mouth('smile') + cheeks())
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
av2('churchill', 'Winston Churchill', CAT, '#b2bec3',
    body('#1b1b22') + P('M36 68 L50 80 L64 68Z', '#fff') + P('M50 76 L38 72 L38 82Z', '#2455c7') + P('M50 76 L62 72 L62 82Z', '#2455c7') + C(50, 76, 3, '#1b3a8a') + head(SK2) +
    E(34, 55, 9, 10, SK2, 'stroke="none"') + E(66, 55, 9, 10, SK2, 'stroke="none"') + P('M30 40 Q30 28 36 24 Q30 34 30 44Z', '#e8e8ee') + P('M70 40 Q70 28 64 24 Q70 34 70 44Z', '#e8e8ee') + P('M32 34 Q50 14 68 34 Q50 26 32 34Z', '#f6d0a8', 'stroke="none"') +
    eyes('sleepy') + brows(37, '#bbb', 1) + L('M40 60 Q50 55 60 60', INK, 2.4) + L('M36 52 Q40 58 44 62 M64 52 Q60 58 56 62', '#00000033', 1.6) + cheeks() +
    P('M78 62 L76 44 M84 64 L88 46', SK2, 'fill="none" stroke-width="6"') + P('M78 62 L76 44 M84 64 L88 46', INK, 'fill="none" stroke-width="1.2"') + R(74, 60, 14, 16, SK2, 5))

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
av2('audrey', 'Audrey Hepburn', CAT, '#dfe6e9',
    C(50, 12, 10, '#3a2414') + body('#15121c') + head(SK5) + P('M27 44 Q24 16 50 16 Q76 16 73 44 Q68 26 50 24 Q32 26 27 44Z', '#3a2414') + P('M30 34 Q50 24 70 34 Q50 30 30 34Z', '#3a2414') +
    ''.join(C(30 + i*5, 72 + [0, 2, 3.6, 4.4, 4.8, 4.4, 3.6, 2, 0][i], 2, '#fff') for i in range(9)) +
    eyes('dot') + L('M34 43 L30 41 M66 43 L70 41', INK, 2) + L('M35 38 Q41 33 47 37 M53 37 Q59 33 65 38', '#3a2414', 3) + P('M43 56 Q50 53 57 56 Q50 63 43 56Z', '#c0183a') + cheeks() + R(80, 70, 6, 30, '#15121c', 3, 'opacity="0"'))
av2('schwarzy', 'Arnold Schwarzenegger', CAT, '#2d3436',
    P('M2 100 Q2 70 36 66 L64 66 Q98 70 98 100Z', '#e9b48d') + P('M30 66 L36 100 L64 100 L70 66 Q50 76 30 66Z', '#2b2b36') + R(41, 56, 18, 14, shade(SK2), 4) + head(SK2) + P('M28 50 Q32 74 50 76 Q68 74 72 50 Q66 62 50 64 Q34 62 28 50Z', SK2, 'stroke="none"') +
    P('M28 40 L28 24 Q50 16 72 24 L72 40 Q64 30 50 30 Q36 30 28 40Z', '#5a3622') + sun() + L('M42 60 Q50 64 58 60', INK, 2.2) + L('M32 62 Q50 82 68 62', INK, 1.8, 'opacity=".5"') + C(50, 51, 1, INK))
av2('mrbean', 'Mr. Bean', CAT, '#55efc4',
    body('#8a6a3a') + P('M40 70 L50 100 L60 70Z', '#fff') + P('M48 74 L52 74 L53 92 L50 96 L47 92Z', '#d6203f') + head(SK1) + E(50, 56, 17, 14, SK1, 'stroke="none"') +
    P('M27 38 Q26 16 48 14 Q74 14 73 36 Q66 22 48 24 Q34 26 27 38Z', '#3a2414') + L('M30 30 Q40 20 56 22', '#6b4a2a', 1.4) + eyes('dot') + L('M35 37 L46 36', INK, 2.4) + L('M54 31 Q60 31 65 35', INK, 2.4) + E(50, 53, 2.4, 3, shade(SK1, .9)) + L('M43 61 Q50 59 58 62', INK, 2) +
    E(80, 86, 10, 11, '#a0522d') + C(73, 78, 4, '#a0522d') + C(87, 78, 4, '#a0522d') + C(77, 84, 1.2, INK, 'stroke="none"') + C(83, 84, 1.2, INK, 'stroke="none"') + E(80, 90, 4, 3, '#d9a273') + C(80, 88.6, 1.2, INK, 'stroke="none"'))

# ================= Humour (inchangé) =================
for i in ['patate', 'chat-cool', 'robot', 'alien', 'licorne', 'boule-disco']:
    NEW.append(dict(old[i]))

def main():
    os.makedirs('avatars', exist_ok=True)
    for a in NEW:
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256"><title>{a["name"]}</title>'
               f'<defs><clipPath id="c"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#c)"><rect width="100" height="100" fill="{a["bg"]}"/>{a["svg"]}</g>'
               f'<circle cx="50" cy="50" r="48.8" fill="none" stroke="#2b2230" stroke-width="2.4"/></svg>')
        open(f'avatars/{a["id"]}.svg', 'w', encoding='utf-8').write(svg)
    json.dump([{k: a[k] for k in ('id', 'name', 'cat')} for a in NEW], open('avatars.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(NEW), 'avatars')
main()

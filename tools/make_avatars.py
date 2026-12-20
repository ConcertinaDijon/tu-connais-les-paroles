#!/usr/bin/env python3
"""Génère les avatars (dessins SVG originaux, style cartoon) dans avatars/ et la liste js/avatars.js.
Usage : python3 tools/make_avatars.py   (depuis la racine du dépôt)
Pour modifier un avatar : éditer sa fonction ci-dessous, relancer le script."""
import os, json
O = 'stroke="#2b2230" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"'
INK = '#2b2230'

def shade(h, f=0.85):
    h = h.lstrip('#'); r, g, b = [int(h[i:i+2], 16) for i in (0, 2, 4)]
    return '#%02x%02x%02x' % (int(r*f), int(g*f), int(b*f))
import re
BASE = {'stroke': INK, 'stroke-width': '2.2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round'}
def tag(name, attrs, x=''):
    d = dict(BASE); d.update(attrs)
    d.update(dict(re.findall(r'([\w-]+)="([^"]*)"', x)))   # x remplace les valeurs de base (pas de doublon d'attribut)
    return '<' + name + ' ' + ' '.join(f'{k}="{v}"' for k, v in d.items()) + '/>'
def P(d, fill, x=''): return tag('path', {'d': d, 'fill': fill}, x)
def L(d, color=INK, w=2.2, x=''): return tag('path', {'d': d, 'fill': 'none', 'stroke': color, 'stroke-width': w}, x)
def E(cx, cy, rx, ry, fill, x=''): return tag('ellipse', {'cx': cx, 'cy': cy, 'rx': rx, 'ry': ry, 'fill': fill}, x)
def C(cx, cy, r, fill, x=''): return tag('circle', {'cx': cx, 'cy': cy, 'r': r, 'fill': fill}, x)
def R(x_, y, w, h, fill, rx=0, x=''): return tag('rect', {'x': x_, 'y': y, 'width': w, 'height': h, 'rx': rx, 'fill': fill}, x)
def N(shape, fill): return shape.replace(O, 'stroke="none"').replace('fill="#000"', f'fill="{fill}"')
def star(cx, cy, r, fill='#ffe066'):
    import math
    pts = []
    for i in range(10):
        a = -math.pi/2 + i*math.pi/5; rr = r if i % 2 == 0 else r*0.45
        pts.append(f'{cx+rr*math.cos(a):.1f},{cy+rr*math.sin(a):.1f}')
    return f'<polygon points="{" ".join(pts)}" fill="{fill}" stroke="{INK}" stroke-width="1.2" stroke-linejoin="round"/>'

def body(c): return P('M10 100 Q10 70 50 68 Q90 70 90 100Z', c)
def head(s, ears=True):
    out = R(43, 56, 14, 16, shade(s), 5)
    if ears: out += E(29, 46, 4, 6, s) + E(71, 46, 4, 6, s)
    return out + E(50, 44, 21, 24, s)
def eyes(kind='dot', y=44):
    if kind == 'dot':
        return (E(42, y, 2.6, 3.4, INK, 'stroke="none"') + E(58, y, 2.6, 3.4, INK, 'stroke="none"') +
                C(43, y-1.2, 1, '#fff', 'stroke="none"') + C(59, y-1.2, 1, '#fff', 'stroke="none"'))
    if kind == 'happy': return L(f'M38 {y+1} Q42 {y-4} 46 {y+1}') + L(f'M54 {y+1} Q58 {y-4} 62 {y+1}')
    if kind == 'sleepy': return L(f'M38 {y} Q42 {y+3} 46 {y}') + L(f'M54 {y} Q58 {y+3} 62 {y}')
    if kind == 'big':
        return (E(41, y, 5, 6, '#fff') + E(59, y, 5, 6, '#fff') + C(42, y+1, 2.6, INK, 'stroke="none"') + C(58, y+1, 2.6, INK, 'stroke="none"'))
def brows(y=37, color=INK, tilt=0): return L(f'M36 {y+tilt} L46 {y-1}', color, 2.6) + L(f'M54 {y-1} L64 {y+tilt}', color, 2.6)
def mouth(kind='smile'):
    if kind == 'smile': return L('M41 55 Q50 63 59 55')
    if kind == 'grin': return P('M40 54 Q50 67 60 54Z', '#fff') + L('M41 57 L59 57', INK, 1.2)
    if kind == 'open': return E(50, 59, 5, 6, '#7a1f2b')
    if kind == 'flat': return L('M43 58 L57 58')
    if kind == 'smirk': return L('M42 58 Q52 62 59 54')
    if kind == 'lips': return P('M42 56 Q50 52 58 56 Q50 64 42 56Z', '#d6203f')
def cheeks(): return C(36, 53, 4, '#ff7a96', 'stroke="none" opacity=".4"') + C(64, 53, 4, '#ff7a96', 'stroke="none" opacity=".4"')
def nose(c='#00000022'): return L('M50 46 Q47 52 51 52', INK, 1.8)
def sun(): return (R(34, 39, 15, 10, '#15121c', 4) + R(51, 39, 15, 10, '#15121c', 4) + L('M49 43 L51 43') +
                   L('M37 41 L41 41', '#ffffff99', 1.6) + L('M54 41 L58 41', '#ffffff99', 1.6))
def roundglasses(c=INK): return (f'<circle cx="41" cy="44" r="7" fill="#ffffff55" stroke="{c}" stroke-width="2.2"/>'
                                  f'<circle cx="59" cy="44" r="7" fill="#ffffff55" stroke="{c}" stroke-width="2.2"/>' + L('M48 43 L52 43', c))
def sash():
    return ('<path d="M10 82 L30 70 L52 100 L26 100Z" fill="#2455c7" stroke="none"/>'
            '<path d="M30 70 L40 66 L68 100 L52 100Z" fill="#fff" stroke="none"/>'
            '<path d="M40 66 L50 68 L84 100 L68 100Z" fill="#d6203f" stroke="none"/>'
            + L('M10 82 L30 70 L52 100', INK, 2) + L('M50 68 L84 100', INK, 2))

AV = []
def av(id, name, cat, bg, svg): AV.append(dict(id=id, name=name, cat=cat, bg=bg, svg=svg))

SK1, SK2, SK3, SK4, SK5 = '#f6d0a8', '#e9b48d', '#c98f64', '#8d5a3b', '#fbe0c8'

# ---------------- Chanteurs ----------------
CAT = 'Chanteurs'
av('king', 'Le King du rock', CAT, '#6c5ce7',
   body('#f4f4f8') + P('M34 70 L46 66 L50 86 Z', '#fff') + P('M66 70 L54 66 L50 86 Z', '#fff') + star(50, 92, 3.5) +
   head(SK1) + P('M26 44 Q22 16 46 12 Q74 6 78 34 Q80 42 74 46 Q72 30 50 29 Q32 30 26 44Z', '#1b1b22') +
   P('M30 26 Q34 -2 62 6 Q80 10 72 28 Q58 14 40 28Z', '#1b1b22') + R(28, 44, 4, 12, '#1b1b22', 1) + R(68, 44, 4, 12, '#1b1b22', 1) +
   sun() + mouth('smirk') + cheeks())
av('diva', 'La Diva', CAT, '#ff6fae',
   ''.join(C(x, y, r, '#f6d35a') for x, y, r in [(26, 42, 14), (74, 42, 14), (32, 24, 14), (50, 17, 15), (68, 24, 14), (22, 60, 12), (78, 60, 12)]) +
   body('#d6246e') + star(30, 88, 3) + star(68, 84, 2.5) + star(52, 94, 3) + head(SK2) +
   P('M30 38 Q34 20 50 22 Q66 20 70 38 Q60 28 50 30 Q40 28 30 38Z', '#f6d35a') +
   eyes('dot') + L('M38 41 L36 39 M46 41 L47 39 M54 41 L53 39 M62 41 L64 39', INK, 1.4) + brows(36) + mouth('lips') + cheeks() +
   C(28, 54, 2.5, '#ffe066') + C(72, 54, 2.5, '#ffe066') +
   L('M80 78 L72 66', '#333', 3) + C(70, 63, 5, '#9aa0ad'))
av('moonwalker', 'Le Moonwalker', CAT, '#2d3436',
   P('M26 70 L22 40 Q24 18 50 16 Q76 18 78 40 L74 70Z', '#15121c') + body('#1b1b22') + P('M44 70 L50 78 L56 70', '#fff') +
   head(SK3) + P('M30 34 Q50 24 70 34 Q64 28 50 28 Q36 28 30 34Z', '#15121c') +
   E(50, 28, 32, 6, '#15121c') + R(34, 8, 32, 20, '#15121c', 6) + R(34, 20, 32, 5, '#ffffff') +
   sun() + mouth('smile') + cheeks() +
   R(76, 58, 12, 22, '#1b1b22', 4) + R(74, 36, 16, 24, '#fff', 6) + L('M78 36 L78 30 M82 36 L82 28 M86 36 L86 30', '#fff', 3.6) + star(82, 48, 4, '#ffe066') + star(14, 74, 3, '#fff') + star(90, 20, 3, '#ffe066'))
av('rappeur', 'Le Rappeur', CAT, '#00b894',
   body('#3b3b50') + L('M34 74 L36 90 M66 74 L64 90', '#fff', 2) + head(SK4) +
   P('M26 36 Q28 8 50 8 Q72 8 74 36Z', '#d62f2f') + P('M22 36 L78 36 Q72 44 50 42 Q28 44 22 36Z', '#a82020') + star(50, 22, 5, '#fff') +
   sun() + P('M42 60 Q50 70 58 60 Q50 64 42 60Z', '#1b1b22') + mouth('smirk') +
   L('M34 72 Q50 94 66 72', '#ffd04a', 3) + C(50, 90, 5, '#ffd04a'))
av('punkette', 'La Punkette', CAT, '#e17055',
   body('#1e1e26') + C(26, 84, 1.8, '#ccc', 'stroke="none"') + C(74, 84, 1.8, '#ccc', 'stroke="none"') + P('M30 70 L22 100 L40 100 L50 80 L60 100 L78 100 L70 70Z', '#2b2b36') +
   head(SK5) + P('M38 28 L34 2 L45 18 L50 -4 L55 18 L66 2 L62 28Z', '#ff4fa3') + P('M31 34 Q36 24 50 24 Q64 24 69 34 Q58 30 50 30 Q42 30 31 34Z', '#ff4fa3') +
   eyes('dot') + L('M36 43 L33 41 M64 43 L67 41', INK, 2) + brows(36) + mouth('lips') + C(46, 52, 1.5, '#ccc') + C(36, 38, 1.8, '#ccc'))
av('crooner', 'Le Crooner', CAT, '#a29bfe',
   body('#1b1b22') + P('M40 70 L50 82 L60 70Z', '#fff') + P('M40 74 L28 70 L28 80Z', '#d6203f') + P('M60 74 L72 70 L72 80Z', '#d6203f') + C(50, 74, 3.5, '#a81830') +
   head(SK1) + P('M28 40 Q24 12 52 12 Q78 12 72 40 Q68 26 50 24 Q36 26 28 40Z', '#4a2a16') + L('M40 18 Q52 14 62 18', '#ffffff88', 2) +
   eyes('dot') + brows(37, '#4a2a16') + L('M43 52 Q50 50 57 52', '#4a2a16', 2) + mouth('smile') + cheeks() +
   L('M82 100 L82 80', '#999', 2.4) + R(77, 66, 10, 14, '#c9ced8', 5))

# ---------------- Politiques (archétypes) ----------------
CAT = 'Politiques'
av('president', 'Le Président', CAT, '#0984e3',
   body('#1f2d5a') + P('M42 70 L50 100 L58 70 L50 66Z', '#fff') + P('M48 74 L52 74 L53 92 L50 96 L47 92Z', '#2455c7') + sash() +
   head(SK1) + P('M28 38 Q28 14 50 14 Q72 14 72 38 Q68 24 50 24 Q32 24 28 38Z', '#b9bcc6') + eyes('dot') + brows(36, '#8a8d99') + mouth('smile') + cheeks())
av('presidente', 'La Présidente', CAT, '#e84393',
   C(50, 12, 9, '#5a3622') + P('M26 48 Q22 14 50 14 Q78 14 74 48 Q72 28 50 26 Q30 28 26 48Z', '#5a3622') +
   body('#233567') + P('M42 70 L50 84 L58 70Z', '#fff') + sash() + head(SK2) +
   P('M28 44 Q28 16 50 16 Q72 16 72 44 Q68 24 50 24 Q34 24 28 44Z', '#5a3622') + eyes('dot') + L('M38 41 L36 39 M62 41 L64 39', INK, 1.4) + brows(36, '#5a3622') + mouth('lips') + cheeks() +
   ''.join(C(36 + i*4.2, 74 + (4 - abs(i-3.5))*0.9 if False else 74 + [0, 2, 3.5, 4, 4, 3.5, 2, 0][i], 1.8, '#fff') for i in range(8)) + C(28, 56, 2.2, '#ffe066') + C(72, 56, 2.2, '#ffe066'))
av('general', 'Le Général', CAT, '#6c7a46',
   body('#4a5d3a') + E(24, 76, 8, 3.5, '#ffd04a') + E(76, 76, 8, 3.5, '#ffd04a') + C(34, 86, 3, '#ffd04a') + C(42, 90, 3, '#ffd04a') + C(30, 94, 3, '#d6203f') +
   head(SK1) + E(50, 53, 4, 6, shade(SK1, 0.95)) + eyes('dot') + brows(36, '#222', 2) + L('M40 56 Q50 54 60 56', '#222', 3) + mouth('flat').replace('M43 58 L57 58', 'M44 61 L56 61') +
   P('M28 34 L32 6 L68 6 L72 34Z', '#5b7fa3') + R(28, 28, 44, 7, '#3d5a7d', 2) + P('M22 38 L78 38 Q70 33 50 33 Q30 33 22 38Z', '#2b2230') + star(50, 17, 5, '#ffd04a') + L('M34 12 L66 12', '#ffd04a', 2))
av('maire', 'Le Maire', CAT, '#d63031',
   P('M4 100 Q4 68 50 66 Q96 68 96 100Z', '#5a5a6e') + P('M40 68 L50 100 L60 68Z', '#fff') + sash() +
   head(SK2) + P('M29 44 Q26 36 32 30 Q28 40 30 52Z', '#aaa') + P('M71 44 Q74 36 68 30 Q72 40 70 52Z', '#aaa') +
   C(34, 52, 6, '#ff8a8a', 'stroke="none" opacity=".5"') + C(66, 52, 6, '#ff8a8a', 'stroke="none" opacity=".5"') + eyes('happy') + L('M38 38 L46 37 M54 37 L62 38', '#999', 2.4) +
   P('M36 55 Q42 50 50 54 Q58 50 64 55 Q58 62 50 58 Q42 62 36 55Z', '#999') + mouth('smile').replace('M41 55 Q50 63 59 55', 'M43 61 Q50 66 57 61'))
av('revolutionnaire', 'Le Révolutionnaire', CAT, '#e17055',
   body('#f2efe6') + P('M38 70 L50 84 L62 70', '#f2efe6') + head(SK2) + P('M28 40 Q22 36 24 52 Q28 46 30 50Z', '#3a2a1c') + P('M72 40 Q78 36 76 52 Q72 46 70 50Z', '#3a2a1c') +
   P('M26 38 Q24 10 52 10 Q70 12 74 38Z', '#d6203f') + P('M64 14 Q92 4 84 30 Q80 20 68 22Z', '#d6203f') + C(40, 28, 5, '#2455c7') + C(40, 28, 3, '#fff') + C(40, 28, 1.4, '#d6203f', 'stroke="none"') +
   eyes('dot') + brows(36, '#3a2a1c', 2) + L('M38 55 Q50 50 62 55', '#3a2a1c', 3) + mouth('open').replace('cy="59"', 'cy="61"'))
av('candidat', 'Le Candidat', CAT, '#fdcb6e',
   body('#6b7280') + P('M42 70 L50 98 L58 70 L50 66Z', '#fff') + P('M48 74 L52 74 L53 92 L50 96 L47 92Z', '#d6203f') + star(30, 80, 6, '#ffe066') + C(30, 80, 2, '#d6203f', 'stroke="none"') +
   head(SK1) + P('M28 40 Q26 14 52 14 Q76 14 72 38 Q64 22 44 26 Q34 28 28 40Z', '#7a4a22') + eyes('dot') + brows(35, '#7a4a22', -1) + mouth('grin') + cheeks() +
   P('M70 80 L92 70 L92 94Z', '#ffd04a') + R(64, 80, 8, 8, '#555', 2) + L('M95 76 Q98 82 95 88', INK, 2))

# ---------------- Personnages historiques ----------------
CAT = 'Personnages historiques'
av('empereur', "L'Empereur", CAT, '#2d3436',
   body('#2f5d8a') + P('M36 70 L50 96 L64 70 L50 66Z', '#fff') + P('M30 72 L46 98 L38 100 L22 82Z', '#d6203f') + C(32, 86, 2, '#ffd04a') +
   head(SK1) + P('M32 30 Q34 36 36 38 L40 30Z', '#5a3622') + eyes('dot') + brows(36, '#5a3622', 1) + mouth('flat').replace('M43 58 L57 58', 'M44 58 Q50 60 56 58') + cheeks() +
   P('M6 30 Q50 -10 94 30 Q76 22 50 24 Q24 22 6 30Z', '#1b1b22') + P('M20 28 Q50 8 80 28 Q50 20 20 28Z', '#2b2b36') + C(50, 20, 5, '#d6203f') + C(50, 20, 2.4, '#fff') + L('M10 30 Q50 14 90 30', '#ffd04a', 1.6))
av('cleopatre', 'La Reine du Nil', CAT, '#00cec9',
   P('M24 72 L22 30 Q24 10 50 10 Q76 10 78 30 L76 72 L66 72 L66 44 L34 44 L34 72Z', '#15121c') + body('#fff') +
   P('M30 70 Q50 96 70 70 L66 68 Q50 86 34 68Z', '#ffd04a') + P('M36 70 Q50 90 64 70', '#2db7c9', 'fill="none"') + head(SK2, ears=False) +
   P('M29 36 Q30 22 50 22 Q70 22 71 36 L71 32 Q50 28 29 32Z', '#15121c') + R(28, 28, 44, 5, '#ffd04a', 2) + P('M50 14 L55 28 L45 28Z', '#2db7c9') +
   eyes('dot') + L('M35 44 L31 42 M65 44 L69 42', INK, 2) + brows(38) + mouth('lips') + cheeks())
av('roi-soleil', 'Le Roi Soleil', CAT, '#fdcb6e',
   P('M16 76 Q4 40 22 22 Q50 -2 78 22 Q96 40 84 76 Q70 66 70 50 L30 50 Q30 66 16 76Z', '#6b3f1f') +
   ''.join(C(x, y, 7, '#6b3f1f') for x, y in [(18, 66), (82, 66), (22, 46), (78, 46)]) + body('#2455c7') +
   P('M30 70 L50 92 L70 70 L66 66 L50 76 L34 66Z', '#fff') + L('M40 70 L50 82 L60 70', INK, 1.4) + C(50, 90, 2.4, '#ffd04a') + head(SK5, ears=False) +
   P('M30 30 Q40 20 50 28 Q60 20 70 30 Q60 24 50 32 Q40 24 30 30Z', '#6b3f1f') +
   P('M34 18 L36 6 L43 14 L50 3 L57 14 L64 6 L66 18Z', '#ffd04a') + eyes('dot') + brows(36, '#6b3f1f') + L('M40 54 Q50 51 60 54', '#3a2210', 2) + mouth('smirk') + cheeks())
av('pucelle', "La Guerrière d'Orléans", CAT, '#74b9ff',
   body('#bfc7d1') + L('M26 80 Q50 74 74 80', '#8f98a6', 2) + L('M30 90 Q50 84 70 90', '#8f98a6', 2) + head(SK5) +
   P('M26 46 Q22 12 50 12 Q78 12 74 46 L68 44 Q68 28 50 28 Q32 28 32 44Z', '#6b3f1f') + P('M32 30 L68 30 L66 24 Q50 18 34 24Z', '#6b3f1f') +
   eyes('dot') + brows(37, '#6b3f1f') + mouth('smile') + cheeks() +
   L('M86 100 L86 40', '#8a5a2b', 2.6) + P('M86 40 L86 62 L68 52Z', '#fff') + L('M80 50 L80 58 M77 54 L83 54', '#d6203f', 1.6))
av('cesar', 'Le Conquérant romain', CAT, '#a29bfe',
   body('#f6f3ea') + P('M10 100 Q14 76 40 70 L60 100Z', '#e6e1d0') + C(30, 78, 3, '#ffd04a') + head(SK3) +
   P('M28 38 Q28 22 50 22 Q72 22 72 38 Q64 28 50 28 Q36 28 28 38Z', '#3a2a1c') + eyes('dot') + brows(36, '#3a2a1c', 2) + mouth('flat') +
   ''.join(E(24 + i*4.8, 29 - [0, 6, 10, 13, 15, 16, 16, 15, 13, 10, 6, 0][i] * 0.6 + 6, 3, 5.4, '#4caf50', f'transform="rotate({-60 + i*11} {24 + i*4.8} 30)"') for i in range(12)))
av('genie', 'Le Génie farceur', CAT, '#55efc4',
   body('#7b8794') + head(SK1) + ''.join(C(x, y, r, '#fff') for x, y, r in [(26, 36, 8), (22, 48, 6), (74, 36, 8), (78, 48, 6), (32, 22, 9), (44, 14, 10), (58, 14, 10), (68, 22, 9), (50, 20, 8)]) +
   eyes('sleepy') + brows(36, '#bbb', -1) + P('M32 54 Q42 48 50 54 Q58 48 68 54 Q60 62 50 58 Q40 62 32 54Z', '#fff') + P('M46 60 Q50 70 54 60Z', '#ff7a96') + E(50, 47, 2.5, 3, shade(SK1, .9)))

# ---------------- Cinéma & dessins animés ----------------
CAT = 'Cinéma & dessins animés'
av('sorcier', "L'Apprenti sorcier", CAT, '#341f97',
   body('#1b1b22') + P('M30 70 L50 100 L70 70', '#8e1b2b') + L('M40 82 L60 92 M38 90 L56 98', '#ffd04a', 2) + head(SK1) +
   P('M28 40 Q26 22 40 24 Q50 18 60 24 Q74 22 72 40 Q64 30 50 32 Q36 30 28 40Z', '#15121c') + roundglasses() + eyes('dot') + brows(35, '#15121c') + mouth('smile') + cheeks() +
   P('M18 28 Q50 20 82 28 Q70 34 50 32 Q30 34 18 28Z', '#3b2a78') + P('M30 28 Q40 6 60 -6 Q58 16 70 28Z', '#3b2a78') + star(44, 18, 3) + star(56, 10, 2) +
   L('M84 96 L70 66', '#8a5a2b', 3) + C(69, 64, 3, '#ffe066'))
av('pirate', 'Le Pirate', CAT, '#0984e3',
   body('#f4efe4') + L('M16 80 L84 80 M14 90 L86 90', '#d6203f', 3) + head(SK3) +
   P('M28 52 Q30 66 50 68 Q70 66 72 52 Q66 60 50 60 Q34 60 28 52Z', '#3a2a1c') + P('M26 36 Q50 6 74 36 Q50 26 26 36Z', '#1b1b22') + C(50, 22, 4, '#fff') + L('M47 20 L53 25 M53 20 L47 25', INK, 1.2) +
   E(42, 44, 4, 4.6, '#15121c') + L('M34 36 L58 52', '#15121c', 1.6) + E(58, 44, 2.6, 3.4, INK, 'stroke="none"') + C(59, 43, 1, '#fff', 'stroke="none"') +
   brows(36, '#3a2a1c', 2) + mouth('grin') + C(72, 54, 3, 'none', 'stroke="#ffd04a" stroke-width="2"') +
   E(82, 68, 6, 8, '#2ecc71') + C(82, 60, 5, '#e63946') + P('M86 60 L92 62 L86 64Z', '#ffd04a'))
av('chevalier-laser', "Le Chevalier de l'espace", CAT, '#2d3436',
   P('M20 100 Q14 40 50 14 Q86 40 80 100Z', '#8b6b43') + body('#d9c7a1') + L('M36 70 L50 100 L64 70', '#a38b5c', 2) + R(38, 84, 24, 5, '#7a5c30', 2) +
   head(SK2) + P('M30 40 Q34 24 50 24 Q66 24 70 40 Q62 30 50 30 Q38 30 30 40Z', '#8b6b43') + eyes('dot') + brows(37, '#6b4f2a') + mouth('smirk') + cheeks() +
   P('M24 44 Q18 20 50 12 Q82 20 76 44 Q74 28 50 24 Q26 28 24 44Z', '#8b6b43') +
   '<rect x="84" y="12" width="6" height="62" rx="3" fill="#5cff7a" stroke="#1fcf4a" stroke-width="2"/><rect x="85.8" y="14" width="2.4" height="58" rx="1.2" fill="#fff" stroke="none"/>' + R(82, 74, 10, 16, '#9aa0ad', 2))
av('agent-secret', "L'Agent secret", CAT, '#2d3436',
   body('#15121c') + P('M40 70 L50 86 L60 70Z', '#fff') + P('M50 77 L36 71 L36 83Z', '#d6203f') + P('M50 77 L64 71 L64 83Z', '#d6203f') + C(50, 77, 3.2, '#a81830') +
   head(SK1) + P('M28 40 Q26 14 52 14 Q76 14 72 40 Q66 24 50 24 Q36 26 28 40Z', '#3a2a1c') + eyes('dot') + L('M36 38 L46 37', INK, 2.6) + L('M54 33 L64 36', INK, 2.6) + mouth('smirk') +
   star(82, 22, 4, '#fff'))
av('super-heros', 'Le Super-héros', CAT, '#74b9ff',
   P('M4 100 Q6 68 50 66 Q94 68 96 100Z', '#d6203f') + body('#2455c7') + C(50, 88, 9, '#ffd04a') + P('M52 80 L46 89 L50 89 L48 96 L55 86 L51 86Z', '#d6203f', 'stroke-width="1.4"') +
   head(SK2) + P('M27 40 Q25 14 50 14 Q75 14 73 40 Q66 22 50 24 Q34 22 27 40Z', '#15121c') + P('M29 36 Q50 30 71 36 L69 48 Q60 44 50 48 Q40 44 31 48Z', '#d6203f') +
   E(41, 42, 4.6, 3.6, '#fff', 'stroke-width="1.4"') + E(59, 42, 4.6, 3.6, '#fff', 'stroke-width="1.4"') + C(42, 42, 1.8, INK, 'stroke="none"') + C(58, 42, 1.8, INK, 'stroke="none"') + mouth('grin') + L('M50 66 L50 68', INK, 2))
av('ogre', "L'Ogre au grand cœur", CAT, '#6ab04c',
   body('#8b6b43') + P('M38 70 L50 88 L62 70Z', '#f4efe4') + P('M24 70 L24 100 L30 100Z', '#6b4f2a') +
   P('M30 38 Q4 20 14 4 Q20 -2 34 26Z', '#8fcf5a') + P('M70 38 Q96 20 86 4 Q80 -2 66 26Z', '#8fcf5a') + P('M28 34 Q16 18 18 10 Q22 8 32 28Z', '#ffb4a2', 'stroke="none"') + P('M72 34 Q84 18 82 10 Q78 8 68 28Z', '#ffb4a2', 'stroke="none"') +
   head('#8fcf5a', ears=False) + E(50, 52, 4, 3.4, '#7cba4a') + eyes('dot') + L('M35 38 Q42 33 47 38 M53 38 Q58 33 65 38', '#5a8a2e', 2.6) + L('M50 46 Q46 52 52 52', '#5a8a2e', 2) +
   P('M38 55 Q50 68 62 55Z', '#fff') + R(48, 56, 4, 4, '#8fcf5a', 1, 'stroke-width="1"') + cheeks())

# ---------------- Avatars humoristiques ----------------
CAT = 'Avatars humoristiques'
av('patate', 'Monsieur Patate', CAT, '#fab1a0',
   L('M50 22 Q46 8 36 8 M50 22 Q56 6 66 10', '#4caf50', 3) + E(36, 8, 6, 3, '#4caf50') + E(66, 10, 6, 3, '#4caf50') +
   P('M24 50 Q20 22 50 22 Q82 22 78 54 Q76 78 50 78 Q26 78 24 50Z', '#c89a62') +
   ''.join(C(x, y, 1.8, '#9b7340', 'stroke="none"') for x, y in [(34, 32), (62, 30), (30, 62), (70, 66), (56, 70), (42, 72)]) +
   roundglasses() + eyes('dot') + P('M34 58 Q50 76 66 58 Q50 62 34 58Z', '#fff') + L('M36 59 Q50 70 64 59', INK, 1.4) + L('M38 56 Q50 52 62 56', '#4a2a16', 3) + cheeks())
av('chat-cool', 'Le Chat cool', CAT, '#a29bfe',
   P('M24 46 L20 14 L42 28Z', '#f39c3b') + P('M76 46 L80 14 L58 28Z', '#f39c3b') + P('M26 36 L25 22 L36 29Z', '#ffb4a2', 'stroke="none"') + P('M74 36 L75 22 L64 29Z', '#ffb4a2', 'stroke="none"') +
   P('M10 100 Q12 74 50 72 Q88 74 90 100Z', '#2d3436') +
   E(50, 48, 28, 24, '#f39c3b') + L('M44 30 L44 36 M50 28 L50 36 M56 30 L56 36', '#c9761a', 2.4) + E(50, 58, 13, 9, '#fde6c8', 'stroke="none"') +
   sun() + P('M46 54 L54 54 L50 59Z', '#ff7a96') + L('M50 59 Q46 64 42 62 M50 59 Q54 64 58 62', INK, 1.8) +
   L('M30 56 L10 52 M30 60 L10 62 M70 56 L90 52 M70 60 L90 62', INK, 1.6))
av('robot', 'Le Robot rigolo', CAT, '#0984e3',
   L('M50 18 L50 8', '#9aa0ad', 3) + C(50, 7, 4.5, '#ff4d5e') + body('#aab2c0') + R(38, 70, 24, 10, '#7f8796', 3) + R(22, 76, 56, 24, '#bfc7d4', 6, 'stroke-width="2.2"') + C(36, 88, 4, '#ff4d5e') + C(50, 88, 4, '#ffd04a') + C(64, 88, 4, '#5cff7a') +
   R(22, 18, 56, 50, '#d3d9e3', 10) + R(14, 34, 8, 16, '#9aa0ad', 3) + R(78, 34, 8, 16, '#9aa0ad', 3) +
   R(30, 30, 40, 22, '#1b2230', 6) + R(34, 34, 12, 14, '#37e8ff', 3, 'stroke="none"') + R(54, 34, 12, 14, '#37e8ff', 3, 'stroke="none"') + R(36, 36, 4, 4, '#fff', 1, 'stroke="none"') + R(56, 36, 4, 4, '#fff', 1, 'stroke="none"') +
   R(34, 56, 32, 8, '#1b2230', 3) + L('M40 58 L40 62 M46 58 L46 62 M52 58 L52 62 M58 58 L58 62', '#37e8ff', 2) + C(27, 24, 2, '#7f8796') + C(73, 24, 2, '#7f8796') + C(27, 62, 2, '#7f8796') + C(73, 62, 2, '#7f8796'))
av('alien', "L'Extraterrestre", CAT, '#2d3436',
   L('M40 24 Q34 8 28 6 M60 24 Q66 8 72 6', '#5cc24b', 2.6) + C(28, 6, 4, '#ffe066') + C(72, 6, 4, '#ffe066') +
   P('M10 100 Q12 74 50 72 Q88 74 90 100Z', '#bfc7d4') + P('M38 72 L50 84 L62 72', '#9aa0ad') + R(43, 60, 14, 14, '#6ccf5a', 5) +
   P('M24 40 Q22 14 50 14 Q78 14 76 40 Q76 64 50 72 Q24 64 24 40Z', '#8be07a') +
   P('M28 38 Q36 32 46 44 Q38 52 28 44Z', '#15121c') + P('M72 38 Q64 32 54 44 Q62 52 72 44Z', '#15121c') + C(36, 39, 2, '#fff', 'stroke="none"') + C(64, 39, 2, '#fff', 'stroke="none"') +
   C(50, 30, 3, '#15121c') + L('M44 60 Q50 64 56 60', INK, 2) + C(47, 51, 1, INK) + C(53, 51, 1, INK))
av('licorne', 'La Licorne', CAT, '#ffeaa7',
   P('M30 30 Q8 36 12 70 Q22 60 30 52Z', '#ff7eb6') + P('M70 30 Q92 36 88 70 Q78 60 70 52Z', '#9b7bff') + P('M28 38 Q14 50 20 82 Q28 66 32 56Z', '#37d6c8') + P('M72 38 Q86 50 80 82 Q72 66 68 56Z', '#ffd04a') +
   P('M10 100 Q14 78 50 76 Q86 78 90 100Z', '#ffe6f2') +
   P('M30 30 L26 6 L44 20Z', '#fff') + P('M70 30 L74 6 L56 20Z', '#fff') + P('M30 24 L28 12 L38 20Z', '#ffb4d2', 'stroke="none"') + P('M70 24 L72 12 L62 20Z', '#ffb4d2', 'stroke="none"') +
   P('M29 42 Q29 20 50 20 Q71 20 71 42 Q72 66 62 74 Q50 80 38 74 Q28 66 29 42Z', '#fff') +
   P('M36 26 Q42 40 52 34 Q46 28 36 26Z', '#ff7eb6') + P('M46 22 Q56 38 64 28 Q58 22 46 22Z', '#9b7bff') + P('M54 20 Q62 30 70 24 Q64 18 54 20Z', '#37d6c8') +
   eyes('big').replace('cy="44"', 'cy="47"').replace('cy="45"', 'cy="48"') + L('M33 43 L30 40 M67 43 L70 40', INK, 2) +
   E(50, 66, 11, 7, '#ffe0ee') + C(46, 66, 1.5, INK) + C(54, 66, 1.5, INK) + L('M45 71 Q50 74 55 71', INK, 1.6) + cheeks() +
   P('M44 22 L50 -6 L56 22Z', '#ffd04a') + L('M46 16 L54 12 M47 10 L53 6 M45 21 L55 18', '#c98a00', 1.6))
av('boule-disco', 'La Boule disco', CAT, '#341f97',
   L('M50 0 L50 12', '#ccc', 2.4) + C(50, 52, 38, '#cfd6e4') +
   ''.join(L(f'M{50-38*((1-((y-52)/38)**2)**0.5):.1f} {y} L{50+38*((1-((y-52)/38)**2)**0.5):.1f} {y}', '#8e97aa', 1.2) for y in range(24, 84, 10)) +
   ''.join(L(f'M{x} {52-((38**2-(x-50)**2)**0.5):.1f} L{x} {52+((38**2-(x-50)**2)**0.5):.1f}', '#8e97aa', 1.2) for x in range(26, 78, 10)) +
   star(30, 30, 5, '#fff') + star(72, 74, 4, '#fff') + star(78, 28, 3, '#ffe066') +
   sun() + mouth('grin') + cheeks())

def main():
    os.makedirs('avatars', exist_ok=True)
    for a in AV:
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256">'
               f'<title>{a["name"]}</title><defs><clipPath id="c"><circle cx="50" cy="50" r="50"/></clipPath></defs>'
               f'<g clip-path="url(#c)"><rect width="100" height="100" fill="{a["bg"]}"/>{a["svg"]}</g>'
               f'<circle cx="50" cy="50" r="48.8" fill="none" stroke="#2b2230" stroke-width="2.4"/></svg>')
        open(f'avatars/{a["id"]}.svg', 'w', encoding='utf-8').write(svg)
    cats = []
    for a in AV:
        if a['cat'] not in cats: cats.append(a['cat'])
    js = ('/* Généré par tools/make_avatars.py : ne pas modifier à la main. */\n'
          'const TCLP_AVATARS = ' + json.dumps([{k: a[k] for k in ('id', 'name', 'cat')} for a in AV], ensure_ascii=False, indent=1) + ';\n'
          'const TCLP_AVATAR_CATS = ' + json.dumps(cats, ensure_ascii=False) + ';\n'
          'const avatarUrl = id => "avatars/" + (TCLP_AVATARS.some(a => a.id === id) ? id : "patate") + ".svg";\n'
          'const avatarName = id => (TCLP_AVATARS.find(a => a.id === id) || {}).name || "";\n')
    open('js/avatars.js', 'w', encoding='utf-8').write(js)
    print(len(AV), 'avatars')

if __name__ == '__main__': main()

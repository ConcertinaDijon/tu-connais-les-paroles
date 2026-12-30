#!/usr/bin/env python3
"""Génère js/listes.js à partir de docs/listes/*.md (source de vérité : les .md).
Usage : python3 tools/make_listes.py   (à relancer après toute modification d'une liste)"""
import json, re, glob, os, unicodedata
racine = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

# Blind test : jamais deux titres de suite du même artiste (P22). Même règle que TCLP.memeArtiste / TCLP.espacer (js/common.js).
def simplifie(t):
    t = re.sub(r'\(.*?\)|\[.*?\]', ' ', t.lower())
    t = ''.join(c for c in unicodedata.normalize('NFD', t) if not '\u0300' <= c <= '\u036f').replace('œ', 'oe')
    t = re.sub(r'[^a-z0-9 ]', ' ', t)
    return ' '.join(re.sub(r'\b(le|la|les|l|un|une|the|a|de|du|des|d)\b', ' ', t).split())
def artistes(a):
    l = re.split(r'\s*[/;&+,]\s*|\s+(?:et|and|avec|with|feat|ft|featuring|vs|x)\b\.?\s*', re.sub(r'[()\[\]]', ' ', a.lower()))
    return [x for x in map(simplifie, l) if x] or [x for x in [simplifie(a)] if x]
def meme_nom(a, b):
    c, l = sorted((a.split(), b.split()), key=len)
    return a == b or (any(len(m) >= 4 for m in c) and all(m in l for m in c))
def meme_artiste(a, b):
    return any(meme_nom(x, y) for x in artistes(a) for y in artistes(b))
def artiste(ligne):
    p = [x.strip() for x in ligne.split('|')]
    i = 2 if p[0].startswith('http') else 1
    return p[i] if len(p) > i else ''
def voisins(l):
    return sum(meme_artiste(artiste(a), artiste(b)) for a, b in zip(l, l[1:]))
def espace(l):
    reste, sortie = list(l), []
    while reste:
        libre = [x for x in reste if not sortie or not meme_artiste(artiste(sortie[-1]), artiste(x))]
        presse = [x for x in libre if 2 * sum(meme_artiste(artiste(x), artiste(y)) for y in reste) > len(reste)]
        x = (presse or libre or reste)[0]
        reste.remove(x); sortie.append(x)
    return sortie

themes = []
for f in sorted(glob.glob(os.path.join(racine, 'docs/listes/[0-9]*.md'))):
    txt = open(f, encoding='utf-8').read()
    nom = re.search(r'^# (.+)$', txt, re.M).group(1).strip()
    t = {'id': os.path.basename(f)[:2], 'nom': nom}
    for cle, titre in (('karaoke', 'Karaoké'), ('blind', 'Blind test'), ('tclp', 'TCLP')):
        m = re.search(r'^## ' + titre + r'.*?\n```\n(.*?)```', txt, re.M | re.S)
        t[cle] = [l.strip() for l in m.group(1).splitlines() if l.strip()] if m else []
    if voisins(t['blind']):                              # réécrit le bloc « Blind test » du .md dans le nouvel ordre
        ordre = espace(t['blind'])
        assert sorted(ordre) == sorted(t['blind']), 'titre perdu : ' + nom
        if voisins(ordre) < voisins(t['blind']):
            txt = re.sub(r'(^## Blind test.*?\n```\n)(.*?)```', lambda m: m.group(1) + '\n'.join(ordre) + '\n```', txt, count=1, flags=re.M | re.S)
            open(f, 'w', encoding='utf-8').write(txt)
            t['blind'] = ordre
            print('réordonné :', nom)
        if voisins(t['blind']):
            print('même artiste à la suite, inévitable :', nom)
    themes.append(t)
# Familles : regroupements de thèmes. Un blind test passe vite (≈ 30 titres pour 20 min), un karaoké ou un TCLP beaucoup moins (≈ 5).
# Les thèmes courts en blind test se jouent donc plutôt via leur famille.
CIBLES = {'karaoke': 5, 'blind': 30, 'tclp': 5}
FAMILLES = [
    ('Français : années 60 à 80', ['12', '06', '01', '27', '28', '29', '30', '31', '35']),
    ('Français : années 90 à aujourd\'hui', ['02', '17', '14', '18', '19', '20', '60', '75', '61', '76', '62', '77', '32', '33', '34']),
    ('Année par année', ['63', '78', '64', '79', '65', '80', '66', '81', '67', '82', '68', '83', '69', '84']),
    ('International : classiques', ['03', '04', '05', '07']),
    ('Hits récents, rap et R&B', ['09', '15', '88', '89', '90', '91', '16', '36', '37', '38', '39', '40']),
    ('Fêtes et réveillon', ['10', '11']),
    ('Pimba portugais', ['22', '23']),
    ('Films, TV, scène', ['08', '71', '85', '72', '86', '73', '87', '74', '13', '21', '59', '70']),
    ('Émotion, ambiance et duos', ['24', '25', '26']),
    ('Spécial artistes français', ['27', '28', '29', '30', '31', '32', '33', '34', '35']),
    ('Spécial stars internationales', ['36', '37', '38', '39', '40']),
    ('Mélanges par décennie', ['41', '42', '43', '44', '45', '46']),
    ('Mélanges par style et par idée', ['47', '48', '49', '50']),
    ('Idées de soirée', ['51', '52', '53', '54', '55', '56', '57', '58']),
]
vus = [i for _, ids in FAMILLES for i in ids]
# Un thème peut figurer dans plusieurs familles (les « Spécial artiste » sont aussi rangés par époque)
assert set(vus) == {t['id'] for t in themes}, 'chaque thème doit être dans une famille'
familles = [{'nom': n, 'ids': ids} for n, ids in FAMILLES]
# Langue des chansons (P25, pour la dictée) : celle du thème, corrigée titre par titre dans langues.tsv ; français pour tout le reste
LANGUES_THEMES = {'en': ['03', '04', '05', '07', '09', '16', '21', '36', '37', '38', '39', '40', '45', '46'], 'pt': ['22', '23']}
def titre_artiste(ligne):
    p = [x.strip() for x in ligne.split('|')]
    p = p[1:] if p[0].startswith('http') else p
    return p[0] + '|' + (p[1] if len(p) > 1 else '')
exceptions = {}
for l in open(os.path.join(racine, 'docs/listes/langues.tsv'), encoding='utf-8'):
    p = l.rstrip('\n').split('\t')
    if len(p) >= 3 and not l.startswith('#'):
        exceptions[p[1] + '|' + p[2]] = p[0]
langue, toutes = {}, set()
for t in themes:
    for l in t['karaoke'] + t['blind'] + t['tclp']:
        k = titre_artiste(l); toutes.add(k)
        for lg, ids in LANGUES_THEMES.items():
            if t['id'] in ids: langue[k] = lg
for k in set(exceptions) - toutes:
    print('langues.tsv, chanson absente des listes :', k)
langue.update(exceptions)
langues = {lg: sorted(k for k in toutes if langue.get(k) == lg) for lg in LANGUES_THEMES}
# Anciens liens remplacés (P7) : « ancien<TAB>nouveau<TAB>titre<TAB>artiste », pour mettre à jour les chansons déjà enregistrées
anciens = {}
fa = os.path.join(racine, 'docs/listes/anciens-liens.tsv')
if os.path.exists(fa):
    for l in open(fa, encoding='utf-8'):
        p = l.rstrip('\n').split('\t')
        if len(p) >= 2 and not l.startswith('#') and p[0] and p[1] and p[0] != p[1]:
            anciens[p[0]] = p[1]
# Suit les remplacements successifs (a → b puis b → c : a → c)
for a in list(anciens):
    vu = {a}
    while anciens[a] in anciens and anciens[a] not in vu:
        vu.add(anciens[a]); anciens[a] = anciens[anciens[a]]
# Durées des audios YouTube des listes (« id<TAB>secondes<TAB>titre<TAB>artiste ») : comparées à celles des .lrc dans l'appli
durees = {}
fd = os.path.join(racine, 'docs/listes/durees.tsv')
if os.path.exists(fd):
    for l in open(fd, encoding='utf-8'):
        p = l.rstrip('\n').split('\t')
        if len(p) >= 2 and not l.startswith('#') and p[1].isdigit():
            durees[p[0]] = int(p[1])
sortie = os.path.join(racine, 'js/listes.js')
with open(sortie, 'w', encoding='utf-8') as o:
    o.write('/* Généré par tools/make_listes.py depuis docs/listes/*.md : ne pas éditer à la main. */\n')
    o.write('const TCLP_LISTES = ' + json.dumps(themes, ensure_ascii=False, indent=1) + ';\n')
    o.write('const TCLP_FAMILLES = ' + json.dumps(familles, ensure_ascii=False) + ';\n')
    o.write('const TCLP_CIBLES = ' + json.dumps(CIBLES) + ';\n')
    o.write('const TCLP_ANCIENS = ' + json.dumps(anciens, sort_keys=True) + ';\n')
    o.write('const TCLP_LANGUES = ' + json.dumps(langues, ensure_ascii=False) + ';\n')
    o.write('const TCLP_DUREES = ' + json.dumps(durees, sort_keys=True) + ';\n')
print(len(themes), 'thèmes,', len(anciens), 'anciens liens,', len(durees), 'durées ->', sortie)

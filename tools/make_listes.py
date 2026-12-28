#!/usr/bin/env python3
"""Génère js/listes.js à partir de docs/listes/*.md (source de vérité : les .md).
Usage : python3 tools/make_listes.py   (à relancer après toute modification d'une liste)"""
import json, re, glob, os
racine = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
themes = []
for f in sorted(glob.glob(os.path.join(racine, 'docs/listes/[0-9]*.md'))):
    txt = open(f, encoding='utf-8').read()
    nom = re.search(r'^# (.+)$', txt, re.M).group(1).strip()
    t = {'id': os.path.basename(f)[:2], 'nom': nom}
    for cle, titre in (('karaoke', 'Karaoké'), ('blind', 'Blind test'), ('tclp', 'TCLP')):
        m = re.search(r'^## ' + titre + r'.*?\n```\n(.*?)```', txt, re.M | re.S)
        t[cle] = [l.strip() for l in m.group(1).splitlines() if l.strip()] if m else []
    themes.append(t)
# Familles : regroupements de thèmes. Un blind test passe vite (≈ 30 titres pour 20 min), un karaoké ou un TCLP beaucoup moins (≈ 5).
# Les thèmes courts en blind test se jouent donc plutôt via leur famille.
CIBLES = {'karaoke': 5, 'blind': 30, 'tclp': 5}
FAMILLES = [
    ('Français : années 60 à 80', ['12', '06', '01', '27', '28', '29', '30', '31', '35']),
    ('Français : années 90 à aujourd\'hui', ['02', '17', '14', '18', '19', '20', '32', '33', '34']),
    ('International : classiques', ['03', '04', '05', '07']),
    ('Hits récents, rap et R&B', ['09', '15', '16', '36', '37', '38', '39', '40']),
    ('Fêtes et réveillon', ['10', '11']),
    ('Pimba portugais', ['22', '23']),
    ('Écran et scène', ['08', '13', '21']),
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
    o.write('const TCLP_DUREES = ' + json.dumps(durees, sort_keys=True) + ';\n')
print(len(themes), 'thèmes,', len(anciens), 'anciens liens,', len(durees), 'durées ->', sortie)

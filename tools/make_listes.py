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
    for cle, titre in (('karaoke', 'Karaoké'), ('blind', 'Blind test'), ('nplp', 'NPLP')):
        m = re.search(r'^## ' + titre + r'.*?\n```\n(.*?)```', txt, re.M | re.S)
        t[cle] = [l.strip() for l in m.group(1).splitlines() if l.strip()] if m else []
    themes.append(t)
sortie = os.path.join(racine, 'js/listes.js')
with open(sortie, 'w', encoding='utf-8') as o:
    o.write('/* Généré par tools/make_listes.py depuis docs/listes/*.md : ne pas éditer à la main. */\n')
    o.write('const TCLP_LISTES = ' + json.dumps(themes, ensure_ascii=False, indent=1) + ';\n')
print(len(themes), 'thèmes ->', sortie)

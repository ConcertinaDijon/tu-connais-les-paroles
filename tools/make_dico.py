#!/usr/bin/env python3
"""Génère dico/fr.bin, dico/en.bin et dico/pt.bin (filtres de Bloom lus par js/dico.js).
Sources (licence MIT) : paquets npm an-array-of-french-words, an-array-of-english-words, an-array-of-portuguese-words,
plus tools/dico-plus.txt. Préparation :
  mkdir /tmp/dico && cd /tmp/dico && npm i --ignore-scripts an-array-of-french-words an-array-of-english-words an-array-of-portuguese-words
Usage : python3 tools/make_dico.py /tmp/dico/node_modules"""
import json, os, re, sys, unicodedata
racine = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SOURCES = {'fr': 'an-array-of-french-words/index.json', 'en': 'an-array-of-english-words/index.json', 'pt': 'an-array-of-portuguese-words/words.json'}
BITS, ESSAIS = 8, 5            # par mot ; mêmes valeurs et même calcul que js/dico.js

def norm(m):                   # même règle que norm() de js/common.js
    m = ''.join(c for c in unicodedata.normalize('NFD', m.lower()) if not '\u0300' <= c <= '\u036f').replace('œ', 'oe').replace('æ', 'ae')
    return re.sub(r'[^a-z0-9]', '', m)
def h(m, x):
    for c in m.encode(): x = ((x ^ c) * 16777619) & 0xffffffff
    x ^= x >> 15; x = (x * 0x85ebca6b) & 0xffffffff
    return x ^ (x >> 13)

plus, bloc = {'tous': [], 'fr': [], 'en': [], 'pt': []}, 'tous'
for l in open(os.path.join(racine, 'tools/dico-plus.txt'), encoding='utf-8'):
    l = l.strip()
    if l.startswith('['): bloc = l.strip('[]')
    elif l and not l.startswith('#'): plus[bloc] += l.split()
for lang, f in SOURCES.items():
    mots = {norm(m) for m in json.load(open(os.path.join(sys.argv[1], f), encoding='utf-8')) + plus['tous'] + plus[lang]} - {''}
    octets = bytearray(len(mots) * BITS // 8 + 1); m = len(octets) * 8
    for w in mots:
        a, b = h(w, 2166136261), h(w, 84696351) | 1
        for k in range(ESSAIS):
            n = (a + k * b) % m; octets[n >> 3] |= 1 << (n & 7)
    open(os.path.join(racine, 'dico', lang + '.bin'), 'wb').write(octets)
    print(lang, len(mots), 'mots,', len(octets) // 1024, 'Ko')

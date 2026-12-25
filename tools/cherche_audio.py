#!/usr/bin/env python3
"""Cherche l'audio officiel d'une chanson sur YouTube Music (P7, 23/12/2026).
Usage : python3 tools/cherche_audio.py "Artiste Titre" ["Autre recherche" …]
        python3 tools/cherche_audio.py --duree ID_YOUTUBE …   (durée, titre et chaîne d'une vidéo)
Passe par youtubei.googleapis.com (autorisé dans le bac à sable Claude, contrairement à youtube.com et music.youtube.com),
avec le client web public de YouTube Music et le filtre « Titres » : les résultats ATV sont des Art Tracks (chaîne « - Topic »).
Le service renvoie parfois « aucun résultat » au hasard : on réessaie quelques fois (voir docs/ECHECS.md, session 30).
Vérifier soi-même titre, artiste et album (pas de karaoké, reprise, live, remix ; durée plausible)."""
import json, sys, time, urllib.request
URL = 'https://youtubei.googleapis.com/youtubei/v1/'
V = '1.20261201.01.00'

def appel(chemin, corps, musique=True):
    client = {'clientName': 'WEB_REMIX', 'clientVersion': V} if musique else {'clientName': 'WEB', 'clientVersion': '2.20241201.00.00'}
    corps['context'] = {'client': dict(client, hl='fr', gl='FR')}
    entetes = {'Content-Type': 'application/json'}
    if musique: entetes.update({'X-Youtube-Client-Name': '67', 'X-Youtube-Client-Version': V})
    req = urllib.request.Request(URL + chemin + '?prettyPrint=false', data=json.dumps(corps).encode(), headers=entetes)
    return json.load(urllib.request.urlopen(req, timeout=30))

def titres(q):
    for essai in range(5):
        d = appel('search', {'query': q, 'params': 'EgWKAQIIAWoQEAMQBBAJEAoQBRAREBAQFQ%3D%3D'})
        out = []
        def parcours(o):
            if isinstance(o, dict):
                r = o.get('musicResponsiveListItemRenderer')
                if r:
                    vid = r.get('playlistItemData', {}).get('videoId')
                    cols = [c['musicResponsiveListItemFlexColumnRenderer']['text'].get('runs', []) for c in r['flexColumns']]
                    if vid:
                        typ = 'ATV' if 'MUSIC_VIDEO_TYPE_ATV' in json.dumps(r.get('overlay', {})) else 'autre'
                        out.append((vid, typ, ''.join(x['text'] for x in cols[0]), ''.join(x['text'] for x in cols[1]) if len(cols) > 1 else ''))
                    return
                for v in o.values(): parcours(v)
            elif isinstance(o, list):
                for v in o: parcours(v)
        parcours(d)
        if out: return out
        time.sleep(1.5)
    return []

def details(vid):
    d = appel('player', {'videoId': vid}, musique=False).get('videoDetails', {})
    return int(d.get('lengthSeconds') or 0), d.get('title', ''), d.get('author', '')

if __name__ == '__main__':
    args = sys.argv[1:]
    if args and args[0] == '--duree':
        for vid in args[1:]: print(vid, *details(vid), sep=' | ')
    else:
        for q in args:
            print('##', q)
            for vid, typ, t, meta in titres(q)[:8]: print(f'  https://youtu.be/{vid}  {typ:5} {t} | {meta}')

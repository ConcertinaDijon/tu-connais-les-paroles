"""Découpe les grilles de Canva (grilles/gN-dessin.png, contes.png, kpop.png, à côté de ce fichier) en avatars carrés dans avatars/ du dépôt,
et fabrique planche.png (non versionnée). Demande Pillow. python3 tools/avatars_canva/decoupe.py"""
import os, sys
sys.dont_write_bytecode = True
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageStat
from prompts import G, CONTES, KPOP
import json, re
ICI = os.path.dirname(os.path.abspath(__file__)); OUT = ICI + "/../../avatars"; os.makedirs(OUT, exist_ok=True)
def coupes(im, n, axe):
    """Cherche la vraie limite entre cases près de chaque fraction (les cases ne sont pas exactement égales)."""
    t = im.size[axe]; r = [0]
    for k in range(1, n):
        best = (-1, 0)
        for x in range(int(t*k/n - t*.04), int(t*k/n + t*.04)):
            f = lambda a: im.crop((a,0,a+1,im.height) if axe == 0 else (0,a,im.width,a+1))
            d = sum(ImageStat.Stat(ImageChops.difference(f(x), f(x+3))).median)
            best = max(best, (d, x))
        r.append(best[1] + 1)
    return r + [t]
def decoupe(f, ids, lig, col):
    im = Image.open(f).convert("RGB"); X = coupes(im, col, 0); Y = coupes(im, lig, 1); print(os.path.basename(f), X, Y)
    for i, id in enumerate(ids):
        l, c = divmod(i, col); m = 5
        x0, x1, y0, y1 = X[c]+m, X[c+1]-m, Y[l]+m, Y[l+1]-m
        s = min(x1-x0, y1-y0); x0 = (x0+x1-s)//2  # garder le haut de la tête
        if len(ids) < 9: y0 += (y1-y0-s)//2  # cases hautes : centrer
        im.crop((x0, y0, x0+s, y0+s)).resize((320,320), Image.LANCZOS).save(f"{OUT}/{id}.webp", quality=86)
for n, g in enumerate(G):
    f = f"{ICI}/grilles/g{n}-dessin.png"
    if os.path.exists(f): decoupe(f, [x[0] for x in g], *((3,3) if len(g) == 9 else (1,len(g))))
if os.path.exists(ICI + "/grilles/contes.png"): decoupe(ICI + "/grilles/contes.png", [x[0] for x in CONTES], 3, 3)
if os.path.exists(ICI + "/grilles/kpop.png"): decoupe(ICI + "/grilles/kpop.png", [x[0] for x in KPOP], 3, 3)
# ---- planche ronde, comme dans l'appli ----
def planche():
    t = open(ICI + "/../../js/avatars.js", encoding="utf-8").read()
    L = json.JSONDecoder().raw_decode(t[t.index("["):])[0]
    L = [a for a in L if os.path.exists(f"{OUT}/{a['id']}.webp")]
    cats = list(dict.fromkeys(a["cat"] for a in L)); col, D, W, H = 7, 200, 236, 262
    n = sum(-(-sum(a["cat"] == c for a in L)//col) for c in cats)
    im = Image.new("RGB", (col*W+30, n*H+len(cats)*62+20), "white"); d = ImageDraw.Draw(im)
    F = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"; f1, f2 = ImageFont.truetype(F, 32), ImageFont.truetype(F, 17)
    m = Image.new("L", (D*3, D*3)); ImageDraw.Draw(m).ellipse((0,0,D*3-1,D*3-1), fill=255); m = m.resize((D,D), Image.LANCZOS); y = 15
    for c in cats:
        d.text((20, y), c, font=f1, fill="#3a1d8a"); y += 52; g = [a for a in L if a["cat"] == c]
        for i, a in enumerate(g):
            x, yy = 15+(i%col)*W, y+(i//col)*H
            im.paste(Image.open(f"{OUT}/{a['id']}.webp").convert("RGB").resize((D,D), Image.LANCZOS), (x+18, yy), m)
            d.text((x+W/2, yy+D+16), a["name"], font=f2, fill="#222", anchor="mm")
        y += -(-len(g)//col)*H + 10
    im.save(ICI + "/planche.png"); print(len(L), "avatars", im.size)
planche()

#!/usr/bin/env python3
"""Ricompone le coppe di platino a cui, togliendo lo sfondo, era sparito il metallo: restavano solo gli ornamenti.

Il corpo è quello della coppa di Memory (stesso disegno, rimasta intera); nel tondo va l'emblema di ogni gioco.
    python3 strumenti/coppe.py <cartella delle coppe di prima> <cartella d'arrivo>
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

da, a = sys.argv[1:3]
C, R = (159.5, 107.5), 45  # tondo della coppa intera, su 320
K = 4
# fondo del tondo: argento se l'emblema aveva quello dietro (ne resta qualche pezzo), oro se era tutto trasparente
FONDO = {'briscola': 'argento', 'scopa': 'argento', 'tressette': 'argento', 'bugie': 'oro', 'dama': 'argento', 'forza4': 'oro',
         'chiamata': None, 'dadi': None, 'navale': None, 'rubamazzo': None, 'settemezzo': None, 'intesa': None}
TINTE = {'argento': ((214, 219, 230), (122, 130, 152)), 'oro': ((255, 240, 196), (190, 138, 52))}


def tondo(nome):
    n = R * 2 * K
    y, x = np.mgrid[0:n, 0:n] / n - .5
    d = np.clip(np.hypot(x + .08, y + .1) * 1.7, 0, 1)[..., None]
    c0, c1 = (np.array(c, np.float32) for c in TINTE[nome])
    im = Image.fromarray((c0 * (1 - d) + c1 * d).astype(np.uint8)).convert('RGBA')
    m = Image.new('L', (n, n)); ImageDraw.Draw(m).ellipse([0, 0, n - 1, n - 1], fill=255)
    im.putalpha(m)
    return im


def griglia():
    """la griglia di Forza 4, di legno, con la quaterna d'oro: di quella di prima non restava abbastanza"""
    w, h, r = 66 * K, 50 * K, 4 * K
    im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], 7 * K, fill=(122, 74, 40, 255), outline=(58, 32, 16, 255), width=2 * K)
    d.rounded_rectangle([3 * K, 3 * K, w - 3 * K, h - 3 * K], 5 * K, outline=(176, 116, 64, 255), width=K)
    pieni = {(0, 4): 'o', (1, 3): 'o', (2, 2): 'o', (3, 1): 'o', (0, 3): 0, (1, 4): 'r', (2, 4): 'a', (3, 4): 'r', (4, 4): 'a', (2, 3): 'r', (3, 3): 'a', (3, 2): 'r', (4, 3): 'r', (5, 4): 'r'}
    col = {'o': ((255, 214, 110), (168, 100, 20)), 'r': ((210, 69, 47), (110, 26, 16)), 'a': ((240, 222, 180), (160, 120, 70))}
    for c in range(6):
        for q in range(5):
            x, y = (8 + c * 10) * K, (6.5 + q * 9.2) * K
            f, b = col.get(pieni.get((c, q)), ((44, 26, 15), (70, 42, 24)))
            d.ellipse([x - r, y - r, x + r, y + r], fill=f + (255,), outline=b + (255,), width=K)
    return im


for g, fondo in FONDO.items():
    corpo = Image.open(f'{da}/memory.webp').convert('RGBA').resize((320 * K, 320 * K), Image.LANCZOS)
    im = Image.open(f'{da}/{g}.webp').convert('RGBA')
    al = np.asarray(im)[..., 3]
    l, n = ndimage.label(al > 40)
    tieni = np.zeros(al.shape, bool)
    for i in range(1, n + 1):
        ys, xs = np.nonzero(l == i)
        if len(ys) > 3 and 85 < xs.mean() < 238 and 34 < ys.mean() < 150 and xs.min() > 88 and xs.max() < 240 and ys.max() < 156 and ys.min() > 24:
            tieni |= l == i
    tieni = ndimage.binary_dilation(tieni, iterations=1)
    e = np.asarray(im).copy(); e[..., 3] = np.where(tieni, al, 0)
    if g == 'intesa':
        e[..., 3] = al
    grossi = ndimage.binary_opening(e[..., 3] > 40, iterations=3) if g != 'forza4' else e[..., 3] > 40
    ys, xs = np.nonzero(grossi)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    lato = max(x1 - x0, y1 - y0)
    e = Image.fromarray(e).crop((x0 - 4, y0 - 4, x1 + 4, y1 + 4))
    s = (R * 2 + 1.5) / lato if fondo is None else R * 2 * (.98 if g in ('briscola', 'scopa', 'tressette') else .84) / lato
    e = e.resize((round(e.width * s * K), round(e.height * s * K)), Image.LANCZOS)
    if g == 'forza4':
        e = griglia()
    if g == 'intesa':  # qui la coppa è intera: si prende solo il tondo
        e = im.resize((320 * K, 320 * K), Image.LANCZOS).crop([round((v + d) * K) for v, d in zip(C + C, (-46, -46, 46, 46))])
        m = Image.new('L', e.size); ImageDraw.Draw(m).ellipse([K, K, e.width - K, e.height - K], fill=255); e.putalpha(m)
    cx, cy = round(C[0] * K), round(C[1] * K)
    if fondo:
        t = tondo(fondo)
        corpo.alpha_composite(t, (cx - t.width // 2, cy - t.height // 2))
    if fondo:  # un'ombra sotto, così l'emblema si stacca dal tondo
        o = Image.new('RGBA', corpo.size); o.paste((20, 12, 8, 150), (cx - e.width // 2 + K, cy - e.height // 2 + 2 * K), e.getchannel('A'))
        o = o.filter(ImageFilter.GaussianBlur(1.6 * K))
        corpo.alpha_composite(o)
    corpo.alpha_composite(e, (cx - e.width // 2, cy - e.height // 2))
    corpo.resize((320, 320), Image.LANCZOS).save(f'{a}/{g}.webp', quality=90, method=6)

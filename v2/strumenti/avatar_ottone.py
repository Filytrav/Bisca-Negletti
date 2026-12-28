#!/usr/bin/env python3
"""I sedici avatar sul fondo caldo del bar, senza il cerchio al neon della versione 1.

Parte dai busti già scontornati (public/v2/busti) e riscrive public/avatars/a1…a16. Il cerchio d'ottone non sta
nell'immagine: lo disegna ui/Avatar.tsx, così resta nitido a ogni misura.

    python3 strumenti/avatar_ottone.py [cartella di uscita]
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

QUI = os.path.dirname(os.path.abspath(__file__))
BUSTI = os.path.join(QUI, '../public/v2/busti')
FUORI = sys.argv[1] if len(sys.argv) > 1 else os.path.join(QUI, '../public/avatars')
L = 320
# avanzi del cerchio lontani dal bordo basso: poligoni da cancellare, in pixel del busto (384 di lato)
AVANZI = {
    'a2': [[(98, 54), (98, 42), (110, 40), (111, 46), (106, 54)], [(137, 37), (136, 30), (147, 30), (147, 36)], [(236, 37), (236, 29), (250, 29), (250, 34)], [(274, 42), (286, 42), (286, 54), (278, 52)]],
    'a8': [[(40, 90), (72, 66), (76, 72), (52, 106), (40, 106)]],
    'a11': [[(100, 60), (100, 45), (114, 44), (116, 50), (106, 60)], [(138, 42), (138, 32), (152, 32), (153, 38), (144, 42)]],
}
# (grandezza, quanto scende, quanto va a destra) rispetto al cerchio, dove non basta la misura di tutti
MISURE = {
    'a1': (1.02, .05, .05), 'a2': (.93, .125, 0), 'a3': (.81, .2, .02), 'a5': (.87, .16, .05), 'a7': (.87, .15, .02), 'a8': (.92, .13, .03),
    'a9': (.9, .13, .03), 'a10': (1, .07, 0), 'a11': (.92, .13, 0), 'a12': (.99, .06, 0),
}


# i quattro arrivati dopo sono figure intere, senza cerchio: larghezza nel ritratto (320 di lato); in basso escono di poco
INTERI = {'a13': 268, 'a14': 312, 'a15': 256, 'a16': 296}


def cerchio_di(alfa):
    """il cerchio che tagliava il busto in basso: centro e raggio, dai punti più bassi di ogni colonna"""
    m = alfa > 128
    xs = np.nonzero(m.any(0))[0]
    ys = np.array([np.nonzero(m[:, x])[0].max() for x in xs])
    tieni = ys > ys.max() - 60
    for _ in range(6):
        x, y = xs[tieni], ys[tieni]
        a, b, c = np.linalg.lstsq(np.c_[2 * x, 2 * y, np.ones(len(x))], x ** 2 + y ** 2, rcond=None)[0]
        r = np.sqrt(c + a * a + b * b)
        tieni = (ys > ys.max() - 60) & (abs(np.hypot(xs - a, ys - b) - r) < 2.5)
    return a, b, r


def fondo():
    y, x = np.mgrid[:L, :L] / L
    r = np.clip(np.hypot(x - .47, y - .38) / .69, 0, 1)[..., None]
    return Image.fromarray((np.array([120, 78, 44]) * (1 - r) + np.array([38, 22, 15]) * r).astype('uint8')).convert('RGBA')


for n in range(1, 17):
    nome = f'a{n}'
    b = Image.open(os.path.join(BUSTI, nome + '.webp')).convert('RGBA')
    if nome in INTERI:
        b = b.crop(b.getchannel('A').getbbox())
        b = b.resize((INTERI[nome], round(b.height * INTERI[nome] / b.width)), Image.LANCZOS)
        dove = ((L - b.width) // 2, L + 9 - b.height)
    else:
        alfa = np.asarray(b.getchannel('A')).astype(np.float32)
        cx, cy, r = cerchio_di(alfa)
        yy, xx = np.mgrid[:b.height, :b.width]
        # via il filo del neon rimasto lungo il taglio
        dentro = r - 7
        alfa *= np.where(yy > cy, np.clip(dentro - np.hypot(xx - cx, yy - cy) + .5, 0, 1), 1)
        via = Image.new('L', b.size, 0)
        for p in AVANZI.get(nome, []):
            ImageDraw.Draw(via).polygon(p, fill=255)
        alfa *= 1 - np.asarray(via) / 255
        b.putalpha(Image.fromarray(alfa.astype('uint8')))
        # un po' più piccolo del cerchio nuovo e più in basso: il taglio finisce fuori e la testa ci sta tutta
        grande, giu, destra = MISURE.get(nome, (.97, .115, 0))
        s = grande * (L / 2) / dentro
        b = b.resize((round(b.width * s), round(b.height * s)), Image.LANCZOS)
        dove = (round(L / 2 * (1 + destra) - cx * s), round(L / 2 * (1 + giu) - cy * s))
    strato = Image.new('RGBA', (L, L))
    strato.paste(b, dove)
    ombra = Image.new('RGBA', (L, L), (12, 6, 3, 0))
    ombra.putalpha(strato.getchannel('A').filter(ImageFilter.GaussianBlur(7)).point(lambda v: int(v * .55)))
    im = Image.alpha_composite(Image.alpha_composite(fondo(), ombra), strato)
    im.convert('RGB').save(os.path.join(FUORI, nome + '.webp'), quality=90, method=6)
    print(nome, 'cerchio', round(cx), round(cy), round(r), 'cima', round(strato.getchannel('A').getbbox()[1] / L, 3))

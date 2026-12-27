#!/usr/bin/env python3
"""Il mazzo da bar: le stesse figure del mazzo Negletti, ritagliate dallo sfondo scuro e rimesse in colori da carta vera.

    python3 strumenti/mazzo_bar.py        (dalla cartella v2/)

Nel gioco questo mazzo non c'è più (dalla 2.7 c'è solo quello dei Negletti): i suoi semi servono ancora a copertine.py e da_gemini.py.
Scrive strumenti/mazzo-bar/art (italiane), strumenti/mazzo-bar/francese, dorso e jolly.
"""
import os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
from ricolora import ricolora, rgb, hsv
from iridi import iridi, OCCHI, NOCE, GRIGIO, VERDE, AMBRA

DA, A = QUI + '/../../public/decks/', QUI + '/mazzo-bar/'  # gli originali sono quelli della versione 1
# vestito di ogni seme: (tinta di prima, di dopo, saturazione, luce)
METALLO = [(150, 150, .5, 1), (172, 46, .5, 1.02)]
ROSSO = METALLO + [(196, 205, .3, 1), (215, 24, .45, 1), (255, 22, .5, 1), (285, 6, .7, 1), (315, 3, .82, .96), (340, 1, .9, .96), (360, 0, 1, 1)]
PETROLIO = [(150, 150, .5, 1), (172, 196, .28, 1.05), (196, 202, .32, 1.05), (212, 203, .55, 1.0), (228, 206, .55, 1.12), (245, 24, .5, 1), (285, 12, .6, 1), (320, 6, .8, 1), (345, 2, .9, 1), (360, 0, 1, 1)]
VERDI = METALLO + [(196, 180, .3, 1), (215, 28, .45, 1), (250, 40, .4, 1), (268, 128, .42, 1.05), (300, 122, .45, 1.05), (322, 6, .7, 1), (345, 2, .9, 1), (360, 0, 1, 1)]
ORI = METALLO + [(196, 40, .4, 1), (215, 26, .45, 1), (255, 22, .5, 1), (285, 8, .65, 1), (320, 4, .8, 1), (345, 2, .9, 1), (360, 0, 1, 1)]
FIORI = [(75, 118, .5, .82), (100, 134, .55, .8), (130, 146, .55, .82), (150, 150, .5, .85), (172, 46, .5, 1), (196, 180, .3, 1), (215, 28, .45, 1), (255, 22, .5, 1), (300, 6, .8, 1), (340, 1, .9, 1), (360, 0, 1, 1)]
# la coppa d'asso è di rame, così da lontano non si confonde coi denari
RAME = [(0, 0, 1, 1), (18, 6, .95, .96), (40, 13, .98, .9), (55, 24, .9, .95), (70, 40, .8, 1), (150, 44, .5, 1), (200, 40, .5, 1), (230, 26, .5, 1), (285, 2, .8, 1), (360, 0, 1, 1)]
MAPPE = {'C': ROSSO, 'D': ORI, 'S': PETROLIO, 'B': VERDI, 'h': ROSSO, 'd': ORI, 'c': FIORI, 's': PETROLIO}

F8, F9 = [(.395, .461, .042, .02), (.505, .448, .053, .021)], [(.496, .433, .038, .018), (.59, .441, .033, .016)]
occ = {'C8': F8, 'D8': F8, 'S8': F8, 'B8': F8, 'C9': F9, 'D9': F9, 'S9': F9, 'B9': F9, 'C10': F8,
       'D10': [(.496, .474, .042, .018), (.586, .481, .03, .016)], 'S10': [(.443, .48, .047, .017), (.556, .48, .045, .017)], 'B10': [(.525, .458, .045, .018), (.42, .468, .04, .016)]}
COL = {'8': NOCE, '9': GRIGIO, '10': NOCE}


def sfondo(q, dorato):
    """dov'è lo sfondo: tutto ciò che dal bordo si raggiunge senza saltare uno scalino, alone compreso"""
    a = np.asarray(q.convert('RGB'), np.float32) / 255
    s = nd.gaussian_filter(a, (1, 1, 0))
    g = np.sqrt(sum(nd.sobel(s[..., c], 0) ** 2 + nd.sobel(s[..., c], 1) ** 2 for c in range(3))) / 8
    r, v, b = s[..., 0], s[..., 1], s[..., 2]
    lum = s.max(-1)
    nero = (lum < .13) & (abs(r - b) < .03) & (abs(r - v) < .03)
    if dorato:  # dove l'alone d'oro sfuma nel blu passa per il grigio: lì non è un contorno, perché non fa scalino
        nero &= g > .0045
    l, n = nd.label((g < .011) & ~nero & (lum < .62))
    orlo = np.unique(np.concatenate([l[0], l[-1], l[:, 0], l[:, -1]]))
    bg = np.isin(l, orlo[orlo > 0])
    h, sa, _ = hsv(a)
    return s, g, lum, nero, l, n, bg, h, sa


def scontorna(q, alone, dorato=False, crosta=False):
    """`alone`: tinte (da, a) della luce intorno alla figura, che se ne va con lo sfondo"""
    s, g, lum, nero, l, n, bg, h, sa = sfondo(q, dorato)
    luce = (((h > alone[0]) & (h < alone[1])) | ((h > 30) & (h < 330) & (lum < .3))) & (sa > .2) & ~nero
    # sacche d'alone chiuse fra braccio e corpo
    sacche, m = nd.label(luce & (g < .012) & (lum < .5) & (h < 206) & (h > 165) & ~bg)
    if m:
        grandi = nd.sum(np.ones_like(sacche), sacche, range(1, m + 1)) > 260
        bg |= np.concatenate([[False], grandi])[sacche]
    for t, lm, k in ((.022, .6, 60), (.05, .5, 9)):
        bg = nd.binary_dilation(bg, mask=(luce & (g < t) & (lum < lm)) | bg, iterations=k)
    l, n = nd.label(nd.binary_opening(~bg, iterations=2))
    ar = nd.sum(np.ones_like(l), l, range(1, n + 1))
    tieni = np.concatenate([[False], ar > ar.max() * .03])[l]
    bg = ~nd.binary_dilation(tieni, mask=~bg, iterations=6)
    bg |= nd.binary_closing(bg, iterations=2)
    if crosta:  # quel che resta è una crosta scura fuori dal contorno: più larga di un tratto di penna si toglie
        scuro = ~bg & (lum < .17)
        chiaro = nd.binary_opening(~bg & (lum > .24), iterations=1)
        crosta = scuro & (nd.distance_transform_edt(~chiaro) > q.width / 130)
        crosta = nd.binary_dilation(crosta, iterations=2) & scuro
        bg = nd.binary_propagation(bg, mask=bg | crosta)
        bg |= nd.binary_closing(bg, iterations=2)
    al = nd.gaussian_filter((~nd.binary_dilation(bg, iterations=1)).astype(np.float32), .8)
    return al


def fai(x):
    da, a, nome, seme, taglia = x
    q = Image.open(DA + da).convert('RGB')
    al = scontorna(q, {'c': (75, 300), 'd': (28, 300), 'h': (165, 356)}.get(seme, (165, 300)), seme in 'dCD', nome in ('J-d', 'Q-d', 'C9'))
    n = ricolora(q, RAME if nome == 'C1' else MAPPE[seme])
    n = iridi(q, n, nome)
    m = np.asarray(n).copy(); m[..., 3] = (al * 255).astype(np.uint8)
    n = Image.fromarray(m, 'RGBA')
    n = n.crop(n.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    n.thumbnail((taglia, taglia), Image.LANCZOS)
    n.save(A + a, quality=90, method=6)
    return nome, n.size


if __name__ == '__main__':
    for k, o in occ.items():
        OCCHI[k] = (o, COL[k[1:]], 0)
    # le francesi hanno le stesse tre facce
    DONNA, RE, RE2 = [(.501, .45, .051, .02), (.395, .462, .04, .016)], [(.522, .457, .046, .021), (.419, .47, .039, .019)], [(.556, .465, .046, .018), (.445, .467, .046, .018)]
    for s in 'hdcs':
        OCCHI['J-' + s] = (F8[:1] if s == 'h' else F8, NOCE, 0)
        OCCHI['Q-' + s] = (DONNA, AMBRA, 0)
        OCCHI['K-' + s] = (RE if s in 'dc' else RE2, NOCE, 0)
    lav = [(f'negletti/art/{s}{k}.webp', f'art/{s}{k}.webp', f'{s}{k}', s, 620) for s in 'CDSB' for k in (1, 8, 9, 10)]
    lav += [(f'francese/{r}-{s}.webp', f'francese/{r}-{s}.webp', f'{r}-{s}', s, 560) for s in 'hdcs' for r in 'JQK']
    with Pool(4) as p:
        for r in p.map(fai, lav):
            print(*r)
    # i due dorsi hanno lo stesso ricamo d'ottone: su rosso vinaccia il mazzo da bar, su verde bottiglia quello dei Negletti
    d = Image.open(DA + 'negletti/back-illustrato.webp')
    filo = np.asarray(ricolora(d, [(150, 40, .7, 1.2), (200, 42, .75, 1.5), (250, 40, .78, 1.75), (330, 36, .8, 1.5), (360, 30, 1, 1)]).convert('RGB'), np.float32)
    k = np.clip((np.asarray(d.convert('RGB'), np.float32).max(-1) / 255 - .24) / .2, 0, 1)[..., None]
    for esce, t, luce in ((A + 'dorso.webp', (30, 4, 0, 4), (1, 2.2, 2.4)), (A + '../negletti/back-illustrato.webp', (150, 152, 154, 152), (1.2, 2.5, 3))):
        panno = np.asarray(ricolora(d, [(150, t[0], .6, luce[0]), (200, t[1], .8, luce[1]), (250, t[2], .85, luce[2]), (330, t[3], .8, luce[1]), (360, t[2], 1, 1)]).convert('RGB'), np.float32)
        Image.fromarray(np.clip(panno * (1 - k) + filo * k, 0, 255).astype(np.uint8)).save(esce, quality=90, method=6)
    j = Image.open(DA + 'negletti/jolly.webp')
    ricolora(j, 'persone').convert('RGB').save(A + 'jolly.webp', quality=90, method=6)

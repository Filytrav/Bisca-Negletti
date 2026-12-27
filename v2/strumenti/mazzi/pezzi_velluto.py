#!/usr/bin/env python3
"""I pezzi del mazzo "Velluto e oro": figure, semi e jolly ritagliati, senza bagliori al neon.

    python3 strumenti/mazzi/pezzi_velluto.py        (dalla cartella v2/, poi: node strumenti/mazzi/componi.mjs velluto)

Per adesso parte dalle figure del mazzo da bar. Quando arrivano i disegni nuovi basta mettere in strumenti/mazzi/velluto
le immagini ritagliate con gli stessi nomi (S1, S8, S9, S10, J-h, Q-h, K-h, jolly...) e ricomporre: questo file non serve più.
"""
import os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy import ndimage as nd
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI + '/..')
from ricolora import hsv, rgb, ricolora
from mazzo_bar import scontorna, ROSSO
from iridi import iridi, OCCHI, NOCE

BAR, A = QUI + '/../mazzo-bar/', QUI + '/velluto/'
OCCHIO_JOLLY = (.396, .6, .048, .024)


def apri(f):
    return np.asarray(Image.open(BAR + f).convert('RGBA'), np.float32) / 255


def salva(a, nome):
    i = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA')
    i = i.crop(i.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    i.save(f'{A}{nome}.webp', quality=92, method=6)


def tinge(a, dove, h, s, v):
    """dove: maschera; h la tinta nuova, s e v quanto resta di colore e di luce"""
    _, sa, lu = hsv(a[..., :3])
    n = rgb(np.full(sa.shape, h, np.float32), sa * s, lu * v)
    m = nd.gaussian_filter(dove.astype(np.float32), .7)[..., None]
    a[..., :3] = a[..., :3] * (1 - m) + n * m
    return a


def spada():
    """via i fulmini: fuori dalla lama si tagliano, dentro si riprende l'acciaio della stessa colonna"""
    a = apri('art/S1.webp')
    c = 93
    a[60:312, :c - 31] = 0
    a[60:312, c + 32:] = 0
    lama = a[70:270]
    v = lama[..., :3].max(-1)
    med = np.median(lama, axis=0)
    y, x = np.mgrid[70:270, 0:a.shape[1]]
    # il fulmine attraversa la lama in diagonale, da destra in alto a sinistra in basso
    via = nd.binary_dilation((abs((y - 205) + (x - c) * 1.05) < 26) & (v > med[..., :3].max(-1) + .05), iterations=1)
    m = nd.gaussian_filter(via.astype(np.float32), .8)[..., None]
    a[70:270] = lama * (1 - m) + med * m
    salva(a, 'S1')


def bastone():
    a = apri('art/B1.webp')
    h, s, v = hsv(a[..., :3])
    y = np.arange(a.shape[0])[:, None] * np.ones(a.shape[1])
    nastro = (y > 178) & (y < 312)
    # i fili di luce verde: fuori dal legno si tolgono, sul legno tornano legno
    verde = (h > 60) & (h < 200) & (s > .1) & ~nastro
    # il bordo del legno riga per riga; un filo che sporge è breve, e la mediana delle righe vicine lo salta
    legno = (a[..., 3] > .5) & ~verde
    x = np.arange(a.shape[1])
    sx = nd.percentile_filter(np.array([x[r].min() if r.any() else 0 for r in legno], np.float32), 60, 41)
    dx = nd.percentile_filter(np.array([x[r].max() if r.any() else 0 for r in legno], np.float32), 40, 41)
    pieno = (a[..., 3] > .5) & (nastro | ((x >= sx[:, None] - 2) & (x <= dx[:, None] + 2)))
    a[..., 3] = nd.gaussian_filter(nd.binary_opening(pieno, iterations=2).astype(np.float32), .7)
    a = tinge(a, verde, 26, 1.1, .72)
    salva(a, 'B1')


def coppa():
    """d'oro coi rubini: di rame sul velluto rosso spariva"""
    q = Image.open(QUI + '/../../../public/decks/negletti/art/C1.webp').convert('RGB')
    al = scontorna(q, (165, 300))
    h, s, v = hsv(np.asarray(q, np.float32) / 255)
    alone = (h > 160) & (h < 300) & (s > .3) & (v > .1)
    fuori = nd.binary_propagation(al < .5, mask=(al < .5) | (alone & (v < .75)))
    al = nd.gaussian_filter(nd.binary_opening(~fuori, iterations=3).astype(np.float32), .8)
    n = np.asarray(ricolora(q, ROSSO), np.float32).copy() / 255
    n[..., 3] = al
    salva(n, 'C1')


def figura(f, nome):
    a = apri(f)
    h, s, v = hsv(a[..., :3])
    y = np.arange(a.shape[0])[:, None] / a.shape[0] * np.ones(a.shape[1])
    if nome[1:] == '8' or nome[0] == 'J':  # la lucina del joypad
        a = tinge(a, (h > 152) & (h < 198) & (s > .08) & (y > .62) & (a[..., 3] > .5), 30, .25, .5)
    salva(a, nome)


def jolly():
    q = Image.open(BAR + 'jolly.webp').convert('RGBA')
    OCCHI['jolly'] = ([OCCHIO_JOLLY], NOCE, 0)
    q = iridi(Image.open(QUI + '/../../../public/decks/negletti/jolly.webp').convert('RGB'), q, 'jolly')
    a = np.asarray(q.convert('RGBA'), np.float32)[52:642, 44:456] / 255
    h, s, v = hsv(nd.gaussian_filter(a[..., :3], (.8, .8, 0)))
    alone = (v < .17) | ((h > 62) & (h < 170) & (s > .2)) | ((h > 62) & (h < 215) & (s > .08) & (v < .78))
    l, _ = nd.label(alone)
    orlo = np.unique(np.concatenate([l[0], l[:, 0], l[:, -1]]))
    fuori = np.isin(l, orlo[orlo > 0])
    pieno, n = nd.label(nd.binary_opening(~fuori, iterations=2))
    ar = np.bincount(pieno.ravel()); ar[0] = 0
    corpo = nd.binary_dilation((ar > ar.max() * .02)[pieno], iterations=3)  # stelle e coriandoli restano fuori
    a[..., 3] = nd.gaussian_filter(nd.binary_fill_holes(corpo).astype(np.float32), .8)
    salva(a, 'jolly')


def fai(x):
    x[0](*x[1:])


if __name__ == '__main__':
    os.makedirs(A, exist_ok=True)
    salva(apri('art/D1.webp'), 'D1')
    lav = [(spada,), (bastone,), (coppa,), (jolly,)]
    lav += [(figura, f'art/{s}{k}.webp', f'{s}{k}') for s in 'CDSB' for k in (8, 9, 10)]
    lav += [(figura, f'francese/{r}-{s}.webp', f'{r}-{s}') for s in 'hdcs' for r in 'JQK']
    with Pool(4) as p:
        p.map(fai, lav, 1)

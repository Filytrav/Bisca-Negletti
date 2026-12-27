#!/usr/bin/env python3
"""Porta un disegno dai colori al neon a quelli del locale, senza ridisegnarlo.

    python3 strumenti/ricolora.py <mappa> <cartella di partenza> <cartella d'arrivo> file...

Ogni tinta viene spostata su un'altra secondo la mappa scelta; luci e ombre restano quelle di prima. Gli originali al
neon stanno nella versione 1 (cartella public/ alla radice del progetto): si parte sempre da lì, mai da un file già cambiato.
Una mappa è un elenco di (tinta di prima, tinta di dopo, quanto resta di saturazione, quanto resta di luce).
"""
import os, sys
import numpy as np
from PIL import Image

# tinte in gradi: 0 rosso, 40 oro, 150 verde, 185 ciano, 220 blu, 270 viola, 310 magenta, 335 rosa
MAPPE = {
    # medaglie, cornici, oggetti: ciano -> verde bottiglia, magenta -> rosso, blu notte -> legno
    'oggetti': [(150, 150, .8, 1), (175, 152, .62, .92), (200, 150, .5, .8), (215, 60, .3, .8), (235, 28, .42, .85), (265, 18, .55, .9), (290, 10, .75, .95), (315, 6, .85, 1), (340, 4, .9, 1), (360, 0, 1, 1)],
    # scene e stanze: la luce blu diventa lampada, l'ombra viola diventa legno
    'scene': [(150, 100, .5, .95), (172, 40, .6, 1), (200, 34, .62, .97), (220, 28, .58, .95), (245, 22, .58, .97), (270, 14, .62, .98), (295, 8, .74, 1), (315, 5, .82, 1), (340, 2, .9, 1), (360, 0, 1, 1)],
    # videogioco vecchio in fondo al bar: fosfori ambra, rosso e verde
    'arcade': [(95, 95, .75, .95), (150, 128, .55, .9), (172, 44, .72, 1), (200, 36, .75, .98), (225, 26, .6, .9), (260, 16, .65, .95), (300, 6, .85, 1.05), (330, 2, .9, 1), (360, 0, 1, 1)],
    # carta delle stelle: notte petrolio, tratti d'ottone
    'stelle': [(150, 60, .5, 1), (172, 44, .62, 1), (205, 38, .6, .98), (222, 30, .4, .85), (238, 24, .45, .82), (262, 16, .5, .85), (300, 8, .6, .95), (330, 4, .8, 1), (360, 0, 1, 1)],
    # Natale: verde bottiglia, rosso e oro
    'natale': [(150, 146, .7, .95), (172, 46, .6, 1.02), (198, 42, .6, 1), (215, 150, .6, .85), (245, 152, .6, .85), (285, 4, .75, 1), (330, 1, .92, 1), (360, 0, 1, 1)],
    # il mare di Battaglia Navale: resta acqua, ma spenta, coi riflessi della lampada
    'mare': [(150, 172, .5, 1), (185, 186, .5, .92), (225, 196, .48, .9), (250, 200, .4, .92), (275, 36, .4, 1), (320, 30, .55, 1), (360, 20, .6, 1)],
    # personaggi: come le scene ma il blu dei vestiti resta un petrolio spento, e la pelle non si tocca
    'persone': [(150, 150, .8, 1), (175, 40, .55, 1), (195, 37, .5, 1), (212, 190, .35, .95), (235, 200, .32, .9), (262, 4, .45, .95), (285, -8, .5, .97), (320, -1, .82, 1), (340, 2, .95, 1), (360, 0, 1, 1)],
    # le coppe di platino: metallo chiaro e un po' caldo, base di noce
    'platino': [(150, 150, .8, 1), (175, 150, .5, 1.05), (195, 60, .35, 1.12), (215, 42, .42, 1.12), (240, 30, .5, 1.08), (265, 24, .5, 1.05), (290, 14, .6, 1), (315, 8, .7, 1), (340, 4, .85, 1), (360, 0, 1, 1)],
}


def hsv(a):
    mx, mn = a.max(-1), a.min(-1)
    d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    k = np.maximum(d, 1e-6)
    h = np.where(mx == r, ((g - b) / k) % 6, np.where(mx == g, (b - r) / k + 2, (r - g) / k + 4)) * 60
    return h, s, mx


def rgb(h, s, v):
    i = (h / 60)[..., None]
    k = (np.array([5, 3, 1], np.float32) + i) % 6
    return v[..., None] * (1 - s[..., None] * np.clip(np.minimum(k, 4 - k), 0, 1))


def ricolora(im, mappa):
    im = im.convert('RGBA')
    a = np.asarray(im, np.float32) / 255
    c = a[..., :3]
    h, s, v = hsv(c)
    m = np.array(MAPPE[mappa] if isinstance(mappa, str) else mappa, np.float32)
    x = m[:, 0]
    nh = np.interp(h, x, m[:, 1])
    ks, kl = np.interp(h, x, m[:, 2], left=1), np.interp(h, x, m[:, 3], left=1)
    tocca = h >= x[0]
    nh = np.where(tocca, nh, h)
    peso = np.array([.3, .59, .11], np.float32)
    luma = (c * peso).sum(-1)
    n = rgb(nh % 360, np.clip(s * ks, 0, 1), v)
    if mappa == 'persone':  # il blu quasi nero è ombra o sfondo, non stoffa
        w = np.clip((.36 - v) / .14, 0, 1)[..., None] * ((h > 200) & (h < 290))[..., None]
        n = n * (1 - w) + rgb(np.full_like(h, 22), np.clip(s * .5, 0, 1), v) * w
    # la luce di prima: rosso e verde pesano più del blu, quindi si riporta alla luminosità dell'originale
    nl = (n * peso).sum(-1)
    voluta = luma * kl
    n = np.clip(n * (voluta / np.maximum(nl, 1e-4))[..., None], 0, None)
    # dove si va fuori scala si va verso il bianco invece di bruciare
    top = n.max(-1, keepdims=True)
    giu = n / np.maximum(top, 1)
    n = np.where(top > 1, giu + (1 - giu) * np.clip(top - 1, 0, .6), n)
    out = np.where(tocca[..., None], n, c)
    return Image.fromarray((np.dstack([np.clip(out, 0, 1), a[..., 3]]) * 255 + .5).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    mappa, da, a, *f = sys.argv[1:]
    os.makedirs(a, exist_ok=True)
    for n in f:
        im = Image.open(os.path.join(da, n))
        fatto = ricolora(im, mappa)
        if im.mode != 'RGBA' and 'transparency' not in im.info:
            fatto = fatto.convert('RGB')
        fatto.save(os.path.join(a, n), **({'quality': 88, 'method': 6} if n.endswith('.webp') else {}))
    print(len(f), 'fatti')

#!/usr/bin/env python3
"""Medaglie quasi impossibili (acciaio e smalto nero, dalle medaglie già disegnate) e premio per chi c'era dalla 1.

Quando arrivano i disegni nuovi basta salvarli sopra, con lo stesso nome.
    python3 strumenti/impossibili.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

QUI = Path(__file__).resolve().parent.parent
ART = QUI / 'public/art'
DA = {'imp-cappotto': 'cappotto', 'imp-scopa': 'scopa-3', 'imp-reali': 'reale', 'imp-blackjack': 'blackjack-21', 'imp-rubamazzo': 'rubamazzo-gigante',
      'imp-dadi': 'occhio-falco', 'imp-memory': 'memory-elefante', 'imp-navale': 'navale-cecchino', 'imp-dama': 'presa-3', 'imp-bugie': 'bugie-intatto',
      'imp-giro': 'streak-10', 'imp-platini': 'torneo'}
N = 288


def rampa(lum, colori):
    """luce → colore, passando per i colori dati"""
    passi = np.linspace(0, 1, len(colori))
    return np.stack([np.interp(lum, passi, [c[k] for c in colori]) for k in range(3)], -1)


def misure(a):
    lum = (a[..., :3] @ [.3, .59, .11]) / 255
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    pieni = a[..., 3] > 200
    cx, cy = x[pieni].mean(), y[pieni].mean()
    raggio = np.sqrt(pieni.sum() / np.pi)
    return lum, np.hypot(x - cx, y - cy) / raggio, (cx, cy, raggio)


def acciaio(nome):
    im = Image.open(ART / f'medals/{nome}.webp').convert('RGBA').resize((N, N), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    lum, d, _ = misure(a)
    # l'anello diventa acciaio brunito e il fondo smalto nero: il soggetto resta com'è
    anello = np.clip((d - .77) / .03, 0, 1)[..., None]
    nero = rampa(np.clip(lum * .82, 0, 1), [(8, 8, 11), (30, 32, 38), (74, 78, 90), (222, 228, 236)])
    dentro = a[(d < .74) & (a[..., 3] > 200)][:, :3]
    casse, quante = np.unique((dentro // 16).astype(int), axis=0, return_counts=True)
    smalto = dentro[(dentro // 16 == casse[quante.argmax()]).all(1)].mean(0)  # il colore più usato
    k = np.clip((46 - np.abs(a[..., :3] - smalto).max(-1)) / 26, 0, 1)[..., None] * (d < .8)[..., None]
    buio = np.array([34, 27, 30]) * (lum[..., None] / (smalto @ [.3, .59, .11] / 255))
    a[..., :3] = a[..., :3] * (1 - k) + buio * k
    a[..., :3] = a[..., :3] * (1 - anello) + nero * anello
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


CIFRA = [(.40, .24), (.58, .24), (.58, .66), (.66, .66), (.66, .76), (.34, .76), (.34, .66), (.43, .66), (.43, .41), (.33, .45), (.33, .33)]


def uno(lato):
    """il tondo di smalto con l'1, disegnato quattro volte più grande"""
    n = lato * 4
    im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im)
    for k, c in ((0, (62, 34, 18)), (.03, (214, 150, 84)), (.1, (120, 66, 32)), (.13, (92, 22, 24))):
        d.ellipse([n * k, n * k, n * (1 - k) - 1, n * (1 - k) - 1], fill=c + (255,))
    for dx, c in ((.018, (40, 8, 8, 255)), (0, (255, 226, 168, 255))):
        d.polygon([(n * (x + dx), n * (y + dx)) for x, y in CIFRA], fill=c)
    return im.resize((lato, lato), Image.LANCZOS)


BRONZO = [(24, 12, 8), (96, 52, 26), (186, 118, 62), (255, 224, 176)]


def ombra(im, sotto, dove):
    o = Image.new('RGBA', sotto.size)
    o.paste((10, 5, 3, 170), (dove[0], dove[1] + 2), im.getchannel('A'))
    sotto.alpha_composite(o.filter(ImageFilter.GaussianBlur(2)))
    sotto.alpha_composite(im, dove)


def cornice():
    im = Image.open(ART / 'frames/frame-evento.webp').convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    lum, _, _ = misure(a)
    a[..., :3] = rampa(np.clip(lum * 1.05, 0, 1), BRONZO)
    out = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    # al posto della coppa il tondo con l'1
    alfa = np.asarray(im)[..., 3] > 128
    cima = np.argwhere(alfa[:, im.width // 2])[0][0]
    lato = int(im.width * .24)
    ombra(uno(lato), out, ((im.width - lato) // 2, max(0, cima - 4)))
    return out


def medaglia():
    im = Image.open(ART / 'medals/comune-prof.webp').convert('RGBA').resize((N, N), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    lum, d, _ = misure(a)
    a[..., :3] = rampa(np.clip(lum * 1.05, 0, 1), BRONZO)
    a[..., 3] *= np.clip((d - .755) / .015, 0, 1)  # resta solo l'anello
    anello = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    # la foto dei due Negletti riempie il tondo
    lato = int(N * .78)
    logo = Image.open(QUI / 'public/brand/negletti-512.png').convert('RGBA').resize((lato, lato), Image.LANCZOS)
    tondo = Image.new('L', (lato * 4, lato * 4)); ImageDraw.Draw(tondo).ellipse([0, 0, lato * 4 - 1, lato * 4 - 1], fill=255)
    logo.putalpha(ImageChops.multiply(logo.getchannel('A'), tondo.resize((lato, lato), Image.LANCZOS)))
    out = Image.new('RGBA', (N, N))
    out.alpha_composite(logo, ((N - lato) // 2, (N - lato) // 2 - 12))
    out.alpha_composite(anello)
    lato = int(N * .26)
    ombra(uno(lato), out, ((N - lato) // 2, N - lato - 1))
    return out


if __name__ == '__main__':
    for id_, da in DA.items():
        acciaio(da).save(ART / f'medals/{id_}.webp', quality=90, method=6)
    medaglia().save(ART / 'medals/dalla-uno.webp', quality=90)
    cornice().save(ART / 'frames/frame-dalla-uno.webp', quality=90)

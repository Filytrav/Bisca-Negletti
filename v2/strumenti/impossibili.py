#!/usr/bin/env python3
"""Medaglie quasi impossibili (acciaio nero, dalle medaglie già disegnate) e premio per chi c'era dalla 1.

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
N = 224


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
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    oro = np.clip((r - b - 35) / 45, 0, 1) * np.clip((g - b - 10) / 35, 0, 1) * np.clip((r - g + 15) / 15, 0, 1)
    # l'anello diventa acciaio brunito, il fondo smalto rosso scuro; il soggetto resta com'è
    anello = np.clip((d - .74) / .05, 0, 1)
    nero = rampa(np.clip(lum * 1.15, 0, 1), [(8, 8, 11), (38, 40, 48), (92, 97, 110), (226, 232, 240)])
    smalto = rampa(np.clip(lum, 0, 1), [(14, 4, 6), (58, 12, 18), (120, 26, 30), (214, 92, 70)])
    k = anello[..., None]
    a[..., :3] = a[..., :3] * (1 - k) + nero * k
    k = (oro * (1 - anello) * np.clip((d - .1) / .25, .55, 1))[..., None]
    a[..., :3] = a[..., :3] * (1 - k) + smalto * k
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
    lum, _, _ = misure(a)
    a[..., :3] = rampa(np.clip(lum * 1.05, 0, 1), BRONZO)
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
        acciaio(da).save(ART / f'medals/{id_}.webp', quality=88)
    medaglia().save(ART / 'medals/dalla-uno.webp', quality=90)
    cornice().save(ART / 'frames/frame-dalla-uno.webp', quality=90)

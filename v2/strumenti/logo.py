#!/usr/bin/env python3
"""Il logo dei Negletti come un'insegna: lo stesso disegno, in ottone sbalzato su una tavola di noce.

    python3 strumenti/logo.py <disegno a linee luminose, quadrato> <cartella public d'arrivo>

Scrive brand/negletti-512.png, brand/icon-192.png, brand/icon-512.png, apple-touch-icon.png (tavola piena) e
decks/negletti/back.png (il dorso Insegna) e v2/insegna.webp (tavola sagomata, trasparente intorno: è quella appesa al muro del bar). L'originale al neon è
public/brand/negletti.png della versione 1.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

src, out = sys.argv[1:3]
N = 1024
rng = np.random.default_rng(7)
a = np.asarray(Image.open(src).convert('RGB').resize((N, N), Image.LANCZOS), np.float32) / 255
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def rumore(sx, sy, seme):
    """macchie morbide, larghe sx e alte sy, da 0 a 1"""
    n = np.random.default_rng(seme).standard_normal((N, N)).astype(np.float32)
    n = nd.gaussian_filter(n, (sy, sx), mode='wrap')
    return (n - n.min()) / (n.max() - n.min())


def legno(assi=5):
    """assi orizzontali di noce, ognuna con la sua venatura"""
    t = np.zeros((N, N, 3), np.float32)
    h = N / assi
    for i in range(assi):
        y0, y1 = round(i * h), round((i + 1) * h)
        g = rumore(120, 5, 10 + i) * 9 + rumore(260, 40, 40 + i) * 5 + yy / 90
        vena = .5 + .5 * np.sin(g * 6.28)
        fibra = rumore(46, .8, 70 + i)
        k = .42 + .3 * vena + .55 * (fibra - .5) + (.10 if i % 2 else -.02)
        c = np.array([.20, .105, .055]) * (1 - k[..., None]) + np.array([.50, .285, .15]) * k[..., None]
        d = np.minimum(yy - y0, y1 - 1 - yy)
        c = c * (1 - .72 * np.exp(-np.clip(d, 0, None) / 2.2))[..., None]
        c += (.10 * np.exp(-((yy - y0 - 6) / 2) ** 2))[..., None]
        t[y0:y1] = c[y0:y1]
    luce = 1.18 - .75 * np.hypot((xx - N * .46) / N, (yy - N * .36) / N) ** 1.2
    return t * luce[..., None]


def ottone(m, spessore):
    """metallo sbalzato: la distanza dal bordo fa la bombatura, la luce viene dall'alto a sinistra"""
    # la distanza si misura sul doppio dei punti: se no il bordo viene a dentini
    M = nd.zoom(nd.gaussian_filter(m.astype(np.float32), 1.3), 2, order=1)
    d = np.minimum(nd.distance_transform_edt(M > .5), spessore * 2) / (spessore * 2)
    d = nd.gaussian_filter(d, 1.6)[::2, ::2]
    z = np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) * spessore
    z = nd.gaussian_filter(z, 1.3) + rumore(4, 4, 5) * .22
    gy, gx = np.gradient(z)
    n = np.dstack([-gx, -gy, np.full_like(gx, .85)]); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    l = np.array([-.45, -.66, .6]); l = l / np.linalg.norm(l)
    dif = np.clip(n @ l, 0, 1)
    spec = np.clip(n @ ((l + [0, 0, 1]) / np.linalg.norm(l + [0, 0, 1])), 0, 1) ** 34
    k = np.clip(dif * 1.05 + .1, 0, 1)[..., None]
    c = np.where(k < .5, np.array([.24, .125, .035]) * (1 - k * 2) + np.array([.76, .5, .17]) * k * 2, np.array([.76, .5, .17]) * (2 - k * 2) + np.array([1, .85, .5]) * (k * 2 - 1))
    # l'ottone è più scuro in basso, come sotto una lampada
    c = c * (1.06 - .22 * yy / N)[..., None]
    return np.clip(c + spec[..., None] * np.array([.5, .45, .32]), 0, 1)


def posa(base, m, spessore, ombra=7):
    al = nd.gaussian_filter((m > .5).astype(np.float32), .8)
    o = nd.shift(nd.gaussian_filter(al, ombra * .55), (ombra, ombra * .6))
    base = base * (1 - .78 * np.clip(o, 0, 1))[..., None]
    return base * (1 - al[..., None]) + ottone(m, spessore) * al[..., None]


# il disegno: le linee spiccano sul loro alone, le lettere sono piene
mx = a.max(-1)
alone = nd.gaussian_filter(mx, 14)
linee = (mx > .36) & (mx - alone * .55 > .2)
linee = nd.binary_opening(linee, iterations=1) | ((mx > .6))
l, n = nd.label(linee, np.ones((3, 3)))
grandi = nd.sum(linee, l, range(1, n + 1)) > 90
linee = np.concatenate([[False], grandi])[l]
grosse = nd.gaussian_filter(linee.astype(np.float32), 1.6) > .30  # un filo più spesse: si devono leggere anche nell'icona

# la targa del nome, bruciata nel legno
targa = Image.new('L', (N, N)); ImageDraw.Draw(targa).polygon([(150, 682), (896, 626), (880, 806), (134, 862)], fill=255)
targa = nd.gaussian_filter(np.asarray(targa, np.float32) / 255, 3)


def quadro(sagoma, bordo, grosse=grosse):
    im = legno()
    im = im * (1 - .55 * targa)[..., None]
    c = nd.gaussian_filter(grosse.astype(np.float32), 26)
    im = im * (1 - .25 * np.clip(c * 2, 0, 1))[..., None]
    if bordo is not None:
        im = posa(im, bordo, 11, 8)
    im = posa(im, grosse.astype(np.float32), 7)
    al = np.ones((N, N), np.float32) if sagoma is None else nd.gaussian_filter(sagoma.astype(np.float32), 1)
    return Image.fromarray((np.dstack([np.clip(im, 0, 1), al]) * 255 + .5).astype(np.uint8), 'RGBA')


def smussato(m, t):
    """un quadrato coi quattro angoli tagliati, come una targa da saloon"""
    p = Image.new('L', (N, N)); ImageDraw.Draw(p).polygon([(m + t, m), (N - m - t, m), (N - m, m + t), (N - m, N - m - t), (N - m - t, N - m), (m + t, N - m), (m, N - m - t), (m, m + t)], fill=255)
    return np.asarray(p) > 127


cornice = smussato(26, 74) & ~smussato(44, 68)
pieno = quadro(None, cornice).convert('RGB')
# da piccola l'icona tiene solo quello che si riconosce: linee doppie
marcate = nd.binary_dilation(grosse, iterations=3)
piccola = quadro(None, smussato(22, 74) & ~smussato(50, 66), marcate).convert('RGB')
targhetta = quadro(smussato(10, 96), smussato(10, 96) & ~smussato(36, 86))
for nome, lato in (('brand/negletti-512.png', 512), ('brand/icon-512.png', 512), ('brand/icon-192.png', 192), ('apple-touch-icon.png', 180)):
    (pieno if lato > 200 else piccola).resize((lato, lato), Image.LANCZOS).save(os.path.join(out, nome), optimize=True)
targhetta.resize((768, 768), Image.LANCZOS).save(os.path.join(out, 'v2/insegna.webp'), quality=90, method=6)

# il dorso "Insegna": le stesse assi, un filo d'ottone intorno e l'insegna in mezzo
def riquadro(x, y, r):
    p = Image.new('L', (N, N)); ImageDraw.Draw(p).rounded_rectangle([x, y, 640 - x, N - y], r, fill=255)
    return np.asarray(p) > 127


assi = legno(8) * .8
giro = (riquadro(26, 26, 40) & ~riquadro(38, 38, 30)) | (riquadro(52, 52, 24) & ~riquadro(57, 57, 20))
assi = posa(assi, giro.astype(np.float32), 6, 5)
dorso = Image.fromarray((np.clip(assi, 0, 1) * 255).astype(np.uint8)).crop((0, 0, 640, N)).convert('RGBA')
piccola = targhetta.resize((500, 500), Image.LANCZOS)
ombra = Image.new('RGBA', dorso.size); ombra.paste((0, 0, 0, 170), (78, 274), piccola.getchannel('A'))
dorso.alpha_composite(ombra.filter(ImageFilter.GaussianBlur(12)))
dorso.alpha_composite(piccola, (70, 262))
dorso.convert('RGB').resize((400, 640), Image.LANCZOS).save(os.path.join(out, 'decks/negletti/back.png'), optimize=True)

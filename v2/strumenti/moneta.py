"""Le due facce della moneta di inizio partita, in rilievo: testa (Don Fiches, oro) e croce (argento).

  python3 strumenti/moneta.py <don-fiches-fronte.jpg>   ->  public/v2/moneta-testa.webp, moneta-croce.webp
"""
import math
import subprocess
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

N = 1024
y, x = np.mgrid[:N, :N]
R = np.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2)
FONT = subprocess.run(['fc-match', '-f', '%{file}', 'Inter Display:style=ExtraBold'], capture_output=True, text=True).stdout
SEMI = subprocess.run(['fc-match', '-f', '%{file}', 'DejaVu Sans:bold'], capture_output=True, text=True).stdout


def scritta(parola):
    """la parola sopra e sotto, lungo il bordo"""
    im = Image.new('L', (N, N))
    f = ImageFont.truetype(FONT, 92)
    passo = 11.5
    for giu in (0, 1):
        for i, c in enumerate(parola):
            t = Image.new('L', (N, N))
            ImageDraw.Draw(t).text((N / 2, 92), c, 255, f, anchor='mm')
            t = t.rotate(-(i - (len(parola) - 1) / 2) * passo - 180 * giu, Image.BICUBIC)
            im = Image.fromarray(np.maximum(np.asarray(im), np.asarray(t)))
    d = ImageDraw.Draw(im)
    for lato in (-1, 1):  # puntini ai lati
        for k in range(-3, 4):
            a = math.radians(k * 13)
            p = N / 2 + lato * math.cos(a) * 420, N / 2 + math.sin(a) * 420
            d.ellipse([p[0] - 13, p[1] - 13, p[0] + 13, p[1] + 13], fill=255)
    return np.asarray(im).astype(np.float32) / 255


def conia(rilievo, parola, scuro, medio, chiaro, inciso=None):
    bordo = np.clip((R - 0.945) / 0.012, 0, 1) * np.clip((1.0 - R) / 0.02, 0, 1)
    anello = np.clip(1 - np.abs(R - 0.70) / 0.012, 0, 1)
    h = 13 * nd.gaussian_filter(bordo, 2) + 7 * nd.gaussian_filter(anello, 2) + 9 * nd.gaussian_filter(scritta(parola), 2.2) + rilievo
    gy, gx = np.gradient(h)
    n = np.dstack([-gx, -gy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    luce = np.array([-0.5, -0.62, 0.6])
    luce /= np.linalg.norm(luce)
    d = np.clip((n * luce).sum(2), 0, 1)
    lucido = np.clip((n * (luce + [0, 0, 1]) / np.linalg.norm(luce + [0, 0, 1])).sum(2), 0, 1) ** 26
    # il metallo riflette a fasce: un riflesso morbido di traverso
    fascia = 0.10 * np.sin((x + y * 1.4) / N * 5.2 + 0.6) + 0.05 * np.sin((x * 1.3 - y) / N * 9)
    v = d * 0.86 + fascia - 0.05 + lucido * 0.10
    if inciso is not None:
        v = v - inciso
    v = np.clip(v, 0, 1)
    scala = np.array([0, 0.45, 1.0])
    rgb = np.dstack([np.interp(v, scala, [scuro[k], medio[k], chiaro[k]]) for k in range(3)])
    a = np.clip((1.0 - R) * N / 2, 0, 1) * 255
    return Image.fromarray(np.dstack([rgb, a]).clip(0, 255).astype(np.uint8), 'RGBA').resize((512, 512), Image.LANCZOS)


def testa(foglio):
    im = np.asarray(Image.open(foglio).convert('RGB')).astype(np.float32)[:740, 40:890]
    sf = np.median(im[:6].reshape(-1, 3), 0)
    fig = nd.binary_fill_holes(nd.binary_closing(np.abs(im - sf).max(2) > 26, iterations=2))
    q = Image.fromarray(im.mean(2).astype(np.uint8)), Image.fromarray((fig * 255).astype(np.uint8))
    # testa e spalle, tagliate dall'anello
    lato, cx, cy = 470, 431, 290
    q = [np.asarray(z.crop((cx - lato // 2, cy - lato // 2, cx + lato // 2, cy + lato // 2)).resize((N * 3 // 4, N * 3 // 4), Image.LANCZOS)).astype(np.float32) / 255 for z in q]
    m = N // 8
    g, f = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
    g[m:-m, m:-m], f[m:-m, m:-m] = q
    dentro = np.clip((0.68 - R) / 0.01, 0, 1)
    f = nd.gaussian_filter(f, 1.5) * dentro
    # rilievo: la sagoma si gonfia, i tratti scuri sono incisi
    gonfia = np.sqrt(np.clip(nd.distance_transform_edt(f > 0.5), 0, 60) / 60) * 30
    h = nd.gaussian_filter(gonfia, 5) + nd.gaussian_filter(g, 2) * f * 16
    return h, (0.42 * (1 - nd.gaussian_filter(g, 1.2)) - 0.12) * f


def croce():
    im = Image.new('L', (N, N))
    d = ImageDraw.Draw(im)
    c = N / 2
    for k in range(4):  # quattro bracci che si allargano
        a = k * math.pi / 2
        p = [(30, 34), (92, 268), (0, 292), (-92, 268), (-30, 34)]
        d.polygon([(c + u * math.cos(a) - v * math.sin(a), c + u * math.sin(a) + v * math.cos(a)) for u, v in p], fill=255)
    d.ellipse([c - 62, c - 62, c + 62, c + 62], fill=255)
    f = ImageFont.truetype(SEMI, 150)
    for s, u, v in (('♠', -1, -1), ('♥', 1, -1), ('♣', -1, 1), ('♦', 1, 1)):
        d.text((c + u * 172, c + v * 172), s, 255, f, anchor='mm')
    m = np.asarray(im).astype(np.float32) / 255
    h = nd.gaussian_filter(np.sqrt(np.clip(nd.distance_transform_edt(m > 0.5), 0, 34) / 34) * 24, 2.5)
    foro = np.hypot(x - c, y - c)
    return h - 9 * nd.gaussian_filter((foro < 34).astype(np.float32), 2), 0.0 * m


r, i = testa(sys.argv[1])
conia(r, 'TESTA', (70, 34, 6), (214, 146, 40), (255, 236, 160), i).save('public/v2/moneta-testa.webp', quality=88)
r, i = croce()
conia(r, 'CROCE', (30, 34, 58), (146, 158, 188), (246, 250, 255), i).save('public/v2/moneta-croce.webp', quality=88)

#!/usr/bin/env python3
"""Le 15 copertine nei colori del bar: stessi disegni della versione 1, con luci calde, panni verdi, occhi veri e
targhe d'ottone al posto delle scritte al neon.

    python3 strumenti/copertine.py [gioco...]        (dalla cartella v2/)
"""
import glob, os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage as nd
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
from ricolora import ricolora
from iridi import iridi, OCCHI, NOCE

DA, A = QUI + '/../../public/art/covers/', QUI + '/../public/art/covers/'
# dove il disegno è chiaro il ciano era una luce e diventa lampada; dove è scuro era una superficie e diventa panno o legno
LUCI = [(150, 120, .5, 1), (172, 44, .62, 1), (200, 38, .62, 1), (222, 30, .55, .95), (245, 20, .55, 1), (275, 14, .6, 1), (300, 6, .72, 1), (322, 2, .84, 1), (345, 0, .95, 1), (360, 0, 1, 1)]
OMBRE = [(150, 150, .6, 1), (185, 152, .66, 1.05), (203, 148, .6, 1.05), (214, 110, .3, 1), (228, 30, .5, 1.05), (250, 22, .58, 1.1), (280, 14, .66, 1.1), (305, 4, .75, 1), (322, 2, .86, 1), (345, 0, .95, 1), (360, 0, 1, 1)]

# occhi aperti: (x, y) su una copertina larga 660; quanto sono larghi e dove guardano
G, P = (.05, .026), (.034, .02)
L, Q = (.04, .026), (.026, .02)  # l'occhio più lontano, di scorcio
occ = {
    'blackjack': [((141, 183), P, 0), ((169, 187), Q, 0), ((516, 181), Q, 0), ((540, 176), P, -.3)],
    'briscola': [((217, 153), G, 0), ((261, 151), L, 0), ((451, 151), L, -.4), ((491, 153), G, -.4)],
    'bugie': [((188, 162), G, .6), ((227, 165), L, .6), ((438, 138), L, -.5), ((477, 138), G, -.5)],
    'chiamata': [((178, 227), Q, .3), ((439, 157), Q, -.3), ((461, 159), P, -.3)],
    'dadi': [((190, 163), G, .5), ((226, 163), L, .5), ((439, 138), L, -.4), ((479, 138), G, -.4)],
    'dama': [((208, 163), G, .5), ((257, 161), L, .5), ((409, 165), L, -.5), ((451, 166), G, -.5)],
    'forza4': [((190, 165), G, .4), ((228, 166), L, .4), ((441, 137), L, -.4), ((479, 138), G, -.4)],
    'intesa': [((202, 191), P, .3)],
    'memory': [((189, 163), G, .3), ((227, 166), L, .3), ((440, 139), L, -.5), ((478, 137), G, -.5)],
    'navale': [((189, 163), G, .2), ((226, 165), L, .2), ((437, 160), L, -.3), ((479, 160), G, -.3)],
    'rubamazzo': [((189, 163), G, .5), ((227, 167), L, .5), ((440, 138), L, -.5), ((478, 136), G, -.5)],
    'scopa': [((194, 138), G, .3), ((229, 141), L, .3), ((489, 161), Q, 0), ((518, 161), G, -.4)],
    'settemezzo': [((190, 162), G, .6), ((228, 163), L, .6), ((439, 140), L, -.5), ((477, 138), G, -.5)],
    'tombola': [((149, 224), P, .2), ((176, 225), Q, .2), ((492, 232), Q, -.2), ((520, 232), P, -.2)],
    'tressette': [((184, 119), P, .4), ((206, 119), Q, .4), ((436, 100), Q, -.2), ((459, 101), P, -.2), ((517, 287), P, -.4)],
}
CON_SCRITTE = ['bugie', 'chiamata', 'dadi', 'forza4', 'memory', 'rubamazzo', 'settemezzo', 'navale']


def quadretto(w, h, *disegni):
    """la stessa targa, con semi del mazzo da bar al posto delle lettere"""
    im = targa('', w, h)
    for i, n in enumerate(disegni):
        d = Image.open(QUI + f'/../public/decks/bar/art/{n}.webp').convert('RGBA'); d.thumbnail((w * 4, int(h * 4 * .68)), Image.LANCZOS)
        x = int(w * 4 * (i + .5 + (.12 if i == 0 else -.12) * (len(disegni) > 1)) / len(disegni) - d.width / 2)
        im.paste(d, (x, int((h * 4 - d.height) / 2)), d)
    return im


def targa(testo, w, h):
    """una targa di noce col bordo e le lettere d'ottone, larga w e alta h, a 4 volte la misura"""
    K = 4
    im = Image.new('RGB', (w * K, h * K), (58, 33, 18)); d = ImageDraw.Draw(im)
    rng = np.random.default_rng(3)
    for y in range(0, h * K, 5):
        c = 58 + int(rng.integers(-12, 16)); d.line([(0, y), (w * K, y + int(rng.integers(-6, 6)))], fill=(c, int(c * .57), int(c * .31)), width=5)
    d.rounded_rectangle([5, 5, w * K - 6, h * K - 6], 12, outline=(92, 58, 20), width=16)
    d.rounded_rectangle([5, 5, w * K - 8, h * K - 8], 12, outline=(216, 163, 82), width=11)
    f = ImageFont.truetype(glob.glob(QUI + '/../node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2')[0], int(h * K * .62))
    b = d.textbbox((0, 0), testo, font=f)
    x, y = (w * K - b[2] - b[0]) / 2, (h * K - b[3] - b[1]) / 2
    d.text((x + 4, y + 7), testo, font=f, fill=(24, 12, 6)); d.text((x, y), testo, font=f, fill=(222, 170, 88)); d.text((x, y - 3), testo, font=f, fill=(240, 200, 126)); d.text((x, y + 1), testo, font=f, fill=(214, 160, 78))
    return im


def appendi(im, t, angoli, s, tieni=None):
    """incolla la targa nel quadrilatero (angoli in senso orario da in alto a sinistra), con la sua ombra"""
    W, H = im.size
    q = np.array(angoli, np.float64) * s
    r = np.array([(0, 0), (t.width, 0), (t.width, t.height), (0, t.height)], np.float64)
    A_, B = [], []
    for (x, y), (u, v) in zip(q, r):
        A_ += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    co = np.linalg.solve(np.array(A_), np.array(B))
    b = t.transform((W, H), Image.PERSPECTIVE, co, Image.BICUBIC)
    m = Image.new('L', (W * 2, H * 2)); ImageDraw.Draw(m).polygon([tuple(p * 2) for p in q], fill=255); m = m.resize((W, H), Image.LANCZOS)
    if tieni is not None:
        m = Image.fromarray((np.asarray(m) * tieni).astype(np.uint8))
    im.paste((10, 6, 4), (int(4 * s), int(6 * s)), m.filter(ImageFilter.GaussianBlur(5 * s)).point(lambda v: int(v * .8)))
    im.paste(b, (0, 0), m)


def fai(g):
    orig = Image.open(DA + g + '.webp').convert('RGB')
    a = np.asarray(orig, np.float32)
    v = a.max(-1) / 255
    k = nd.gaussian_filter(np.clip((v - .42) / .16, 0, 1), 1)[..., None]
    if g == 'tombola':  # è già a tema: si spengono solo le felpe rosa e le lucine azzurre
        n = np.asarray(ricolora(orig, 'natale').convert('RGB'), np.float32)
    else:
        n = np.asarray(ricolora(orig, LUCI).convert('RGB'), np.float32) * k + np.asarray(ricolora(orig, OMBRE).convert('RGB'), np.float32) * (1 - k)
        # le ombre grigie prendono il marrone del legno, e dall'alto scende la luce della lampada
        H, W = v.shape
        yy, xx = np.mgrid[0:H, 0:W]
        l = n @ np.array([.3, .59, .11], np.float32) / 255
        ombra = (1 - np.clip(l / .5, 0, 1))[..., None]
        n = n + ombra * np.array([20, 9, 2], np.float32)
        lamp = np.exp(-(((xx / W - .5) / .55) ** 2 + ((yy / H - .2) / .62) ** 2))[..., None]
        n = n * (1 + lamp * np.array([.2, .13, .04], np.float32)) * np.array([1.04, 1.0, .93], np.float32)
    im = Image.fromarray(np.clip(n, 0, 255).astype(np.uint8))
    s = orig.width / 660
    if g in CON_SCRITTE:
        # dove c'è un pugno o una testa davanti alla scritta si vede quello, non la targa
        o = a / 255
        pelle = (o[..., 0] > o[..., 2] * 1.25) & (o[..., 0] > .45) & (o[..., 1] > o[..., 2] * 1.05)
        davanti = nd.binary_dilation(nd.binary_opening(pelle, iterations=3), iterations=8)
        tieni = nd.gaussian_filter(1 - davanti.astype(np.float32), .8)
        appendi(im, targa('BAR', 112, 56), [(-9, 31), (107, 40), (105, 100), (-9, 92)], s, tieni)
        appendi(im, quadretto(66, 56, 'C1', 'D1'), [(598, 68), (668, 60), (668, 118), (598, 121)], s, tieni)
        appendi(im, quadretto(46, 34, 'D1'), [(275, 86), (322, 90), (322, 121), (275, 118)], s, tieni)
    chiave = 'cop/' + g
    im = im.convert('RGBA')
    for (x, y), (w, h), dove in occ[g]:  # uno alla volta: ognuno col suo sguardo
        OCCHI[chiave] = ([(x / 660, y / 660, w, h)], NOCE if x < 330 else (112, 96, 62), dove)
        im = iridi(orig, im, chiave, True)
    im.convert('RGB').save(A + g + '.webp', quality=88, method=6)


if __name__ == '__main__':
    with Pool(4) as p:
        p.map(fai, sys.argv[1:] or list(occ))

#!/usr/bin/env python3
"""Rifà tutte le immagini nei colori del bar, partendo dagli originali al neon della versione 1 (public/ alla radice).

    python3 strumenti/ricolora_tutto.py [cartella di art da rifare, es. medals]...

Per un altro tema bastano altre mappe in ricolora.py e questo elenco. I personaggi animati (public/v2/personaggi e
public/v2/busti) nascono dai fogli originali con personaggi.py: dopo averne rifatto uno si passa, una volta sola,
    python3 strumenti/ricolora.py persone <cartella> <cartella> <nome>.webp <nome>-basso.webp
"""
import glob, os, sys, tempfile, subprocess
from multiprocessing import Pool
from PIL import Image, ImageDraw
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
from ricolora import ricolora
from iridi import iridi

DA, A = os.path.join(QUI, '../../public'), os.path.join(QUI, '../public')
# il primo schema che corrisponde decide la mappa
REGOLE = [
    ('art/backs/arcade', 'arcade'), ('art/backs/leggenda', 'arcade'), ('art/backs/galassia', 'stelle'), ('art/backs/', 'natale'),
    ('art/tables/pixel', 'arcade'), ('art/tables/spazio', 'stelle'), ('art/tables/mare', 'mare'),
    ('art/frames/frame-natale', 'natale'), ('art/medals/natale', 'natale'), ('art/natale/', 'natale'), ('art/accessori/', 'oggetti'),
    ('art/intesa/s', 'scene'), ('art/intesa/', 'oggetti'), ('art/end/', 'scene'), ('art/stickers/', 'persone'), ('avatars/', 'persone'), ('art/don-fiches', 'persone'),
    ('art/platinum/', 'platino'), ('art/medals/', 'oggetti'), ('art/frames/', 'oggetti'), ('art/trophies/', 'oggetti'), ('art/ships/', 'oggetti'), ('art/bustina', 'oggetti'), ('art/gettone', 'oggetti'), ('art/emoji', 'oggetti'),
]


def salva(im, orig, p):
    if orig.mode != 'RGBA' and 'transparency' not in orig.info and im.getchannel('A').getextrema()[0] == 255:
        im = im.convert('RGB')
    im.save(p, **({'quality': 88, 'method': 5} if p.endswith('.webp') else {}))


def centra(im):
    """taglia intorno al bordo d'oro e rimette la figura al centro"""
    import numpy as np
    a = np.asarray(im).astype(int)
    oro = (a[..., 3] > 200) & (a[..., 0] > 150) & (a[..., 0] - a[..., 2] > 60)
    ys, xs = np.nonzero(oro)
    x0, x1, y0, y1 = (np.percentile(v, q) for v, q in ((xs, .1), (xs, 99.9), (ys, .1), (ys, 99.9)))
    r = max(x1 - x0, y1 - y0) / 2 + 1
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    n = im.crop([round(v) for v in (cx - r, cy - r, cx + r, cy + r)]).resize(im.size, Image.LANCZOS)
    m = Image.new('L', (im.width * 4, im.height * 4)); ImageDraw.Draw(m).ellipse([0, 0, im.width * 4 - 1, im.height * 4 - 1], fill=255)
    m = m.resize(im.size, Image.LANCZOS)
    n.putalpha(m)
    return n


def fai(x):
    da, nome, mappa = x
    im = Image.open(os.path.join(da, nome))
    n = im.convert('RGBA')
    if nome.endswith('intesa/medaglia-10.webp'):  # era rimasto il foglio bianco intorno
        for p in [(0, 0), (n.width - 1, 0), (0, n.height - 1), (n.width - 1, n.height - 1)]:
            ImageDraw.floodfill(n, p, (255, 255, 255, 0), thresh=60)
    if nome.endswith('medals/settimana-4.webp'):  # la medaglia era fuori centro
        n = centra(n)
    salva(iridi(im, ricolora(n, mappa), nome.rsplit('.', 1)[0]), im, os.path.join(A, nome))


if __name__ == '__main__':
    scelte = sys.argv[1:]
    coppe = tempfile.mkdtemp()
    lavori = []
    for r, _, f in os.walk(DA):
        for x in f:
            nome = os.path.relpath(os.path.join(r, x), DA)
            m = next((m for k, m in REGOLE if nome.startswith(k)), None)
            if nome.endswith('natale/albero.webp'):  # quello del bar è disegnato: strumenti/albero.mjs
                continue
            if m and nome.endswith(('.webp', '.png')) and (not scelte or any(s in nome for s in scelte)):
                lavori.append((DA, nome, m))
    if any(m == 'platino' for *_, m in lavori):
        os.makedirs(coppe + '/art/platinum')
        subprocess.run([sys.executable, QUI + '/coppe.py', DA + '/art/platinum', coppe + '/art/platinum'], check=True)
        lavori = [(coppe if os.path.exists(os.path.join(coppe, n)) else d, n, m) for d, n, m in lavori]
    with Pool(4) as p:
        p.map(fai, lavori, chunksize=4)
    print(len(lavori), 'immagini rifatte')

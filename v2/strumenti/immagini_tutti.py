#!/usr/bin/env python3
"""Le immagini della versione per tutti che portano il nome: insegna, icone, dorso, panno e bustina.

    python3 strumenti/immagini_tutti.py "IL BAR"

Scrive in public-tutti (e l'icona dell'app in desktop/tutti). Il disegno è provvisorio: i quattro semi e il nome.
Quando c'è un logo vero, bianco su nero e quadrato: python3 strumenti/immagini_tutti.py "NOME" logo.png
"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage as nd

QUI = os.path.dirname(os.path.abspath(__file__))
PUB, OUT = QUI + '/../public/', QUI + '/../public-tutti/'
nome = sys.argv[1].upper()
# dove stanno le monete: raggio e centro nell'asso Saloon; centro e misura sulla bustina
MONETA, BUSTINA = (107, 159, 255), (303, 203, 118)
CARATTERE = QUI + '/../node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff'
for d in ('brand', 'v2', 'decks/negletti', 'art/tables'):
    os.makedirs(OUT + d, exist_ok=True)


def scritta(lungo, alto, testo=nome):
    """il nome in bianco, grande quanto ci sta"""
    k = alto
    while True:
        f = ImageFont.truetype(CARATTERE, k)
        x0, y0, x1, y1 = f.getbbox(testo)
        if x1 - x0 <= lungo and y1 - y0 <= alto:
            break
        k -= 2
    im = Image.new('L', (x1 - x0, y1 - y0)); ImageDraw.Draw(im).text((-x0, -y0), testo, 255, font=f)
    return im


def disegno():
    im = Image.new('L', (1024, 1024)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 250)
    for seme, x, y in (('♠', 380, 250), ('♥', 644, 250), ('♦', 380, 480), ('♣', 644, 480)):
        d.text((x, y), seme, 255, font=f, anchor='mm')
    s = scritta(620, 130).rotate(4.3, expand=True, resample=Image.BICUBIC)
    im.paste(s, (515 - s.width // 2, 744 - s.height // 2), s)
    return im


with tempfile.TemporaryDirectory() as t:
    disegno().save(t + '/logo.png')
    subprocess.run([sys.executable, QUI + '/logo.py', sys.argv[2] if len(sys.argv) > 2 else t + '/logo.png', OUT], check=True)
os.replace(OUT + 'brand/negletti-512.png', OUT + 'brand/logo-512.png')

# il panno verde: via il ricamo in mezzo, il colore si ricuce da quello intorno e resta la sua grana
for f, (x0, y0, x1, y1) in (('bar', (285, 480, 615, 840)), ('bar-wide', (670, 370, 930, 630))):
    a = np.asarray(Image.open(PUB + f'art/tables/{f}.webp').convert('RGB'), np.float32)
    b, h, w = a.copy(), y1 - y0, x1 - x0
    u, v = np.linspace(0, 1, w)[None, :, None], np.linspace(0, 1, h)[:, None, None]
    liscio = nd.gaussian_filter(a, (9, 9, 0))
    su, giu, sx, dx = liscio[y0 - 20, x0:x1][None], liscio[y1 + 20, x0:x1][None], liscio[y0:y1, x0 - 20][:, None], liscio[y0:y1, x1 + 20][:, None]
    pu, pv = np.minimum(u, 1 - u) + 1e-3, np.minimum(v, 1 - v) + 1e-3
    pieno = ((su * (1 - v) + giu * v) / pv + (sx * (1 - u) + dx * u) / pu) / (1 / pv + 1 / pu)
    grana = (a - liscio)[y0 - h // 2 - 40:y0 - h // 2 - 40 + h // 2, x0:x1]
    b[y0:y1, x0:x1] = pieno + np.concatenate([grana, grana[::-1]])[:h]
    Image.fromarray(np.clip(b, 0, 255).astype(np.uint8)).save(OUT + f'art/tables/{f}.webp', quality=90, method=6)

# la bustina delle medaglie: una targa verde col nome nuovo sopra al nostro
o = Image.open(PUB + 'art/bustina.webp').convert('RGBA')
d = ImageDraw.Draw(o)
d.polygon([(28, 338), (384, 292), (390, 372), (34, 420)], fill=(20, 58, 38, 255), outline=(214, 164, 74, 255), width=5)
s = scritta(300, 58).rotate(7.4, expand=True, resample=Image.BICUBIC)
o.paste((240, 205, 120, 255), (209 - s.width // 2, 356 - s.height // 2), s)
# le monete con la N diventano quelle con la corona del mazzo Saloon: bustina ed emoji
asso = Image.open(PUB + 'v2/carte/saloon-it.webp').convert('RGB').crop((640, 512, 960, 1024))
r, cx, cy = MONETA
corona = asso.crop((cx - r, cy - r, cx + r, cy + r)).convert('RGBA')
tondo = Image.new('L', (r * 8, r * 8)); ImageDraw.Draw(tondo).ellipse((8, 8, r * 8 - 9, r * 8 - 9), 255)
corona.putalpha(tondo.resize(corona.size, Image.LANCZOS))


def moneta(im, x, y, lato):
    c = corona.resize((lato, lato), Image.LANCZOS)
    im.paste(c, (x - lato // 2, y - lato // 2), c)


moneta(o, *BUSTINA)
o.save(OUT + 'art/bustina.webp', quality=90, method=6)
for f in ('1x', '15x', '2x'):  # ultima casella del foglio, 9 per 9 (src/emoji)
    e = Image.open(PUB + f'art/emoji-{f}.webp').convert('RGBA'); k = e.width // 9
    e.paste((0, 0, 0, 0), (8 * k, 8 * k, e.width, e.height))
    moneta(e, 8 * k + k // 2, 8 * k + k // 2, round(k * .94))
    e.save(OUT + f'art/emoji-{f}.webp', quality=92, method=6)

# il dorso di partenza nel foglio dei dorsi del tavolo 3D: da rifare se cambia public/v2/carte/retri.webp
os.makedirs(OUT + 'v2/carte', exist_ok=True)
retri = Image.open(PUB + 'v2/carte/retri.webp').convert('RGB')
retri.paste(Image.open(OUT + 'decks/negletti/back.png').convert('RGB').resize((320, 512), Image.LANCZOS), (0, 0))
retri.save(OUT + 'v2/carte/retri.webp', quality=92, method=6)

icona = Image.open(OUT + 'brand/icon-512.png').convert('RGBA')
os.makedirs(QUI + '/../desktop/tutti', exist_ok=True)
icona.save(QUI + '/../desktop/tutti/icona.png')
icona.save(QUI + '/../desktop/tutti/icona.ico', sizes=[(k, k) for k in (16, 24, 32, 48, 64, 128, 256)])

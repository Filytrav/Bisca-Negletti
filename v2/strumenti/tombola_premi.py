"""La coppa e la cornice della Tombola, composte coi pezzi che ci sono già (coppa della Scopa, medaglia Tombola!, cornice del Memory).
   python3 strumenti/tombola_premi.py   (da v2)"""
import math
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ART = 'public/art/'
apri = lambda f: Image.open(ART + f).convert('RGBA')


def ritaglia(im, punti, angolo, sopra=4):
    """toglie dal disegno il pezzo dentro ai punti, raddrizzato"""
    m = Image.new('L', (im.width * sopra, im.height * sopra))
    ImageDraw.Draw(m).polygon([(x * sopra, y * sopra) for x, y in punti], fill=255)
    p = im.copy()
    p.putalpha(ImageChops.multiply(im.getchannel('A'), m.resize(im.size, Image.LANCZOS)))
    p = p.rotate(angolo, Image.BICUBIC, expand=True)
    return p.crop(p.getbbox())


def posa(sotto, pezzo, cx, cy, largo, giro=0, ombra=2):
    p = pezzo.resize((round(largo), round(pezzo.height * largo / pezzo.width)), Image.LANCZOS).rotate(giro, Image.BICUBIC, expand=True)
    x, y = round(cx - p.width / 2), round(cy - p.height / 2)
    nero = Image.new('RGBA', sotto.size)
    nero.paste((40, 18, 6, 150), (x + ombra, y + ombra), p.getchannel('A'))
    sotto.alpha_composite(nero.filter(ImageFilter.GaussianBlur(ombra * 0.7)))
    sotto.alpha_composite(p, (x, y))


med = apri('medals/tombola-tombola.webp')
M = lambda x, y: ((x - 830) / 3, y / 3)
CARTELLA = ritaglia(med, [M(1007, 331), M(1440, 234), M(1520, 532), M(1084, 634)], -13)

# --- coppa: si spiana il tondo e ci si mette la cartella
coppa = apri('platinum/scopa.webp')
cx, cy, r = 200.3, 137.2, 60
tondo = Image.new('RGBA', coppa.size)
for i in range(r * 4, 0, -1):
    t = i / (r * 4)
    k = tuple(round(a + (b - a) * t) for a, b in zip((226, 178, 92), (186, 132, 52)))
    ox, oy = -14 * (1 - t), -18 * (1 - t)
    ImageDraw.Draw(tondo).ellipse((cx + ox - r * t, cy + oy - r * t, cx + ox + r * t, cy + oy + r * t), fill=k + (255,))
m = Image.new('L', (1600, 1600))
ImageDraw.Draw(m).ellipse([v * 4 for v in (cx - 59.5, cy - 55.5, cx + 59.5, cy + 55.5)], fill=255)
tondo.putalpha(m.resize(coppa.size, Image.LANCZOS))
coppa.alpha_composite(tondo)
posa(coppa, CARTELLA, cx, cy, 92, 13)
coppa.save(ART + 'platinum/tombola.webp', quality=90, method=6)

# --- cornice: l'anello di legno del Memory senza carte, poi cartelle e fagioli
base = apri('frames/frame-memory.webp').resize((1280, 1280), Image.LANCZOS)
C = 640
spicchio = Image.new('L', base.size)
ImageDraw.Draw(spicchio).pieslice((-200, -200, 1480, 1480), -90 - 15.6, -90 + 15.6, fill=255)
pezzo = base.copy()
pezzo.putalpha(ImageChops.multiply(base.getchannel('A'), spicchio))
anello = Image.new('RGBA', base.size)
for i in range(12):
    anello.alpha_composite(pezzo.rotate(i * 30, Image.BICUBIC, center=(C, C)))
grande = med.resize((1152, 1152), Image.LANCZOS)
fag = Image.new("L", (1152, 1152))
ImageDraw.Draw(fag).ellipse([v * 4 / 3 for v in (1388 - 830, 268, 1428 - 830, 328)], fill=255)
fagiolo = grande.copy()
# il fagiolo si prende per colore: è l'unica cosa rossiccia della cartella
px, fm = grande.load(), Image.new('L', (1152, 1152))
fp, dentro = fm.load(), fag.load()
for y in range(340, 450):
    for x in range(735, 805):
        R, G, B, _ = px[x, y]
        if dentro[x, y] and (R - G > 34 or R < 95):
            fp[x, y] = 255
fm = fm.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
fagiolo.putalpha(fm)
fagiolo = fagiolo.crop(fagiolo.getbbox())
R = 508
for g in (0, 30, 60, 90, 270, 300, 330):
    a = math.radians(g - 90)
    posa(anello, fagiolo, C + R * math.cos(a), C + R * math.sin(a), 88, -g + 20, 7)
for g in (130, 230, 180):
    a = math.radians(g - 90)
    posa(anello, CARTELLA, C + R * math.cos(a), C + R * math.sin(a), 300 if g == 180 else 250, 180 - g, 9)
anello.resize((320, 320), Image.LANCZOS).save(ART + 'frames/frame-tombola.webp', quality=90, method=6)

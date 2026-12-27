#!/usr/bin/env python3
"""La bustina delle medaglie: carta verde bottiglia, scritte e raggi d'ottone. python3 strumenti/bustina.py → public/art/bustina.webp"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from ricolora import hsv, ricolora
QUI = os.path.dirname(os.path.abspath(__file__))
o = Image.open(QUI + '/../../public/art/bustina.webp').convert('RGBA')
W, H = o.size
s = W / 420
a = np.asarray(o, np.float32) / 255
c = a[..., :3]
h, sat, v = hsv(c)
# le quattro figure tengono i loro colori (solo il ciano diventa acciaio), tutto il resto è carta stampata a due tinte
fig = Image.new('L', (W, H))
d = ImageDraw.Draw(fig)
q = lambda *p: [tuple(k * s for k in x) for x in p]
d.polygon(q((68, 145), (100, 136), (146, 145), (145, 205), (125, 235), (158, 268), (105, 272), (92, 225), (72, 200)), fill=255)
d.ellipse([k * s for k in (241, 145, 358, 262)], fill=255)
d.polygon(q((64, 425), (76, 428), (142, 512), (160, 500), (172, 508), (160, 528), (188, 562), (178, 571), (150, 540), (128, 543), (120, 530), (132, 520), (78, 460)), fill=255)
d.polygon(q((234, 562), (285, 490), (300, 458), (335, 412), (360, 408), (362, 425), (318, 476), (300, 505), (244, 570)), fill=255)
fig = np.asarray(fig.filter(ImageFilter.GaussianBlur(1.2 * s)), np.float32)[..., None] / 255
# il nero intorno alle figure diventa carta
fig = fig * np.clip((v - .2) / .12, 0, 1)[..., None]
caldo = np.asarray(ricolora(o, [(150, 45, .12, 1), (200, 42, .12, 1), (250, 36, .2, .9), (300, 20, .3, .9), (345, 12, .5, .9), (360, 0, 1, 1)]).convert('RGB'), np.float32) / 255
verde, ottone, luce = np.array([.066, .2, .13]), np.array([.80, .57, .22]), np.array([1, .9, .62])
k = np.clip((v - .16) / .6, 0, 1)[..., None] ** 1.15
carta = verde * (.55 + 1.7 * np.minimum(v, .32)[..., None] / .32 * .62) * (1 - k) + (ottone * (1 - np.clip(k - .62, 0, 1)) + luce * np.clip(k - .62, 0, 1) * 1.6) * k
y = np.arange(H) / s
testa = ((y < 97) | (y > 603)).astype(np.float32)[:, None, None]
n = carta * (1 - fig) + caldo * fig
n = n * (1 - testa) + c * testa
Image.fromarray((np.dstack([np.clip(n, 0, 1), a[..., 3]]) * 255).astype(np.uint8)).save(QUI + '/../public/art/bustina.webp', quality=90, method=6)

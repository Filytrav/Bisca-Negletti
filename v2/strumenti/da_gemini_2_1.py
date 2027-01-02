"""I disegni del 2/1/2027: i tre cappelli della penitenza, l'etichetta della bottiglia e il boccale del venerdì.

    python3 strumenti/da_gemini_2_1.py /mnt/project-files/v2/immagini-gemini/penitenza-2-1        (dalla cartella v2/)
"""
import os
import sys
import numpy as np
from PIL import Image
from da_gemini import ART, senza_fondo

QUI = sys.argv[1]


def ritaglia(im, lato):
    rgb, alfa = senza_fondo(im)
    # quello che resta viola dentro al disegno (il fondo visto dai buchi dello scolapasta) diventa scuro
    v = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0, None)
    rgb = np.where(v[..., None] > 40, rgb[..., 1:2] * .5 + 20, rgb - np.stack([v, v * 0, v], -1))
    a = np.dstack([rgb, alfa * 255]).clip(0, 255).astype(np.uint8)
    ys, xs = np.where(alfa > .1)
    im = Image.fromarray(a, 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    im.thumbnail((lato, lato), Image.LANCZOS)
    return im


def salva(im, dove):
    im.save(os.path.join(ART, dove), quality=88, method=6)
    print(dove, im.size)


f = Image.open(f'{QUI}/cappelli.jpg')
for i, n in enumerate(['giornale', 'scolapasta', 'asino']):
    salva(ritaglia(f.crop((f.width * i // 3, 0, f.width * (i + 1) // 3, f.height)), 320), f'accessori/{n}.webp')
salva(ritaglia(Image.open(f'{QUI}/venerdi.jpg'), 256), 'eventi/venerdi.webp')
# l'etichetta: via il margine di carta fuori dalla cornice
e = Image.open(f'{QUI}/etichetta.jpg').convert('RGB')
salva(e.crop((80, 80, e.width - 80, e.height - 80)).resize((480, 309), Image.LANCZOS), 'etichetta.webp')

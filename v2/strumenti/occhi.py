"""Trova gli occhi in ogni figura dell'atlante, così il gioco ridisegna le iridi e tutti guardano dritto.

  python3 strumenti/occhi.py [id ...]      (da v2/, dopo personaggi.py)

Parte dai centri degli occhi scritti in src/tema/bar/personaggi.ts (VIVI) e scrive:
  - il canale rosso di public/v2/personaggi/<id>-mani.webp: l'apertura delle palpebre (il verde resta alle mani)
  - src/tre/occhi.json: per ogni figura e occhio centro, mezza larghezza e raggio dell'iride; più i colori
"""
import json
import os
import re
import sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.spatial import ConvexHull

S, K, W, H = 512, 8, 56, 40
APERTI = (0, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 15)
JSON = 'src/tre/occhi.json'
ATLANTI = 'public/v2/personaggi'
#: quanto è grande l'iride rispetto all'apertura (se manca: 1)
GRANDI = {'a5': 1.1, 'a10': 1.08}
#: colore dell'iride deciso a mano, dove nei disegni cambia da un foglio all'altro
COLORI = {'bot-facile': [0.3, 0.56, 0.66], 'don-fiches': [0.33, 0.42, 0.52], 'bot-difficile': [0.33, 0.47, 0.6], 'bot-medio': [0.42, 0.46, 0.44], 'bot-bugiardo': [0.4, 0.29, 0.2], 'a10': [0.33, 0.55, 0.64], 'a11': [0.27, 0.42, 0.62], 'a3': [0.36, 0.56, 0.28]}
#: dove un occhio sta più su o più giù del solito: (figura, occhio) -> spostamento
SPOSTATI = {
    'bot-prudente': {(15, 0): (0, 0.02), (15, 1): (0, 0.02), (8, 1): (0, 0.004)},
    'a7': {(9, 1): (-0.018, -0.014)},
    'a1': {(5, 0): (0, -0.01)},
}


def centri():
    src = open('src/tema/bar/personaggi.ts').read()
    fuori = {}
    for m in re.finditer(r"^  '?([\w-]+)'?: \{(.*?)^  \},", src, re.S | re.M):
        o = re.search(r'occhi: \[\[(.*?)\], \[(.*?)\]\]', m[2])
        if o:
            fuori[m[1]] = [[float(x) for x in o[k].split(',')] for k in (1, 2)]
    return fuori


def apertura(c, u, v, w, lontano=False):
    """bianco e iride chiara dell'occhio, chiusi in una forma senza rientranze: dentro c'è tutto l'occhio"""
    x0, y0 = int(u * S - W / 2), int((1 - v) * S - H / 2)
    q = Image.fromarray((c[y0:y0 + H, x0:x0 + W, :3] * 255).astype(np.uint8)).resize((W * K, H * K), Image.BICUBIC)
    q = np.asarray(q).astype(np.float32) / 255
    alto, basso = q.max(2), q.min(2)
    r, b = q[..., 0], q[..., 2]
    # il colore della pelle, senza contorni, mascherine e capelli
    z = q.reshape(-1, 3)
    z = z[(z[:, 0] > z[:, 1] * 1.08) & (z[:, 1] > z[:, 2] * 1.02) & (z[:, 0] > 0.35)]
    pelle = np.median(z, 0)
    freddo = (b / np.maximum(r, 0.01)) / (pelle[2] / pelle[0])
    sat = (alto - basso) / np.maximum(alto, 0.01)
    luce = alto / pelle.max()
    bianco = (sat < 0.3) & (alto > 0.42) & (freddo > 1.25)
    azzurro = (b > r * 1.02) & (alto > 0.2) & (sat > 0.2)
    yy, xx = np.mgrid[:H * K, :W * K]
    px, py = (u * S - x0) * K, ((1 - v) * S - y0) * K
    M = w * S * K  # mezza larghezza dell'occhio nei punti ingranditi

    def macchie(m, largo, alto_):
        m = nd.binary_opening(m & (xx < px + M * (0.9 if lontano else 9)) & (((xx - px) / (M * largo)) ** 2 + ((yy - py) / (M * alto_)) ** 2 < 1), iterations=3)
        nomi, n = nd.label(m)
        if not n:
            return m
        ids = np.arange(1, n + 1)
        quanto = nd.sum(m, nomi, ids)
        vicino = nd.minimum(np.hypot((xx - px) / M, (yy - py) / M / 0.6), nomi, ids)
        # la macchia principale e quelle alla sua stessa altezza: la luce sulla palpebra sta più su
        cy = np.array([y for y, _ in nd.center_of_mass(m, nomi, ids)])
        capo = np.argmax(quanto * np.exp(-((cy - py) / M / 0.4) ** 2))
        y = np.nonzero(nomi == capo + 1)[0]
        return np.isin(nomi, ids[(quanto > 0.12 * quanto.max()) & (vicino < 0.8) & (cy > y.min() - 0.05 * M) & (cy < y.max() + 0.05 * M)])

    m = macchie(bianco | azzurro, 1.2, 0.9)
    if m.sum() < 60:
        m = macchie(bianco | azzurro | ((freddo > 1.12) & (sat < 0.42) & (luce > 0.5)), 1.2, 0.9)
    if m.sum() < 60:
        return None
    righe = np.nonzero(m)[0]
    s0, g0 = np.percentile(righe, 1), np.percentile(righe, 99)
    # l'iride: la colonna più scura fra quelle righe
    fascia = (yy >= s0) & (yy <= g0)
    scuro = (((luce < 0.62) | azzurro) & fascia).sum(0) / max(1, g0 - s0)
    R = M * 0.5
    voto = nd.uniform_filter1d(scuro, int(R * 1.5)) - 0.25 * (np.abs(np.arange(W * K) - px) / M) ** 2
    ix, iy = int(np.argmax(voto)), (s0 + g0) / 2
    dentro = (np.hypot(xx - ix, (yy - iy) * min(1, 2 * R / (g0 - s0))) < R * 0.9) & fascia & ((luce < 0.7) | azzurro | bianco)
    # il bianco in ombra ai due lati
    ombra = nd.binary_opening((freddo > 1.13) & (sat < 0.42) & (luce > 0.5) & fascia & (np.abs(xx - ix) < M * 1.5), iterations=3)
    nomi, n = nd.label(ombra)
    colonne = np.nonzero(m.any(0))[0]
    tiene = np.zeros_like(m)
    for k in range(1, n + 1):
        qui = nomi == k
        x = np.nonzero(qui.any(0))[0]
        manca = colonne.max() < ix + R * 1.05 if x.mean() > ix else colonne.min() > ix - R * 1.05
        # se tocca il limite della fascia è pelle chiara, non occhio
        if manca and qui.sum() > 0.05 * R * R and np.abs(x - ix).min() < R * 1.3 and x.max() < px + M * (1 if lontano else 1.15) and x.min() > px - M * 1.15:
            tiene |= qui
    yx = np.argwhere(m | dentro | tiene)
    guscio = yx[ConvexHull(yx).vertices]
    im = Image.new('L', (W * K, H * K))
    ImageDraw.Draw(im).polygon([(int(x), int(y)) for y, x in guscio], fill=255)
    m = nd.binary_dilation(np.asarray(im) > 0, iterations=K // 2)
    ys, xs = np.nonzero(m)
    return m, q, (x0, y0), (xs.min(), xs.max(), ys.min(), ys.max())


def uno(x):
    ident, o = x
    a = np.asarray(Image.open(f'{ATLANTI}/{ident}.webp').convert('RGBA')).astype(np.float32) / 255
    piena = np.zeros((S * 4, S * 4), np.float32)
    dati = [[0, 0, 0, 0] for _ in range(32)]
    colori, raggio = [], 0
    for f in APERTI:
        c = a[f // 4 * S:f // 4 * S + S, f % 4 * S:f % 4 * S + S]
        us = o[1 if 6 <= f < 12 else 0]
        for e in (0, 1):
            if us[e] > 0.8 or us[3] < 0.005:
                continue
            du, dv = SPOSTATI.get(ident, {}).get((f, e), (0, 0))
            t = apertura(c, us[e] + du, us[2] + dv, us[3], 6 <= f < 12 and e == 1)
            if t is None:
                print(ident, 'figura', f, 'occhio', e, 'non trovato')
                continue
            m, q, (x0, y0), (l, d, s, g) = t
            if f == 0:
                raggio = max(raggio, min(0.53 * (g - s), 0.29 * (d - l)) / K / S * GRANDI.get(ident, 1))
                yy, xx = np.mgrid[:H * K, :W * K]
                dist = np.hypot(xx - (l + d) / 2, yy - (s + g) / 2) / (raggio * S * K)
                z = q[(dist > 0.45) & (dist < 0.8) & m]
                sat = z.max(1) - z.min(1)
                colori.append(np.median(z[sat >= np.median(sat)], 0))
            dati[f * 2 + e] = [round((x0 + (l + d) / 2 / K) / S, 4), round(1 - (y0 + (s + g) / 2 / K) / S, 4), round((d - l) / 2 / K / S, 4), round((g - s) / 2 / K / S, 4)]
            p = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((W, H), Image.BOX)) / 255
            yy, xx = f // 4 * S + y0, f % 4 * S + x0
            piena[yy:yy + H, xx:xx + W] = np.maximum(piena[yy:yy + H, xx:xx + W], p)
    dove = f'{ATLANTI}/{ident}-mani.webp'
    vecchia = np.asarray(Image.open(dove).convert('RGB'))[..., 1]
    rosso = np.asarray(Image.fromarray((piena * 255).astype(np.uint8)).resize(vecchia.shape[::-1], Image.BOX))
    Image.fromarray(np.dstack([rosso, vecchia, np.zeros_like(rosso)])).save(dove, lossless=True, method=6)
    iride = COLORI.get(ident) or ([round(float(v), 3) for v in np.mean(colori, 0)] if colori else [0.3, 0.3, 0.3])
    return ident, {'r': round(float(raggio), 4), 'iride': iride, 'o': dati}


if __name__ == '__main__':
    tutti = centri()
    chi = sys.argv[1:] or list(tutti)
    vecchio = json.load(open(JSON)) if os.path.exists(JSON) else {}
    with Pool(4) as p:
        vecchio.update(p.map(uno, [(i, tutti[i]) for i in chi]))
    with open(JSON, 'w') as f:
        f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(vecchio.items())) + '\n}\n')

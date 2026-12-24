"""Dai 3 fogli di un personaggio (fronte, tre quarti, gesti) all'atlante 4x4 che usa il gioco.

  python3 strumenti/personaggi.py <cartella-originali> <nome> <id-avatar>

Legge <nome>-fronte.jpg, <nome>-tre-quarti.jpg, <nome>-gesti.jpg e scrive public/v2/personaggi/<id>.webp (2048)
e <id>-basso.webp (1024). Caselle, da sinistra a destra e dall'alto in basso:
  0-5 di fronte: calmo, occhi chiusi, parla, felice, deluso, sospettoso
  6-11 di tre quarti, le stesse
  12-15 gesti: gioca, pugno, esulta, disperato
"""
import os
import sys
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy import ndimage as nd

LATO = 768  # finestra attorno alla figura, in punti del foglio originale
BASE = 740  # riga della finestra su cui poggiano i gomiti
FUORI = 512


def foglio(f):
    return np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255


def ritaglia(img):
    """toglie lo sfondo grigio: fuori dal contorno nero sparisce, i bagliori restano mezzi trasparenti"""
    h, w, _ = img.shape
    bordo = np.concatenate([img[:6].reshape(-1, 3), img[-6:].reshape(-1, 3), img[:, :6].reshape(-1, 3), img[:, -6:].reshape(-1, 3)])
    sf = np.median(bordo, 0)
    d = np.abs(img - sf).max(2)
    piatto = nd.uniform_filter(d, 5) < 0.05
    et, n = nd.label(piatto)
    fuori = np.unique(np.concatenate([et[0], et[-1], et[:, 0], et[:, -1]]))
    esterno = np.isin(et, fuori[fuori > 0])
    # buchi chiusi (fra braccio e testa): grandi e piatti come lo sfondo
    ids = np.arange(1, n + 1)
    area, dev, med = nd.sum(piatto, et, ids), nd.standard_deviation(d, et, ids), nd.mean(d, et, ids)
    ys, xs = np.array(nd.center_of_mass(piatto, et, ids)).T
    viso = (np.abs(xs - w / 2 + 70) < 175) & (ys > 235) & (ys < 460)  # dentro al viso la barba e' grigia: non si tocca
    buchi = ids[(area > 18) & (dev < 0.03) & (med < 0.04) & ~(viso & (area < 400))]
    esterno |= nd.binary_dilation(np.isin(et, buchi), iterations=3) & (d < 0.3)
    # il corpo e' quello chiuso dal contorno scuro (la rotellina lo interrompe: prima si ricuce), il resto e' bagliore
    scuro = (img.max(2) < 0.32) & ~esterno
    cima = np.argmax(nd.uniform_filter1d(scuro.sum(1).astype(float), 3) > 60)
    disco = np.hypot(*np.mgrid[-11:12, -11:12]) <= 11
    solido = nd.binary_fill_holes(nd.binary_closing(np.pad(scuro, 12), disco)[12:-12, 12:-12])
    solido[:cima, w // 2 - 210:w // 2 + 70] = False  # sopra al cappello, in mezzo, c'e' solo la rotellina
    et, n = nd.label(solido)
    if n:
        solido = et == 1 + np.argmax(nd.sum(solido, et, range(1, n + 1)))
    solido &= ~nd.binary_dilation(esterno, iterations=2)
    # colore -> trasparenza: quanto basta per spiegare la differenza dallo sfondo
    su = (img - sf) / (1 - sf)
    giu = (sf - img) / sf
    a = np.clip(np.maximum(su, giu).max(2), 0, 1)
    a = np.clip((a - 0.06) / 0.86, 0, 1)
    a = np.where(solido, 1, np.where(esterno & ~nd.binary_dilation(~esterno, iterations=4), 0, a))
    rgb = np.where(a[..., None] > 0.02, (img - sf * (1 - a[..., None])) / np.maximum(a[..., None], 0.02), 0)
    return np.dstack([np.clip(rgb, 0, 1), a]), solido, np.dstack([img, np.ones((h, w))]).astype(np.float32)


def celle(img, colonne, righe=2):
    h, w, _ = img.shape
    return [img[r * h // righe:(r + 1) * h // righe, c * w // 3:(c + 1) * w // 3] for r in range(righe) for c in colonne]


def finestra(rgba, cx, base):
    """LATO x LATO con la testa al centro e i gomiti sulla riga BASE"""
    x0, y0 = int(round(cx - LATO / 2)), int(round(base - BASE))
    f = np.zeros((LATO, LATO, 4), np.float32)
    h, w, _ = rgba.shape
    sx, sy = max(0, x0), max(0, y0)
    ex, ey = min(w, x0 + LATO), min(h, y0 + LATO)
    f[sy - y0:ey - y0, sx - x0:ex - x0] = rgba[sy:ey, sx:ex]
    return f


def grigio(f):
    return f[..., :3].mean(2) * f[..., 3]


def allinea(f, rif, zona, raggio=14):
    """sposta f (anche di mezzo punto) finche' la zona combacia con quella di riferimento"""
    y0, y1, x0, x1 = zona
    a = grigio(rif)[y0:y1, x0:x1]
    g = grigio(f)
    best = min(((np.abs(np.roll(g, (dy, dx), (0, 1))[y0:y1:2, x0:x1:2] - a[::2, ::2]).mean(), dy, dx) for dy in range(-raggio, raggio + 1) for dx in range(-raggio, raggio + 1)))
    e0, dy0, dx0 = best
    fini = [(np.abs(nd.shift(g, (dy0 + i / 4, dx0 + j / 4), order=1)[y0:y1, x0:x1] - a).mean(), dy0 + i / 4, dx0 + j / 4) for i in range(-3, 4) for j in range(-3, 4)]
    e, dy, dx = min(fini)
    return np.clip(nd.shift(f, (dy, dx, 0), order=1), 0, 1), (round(float(e), 4), dy, dx)


def ovale(cy, cx, ry, rx, sfuma=10):
    y, x = np.mgrid[:LATO, :LATO]
    d = np.sqrt(((y - cy) / ry) ** 2 + ((x - cx) / rx) ** 2)
    return np.clip((1 - d) * min(rx, ry) / sfuma, 0, 1)[..., None]


def una(c):
    rgba, solido, crudo = ritaglia(c)
    ys, xs = np.nonzero(solido)
    cx, base = (xs.min() + xs.max()) / 2, np.percentile(ys, 99.8)
    return finestra(rgba, cx, base), finestra(crudo, cx, base)


def faccia(x):
    """il corpo resta quello della prima figura, cambia solo il viso: cosi' non trema quando cambia espressione"""
    (f, crudo), rif, busto, viso = x
    _, (e, dy, dx) = allinea(f, rif, busto)
    crudo = np.clip(nd.shift(crudo, (dy, dx, 0), order=1), 0, 1)
    m = ovale(*viso)
    g = rif.copy()
    g[..., :3] = rif[..., :3] * (1 - m) + crudo[..., :3] * m
    return g, (e, dy, dx)


def sul_cappello(x):
    f, e = allinea(x[0], x[1], (140, 215, 280, 490), 40)
    # chi alza le braccia resta col busto a mezz'aria: si allunga la felpa fino in fondo
    # alla cella (il gioco ripete l'ultima riga piu' sotto, dietro il tavolo)
    y = int(np.nonzero((f[..., 3] > 0.9).sum(1) > 60)[0].max())
    if y < BASE - 8:
        f[y - 12:] = f[y - 12]
    return f, e


def sbava(f):
    """sotto alle parti trasparenti continua il colore del bordo: niente aloni chiari quando si rimpicciolisce"""
    pieno = f[..., 3] > 0.5
    ind = nd.distance_transform_edt(~pieno, return_distances=False, return_indices=True)
    g = f.copy()
    g[..., :3] = np.where(f[..., 3:] > 0.02, f[..., :3], f[..., :3][tuple(ind)])
    return g


def salva(caselle, dove):
    piccole = []
    for f in caselle:
        p = f.copy()
        p[..., :3] *= p[..., 3:]
        im = [Image.fromarray(p[..., k]).resize((FUORI, FUORI), Image.LANCZOS) for k in range(4)]
        q = np.dstack([np.asarray(x) for x in im])
        q[..., 3] = np.clip(q[..., 3], 0, 1)
        q[..., :3] = np.clip(q[..., :3] / np.maximum(q[..., 3:], 0.004), 0, 1)
        q[:3], q[-3:], q[:, :3], q[:, -3:] = [np.concatenate([z[..., :3], z[..., 3:] * 0], -1) for z in (q[:3], q[-3:], q[:, :3], q[:, -3:])]
        if f[-1, :, 3].max() > 0.9:  # la felpa allungata arriva fino all'ultima riga
            q[-4:] = q[-5]
        piccole.append(sbava(q))
    a = np.concatenate([np.concatenate(piccole[r * 4:r * 4 + 4], 1) for r in range(4)], 0)
    im = Image.fromarray((a * 255 + 0.5).astype(np.uint8), 'RGBA')
    im.save(f'{dove}.webp', quality=86, method=6, exact=True)
    im.resize((1024, 1024), Image.LANCZOS).save(f'{dove}-basso.webp', quality=86, method=6, exact=True)


def mani(dove):
    """maschera delle mani (la pelle in basso, col suo contorno): il gioco le ridisegna davanti alle carte"""
    a = np.asarray(Image.open(f'{dove}.webp').convert('RGBA')).astype(np.float32) / 255
    L = a.shape[0] // 4
    fuori = np.zeros(a.shape[:2], np.float32)
    for i in range(14):
        c = a[i // 4 * L:(i // 4 + 1) * L, i % 4 * L:(i % 4 + 1) * L]
        r, g, b = c[..., 0], c[..., 1], c[..., 2]
        pelle = (c[..., 3] > 0.6) & (r > 0.45) & (b / np.maximum(r, 0.01) > 0.36) & (r > g * 1.12) & (g > b * 1.02)
        pelle[:int(L * 0.7)] = False
        pelle = nd.binary_opening(pelle, iterations=2)
        nomi, n = nd.label(nd.binary_closing(pelle, iterations=5))
        if n:
            quanto = nd.sum(np.ones_like(nomi), nomi, range(1, n + 1))
            pelle = np.isin(nomi, [k + 1 for k in range(n) if quanto[k] > L * L * 0.002])
        m = nd.gaussian_filter(nd.binary_dilation(nd.binary_fill_holes(pelle), iterations=3).astype(np.float32), 0.8)
        fuori[i // 4 * L:(i // 4 + 1) * L, i % 4 * L:(i % 4 + 1) * L] = m
    im = Image.fromarray((fuori * 255 + 0.5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS)
    im.convert('RGB').save(f'{dove}-mani.webp', quality=80, method=6)


if __name__ == '__main__':
    da, nome, ident = sys.argv[1:4]
    # zona del busto per allineare (y0,y1,x0,x1) e ovale del viso (cy,cx,ry,rx): uguali per tutti finche' i fogli sono fatti cosi'
    FACCE = [((470, 700, 90, 680), (310, 384, 150, 92)), ((470, 700, 90, 640), (315, 400, 150, 100))]
    pezzi = [c for quale, col in (('fronte', (0, 1, 2)), ('tre-quarti', (0, 1, 2)), ('gesti', (0, 2))) for c in celle(foglio(f'{da}/{nome}-{quale}.jpg'), col)]
    with Pool(4) as p:
        tutte = p.map(una, pezzi, chunksize=1)
        visi = p.map(faccia, [(tutte[g * 6 + i], tutte[g * 6][0], *FACCE[g]) for g in (0, 1) for i in range(1, 6)], chunksize=1)
        # i gesti si allineano sul cappello, che e' sempre uguale
        gesti = p.map(sul_cappello, [(tutte[i][0], tutte[0][0]) for i in range(12, 16)], chunksize=1)
    for _, e in visi + gesti:
        print(e)
    fuori = [tutte[0][0], *[v for v, _ in visi[:5]], tutte[6][0], *[v for v, _ in visi[5:]], *[v for v, _ in gesti]]
    os.makedirs('public/v2/personaggi', exist_ok=True)
    salva(fuori, f'public/v2/personaggi/{ident}')
    mani(f'public/v2/personaggi/{ident}')

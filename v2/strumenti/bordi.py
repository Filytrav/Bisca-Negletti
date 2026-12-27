"""Toglie dai personaggi i pezzetti di foglio rimasti tra le ciocche e il filo chiaro attorno al contorno.

  python3 strumenti/bordi.py [id ...]      (senza id: tutti)

Lavora sugli atlanti gia' fatti (public/v2/personaggi/<id>.webp) e riscrive anche <id>-basso.webp. Da rifare dopo personaggi.py.
"""
import glob
import os
import sys
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ATLANTI = os.environ.get('DA', 'public/v2/personaggi')
DOVE = 'public/v2/personaggi'
FOGLIO = np.array([0.795, 0.79, 0.81], np.float32)  # il grigio dello sfondo, uguale in tutti i fogli
FONDO = 14  # quanto si entra, al massimo, tra una ciocca e l'altra
GRANDE = 160
BIANCHI = ('don-fiches', 'bot-difficile', 'bot-medio', 'a5', 'a11')  # camicie, camici, felpe e capelli del colore del foglio: si sistema solo il filo


def pulisci(c, bianchi, rotellina=False):
    """una casella (alta, larga, 4) da 0 a 1"""
    rgb, a = c[..., :3], c[..., 3]
    luce, tinta = rgb.max(2), rgb.max(2) - rgb.min(2)
    dentro = nd.distance_transform_edt(a >= 0.1)
    # quanto foglio c'e' in ogni punto, sapendo che li' sotto il contorno e' nero
    foglio = np.clip((luce - 0.1) / 0.66, 0, 1)
    togli = np.zeros(a.shape, np.float32)
    # 1. il filo chiaro: fuori dal contorno, coi neri piu' all'interno
    vicini = [(dy, dx) for dy in range(-3, 4) for dx in range(-3, 4) if dy * dy + dx * dx <= 10]
    nero, coperto = np.zeros(a.shape, bool), np.zeros(a.shape, bool)
    for v in vicini:
        buio, prof = np.roll((luce < 0.25) & (a > 0.5), v, (0, 1)), np.roll(dentro, v, (0, 1))
        nero |= buio & (prof > dentro + 0.5)
        coperto |= buio & (prof < dentro - 0.5)  # c'e' gia' del contorno piu' fuori: questo e' disegno
    filo = (dentro > 0) & (dentro <= 3) & (tinta < 0.16) & nero & ~coperto
    togli = np.where(filo, foglio, togli)
    # 2. i pezzetti di foglio tra una ciocca e l'altra: si entra da fuori sul grigio esatto del foglio
    via = np.zeros(a.shape, bool)
    if not bianchi:
        carta = (np.abs(rgb - FOGLIO).max(2) < 0.1) & (tinta < 0.06)
        fuori = (a < 0.5) | (filo & (foglio > 0.6))
        entra = nd.binary_propagation(fuori, mask=fuori | carta) & (dentro < FONDO) & ~fuori
        if rotellina:  # le stecche del caricamento sul cappello di Zio Lag sono chiare apposta
            entra[:int(len(a) * 0.26), int(len(a) * 0.28):int(len(a) * 0.72)] = False
        nomi, n = nd.label(entra, np.ones((3, 3)))
        quanto = nd.sum(entra, nomi, range(1, n + 1))
        # una macchia grande e' una ciocca o una stoffa bianca, non un pezzetto di foglio
        via = np.isin(nomi, 1 + np.nonzero((quanto > 5) & (quanto < GRANDE))[0])
        orlo = nd.binary_dilation(via, iterations=2) & (tinta < 0.12)
        togli = np.where(orlo, np.maximum(togli, foglio), togli)
    if rotellina:
        togli[:int(len(a) * 0.26), int(len(a) * 0.28):int(len(a) * 0.72)] = 0
    nuovo = a * (1 - togli)
    # quello che resta di un punto mischiato e' il nero del contorno
    resta = np.maximum(1 - togli, 0.02)[..., None]
    g = np.where((togli > 0)[..., None], np.clip((rgb - togli[..., None] * FOGLIO) / resta, 0, 1) * (1 - togli[..., None]), rgb)
    # e i colori dei punti vuoti sono quelli del bordo, se no il foglio rientra quando si rimpicciolisce
    vuoto = nuovo < 0.05
    ind = nd.distance_transform_edt(vuoto, return_distances=False, return_indices=True)
    g = np.where(vuoto[..., None], g[tuple(ind)], g)
    return np.dstack([g, nuovo]).astype(np.float32), int(via.sum())


def uno(ident):
    f = f'{ATLANTI}/{ident}.webp'
    a = np.asarray(Image.open(f).convert('RGBA')).astype(np.float32) / 255
    L, conta = a.shape[0] // 4, []
    a = a.copy()
    for r in range(4):
        for k in range(4):
            z = slice(r * L, r * L + L), slice(k * L, k * L + L)
            a[z], n = pulisci(a[z], ident in BIANCHI, ident == 'bot-facile')
            conta.append(n)
    im = Image.fromarray((a * 255 + 0.5).astype(np.uint8), 'RGBA')
    im.save(f'{DOVE}/{ident}.webp', quality=88, method=6, exact=True)
    # rimpicciolito coi colori gia' moltiplicati: se no il colore di fuori rientra nel bordo
    p = a.copy()
    p[..., :3] *= p[..., 3:]
    q = np.dstack([np.asarray(Image.fromarray(p[..., i]).resize((1024, 1024), Image.LANCZOS)) for i in range(4)])
    al = np.clip(q[..., 3:], 0, 1)
    q = np.dstack([np.clip(q[..., :3] / np.maximum(al, 0.004), 0, 1), al])
    pieno = al[..., 0] > 0.5
    ind = nd.distance_transform_edt(~pieno, return_distances=False, return_indices=True)
    q[..., :3] = np.where(pieno[..., None], q[..., :3], q[..., :3][tuple(ind)])
    Image.fromarray((q * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{DOVE}/{ident}-basso.webp', quality=86, method=6, exact=True)
    return ident, conta


if __name__ == '__main__':
    chi = sys.argv[1:] or sorted(os.path.basename(f)[:-5] for f in glob.glob(f'{ATLANTI}/*.webp') if not f.endswith(('-basso.webp', '-mani.webp')))
    with Pool(4) as p:
        for r in p.imap(uno, chi):
            print(*r)

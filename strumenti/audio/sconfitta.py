"""Versioni della sconfitta, tra cui scegliere. Uso: python3 strumenti/audio/sconfitta.py cartella"""
from effetti import *
from vittoria import nt, scrivi_versioni


def western():
    return frase([
        dict(p=25, pan=44, note=[(.02 * i, 1.4, n, 88) for i, n in enumerate((50, 57, 62, 65))] + [(1.5 + .03 * i, 1, n, 82) for i, n in enumerate((46, 53, 58, 62))] + [(2.5 + .05 * i, 2.5, n, 84) for i, n in enumerate((45, 52, 57, 60))]),
        dict(p=78, v=100, note=nt((0, .7, 81, 92), (.75, .7, 77, 88), (1.5, .9, 74, 88), (2.5, 2, 69, 84)), pieghe=[(0, 0)] + [(3 + i * .1, -.12 * i) for i in range(12)]),
        dict(p=43, note=nt((0, 1.4, 38, 96), (1.5, .9, 34, 92), (2.5, 2, 33, 98))), dict(p=14, v=72, note=nt((2.5, 2.5, 57, 88)))], 100, 2.9, .28, 1.8)


def colpo_fallito():
    return frase([
        dict(p=32, note=nt((0, .45, 45, 108), (.5, .45, 44, 104), (1, .45, 43, 104), (1.5, .45, 42, 104), (2, .45, 41, 104), (2.5, .45, 40, 108), (3.5, 1.6, 33, 116))),
        dict(p=59, v=100, pan=74, note=nt((.33, .15, 76, 88), (.5, .9, 75, 94), (1.66, .15, 72, 88), (1.83, 1.1, 71, 92), (3.5, 1.5, 69, 84)), pieghe=[(0, 0)] + [(3.6 + i * .1, -.09 * i) for i in range(14)]),
        dict(p=40, batteria=True, note=nt((.5, .2, 39, 84), (1.5, .2, 39, 84), (2.5, .2, 39, 84), (3.5, .2, 36, 104), (3.5, 1, 51, 60))), dict(p=11, v=84, note=ac(3.5, 1.6, (60, 64, 66), 78))], 132, 2.6, .18, 1.3)


def nastro():
    """il disco lo-fi che rallenta e si ferma"""
    x = frase([dict(p=4, note=ac(0, .9, (57, 60, 64, 67), 92) + ac(1, .9, (55, 59, 62, 65), 88) + ac(2, 3, (53, 57, 60, 64), 90)), dict(p=33, note=nt((0, .9, 45, 104), (1, .9, 43, 104), (2, 2.8, 41, 108))),
               dict(p=11, v=90, note=nt((0, .5, 76, 84), (.5, .5, 74, 84), (1, .5, 74, 84), (1.5, .5, 71, 80), (2, 2.8, 72, 84))), dict(p=8, batteria=True, note=nt((0, .2, 36, 96), (1, .2, 38, 88), (1.5, .2, 36, 80), (2, .2, 36, 100)))], 92, 3.0, .12, 1)
    v = np.interp(np.arange(len(x)) / SR, [0, 1.45, 2.7], [1, 1, .12])
    pos = np.cumsum(v)
    pos = pos[pos < len(x) - 1]
    y = np.column_stack([np.interp(pos, np.arange(len(x)), x[:, c]) for c in (0, 1)])[:int(2.65 * SR)]
    return filtro(np.tanh(y * 1.5), 'lowpass', 6000, 1) * curva(len(y) / SR, [(0, 1), (2.2, .8), (2.65, 0)])[:len(y)]


def epica():
    return frase([
        dict(p=60, v=112, note=nt((0, .9, 62, 98), (1, .45, 60, 92), (1.5, .9, 58, 94), (2.5, 2.3, 57, 92)) + nt((0, .9, 57, 84), (1.5, .9, 53, 84), (2.5, 2.3, 52, 84))), dict(p=48, v=88, note=ac(0, 1.4, (50, 57, 65), 84) + ac(1.5, .9, (46, 53, 62), 84) + ac(2.5, 2.3, (45, 52, 61), 88)),
        dict(p=42, v=104, pan=76, note=nt((0, 1.4, 38, 96), (1.5, .9, 34, 96), (2.5, 2.3, 33, 100))), dict(p=116, v=116, note=nt((0, .5, 43, 116), (1.5, .5, 43, 96), (2.5, .5, 41, 118))), dict(p=47, note=nt((0, 1, 38, 108), (2.5, 1.5, 33, 114)))], 96, 3.1, .28, 2)


def ruzzolone():
    """le note che cadono dalle scale del pianoforte e finiscono in fondo"""
    g = np.random.default_rng(4)
    giu, t = [], 0
    for i, n in enumerate((88, 86, 83, 81, 79, 76, 74, 71, 69, 67, 64, 62, 59, 57, 55, 52)):
        giu.append((t, .3, n - (i % 3 == 2), 98 - i + 6 * g.random()))
        t += .1 + .035 * (i % 3 == 2)
    x = frase([dict(p=3, note=giu + ac(t + .25, 1.6, (33, 34, 40), 112)), dict(p=13, v=70, note=[(b, .1, n, v) for b, _, n, v in giu])], 60 * 1.25, 2.9, .12, .9)
    fondo = (t + .25) * .8
    return mix((x, 0, 0), (w('impact-heavy-firm', .9), fondo, -5), (legno(.7), fondo, -8), (w('money-coin-drop', 1), fondo + .3, -15))


def spento():
    """l'insegna al neon che si spegne"""
    note = (81, 76, 72, 69, 77, 72, 69, 65, 74, 69, 65, 62)
    x = frase([dict(p=81, v=74, note=[(i / 4, .22, n, 92 - 2 * i) for i, n in enumerate(note)] + nt((3, 2, 57, 86))), dict(p=50, v=92, note=ac(0, 1, (57, 60, 64), 84) + ac(1, 1, (53, 57, 60), 84) + ac(2, 1, (50, 53, 57), 84) + ac(3, 2, (52, 56, 59), 84), ),
               dict(p=38, note=nt((0, .9, 33, 108), (1, .9, 29, 108), (2, .9, 26, 108), (3, 1.8, 28, 112)), pieghe=[(0, 0)] + [(3.4 + i * .1, -.7 * i) for i in range(13)]), dict(p=24, batteria=True, note=nt((0, .2, 36, 104), (1, .2, 36, 104), (2, .2, 36, 104), (3, .2, 38, 100)))], 116, 2.8, .2, 1.4)
    return mix((x, 0, 0), (w('click-snap-firm', .8), 2.35, -9))


V = {'lose-' + k: (t, f) for k, f, t in [('a', western, 'Western: il fischio che si allontana e una campana'), ('b', colpo_fallito, 'Colpo fallito: contrabbasso che scende e tromba con sordina'), ('c', nastro, 'Lo-fi: il disco che rallenta e si ferma'),
    ('d', epica, 'Epica: corni e tamburi, sconfitta con onore'), ('e', ruzzolone, 'Ruzzolone: le note cadono giù dal pianoforte'), ('f', spento, 'Neon: l’insegna che si spegne')]}
if __name__ == '__main__':
    scrivi_versioni(V, -16, 'sconfitta')

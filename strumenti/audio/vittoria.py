"""Altre versioni della vittoria, tra cui scegliere. Uso: python3 strumenti/audio/vittoria.py cartella"""
import json
import sys

from effetti import *

nt = lambda *q: [(b, d, n, f) for b, d, n, f in q]
V = {}


def western():
    """Dm → Re maggiore: il pistolero ha vinto"""
    return frase([
        dict(p=25, pan=44, note=[(b + .02 * i, .3, n, 92) for b in (0, .75, 1) for i, n in enumerate((50, 57, 62, 65))] + [(2 + .03 * i, 3, n, 108) for i, n in enumerate((50, 57, 62, 66, 69, 74))]),
        dict(p=78, v=96, note=nt((0, .7, 74, 92), (.75, .22, 77, 92), (1, .9, 81, 98), (2, 2.6, 86, 104))),
        dict(p=56, v=92, pan=78, note=nt((1.5, .22, 69, 98), (1.75, .22, 69, 98), (2, 2.4, 74, 108))), dict(p=60, v=92, note=ac(2, 2.4, (57, 62, 66), 98)),
        dict(p=52, v=74, note=ac(2, 2.4, (62, 66, 69, 74), 92)), dict(p=14, v=84, note=nt((2, 2.5, 62, 96))), dict(p=43, note=nt((0, .6, 38, 100), (1, .6, 36, 96), (2, 2.4, 38, 110))),
        dict(p=47, note=rull(1.25, 2, 45, 60, 110, .125) + [(2, 1.5, 38, 118)]), dict(p=0, batteria=True, note=[(b, .2, 54, 84) for b in (0, .75, 1, 1.5, 1.75, 2)] + [(2, 2, 49, 84)])], 104, 3.2, .24, 1.7)


def epica():
    """Bb – C – Re maggiore, tamburi grossi e coro"""
    return frase([
        dict(p=61, v=112, note=ac(0, .6, (58, 62, 65), 104) + ac(.75, .2, (60, 64, 67), 100) + ac(1, .85, (60, 64, 67), 108) + ac(2, 2.8, (62, 66, 69), 118)),
        dict(p=56, v=100, pan=74, note=nt((0, .6, 70, 104), (.75, .2, 72, 104), (1, .85, 76, 110), (2, 2.8, 78, 118))), dict(p=60, v=108, pan=50, note=ac(0, .7, (53, 58), 104) + ac(1, .9, (55, 60), 106) + ac(2, 2.8, (57, 62), 116)),
        dict(p=48, v=92, note=ac(0, .7, (65, 70, 74), 92) + ac(1, .9, (67, 72, 76), 98) + ac(2, 2.8, (69, 74, 78, 81), 108)), dict(p=52, v=96, note=ac(2, 2.8, (62, 66, 69, 74), 108)),
        dict(p=58, note=nt((0, .6, 34, 110), (1, .85, 36, 112), (2, 2.6, 38, 120))), dict(p=116, v=118, note=[(b, .4, 45, f) for b, f in ((0, 118), (.5, 90), (.75, 100), (1, 118), (1.25, 88), (1.5, 98), (1.75, 108), (2, 126))]),
        dict(p=47, note=rull(1.25, 2, 45, 70, 120, .125) + [(2, 2, 38, 126)]), dict(p=48, batteria=True, note=nt((0, 1, 57, 80), (2, 3, 49, 112), (2, 3, 57, 100)))], 100, 3.5, .26, 2)


def bigband():
    """la frase dell'orchestra a fine numero, con la sala che applaude"""
    x = frase([
        dict(p=61, v=112, note=ac(0, .2, (62, 65, 69), 104) + ac(.66, .2, (62, 65, 69), 100) + ac(1, .25, (64, 67, 70), 108) + ac(1.66, .2, (64, 67, 72), 108) + ac(2, 2.2, (64, 69, 74, 77), 118)),
        dict(p=56, v=88, pan=76, note=nt((0, .2, 77, 104), (.66, .2, 77, 100), (1, .25, 79, 108), (1.66, .2, 82, 110), (2, 2.2, 84, 118))), dict(p=66, v=84, pan=46, note=ac(0, .2, (57, 60), 96) + ac(1, .25, (58, 62), 96) + ac(2, 2.2, (57, 62), 104)),
        dict(p=0, v=88, note=[(2 + .06 * i, 2, n, 96) for i, n in enumerate((65, 69, 72, 76, 79, 81))]), dict(p=32, note=nt((0, .5, 38, 108), (.66, .3, 38, 100), (1, .5, 43, 108), (1.66, .3, 36, 108), (2, 2, 41, 116))),
        dict(p=0, batteria=True, note=[(b, .2, 38, 104) for b in (0, .66, 1)] + [(1.33 + i / 6, .1, (48, 47, 45, 43)[i], 100 + 5 * i) for i in range(4)] + nt((2, .3, 36, 122), (2, 2.5, 49, 112), (2, 2, 57, 96)))], 132, 2.5, .14, 1.1)
    return mix((x, 0, 0), (w('celebration-applause-small', 1, a=2.3, fade=1.1), 0.95, -11))


def neon():
    """l'arpeggio che sale e l'accordo che si apre, come l'insegna che si accende"""
    x = frase([
        dict(p=81, v=74, pan=50, note=[(i / 4, .22, n, 84 + 3 * i) for i, n in enumerate((57, 60, 64, 69, 72, 76, 81, 84))] + ac(2, 2.6, (65, 69, 72, 76), 104)),
        dict(p=80, v=50, pan=80, note=[(i / 4 + .125, .15, n + 12, 80) for i, n in enumerate((57, 60, 64, 69, 72, 76, 81, 84))]), dict(p=63, v=96, note=ac(2, .9, (60, 65, 69), 108) + ac(3, 2.4, (59, 62, 67, 71), 114)),
        dict(p=50, v=90, note=ac(2, .9, (53, 60, 69), 96) + ac(3, 2.4, (55, 62, 71, 74), 104)), dict(p=38, note=[(i / 2, .4, 33, 104) for i in range(4)] + nt((2, .9, 29, 116), (3, 2.2, 31, 120))),
        dict(p=80, v=74, note=nt((2, .75, 84, 96), (2.75, .22, 83, 96), (3, 2.2, 86, 104))), dict(p=24, batteria=True, note=[(b, .2, 36, 116) for b in (0, 1, 2, 3)] + [(1 + i / 8, .1, 38, 60 + 8 * i) for i in range(8)] + nt((2, 2, 49, 100), (3, 2, 57, 108), (3, .2, 38, 116)))], 128, 2.9, .2, 1.5)
    return mix((w('riser-1s-soft', 1.25), 0, -12), (x, 0, 0))


def colpo_grosso():
    """il contrabbasso scende, due schiocchi di dita, e l'accordo da film di truffatori"""
    return frase([
        dict(p=32, note=nt((0, .45, 45, 112), (.5, .45, 43, 104), (1, .45, 41, 108), (1.5, .45, 40, 108), (2, .3, 45, 116), (3, 2.2, 33, 120))),
        dict(p=40, batteria=True, note=nt((.5, .2, 39, 100), (1.5, .2, 39, 106), (0, .2, 42, 60), (1, .2, 42, 60), (2, .2, 36, 108), (2.66, .1, 38, 84), (2.83, .1, 38, 96), (3, 2, 49, 90), (3, .2, 36, 116))),
        dict(p=59, v=104, pan=74, note=nt((.33, .15, 76, 96), (.5, .4, 79, 100), (1.33, .15, 76, 96), (1.5, .4, 81, 104), (2, .25, 84, 110), (3, 2, 83, 112))), dict(p=61, v=96, note=ac(2, .22, (60, 64, 69), 108) + ac(3, 1.9, (60, 64, 66, 71), 110)),
        dict(p=11, v=96, pan=44, note=[(3 + .1 * i, 2, n, 90) for i, n in enumerate((69, 72, 76, 78, 83))]), dict(p=26, v=86, note=ac(.5, .15, (60, 64, 67), 84) + ac(1.5, .15, (60, 64, 67), 88))], 126, 2.9, .18, 1.3)


def jackpot():
    """campanelle che corrono e una cascata di monete vere"""
    x = frase([
        dict(p=9, v=104, note=[(i / 6, .3, n, 92 + (i % 3 == 0) * 12) for i, n in enumerate((79, 84, 88) * 2 + (81, 86, 89) * 2)] + [(2 + i / 12, .8, n, 96) for i, n in enumerate((84, 88, 91, 96, 100, 103))]),
        dict(p=11, v=92, note=ac(0, .9, (60, 64, 67), 92) + ac(1, .9, (62, 65, 69), 96) + ac(2, 2.2, (64, 67, 72, 76), 104)), dict(p=61, v=92, note=ac(1.66, .2, (62, 65, 71), 102) + ac(2, 2, (60, 64, 67, 72), 110)),
        dict(p=33, note=nt((0, .8, 36, 108), (1, .6, 38, 108), (1.66, .25, 43, 108), (2, 1.8, 36, 118))), dict(p=0, batteria=True, note=[(i / 3, .1, 42, 74) for i in range(6)] + nt((0, .2, 36, 110), (1, .2, 36, 110), (1.66, .1, 38, 104), (2, .2, 36, 118), (2, 2, 49, 96)))], 132, 2.6, .16, 1.2)
    return mix((x, 0, 0), (w('money-coins-pour', 1), .85, -9, -.3), (w('money-coins-pour', 1.12), 1.25, -11, .3), (p('bet', 1, da=.02), .8, -11), (w('money-coin-drop', 1), 2.2, -14))


for k, f, t in [('a', western, 'Western: fischio, tromba e campana, si apre in maggiore'), ('b', epica, 'Epica: tamburi, ottoni e coro da finale di film'), ('c', bigband, 'Orchestra da casinò: fiati a pieno volume e applausi'),
                ('d', neon, 'Neon: arpeggio di sintetizzatori che sale e si apre'), ('e', colpo_grosso, 'Colpo grosso: contrabbasso, schiocchi di dita e tromba con sordina'), ('f', jackpot, 'Jackpot: campanelle e cascata di monete vere')]:
    V[f'win-{k}'] = (t, f)


def scrivi_versioni(V, forte, nome):
    d = sys.argv[1]
    os.makedirs(d, exist_ok=True)
    for k, (_, f) in V.items():
        x = livella(sfuma(f(), .001, .3), forte)
        mp3(x, f'{d}/{k}.mp3', 128)
        sf.write(f'{d}/{k}.wav', x, SR)
    json.dump({k: t for k, (t, _) in V.items()}, open(f'{d}/{nome}.json', 'w'), ensure_ascii=False)


if __name__ == '__main__':
    scrivi_versioni(V, -13, 'vittoria')

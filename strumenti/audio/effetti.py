"""
Tutti gli effetti sonori del gioco. Uso: python3 strumenti/audio/effetti.py [cartella dove salvare anche i wav singoli]
Scrive src/assets/audio/{effetti,festa}.mp3 (tutti i suoni in fila) e suoni.json (dove inizia e finisce ognuno).
"""
import glob
import json
import os
import sys

from base import *

W, P = 'wyzowl/', 'pokerth/'
usati = set()


def w(nome, *a, **k):
    usati.add(nome)
    return rec(W + nome + '.flac', *a, **k)


def p(nome, *a, **k):
    return rec(P + nome + '.wav', *a, **k)


def nota(pr, n, d=0.4, f=100, b=0, dur=None):
    """una nota di uno strumento vero, col picco a 1"""
    return norm(suona([dict(p=pr, b=b, note=[(0, d, n, f)])], 60, dur or d + 0.6))


def frase(parti, bpm, dur, bagnato=0.16, lunga=1.1):
    return norm(sfuma(stanza(suona(parti, bpm, dur), bagnato, lunga)[:int(dur * SR)], 0.001, 0.25))


S = {}  # nome -> (gruppo, forza in dB, [varianti])
FX, FESTA = 'effetti', 'festa'


def metti(nome, forte, *varianti, g=FX):
    S[nome] = (g, forte, varianti)


# ————— carte: registrazioni vere —————
legno = lambda r=1.0: w('foley-wood-touch', r)
tonfo = lambda r=1.0: w('impact-light-soft', r)
schiocco = lambda i, r: [p('call', r), p('dealtwocards', r, da=0.04, a=0.14), p('dealtwocards', r, da=0.28, a=0.38), w('foley-card-touch', r)][i]

# la carta scivola e si posa sul tavolo
metti('card', -19, *[mix((w('foley-card-slide', 1.5 + 0.15 * i, hp=500), 0, -9), (w('foley-card-touch', 0.9 + 0.08 * i), 0.13, -1), (p('dealtwocards', 1 + 0.05 * i, da=0.04, a=0.13, lp=6000), 0.13, -7), (tonfo(1.1 + 0.1 * i), 0.132, -8)) for i in range(4)])
# data dal mazzo: solo lo scatto, leggero
metti('deal', -23, *[mix((w('swipe-fast-soft', 1.3 + 0.12 * i, da=0.02, hp=900), 0, -10), (schiocco(i % 2 + 1, 1.12 + 0.06 * i), 0.045, -2)) for i in range(4)])


def mescola(seme):
    """due mazzetti che si infilano uno nell'altro, il ponte, il mazzo pareggiato"""
    r = np.random.default_rng(seme)
    x, t = [], 0.0
    for i in range(30):
        q = i / 29
        x.append((schiocco(int(r.integers(1, 4)), 1.25 + 0.35 * r.random()), t, -9 - 5 * abs(q - 0.6) + 2 * r.random(), -0.35 if i % 2 else 0.35))
        t += 0.031 - 0.016 * np.sin(q * np.pi) + 0.005 * r.random()
    x.append((w('foley-card-slide', 0.95, hp=400), t - 0.05, -7))
    for i in range(12):
        x.append((schiocco(3, 1.6 + 0.05 * i), t + 0.06 + i * 0.012, -17 + 0.4 * i))
    t += 0.36
    return mix(*x, (w('foley-card-touch', 0.75), t, -2), (legno(1.0), t, -5), (w('foley-card-touch', 0.85), t + 0.13, -6), (legno(1.2), t + 0.13, -10))


metti('shuffle', -20, mescola(1), mescola(5))
# presa: le carte raccolte dal tavolo, con due note di mandolino appena accennate
metti('take', -20, *[mix((w('foley-paper-slide', 1.7 + 0.1 * i, hp=500), 0, -8), (w('foley-card-slide', 1.25), 0.04, -8), (schiocco(1 + i % 2, 1.0), 0.2, -4), (w('foley-card-touch', 0.8), 0.24, -5),
                         (stanza(nota(25, a, 0.25, 84, 16, 0.7), 0.12), 0.03, -9), (stanza(nota(25, b, 0.3, 90, 16, 0.8), 0.12), 0.12, -8)) for i, (a, b) in enumerate([(74, 81), (74, 78), (76, 81)])])
metti('flip', -21, *[mix((w('appear-flip-quick', 1.15 + 0.08 * i), 0, -5), (w('foley-card-touch', 1.05 + 0.07 * i), 0.13 / (1 + 0.05 * i), -3)) for i in range(3)])
metti('steal', -18, mix((w('swish-hard', 0.9), 0, -3), (w('foley-paper-slide', 2.0), 0.05, -8), (schiocco(1, 1), 0.2, -6),
                        (frase([dict(p=45, note=[(0, .2, 69, 90), (.25, .2, 72, 95), (.5, .2, 75, 100), (.75, .4, 81, 115)])], 170, 0.9, 0.12), 0.06, -4)))

# ————— tavolo, fiches, monete —————
# fiches vere che si toccano
metti('chips', -18, mix((p('bet', 1.0, da=0.02, a=0.28), 0, -2), (p('allin', 1.12, da=0.33), 0.15, -6)),
      mix((p('bet', 1.08, da=0.33), 0, -3), (p('bet', 0.95, da=0.02, a=0.28), 0.12, -4)),
      mix((p('bet', 0.94, da=0.02, a=0.28), 0, -3), (p('call', 1.2), 0.17, -6), (p('call', 1.35), 0.24, -8)))


def giro_moneta():
    """l'unghia che la fa saltare, il ronzio che gira sempre più lento finché cade (1,7 secondi)"""
    d = 1.62
    t = tempo(d)
    giri = np.cumsum(np.interp(t, [0, 0.8, d], [17, 13, 19])) / SR
    luccica = np.abs(np.sin(np.pi * giri)) ** 7
    corpo = sum(a * np.sin(2 * np.pi * f * t + i) for i, (f, a) in enumerate([(3270, 1), (5420, .55), (8110, .28)])) * luccica
    aria = filtro(rumore(d, 3), 'bandpass', [900, 3800]) * (0.25 + luccica[:, None])
    fuori = np.interp(t, [0, 0.03, 0.8, d - 0.1, d], [0.5, 0.9, 0.32, 0.75, 0])[:, None]
    return mix((norm(modi([2890, 4710, 7350, 9900], [.3, .22, .12, .06], [1, .7, .4, .2], 0.8)), 0, -5), (w('click-snap-firm', 1.2), 0, -8), (norm(stereo(corpo) * fuori), 0, -15), (norm(aria * fuori), 0, -17))


metti('coin', -21, giro_moneta())
metti('coinLand', -18, stanza(mix((w('money-coin-drop', 0.95), 0, -2), (w('impact-light-hard', 0.9), 0, -5), (norm(modi([2310, 3790, 6120], [.35, .2, .1], [1, .6, .3], 0.9)), 0, -12)), 0.1, 0.6))


def dado(r, seme):
    """dado d'osso sul legno"""
    g = np.random.default_rng(seme)
    f = r * (1 + 0.12 * g.random())
    return mix((modi([1850 * f, 3120 * f, 4870 * f, 7300 * f], [.011, .008, .005, .003], [1, .8, .6, .35], 0.08), 0, -4), (w('impact-light-hard', 1.35 * f), 0, -3), (w('click-tap-firm', 1.2 * f), 0, -6))


def bicchiere(seme, d=0.62, colpi=17):
    g = np.random.default_rng(seme)
    x = []
    for i in range(colpi):
        t = d * i / colpi + 0.018 * g.random()
        # avanti e indietro: i dadi battono sul fondo a gruppi
        x.append((dado(0.72 + 0.3 * g.random(), seme * 100 + i), t, -4 - 7 * (0.5 + 0.5 * np.cos(i * 2 * np.pi / 4)) - 3 * g.random(), 0.3 * np.sin(i)))
    m = mix(*x)
    # il cuoio del bicchiere: suono chiuso, con la risonanza della cavità
    return norm(filtro(m, 'lowpass', 3400) + 1.3 * filtro(m, 'bandpass', [520, 1100]))


metti('diceShake', -18, bicchiere(2), bicchiere(9))
metti('cupSlam', -16, *[mix((w('impact-medium-hard', 0.8 + 0.06 * i), 0, -1), (legno(0.75), 0, -4), (w('impact-heavy-firm', 1.0), 0, -7), (dado(0.8, i), 0.03, -13), (dado(0.95, i + 5), 0.075, -16), (dado(0.9, i + 8), 0.11, -20)) for i in range(2)])
metti('hop', -19, *[mix((w('foley-wood-slide', 2.2, hp=300), 0, -15), (legno(1.25 + 0.1 * i), 0.09, -1), (w('impact-light-firm', 1.3 + 0.1 * i), 0.09, -4)) for i in range(3)])
metti('eat', -17, *[mix((legno(1.05), 0, -1), (w('impact-light-hard', 0.95 + 0.08 * i), 0, -3), (w('appear-poof', 1.35), 0.03, -9), (legno(1.6), 0.12, -13), (legno(1.8), 0.19, -18)) for i in range(2)])
# gettone di Forza 4: scende tra le guide e batte sul fondo
metti('drop', -18, *[mix((w('foley-plastic-slide', 1.9), 0, -11), (w('foley-plastic-touch', 1.7), 0.05, -14), (w('foley-plastic-touch', 1.5), 0.1, -12), (w('foley-plastic-touch', 0.95 + 0.07 * i), 0.16, -1),
                         (w('impact-light-hard', 1.1 + 0.08 * i), 0.16, -5), (w('foley-plastic-touch', 1.25), 0.25, -11), (w('foley-plastic-touch', 1.35), 0.3, -17)) for i in range(3)])
# nocche sul tavolo, per puntare o rilanciare
metti('bid', -19, *[mix((p('check', 1 + 0.06 * i), 0, -2), (legno(1.1), 0, -8), (p('check', 1.08 + 0.06 * i), 0.13, -4), (legno(1.2), 0.13, -10)) for i in range(2)])
metti('stamp', -15, mix((w('impact-heavy-hard', 1.05), 0, -1), (w('foley-paper-touch', 0.9), 0.005, -8), (legno(0.7), 0, -5)))
metti('wall', -14, mix((w('impact-heavy-hard', 0.8), 0, -1), (w('mechanical-latch-heavy', 0.75), 0.05, -6), (w('impact-medium-hard', 0.7), 0.16, -5), (norm(filtro(rumore(0.4, 4), 'bandpass', [300, 2500]) * curva(0.4, [(0, 1), (0.4, 0)]) ** 3), 0.02, -14)))
# pallina della Tombola: rotola nel sacchetto e si posa sul tavolo
metti('ball', -20, *[mix((w('foley-fabric-touch', 1.2), 0, -8), (dado(0.6, i), 0.05, -13), (dado(0.55, i + 3), 0.1, -12), (dado(0.65, i + 6), 0.15, -14), (legno(1.5 + 0.1 * i), 0.27, -2), (dado(0.5, i + 9), 0.27, -8), (legno(1.7), 0.35, -11)) for i in range(3)])

# ————— battaglia navale —————
metti('shipPlace', -19, *[mix((legno(0.85 + 0.08 * i), 0, -2), (w('mechanical-latch-light', 1.1), 0, -9), (w('props-drip', 0.8, a=0.3), 0.05, -12)) for i in range(2)])


def fischio(d=0.62):
    """il colpo parte e arriva fischiando"""
    f = curva(d, [(0, 2100), (d, 620)])
    a = curva(d, [(0, 0), (0.08, 0.35), (d * 0.8, 1), (d, 0)])
    tono = scivolo(f, a)
    aria = filtro(rumore(d, 11), 'bandpass', [600, 3200]) * a
    return mix((w('impact-heavy-firm', 1.2), 0, -3), (w('zip-out-hard', 0.9), 0, -5), (norm(tono), 0.03, -15), (norm(aria), 0.03, -9))


metti('missile', -20, fischio())


def esplosione(d, seme, lp0=5200):
    n = rumore(d, seme)
    alto = filtro(n, 'lowpass', lp0) * curva(d, [(0, 0), (0.004, 1), (0.09, .5), (0.3, .16), (d, 0)])
    basso = filtro(n, 'lowpass', 420, 3) * curva(d, [(0, 0), (0.01, 1), (0.25, .7), (d, 0)]) * 3
    colpo = scivolo(curva(d, [(0, 150), (0.12, 62), (d, 38)]), curva(d, [(0, 1), (0.35, .45), (d, 0)]))
    x = np.tanh(1.6 * (norm(alto) * .9 + norm(basso) + colpo * .8))
    return sfuma(x, 0.001, 0.1)


def detriti(d, seme, quanti):
    g = np.random.default_rng(seme)
    return mix(*[(w('impact-light-hard', 0.8 + 1.1 * g.random()), 0.05 + (d - 0.2) * g.random() ** 0.7, -14 - 12 * g.random(), 1.2 * g.random() - .6) for _ in range(quanti)])


metti('boom', -13, *[stanza(presenza(mix((esplosione(0.9, 20 + i), 0, -3), (w('impact-heavy-hard', 0.9), 0, -3), (detriti(0.9, i, 9), 0.1, 0)), .3), 0.12, 0.9) for i in range(2)])


def bolle(d, seme, n):
    g = np.random.default_rng(seme)
    suoni = ['pop-small-bubble', 'pop-medium-bubble', 'pop-large-bubble']
    return mix(*[(w(suoni[int(g.integers(3))], 0.7 + 0.7 * g.random()), (d - 0.3) * g.random(), -8 - 10 * g.random(), g.random() - .5) for _ in range(n)])


def scafo(d=1.5):
    """la lamiera che si piega"""
    f = curva(d, [(0, 118), (0.4, 96), (0.8, 104), (d, 58)])
    a = curva(d, [(0, 0), (0.15, 1), (0.5, .5), (0.8, .9), (d, 0)])
    x = sum(scivolo(f * k, a * v) for k, v in [(1, .7), (2.76, .8), (5.4, .5), (8.9, .25)])
    return norm(np.tanh(x * 1.5) * (1 + 0.4 * filtro(rumore(d, 5), 'lowpass', 40) * 8))


metti('sink', -13, stanza(presenza(mix((esplosione(1.4, 31, 3800), 0, -3), (w('cinematic-slam-big', 1.1), 0, -7), (scafo(), 0.45, -12), (detriti(1.2, 6, 10), 0.1, -2), (norm(filtro(rumore(1.6, 8), 'bandpass', [250, 1600]) * curva(1.6, [(0, 0), (.6, 1), (1.6, 0)])), 0.6, -15), (bolle(1.5, 3, 20), 1.0, -5)), .3), 0.12, 1.1))


def acqua(d, seme):
    n = rumore(d, seme)
    su = filtro(n, 'bandpass', [700, 5200]) * curva(d, [(0, 0), (0.03, 1), (0.14, .55), (0.4, .16), (d, 0)])
    giu = filtro(n[::-1], 'bandpass', [1500, 7500]) * curva(d, [(0, 0), (0.2, .1), (0.38, .4), (d, 0)])
    return norm(su + 0.8 * giu)


metti('splash', -17, *[mix((w('props-splash', 0.75 + 0.08 * i), 0, -2), (w('impact-medium-soft', 0.9), 0, -7), (acqua(0.95, 40 + i), 0.02, -7), (bolle(0.6, i, 5), 0.35, -8)) for i in range(2)])


def radar():
    t = tempo(1.5)
    x = np.sin(2 * np.pi * 1180 * t) * np.exp(-t * 3.2) + 0.35 * np.sin(2 * np.pi * 1186 * t) * np.exp(-t * 2.2)
    x *= np.minimum(1, t / 0.006)
    return stanza(sfuma(filtro(stereo(x), 'lowpass', 3000), 0, .2), 0.35, 1.6)[:int(1.9 * SR)]


metti('sonar', -20, sfuma(radar(), 0.001, 0.3))
metti('torpedo', -18, mix((w('impact-heavy-firm', 0.9), 0, -4), (w('whoosh-fast-hard', 0.55, lp=1500), 0.02, -3), (norm(filtro(rumore(0.9, 13), 'bandpass', [150, 900]) * (1 + .5 * np.sin(2 * np.pi * 27 * tempo(0.9)))[:, None] * curva(0.9, [(0, 0), (.2, 1), (.9, 0)])), 0.05, -7), (bolle(0.9, 21, 14), 0.1, -6)))

# ————— interfaccia —————
metti('tap', -30, *[mix((w('click-tap-soft', 1.1 + 0.08 * i), 0, 0), (w('click-hover-soft', 1.0), 0, -10)) for i in range(3)])
metti('click', -26, *[mix((w('click-tap-medium', 1.1 + 0.1 * i), 0, 0), (w('click-button-soft', 1.0), 0, -7)) for i in range(2)])
metti('count', -29, *[w('click-hover-medium', 0.9 + 0.12 * i, lp=5000) for i in range(3)])
metti('tick', -25, nota(115, 79, 0.1, 90, dur=0.18))
metti('tickUrgent', -20, mix((nota(115, 86, 0.1, 110, dur=0.18), 0, 0), (nota(115, 79, 0.1, 100, dur=0.18), 0.13, -3)))
metti('whoosh', -21, *[w(n, r) for n, r in [('whoosh-fast-medium', 0.85), ('whoosh-fast-medium', 0.95), ('swish-medium', 0.75)]])
metti('chat', -22, mix((w('pop-small-bubble', 0.95), 0, 0), (w('pop-small-out', 1.1), 0.075, -5)), mix((w('pop-small-bubble', 1.05), 0, 0), (w('pop-small-out', 1.2), 0.075, -5)))
metti('myTurn', -19, frase([dict(p=12, note=[(0, .3, 74, 92), (.5, .6, 81, 100)]), dict(p=11, v=80, note=[(0, .5, 74, 66), (.5, 1.2, 81, 76)])], 200, 1.0, 0.14, 0.8))
metti('miss', -20, frase([dict(p=45, note=[(0, .2, 75, 88), (.5, .5, 69, 88)]), dict(p=70, v=80, note=[(0, .3, 63, 74), (.5, .7, 57, 78)])], 190, 0.75, 0.1, 0.6))
metti('buzzer', -18, norm(mix((w('digital-denied', 0.9), 0, -3), (frase([dict(p=58, note=[(0, .28, 39, 100), (.5, .8, 39, 110)]), dict(p=57, note=[(0, .28, 46, 90), (.5, .8, 45, 100)])], 170, 0.75, 0.08, 0.5), 0, -2))))
metti('right', -18, mix((frase([dict(p=9, note=[(0, .5, 79, 84), (.25, 1, 84, 96)]), dict(p=25, b=16, note=[(0, .3, 67, 90), (.25, .3, 72, 96), (.5, .8, 76, 104)])], 150, 1.0, 0.16, 0.9), 0, 0), (w('shimmer-short-soft', 1.1), 0.12, -14)))
metti('match', -19, mix((frase([dict(p=11, note=[(0, .5, 76, 90), (.3, 1, 83, 100)]), dict(p=8, note=[(0, .5, 88, 60), (.3, 1, 95, 70)])], 170, 1.1, 0.18, 1), 0, 0), (w('shimmer-short-sparkle', 1), 0.14, -15)))
metti('unlock', -19, mix((w('mechanical-lock-light', 1.2), 0, -5), (frase([dict(p=8, note=[(0, .4, 81, 84), (.25, .4, 85, 90), (.5, 1, 88, 98)]), dict(p=11, v=80, note=[(0, 1.5, 69, 76), (.25, 1.5, 76, 76)])], 140, 1.15, 0.18, 1), 0.2, -2)))
metti('reveal', -20, mix((w('swish-soft', 0.8), 0, -8), (frase([dict(p=46, note=[(i * .11, .8, n, 74 + i * 5) for i, n in enumerate([62, 66, 69, 73, 76, 81])]), dict(p=11, v=90, note=[(.68, 1.5, 81, 88)])], 140, 1.3, 0.22, 1.2), 0.03, 0)))
# potere usato: carica veloce e accordo sospeso
metti('power', -18, mix((w('zip-in-medium', 1.0), 0, -4), (w('impact-medium-soft', 1.0), 0.22, -6), (frase([dict(p=8, note=[(0, 1, 78, 90), (0.06, 1, 83, 88), (.12, 1, 85, 92)]), dict(p=11, note=[(0, 1.4, 66, 84), (0, 1.4, 71, 84)]), dict(p=89, v=80, note=[(0, .9, 59, 80), (0, .9, 66, 80)])], 100, 1.1, 0.22, 1.1), 0.21, -1)))


def vampata():
    d = 0.95
    n = rumore(d, 17)
    soffio = filtro(n, 'bandpass', [180, 1500]) * curva(d, [(0, 0), (0.09, 1), (0.25, .5), (d, 0)])
    g = np.random.default_rng(3)
    crepita = mix(*[(w('click-hover-firm', 0.8 + g.random()), 0.12 + 0.75 * g.random(), -14 - 10 * g.random(), g.random() - .5) for _ in range(22)])
    return mix((norm(soffio), 0, -2), (w('zip-out-medium', 0.6, lp=2500), 0, -5), (crepita, 0, 4))


metti('flame', -18, vampata())
metti('heart', -16, presenza(mix((w('impact-heavy-soft', 0.85), 0, -1), (w('impact-light-soft', 0.7), 0, -7), (w('impact-heavy-soft', 0.78), 0.23, -5), (w('impact-light-soft', 0.62), 0.23, -11)), .45))
metti('packShake', -20, mix(*[(w('foley-paper-touch', 1.2 + .15 * (i % 3), hp=500), i * 0.095, -4 - 2 * (i % 2), .3 * (-1) ** i) for i in range(6)], *[(w('foley-plastic-touch', 1.6 + .1 * i), 0.05 + i * 0.11, -9) for i in range(5)]))
metti('packOpen', -16, mix((w('props-tape', 1.7, hp=400), 0, -4), (w('props-scissors', 1.1), 0.05, -7), (w('celebration-popper', 1.0), 0.24, -7), (frase([dict(p=46, note=[(i * .12, .9, n, 88) for i, n in enumerate([69, 74, 78, 81, 86])]), dict(p=9, v=90, note=[(.5, 1, 93, 84)])], 130, 1.4, 0.22, 1.2), 0.25, -2)))
metti('splat', -16, mix((w('impact-medium-soft', 1.1), 0, -3), (w('pop-large-bubble', 0.7), 0, -4), (norm(filtro(rumore(.3, 19), 'bandpass', [350, 2600]) * curva(.3, [(0, 1), (.05, .5), (.3, 0)])), 0, -7), (w('props-drip', 0.7, a=0.35), 0.16, -9)))
metti('slap', -15, mix((w('click-clap-firm', 0.8), 0, -1), (w('impact-medium-hard', 1.1), 0, -5), (w('foley-plastic-touch', 0.8), 0.02, -6), (w('foley-plastic-touch', 1.0), 0.2, -14)))
metti('rose', -21, frase([dict(p=46, note=[(i * .16, 1, n, 78) for i, n in enumerate([74, 78, 81, 86])]), dict(p=73, v=70, note=[(.6, .8, 86, 70)])], 140, 1.3, 0.24, 1.3))
metti('dubito', -13, mix((w('impact-heavy-hard', 0.85), 0, -2), (legno(0.6), 0, -6), (p('check', 0.75), 0, -5), (frase([dict(p=55, note=[(0, .5, 50, 100)]), dict(p=47, note=[(0, 1, 38, 120)]), dict(p=44, v=95, note=[(.1, 1.1, 62, 90), (.1, 1.1, 65, 90), (.1, 1.1, 68, 94)])], 110, 1.35, 0.2, 1.3), 0.01, -2)))
metti('handLose', -19, frase([dict(p=59, note=[(0, .4, 70, 86), (.5, .9, 66, 90)], pieghe=[(0, 0), (.7, -.2), (1, -.6), (1.3, -1)]), dict(p=32, note=[(0, .4, 46, 90), (.5, .8, 42, 94)])], 150, 1.0, 0.12, .8))
metti('bust', -17, mix((frase([dict(p=57, note=[(0, 1.6, 58, 104)], pieghe=[(i * .1, -7 * (i / 15) ** 1.4) for i in range(16)])], 130, 0.95, 0.1, .7), 0, -1), (w('impact-heavy-firm', 1), 0.72, -3), (p('bet', 0.9, da=0.33), 0.76, -9)))

# ————— momenti di festa: piccoli brani suonati —————
rull = lambda b0, b1, n, f0, f1, passo=.125: [(b0 + i * passo, passo, n, f0 + (f1 - f0) * i * passo / max(.01, b1 - b0)) for i in range(int((b1 - b0) / passo))]
trem = lambda b, d, n, f, passo=.125: [(b + i * passo, passo * .9, n, f - 10 * (i % 2)) for i in range(int(d / passo))]


# Scopa: due colpi di saggina e lo strappo di mandolino con la fisarmonica
def saggina(d, seme):
    return norm(filtro(rumore(d, seme), 'bandpass', [1100, 6500]) * curva(d, [(0, 0), (d * .35, 1), (d * .6, .7), (d, 0)]) * (1 + .5 * filtro(rumore(d, seme + 1), 'lowpass', 90) * 5))


metti('scopa', -14, mix((saggina(.22, 50), 0, -9, -.4), (saggina(.3, 53), 0.17, -6, .4), (frase([
    dict(p=25, b=16, note=[(i * .125, .2, n, 92 + 5 * i) for i, n in enumerate([62, 66, 69, 74, 78])] + trem(.625, 1.4, 81, 112) + trem(.625, 1.4, 78, 92)),
    dict(p=21, b=8, v=88, note=[(.625, 1.4, n, 88) for n in (62, 66, 69, 74)]), dict(p=24, note=[(.625, 1.2, n, 96) for n in (50, 57, 62, 66)]), dict(p=32, note=[(.625, 1, 38, 108)]),
    dict(p=0, batteria=True, note=[(.625, .5, 54, 110), (.875, .2, 54, 60), (1.125, .2, 54, 80), (.625, 1, 57, 58)])], 132, 1.75, .16, 1.2), 0.22, 0)), g=FESTA)
metti('sette', -15, mix((frase([dict(p=61, v=96, note=[(0, .22, 67, 96), (.33, .22, 71, 100)] + [(.66, 1.3, n, 104) for n in (62, 67, 71, 76)]), dict(p=11, note=[(.66 + i * .11, 1, n, 92) for i, n in enumerate([79, 83, 86, 88, 91])]),
    dict(p=32, note=[(.66, 1.2, 43, 108)]), dict(p=32, batteria=True, note=[(.33, .3, 38, 80), (.66, 1, 49, 84), (.66, .3, 36, 104)])], 140, 1.7, .16, 1.1), 0, 0), (p('bet', 1, da=.02), 0.34, -10)), g=FESTA)
metti('king', -15, frase([dict(p=56, note=[(0, .2, 67, 96), (.25, .2, 67, 90), (.5, 1.4, 72, 108)]), dict(p=60, v=100, note=[(0, .2, 60, 90), (.25, .2, 60, 90), (.5, 1.4, 64, 98), (.5, 1.4, 55, 98)]),
    dict(p=47, note=[(.5, 1, 48, 112)]), dict(p=9, v=80, note=[(.5, 1, 84, 80), (.75, 1, 88, 80), (1, 1, 91, 84)])], 128, 1.75, .2, 1.3), g=FESTA)
# momento clou: tutto si ferma, un colpo grosso e il battito
metti('clutch', -14, presenza(mix((w('reverse-whoosh-short-strong', 1), 0, -8), (w('cinematic-drum-big', 1.05, a=1.4, fade=.5), 0.3, -2), (w('impact-heavy-soft', 0.85), 0.3, -4), (w('impact-heavy-soft', 0.8), 0.92, -7),
    (frase([dict(p=48, note=[(0, 2, 50, 100), (0, 2, 57, 96), (0, 2, 62, 90)], pieghe=[(0, 0)]), dict(p=44, v=70, note=[(0, 2, 74, 76)])], 100, 1.35, .22, 1.3), 0.3, -8)), .3), g=FESTA)
metti('medal', -16, mix((frase([dict(p=9, note=[(0, .4, 79, 92), (.25, .4, 83, 92), (.5, .4, 86, 96), (.75, 1.6, 91, 104)]), dict(p=61, v=84, note=[(.75, 1.5, n, 88) for n in (55, 62, 67, 71)]), dict(p=46, note=[(.75 + i * .06, 1.2, n, 86) for i, n in enumerate([67, 71, 74, 79, 83, 86])]),
    dict(p=47, note=[(.75, 1, 43, 88)])], 132, 2.0, .22, 1.4), 0, 0), (w('shimmer-medium-sparkle', 1), 0.36, -13)), g=FESTA)

# Vittoria: tarantella di quattro battute, mandolino e fisarmonica in testa, ottoni in coda
sol = [(0, 74), (1 / 3, 78), (2 / 3, 81), (1, 86), (4 / 3, 81), (5 / 3, 78), (2, 79), (7 / 3, 83), (8 / 3, 86), (3, 85), (10 / 3, 83), (11 / 3, 81)]
metti('win', -13, frase([
    dict(p=25, b=16, pan=50, note=[(b, .3, n, 104 if b % 1 == 0 else 88) for b, n in sol] + trem(4, 2.6, 86, 112, 1 / 6) + trem(4, 2.6, 81, 92, 1 / 6)),
    dict(p=21, b=8, v=92, pan=78, note=[(b, .28, n - 12, 92) for b, n in sol] + [(4, 2.5, n, 96) for n in (69, 74, 78)]),
    dict(p=24, v=100, note=[(b + o, .25, n, 78) for b, c in [(0, (57, 62, 66)), (1, (57, 62, 66)), (2, (59, 62, 67)), (3, (57, 61, 67))] for o in (1 / 3, 2 / 3) for n in c]),
    dict(p=32, note=[(0, .6, 38, 104), (1, .6, 45, 98), (2, .6, 43, 104), (3, .6, 45, 104), (4, 2, 38, 114)]),
    dict(p=61, v=100, note=[(3, .28, 69, 96), (3 + 1 / 3, .28, 71, 98), (3 + 2 / 3, .28, 73, 102)] + [(4, 2.4, n, 108) for n in (62, 66, 69, 74)]),
    dict(p=47, note=rull(3, 4, 45, 60, 110, 1 / 6) + [(4, 2, 38, 122)]),
    dict(p=0, batteria=True, note=[(b / 3, .2, 54, 96 if b % 3 == 0 else 58) for b in range(12)] + [(b, .3, 36, 96) for b in range(5)] + [(4, 2, 49, 104), (4, .3, 54, 110)])], 152, 3.2, .17, 1.5), g=FESTA)
# Sconfitta: il trombone con la sordina, "ua ua ua uaaa", e il tonfo della tuba
metti('lose', -16, frase([
    dict(p=59, note=[(0, .8, 62, 100), (1, .8, 61, 98), (2, .8, 60, 98), (3, 2.4, 59, 106)],
         pieghe=[(b + i * .1, (-.7 * np.sin(np.pi * i / 8)) * (i < 8)) for b in (0, 1, 2) for i in range(9)] + [(3 + i * .08, .55 * np.sin(i * 1.15) - i * .035) for i in range(28)]),
    dict(p=57, v=78, note=[(0, .8, 50, 88), (1, .8, 49, 88), (2, .8, 48, 88), (3, 2.2, 47, 92)]),
    dict(p=58, note=[(5.6, .4, 35, 116)]), dict(p=40, batteria=True, note=[(5.6, .3, 36, 100), (5.6, .5, 49, 40)])], 138, 3.0, .12, 1), g=FESTA)
# Platino: fanfara vera, col rullo di timpani
ac = lambda b, d, ns, f: [(b, d, n, f) for n in ns]
metti('platinum', -12, mix((frase([
    dict(p=56, pan=54, note=[(0, .3, 67, 100), (.333, .3, 67, 96), (.667, .3, 67, 100), (1, .9, 72, 110), (2, .3, 71, 104), (2.333, .3, 72, 104), (2.667, .3, 74, 108), (3, 1, 76, 114), (4, .5, 77, 110), (4.5, .5, 74, 108), (5, 3.4, 79, 120)]),
    dict(p=61, v=104, pan=74, note=ac(0, .3, (55, 60, 64), 92) + ac(.333, .3, (55, 60, 64), 88) + ac(.667, .3, (55, 60, 64), 92) + ac(1, .9, (60, 64, 67), 102) + ac(2, .9, (55, 62, 67), 100) + ac(3, .95, (57, 60, 64, 69), 104) + ac(4, .95, (57, 62, 65, 69), 106) + ac(5, 3.4, (60, 64, 67, 72), 116)),
    dict(p=60, v=100, note=ac(1, .9, (48, 55), 96) + ac(2, .9, (47, 55), 96) + ac(3, .9, (45, 57), 96) + ac(4, .5, (50, 57), 98) + ac(4.5, .5, (43, 55), 100) + ac(5, 3.4, (48, 55), 110)),
    dict(p=58, note=[(1, .8, 36, 104), (2, .8, 35, 100), (3, .8, 33, 100), (4, .5, 38, 104), (4.5, .5, 31, 106), (5, 3.2, 36, 116)]),
    dict(p=48, v=90, note=ac(5, 3.4, (60, 67, 72, 76, 84), 96)), dict(p=52, v=84, note=ac(5, 3.4, (60, 67, 72, 76), 96)),
    dict(p=9, v=84, note=[(5 + i * .125, .8, n, 88) for i, n in enumerate([84, 88, 91, 96, 91, 96, 100, 103])]),
    dict(p=47, note=[(1, .8, 48, 112), (3, .8, 45, 104)] + rull(4, 5, 43, 60, 118) + [(5, 2, 48, 126)] + rull(6.5, 7.75, 48, 50, 100)),
    dict(p=48, batteria=True, note=[(1, 1, 49, 70), (5, 3, 57, 110), (5, 3, 49, 104)] + [(b, .2, 38, v) for b, v in [(0, 88), (.333, 72), (.667, 80), (4, 80), (4.25, 84), (4.5, 92), (4.75, 100)]])], 118, 5.2, .2, 1.9), 0, 0),
    (w('shimmer-long-sparkle', 1), 2.55, -14)), g=FESTA)

# nota della conta dei punti e colpo della carta pesante: il gioco le accorda e le regola da solo
metti('note', -19, mix((nota(12, 72, 0.3, 100, dur=.55), 0, 0), (nota(9, 84, 0.3, 70, dur=.55), 0, -11)))
metti('thump', -12, mix((w('impact-heavy-hard', 0.9), 0, -2), (w('impact-medium-hard', 0.9), 0, -5), (w('foley-card-touch', 0.75), 0, -4), (legno(0.7), 0, -6)))


def scrivi(cartella=None):
    dove = os.path.join(QUI, '../../src/assets/audio')
    mappa = {}
    for g in (FX, FESTA):
        # in testa un colpetto secco: ogni telefono aggiunge un ritardo suo aprendo un mp3, e il gioco lo misura da qui
        nastro = [np.zeros((int(.1 * SR), 2)), np.full((44, 2), .8), np.zeros((int(.2 * SR) - 44, 2))]
        pos = sum(map(len, nastro))
        zero = int(.1 * SR)
        for nome, (gg, forte, var) in S.items():
            if gg != g:
                continue
            mappa[nome] = [FX_N[g], []]
            for i, x in enumerate(var):
                x = np.asarray(x)
                # via il silenzio in coda
                vivo = np.nonzero(np.abs(x).max(1) > np.abs(x).max() * .0025)[0]
                x = sfuma(livella(x[:vivo[-1] + 1], forte), .0008, .02)
                nastro.append(x)
                mappa[nome][1].append([round((pos - zero) / SR, 4), round(len(x) / SR, 4)])
                if cartella:
                    os.makedirs(cartella, exist_ok=True)
                    sf.write(f'{cartella}/{nome}-{i + 1}.wav', x, SR)
                buco = np.zeros((int(.06 * SR), 2))
                nastro.append(buco)
                pos += len(x) + len(buco)
        tutto = np.vstack(nastro)
        mp3(tutto, f'{dove}/{g}.mp3', 80 if g == FX else 128, mono=g == FX)
        print(g, f'{len(tutto) / SR:.1f}s', os.path.getsize(f'{dove}/{g}.mp3') // 1024, 'KB')
    with open(f'{dove}/suoni.json', 'w') as f:
        f.write('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in mappa.items()) + '\n}\n')
    print(len(mappa), 'suoni')


FX_N = {FX: 0, FESTA: 1}
if __name__ == '__main__':
    scrivi(sys.argv[1] if len(sys.argv) > 1 else None)
    di_troppo = [f for f in glob.glob(FONTI + '/wyzowl/*.flac') if os.path.basename(f)[:-5] not in usati]
    if di_troppo:
        print('registrazioni non usate:', di_troppo)

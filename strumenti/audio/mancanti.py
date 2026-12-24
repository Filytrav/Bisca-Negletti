"""Pareggio, palline dell'albero e chi lascia la stanza: versioni tra cui scegliere. Uso: python3 strumenti/audio/mancanti.py cartella"""
from frasi import *
from natale import sonagli

presto = lambda b, n, d=.3, f=92: (b, d, n, f)


# ————— pareggio: due voci che si rispondono e nessuna vince —————
def western():
    """stesso mondo di vittoria e sconfitta: due fischi che si guardano, accordo sospeso"""
    return frase([
        dict(p=25, pan=44, note=[(b + .02 * i, .4, n, 90) for b in (0, 1) for i, n in enumerate((50, 57, 62, 67))] + [(2 + .04 * i, 2.6, n, 92) for i, n in enumerate((50, 57, 62, 67, 69))]),
        dict(p=78, v=96, pan=30, note=nt((0, .4, 74, 92), (.5, .4, 81, 94))), dict(p=78, b=0, v=84, pan=98, note=nt((1, .4, 74, 88), (1.5, .4, 81, 90))),
        dict(p=43, note=nt((0, .8, 38, 96), (1, .8, 38, 92), (2, 2.4, 38, 104))), dict(p=14, v=80, note=nt((2, 2.6, 69, 92)))], 100, 2.9, .28, 1.8)


def stretta():
    """due note da sinistra, due da destra, poi insieme: stretta di mano"""
    x = frase([
        dict(p=11, pan=20, note=[presto(0, 72), presto(.5, 76)] + ac(2, 1.8, (72, 76), 90)), dict(p=26, pan=108, note=[presto(1, 67), presto(1.5, 72)] + ac(2, 1.8, (67, 74), 88)),
        dict(p=32, note=nt((0, .8, 48, 104), (1, .8, 43, 104), (2, 1.8, 41, 110))), dict(p=40, batteria=True, note=nt((.5, .2, 39, 88), (1.5, .2, 39, 88)))], 126, 2.3, .18, 1.2)
    colpo = 2 * 60 / 126
    return mix((x, 0, 0), (w('foley-wood-touch', .8), colpo, -9))


def dubbio():
    """il contrabbasso sale, sale, e resta con la domanda in sospeso"""
    return frase([
        dict(p=32, note=nt((0, .45, 45, 104), (.5, .45, 47, 100), (1, .45, 48, 104), (1.5, .45, 50, 102), (2, 1.6, 52, 110))), dict(p=71, v=96, note=nt((2, .3, 71, 84), (2.33, .2, 70, 80), (2.6, 1.1, 76, 92)), pieghe=[(0, 0), (2.6, -.6), (2.7, -.3), (2.8, 0)]),
        dict(p=11, v=88, note=ac(2, 1.8, (62, 67, 71), 76)), dict(p=40, batteria=True, note=nt((.5, .2, 39, 84), (1.5, .2, 39, 84)))], 120, 2.3, .16, 1.2)


def duello():
    """due colpi di tamburo pari, corni in quinta vuota: né maggiore né minore"""
    return frase([
        dict(p=116, v=118, pan=30, note=nt((0, .4, 45, 116), (.25, .3, 45, 92))), dict(p=116, v=118, pan=98, note=nt((1, .4, 45, 116), (1.25, .3, 45, 92), (2, .6, 40, 122))),
        dict(p=60, v=108, note=ac(0, .7, (57, 62), 92) + ac(1, .7, (57, 62), 92) + ac(2, 2, (50, 57, 62, 69), 104)), dict(p=48, v=86, note=ac(2, 2.1, (62, 69, 74), 84)), dict(p=47, note=nt((2, 1.5, 38, 112)))], 104, 2.7, .26, 1.8)


def moneta():
    """la moneta gira sul tavolo e resta in piedi"""
    g, t, x = 1.0, 0.0, []
    passo = .15
    while t < 1.35:
        x.append((modi([2350, 3710, 5480], [.09, .06, .04], [1, .7, .4], .35), t, -5 - 5 * t, .5 * np.sin(t * 9)))
        t += passo
        passo = max(.035, passo * .87)
    return mix(*x, (frase([dict(p=9, note=ac(0, 1, (76, 81, 86), 88)), dict(p=8, v=84, note=ac(0, 1, (64, 69, 74), 84))], 60, 1.2, .2, 1.2), 1.45, -2), (w('foley-wood-touch', 1), 1.43, -8), dur=2.6)


# ————— palline: ogni tocco suona, qui se ne sentono sei di fila —————
JINGLE = (76, 76, 76, 76, 76, 76, 76, 79, 72, 74, 76)
SCALA = (72, 76, 79, 81, 84, 88)


def vetro(n):
    f = 440 * 2 ** ((n + 12 - 69) / 12)
    return mix((modi([f, f * 2.32, f * 4.25], [.32, .12, .05], [1, .35, .2], .9), 0, 0), (modi([5200, 7900], [.012, .008], [1, .7], .1), 0, -12))


def carillon(n):
    return frase([dict(p=10, note=[(0, .7, n + 12, 96)])], 60, 1.0, .2, 1)


def campanella(n):
    return mix((sonagli(.5, [(0, 0), (.09, -5)]), 0, -5), (frase([dict(p=14, note=[(0, .5, n, 84)]), dict(p=9, note=[(0, .5, n + 12, 80)])], 60, .9, .2, 1), 0, -1))


def lucina(n):
    return frase([dict(p=80, v=70, note=[(0, .07, n, 84), (.07, .07, n + 7, 84), (.14, .16, n + 12, 90)]), dict(p=98, v=90, note=[(.14, .5, n + 12, 84)])], 60, .8, .2, 1)


def pizzico(n):
    return frase([dict(p=45, note=[(0, .3, n, 104)]), dict(p=11, v=80, note=[(0, .4, n + 12, 76)])], 60, .8, .18, 1)


def tocchi(f, note, passo=.42):
    return lambda: mix(*[(f(n), i * passo, 0) for i, n in enumerate(note)])


# ————— chi lascia la stanza: corto, sotto voce —————
def porta():
    """cigolio di legno e la porta del saloon che sbatte piano"""
    cig = filtro(np.tanh(3 * scivolo(curva(.42, [(0, 210), (.2, 330), (.42, 250)]), curva(.42, [(0, 0), (.06, .7), (.3, .5), (.42, 0)])) * (1 + .7 * filtro(rumore(.42, 3), 'lowpass', 60) * 10)), 'bandpass', [500, 2600])
    return stanza(mix((norm(cig), 0, -13), (w('foley-wood-touch', .7), .42, 0), (w('impact-light-soft', .8), .42, -4), (w('foley-wood-touch', .78), .62, -9), (w('foley-wood-touch', .84), .77, -15)), .16, .8)


def due_note():
    """due note che scendono"""
    return frase([dict(p=11, note=nt((0, .25, 76, 92), (.22, .6, 69, 84))), dict(p=32, v=90, note=nt((.22, .5, 45, 92)))], 60, 1.0, .16, 1)


def carte_giu():
    """posa le carte, sposta la sedia e va"""
    return mix((w('foley-paper-slide', .9), 0, -1), (w('foley-card-slide', .9, hp=300), .16, -8), (w('swipe-fast-soft', .75), .42, -9))


def passi():
    """tre passi di stivale che si allontanano"""
    return stanza(mix(*[(mix((w('impact-light-soft', .9 + .05 * (i % 2)), 0, 0), (w('foley-wood-touch', .62 + .05 * (i % 2)), .015, -3)), .3 * i, -5 * i, .25 * i) for i in range(4)]), .2, .9)


def fischio():
    """un fischietto che scende: ciao"""
    return frase([dict(p=78, v=96, note=nt((0, .55, 81, 88)), pieghe=[(0, 0), (.1, .3)] + [(.15 + i * .03, .3 - .22 * i) for i in range(12)])], 60, 1.0, .24, 1.2)


PARI = {'pari-' + k: (t, f) for k, f, t in [('a', western, 'Western: due fischi che si rispondono, nessuno vince'), ('b', stretta, 'Stretta di mano: uno a sinistra, uno a destra, poi insieme'), ('c', dubbio, 'Punto di domanda: contrabbasso che sale e clarinetto perplesso'),
    ('d', duello, 'Duello epico: due colpi di tamburo pari e corni'), ('e', moneta, 'Moneta: gira sul tavolo e resta in piedi')]}
PALLA = {'palla-' + k: (t, f) for k, f, t in [('a', tocchi(vetro, SCALA), 'Vetro: ogni pallina ha la sua nota'), ('b', tocchi(carillon, JINGLE, .3), 'Carillon: tocco dopo tocco suoni Jingle Bells'), ('c', tocchi(campanella, SCALA), 'Sonaglio: campanella e sonagli da slitta'),
    ('d', tocchi(lucina, SCALA), 'Lucina: un piccolo bagliore elettronico, da insegna al neon'), ('e', tocchi(pizzico, SCALA), 'Pizzico: violino pizzicato e vibrafono, come l’ingresso')]}
VIA = {'via-' + k: (t, f) for k, f, t in [('a', porta, 'Porta del saloon: cigola e sbatte piano'), ('b', due_note, 'Due note che scendono, discreto'), ('c', carte_giu, 'Posa le carte e se ne va'), ('d', passi, 'Passi sul legno che si allontanano'), ('e', fischio, 'Fischio che scende, come un saluto')]}

if __name__ == '__main__':
    scrivi_versioni(PARI, -16, 'pari')
    scrivi_versioni(PALLA, -20, 'palla')
    scrivi_versioni(VIA, -19, 'via')

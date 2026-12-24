"""
Le musiche del gioco, scritte nota per nota e suonate con strumenti veri. Uso: python3 strumenti/audio/musica.py [nomi]
Nel gioco è rimasta solo "bugie": le altre sono le prime proposte, sostituite da quelle di versioni.py.
Ogni brano gira all'infinito senza stacco: si suona tre volte di fila e si tiene quella di mezzo, con un pezzetto
in più prima e dopo, così il punto di giunzione è uguale su tutti i telefoni.
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor

import pyloudnorm

from base import *

MARGINE = 0.25
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
TIPI = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), '9': (0, 4, 10, 14), 'm9': (0, 3, 10, 14),
        '7b9': (0, 4, 10, 13), 'maj9': (0, 4, 11, 14), 'sus': (0, 5, 7, 10), '13': (0, 4, 10, 21), 'm7b5': (0, 3, 6, 10)}


def accordo(s):
    """'F#m7' -> (6, (0,3,7,10))"""
    n = NOTE[s[0]]
    i = 1
    if len(s) > 1 and s[1] in '#b':
        n += 1 if s[1] == '#' else -1
        i = 2
    return n % 12, TIPI[s[i:]]


def stretto(s, centro, fondamentale=True):
    """note dell'accordo raccolte intorno a un centro, per passare da uno all'altro senza salti"""
    r, t = accordo(s)
    t = t if fondamentale or len(t) < 4 else t[1:]
    return sorted(min((r + k + 12 * o for o in range(1, 9)), key=lambda x: abs(x - centro)) for k in t)


def basso(s, sotto=28):
    n = accordo(s)[0]
    while n < sotto:
        n += 12
    return n


def canto(battute, per=4, da=0, forte=90, su=0):
    """melodia scritta a battute: [[(battito, durata, nota), ...], ...]"""
    return [(da + i * per + b, d, n + su, forte + (6 if b == 0 else 0)) for i, bt in enumerate(battute) for b, d, n in bt]


def swing(note, quanto=.16):
    """le crome in levare arrivano un po' dopo"""
    return [(b + quanto if abs(b % 1 - .5) < .01 else b, d, n, f) for b, d, n, f in note]


def umano(note, seme, t=.012, f=6):
    g = np.random.default_rng(seme)
    return [(max(0, b + t * g.standard_normal()), d, n, v + f * g.standard_normal()) for b, d, n, v in note]


def tremolo(note, passo):
    """mandolino: le note lunghe si ribattono"""
    out = []
    for b, d, n, f in note:
        if d < 1:
            out.append((b, d, n, f))
            continue
        k = round(d / passo)
        out += [(b + i * passo, passo * .95, n, f - (0 if i == 0 else 16 + 5 * (i % 2)) + 8 * np.sin(np.pi * i / k)) for i in range(k)]
    return out


def menu():
    """Home: bossa nova da locale notturno. Chitarra di nylon, contrabbasso, vibrafono e flauto"""
    A = ['Fmaj9', 'Fmaj9', 'Gm7', 'C9', 'Am7', 'D7b9', 'Gm7', 'C13']
    B = ['Bbmaj9', 'Bbm6', 'Am7', 'D7b9', 'G9', 'G9', 'Gm7', 'C9']
    giro = A + A + B + A
    ch, bs, rh = [], [], []
    for i, c in enumerate(giro):
        v = stretto(c, 57, False)
        for j, b in enumerate([(0, 1.5, 2.5), (.5, 1.5, 3)][i % 2]):
            ch += [(i * 4 + b + .015 * k, .9, n, 66 + 8 * (j == 0) - 3 * k) for k, n in enumerate(v)]
        r = basso(c)
        q = r + 7 if r + 7 < 43 else r - 5
        bs += [(i * 4, 1.4, r, 92), (i * 4 + 1.5, .45, q, 74), (i * 4 + 2, 1.4, q, 86), (i * 4 + 3.5, .45, r, 72)]
        rh += [(i * 4, 3.8, n, 46) for n in stretto(c, 64, False)]
    mA = [[(0, 1.5, 69), (1.5, .5, 72), (2, 2, 76)], [(.5, .5, 74), (1, 1, 72), (2, 1.5, 69)], [(0, 1.5, 70), (1.5, .5, 74), (2, 2, 77)], [(.5, .5, 76), (1, 1, 74), (2, 1.5, 70)],
          [(0, 1.5, 72), (1.5, .5, 76), (2, 2, 79)], [(.5, .5, 78), (1, 1, 75), (2, 1.5, 72)], [(0, 1, 70), (1, .5, 69), (1.5, .5, 70), (2, 2, 74)], [(0, 3, 76)]]
    mA2 = mA[:6] + [[(0, .5, 77), (.5, .5, 74), (1, .5, 70), (1.5, 1, 74), (3, .5, 69), (3.5, .5, 70)], [(0, 3, 69)]]
    mB = [[(0, 3, 74), (3, 1, 77)], [(0, 2, 79), (2, 1, 77), (3, 1, 73)], [(0, 3, 76), (3, 1, 72)], [(0, 1.5, 78), (1.5, 2.3, 81)], [(0, 3, 79), (3, 1, 77)], [(0, 1.5, 76), (1.5, 2.3, 71)],
          [(0, 1, 70), (1, 1, 74), (2, 1, 77), (3, 1, 81)], [(0, 3.5, 79)]]
    vib = canto(mA, da=0, forte=74) + canto(mA2, da=32, forte=78) + canto(mA2, da=96, forte=76)
    dr = []
    for i in range(32):
        dr += [(i * 4 + k / 2, .2, 70, 44 if k % 2 else 30) for k in range(8)]  # maracas
        dr += [(i * 4 + b, .2, 37, 46) for b in ((0, 1.5, 3) if i % 2 == 0 else (1, 2.5))]  # bordo del rullante
        dr += [(i * 4, .2, 36, 50), (i * 4 + 2, .2, 36, 42), (i * 4 + 1.5, .1, 36, 28), (i * 4 + 3.5, .1, 36, 28)]
    parti = [dict(p=24, v=96, pan=44, note=umano(ch, 1)), dict(p=32, v=104, note=umano(bs, 2, .008)), dict(p=4, v=56, pan=84, note=rh), dict(p=11, v=92, pan=72, note=umano(vib, 3)),
             dict(p=73, v=74, pan=54, note=umano(canto(mB, da=64, forte=76), 4)), dict(p=40, batteria=True, v=84, note=umano(dr, 5, .006, 4))]
    return parti, 100, 128, .2


def bisca():
    """Giochi di carte: valzer da osteria in Re minore. Mandolino, fisarmonica, chitarra e contrabbasso"""
    A = 'Dm Dm Gm Gm A7 A7 Dm Dm D7 D7 Gm Gm Dm A7 Dm A7'.split()
    B = 'F F C7 C7 C7 C7 F F F F7 Bb Bb F C7 F A7'.split()
    giro = A + A + B + A
    gt, bs, tb = [], [], []
    for i, c in enumerate(giro):
        v = stretto(c, 59, True)[-3:]
        gt += [(i * 3 + b + .012 * k, .4, n, 70 - 6 * (b - 1)) for b in (1, 2) for k, n in enumerate(v)]
        r = basso(c, 33)
        bs.append((i * 3, 1.3, r if i % 2 == 0 or giro[i - 1] != c else (r + 7 if r + 7 < 46 else r - 5), 94))
        if i % 16 == 15:  # passaggio che riporta all'inizio
            bs += [(i * 3 + 1, .8, r + 2, 80), (i * 3 + 2, .8, r + 4, 84)]
        tb += [(i * 3 + 1, .2, 54, 34), (i * 3 + 2, .2, 54, 42)] + ([(i * 3, .3, 36, 44)] if i >= 16 else [])
    mA = [[(0, 2, 77), (2, 1, 76)], [(0, 2, 74), (2, 1, 69)], [(0, 1, 70), (1, 1, 74), (2, 1, 79)], [(0, 2, 77), (2, 1, 74)], [(0, 2, 76), (2, 1, 74)], [(0, 1, 73), (1, 1, 76), (2, 1, 79)], [(0, 2, 77), (2, 1, 76)], [(0, 3, 74)],
          [(0, 1, 78), (1, 1, 81), (2, 1, 84)], [(0, 1, 82), (1, 1, 81), (2, 1, 78)], [(0, 2, 79), (2, 1, 82)], [(0, 3, 74)], [(0, 1, 77), (1, 1, 76), (2, 1, 74)], [(0, 1, 73), (1, 1, 76), (2, 1, 69)], [(0, 3, 74)], [(0, 1, 69), (1, 1, 73), (2, 1, 76)]]
    mB = [[(0, 1, 72), (1, 1, 77), (2, 1, 81)], [(0, 2, 84), (2, 1, 81)], [(0, 1, 82), (1, 1, 79), (2, 1, 76)], [(0, 3, 72)], [(0, 1, 70), (1, 1, 76), (2, 1, 79)], [(0, 2, 82), (2, 1, 79)], [(0, 1, 81), (1, 1, 77), (2, 1, 72)], [(0, 3, 69)],
          [(0, 1, 72), (1, 1, 77), (2, 1, 81)], [(0, 2, 84), (2, 1, 87)], [(0, 2, 86), (2, 1, 82)], [(0, 3, 77)], [(0, 1, 81), (1, 1, 79), (2, 1, 77)], [(0, 1, 79), (1, 1, 76), (2, 1, 72)], [(0, 3, 77)], [(0, 1, 76), (1, 1, 73), (2, 1, 69)]]
    # seconda voce: la nota dell'accordo subito sotto la melodia
    def sotto(m, giro, da):
        out = []
        for i, bt in enumerate(m):
            r, t = accordo(giro[i])
            for b, d, n in bt:
                k = next(n - x for x in range(3, 10) if (n - x - r) % 12 in [y % 12 for y in t])
                out.append((da + i * 3 + b, d * .95, k, 66))
        return out
    man = canto(mA, 3, 0, 88) + canto(mA, 3, 48, 92) + canto(mA, 3, 144, 92)
    fis = sotto(mA, A, 48) + canto(mB, 3, 96, 80) + sotto(mA, A, 144)
    parti = [dict(p=25, b=16, v=88, pan=52, note=umano(tremolo(man, 1 / 4), 1, .006, 3)), dict(p=21, b=8, v=72, pan=80, note=umano(fis, 2)), dict(p=24, v=88, pan=40, note=umano(gt, 3)),
             dict(p=32, v=108, note=umano(bs, 4, .008)), dict(p=71, v=60, pan=70, note=umano(canto(mA, 3, 144, 66, -12), 6)), dict(p=40, batteria=True, v=80, note=umano(tb, 5, .006, 4))]
    return parti, 146, 192, .17


def casino():
    """Blackjack, Sette e mezzo, Tombola: swing da sala. Pianoforte, contrabbasso che cammina, tromba con sordina, sax"""
    a = [('G6', 'E7'), ('Am7', 'D7'), ('G6', 'E7'), ('Am7', 'D7'), ('Dm7', 'G7'), ('C6', 'Cm6'), ('G6', 'E7'), ('Am7', 'D7')]
    b = [('B7', 'B7')] * 2 + [('E7', 'E7')] * 2 + [('A7', 'A7')] * 2 + [('D7', 'D7')] * 2
    giro = [c for bt in a + a + b + a for c in bt]
    bs, pf = [], []
    for i, c in enumerate(giro):
        r, dopo = basso(c, 31), basso(giro[(i + 1) % len(giro)], 31)
        t = accordo(c)[1]
        if giro[i - 1] == c and i % 2 == 1:
            passi = [r + 7 if r + 7 < 48 else r - 5, dopo + 1 if dopo + 1 != r else dopo - 1]
        else:
            passi = [r, (r + t[1]) if giro[(i + 1) % len(giro)] == c else (dopo + 1 if i % 4 < 2 else dopo - 1)]
        bs += [(i * 2 + k, .92, n, 92 + 6 * (k == 0)) for k, n in enumerate(passi)]
        v = stretto(c, 62, False)
        for q in {0: (0,), 1: (1.5,), 2: (.5,), 3: (0, 1.5)}[i % 4]:
            pf += [(i * 2 + q, .35 if q else .6, n, 62 + 5 * (q > 0)) for n in v]
    mA = [[(.5, .5, 74), (1, .5, 76), (1.5, 1, 79), (3, .5, 76), (3.5, .5, 74)], [(1, .5, 72), (1.5, 1.5, 74)], [(.5, .5, 74), (1, .5, 76), (1.5, 1, 79), (3, .5, 83), (3.5, .5, 79)], [(1, .5, 81), (1.5, 1.5, 78)],
          [(0, 1, 77), (1, .5, 74), (1.5, 1, 77), (3, .5, 74), (3.5, .5, 77)], [(0, 1.5, 76), (2, 1.8, 75)], [(0, .5, 74), (.5, .5, 71), (1, .5, 74), (1.5, 1, 76), (3, .5, 71), (3.5, .5, 69)], [(0, .5, 72), (.5, .5, 69), (1, 2, 67)]]
    mB = [[(0, 1.5, 75), (1.5, 2.3, 78)], [(0, 1, 81), (1, .5, 78), (1.5, 2.3, 75)], [(0, 1.5, 74), (1.5, 2.3, 76)], [(0, 1, 80), (1, .5, 76), (1.5, 2.3, 74)], [(0, 1.5, 73), (1.5, 2.3, 76)], [(0, 1, 79), (1, .5, 76), (1.5, 2.3, 73)],
          [(0, .5, 72), (.5, .5, 74), (1, .5, 78), (1.5, 2.3, 81)], [(0, 1, 84), (1, .5, 81), (1.5, 1, 78), (3, .5, 74)]]
    dr = []
    for i in range(32):
        dr += [(i * 4 + q, .3, 51, f) for q, f in ((0, 50), (1, 60), (1.5, 38), (2, 50), (3, 60), (3.5, 38))] + [(i * 4 + q, .1, 44, 52) for q in (1, 3)] + [(i * 4 + q, .1, 36, 30) for q in range(4)]
        dr += [(i * 4 + 3.5, .1, 38, 40)] if i % 2 else [(i * 4 + 1.5, .1, 38, 30)]
        if i % 8 == 7:
            dr += [(i * 4 + 2 + k / 3, .1, 38, 38 + 6 * k) for k in range(6)]
        if i % 8 == 0:
            dr.append((i * 4, 2, 49, 46))
    parti = [dict(p=0, v=76, pan=42, note=umano(swing(pf), 1)), dict(p=32, v=112, note=umano(bs, 2, .008)), dict(p=59, v=78, pan=76, note=umano(swing(canto(mA, forte=80) + canto(mA, da=96, forte=84)), 3)),
             dict(p=11, v=84, pan=82, note=umano(swing(canto(mA, da=32, forte=76)), 6)), dict(p=66, v=66, pan=60, note=umano(swing(canto(mB, da=64, forte=78, su=-12)), 4)), dict(p=40, batteria=True, v=92, note=umano(swing(dr), 5, .006, 4))]
    return parti, 138, 128, .16


def mente():
    """Dama, Forza 4, Battaglia navale, Memory: musica per pensare. Marimba, archi pizzicati, piano elettrico, celesta"""
    giro = ['Cm7', 'Ab6', 'Ebmaj9', 'Bb6', 'Cm7', 'Ab6', 'Fm7', 'Gsus', 'Ab6', 'Bb6', 'Cm7', 'Ebmaj9', 'Fm7', 'Cm7', 'Ab6', 'Gsus']  # due battute l'uno
    mr, pz, ep, bs, dr = [], [], [], [], []
    for i, c in enumerate(giro):
        v = stretto(c, 63)
        v = v + [v[0] + 12, v[1] + 12]
        for k in range(16):
            if i in (8, 9) and k % 2:
                continue
            mr.append((i * 8 + k / 2, .4, v[[0, 2, 1, 3, 2, 4, 3, 1, 0, 2, 5, 3, 4, 2, 3, 1][k]], 66 + 12 * (k % 8 == 0) + 6 * (k % 3 == 0)))
        if i >= 4:
            pz += [(i * 8 + b, .3, v[j] - 12, 62) for b, j in ((1.5, 1), (3, 2), (5.5, 1), (7, 3))]
        ep += [(i * 8 + .02 * k, 7.6, n, 52) for k, n in enumerate(stretto(c, 60, False))]
        r = basso(c, 32)
        bs += [(i * 8, 2.8, r, 84), (i * 8 + 3, .8, r, 62), (i * 8 + 4, 2.8, r + 7 if r < 38 else r - 5, 76), (i * 8 + 7.5, .4, r, 58)]
        if i >= 2 and i not in (8, 9):
            dr += [(i * 8 + k / 2, .1, 70, 34 if k % 2 else 22) for k in range(16)] + [(i * 8 + b, .2, 37, 34) for b in (2, 6)] + [(i * 8 + b, .2, 36, 46) for b in (0, 3.5, 4)]
    cel = [(16, 1.5, 79), (17.5, .5, 77), (18, 3, 74), (24, 1.5, 77), (25.5, .5, 74), (26, 3, 70), (32, 1.5, 79), (33.5, .5, 82), (34, 3, 84), (40, 1, 82), (41, 1, 79), (42, 3, 75), (48, 1.5, 80), (49.5, .5, 79), (50, 3, 75), (56, 2, 74), (58, 4, 72),
           (64, 3, 72), (67, 1, 75), (68, 4, 79), (72, 3, 77), (75, 1, 74), (76, 4, 70), (80, 1.5, 75), (81.5, .5, 74), (82, 4, 72), (88, 1.5, 79), (89.5, .5, 77), (90, 4, 74), (96, 1.5, 80), (97.5, .5, 79), (98, 3, 75), (104, 1.5, 79), (105.5, .5, 75), (106, 3, 74), (112, 2, 72), (114, 2, 75), (116, 3, 79), (120, 3, 77), (123, 1, 74), (124, 3, 72)]
    parti = [dict(p=12, v=92, pan=46, note=umano(mr, 1, .005)), dict(p=45, v=72, pan=84, note=umano(pz, 2)), dict(p=4, v=70, note=ep), dict(p=35, v=88, note=umano(bs, 3, .006)), dict(p=8, v=80, pan=72, note=umano([(b, d, n, 72) for b, d, n in cel], 4)),
             dict(p=49, v=42, note=[(i * 8, 8, n, 60) for i, c in enumerate(giro) if i >= 8 for n in stretto(c, 67)]), dict(p=40, batteria=True, v=80, note=umano(dr, 5, .005, 3))]
    return parti, 92, 128, .24


def bugie():
    """Dadi bugiardi, Carte bugiarde: passo felpato da film di truffatori. Contrabbasso, clarinetto, vibrafono, spazzole"""
    giro = ['Em'] * 8 + ['Am'] * 4 + ['Em'] * 4 + ['C7', 'C7', 'B7', 'B7', 'C7', 'C7', 'B7', 'B7'] + ['Em', 'Em', 'B7', 'Em', 'Am', 'B7', 'Em', 'B7']
    bs, vb, pz, dr = [], [], [], []
    for i, c in enumerate(giro):
        r = basso(c, 28)
        if c.endswith('m'):
            riff = [(0, .8, 0), (1, .8, 3), (2, .8, 5), (3, .4, 6), (3.5, .4, 7)] if i % 2 == 0 else [(0, .8, 0), (1.5, .4, 10), (2, .8, 7), (3, .8, 3)]
        else:
            riff = [(0, .8, 0), (1, .8, 4), (2, .8, 7), (3, .8, 10)] if i % 2 == 0 else [(0, .8, 12), (1, .8, 10), (2, .8, 7), (3, .4, 4), (3.5, .4, 1)]
        bs += [(i * 4 + b, d, r + n, 96 if b == 0 else 82) for b, d, n in riff]
        v = stretto(c + '6' if c in ('Em', 'Am') else c, 64)
        if i % 2 == 0:
            vb += [(i * 4 + 1.5, 2.2, n, 58) for n in v]
        if i >= 8:
            pz += [(i * 4 + b, .2, n, 56) for b in (1, 3) for n in v[1:3]]
        dr += [(i * 4 + b, .2, 37, 50) for b in (1, 3)] + [(i * 4 + b, .2, 42, 34) for b in (0, .5, 1.5, 2, 2.5, 3.5)] + [(i * 4, .2, 36, 50), (i * 4 + 2.5, .2, 36, 36)]
        if i % 8 == 7:
            dr += [(i * 4 + 3 + k / 3, .1, 38, 44 + 8 * k) for k in range(3)]
    f1 = [[(.5, .5, 71), (1, .5, 72), (1.5, .5, 71), (2, .5, 70), (2.5, .5, 69), (3, .5, 67), (3.5, 1.8, 64)], [], [(.5, .5, 64), (1, .5, 67), (1.5, .5, 69), (2, .5, 70), (2.5, .5, 69), (3, .5, 67), (3.5, 1.8, 64)], []]
    f2 = [[(.5, .5, 71), (1, .5, 72), (1.5, .5, 71), (2, .5, 74), (2.5, .5, 71), (3, .5, 69), (3.5, 2, 67)], [], [(0, 1.5, 66), (1.5, .5, 67), (2, .5, 66), (2.5, 1.2, 63)], [(0, 3, 64)]]
    f3 = [[(.5, .5, 76), (1, .5, 77), (1.5, .5, 76), (2, .5, 75), (2.5, .5, 74), (3, .5, 72), (3.5, 1.8, 69)], [], [(.5, .5, 69), (1, .5, 72), (1.5, .5, 74), (2, .5, 75), (2.5, .5, 74), (3, .5, 72), (3.5, 1.8, 69)], []]
    f4 = [[(0, 1.5, 76), (1.5, 1, 79), (3, .5, 76), (3.5, .5, 72)], [(0, 3, 70)], [(0, 1.5, 75), (1.5, 1, 78), (3, .5, 75), (3.5, .5, 71)], [(0, 3, 69)]]
    f5 = [[(0, 1.5, 72), (1.5, 1, 74), (3, .5, 72), (3.5, .5, 69)], [(0, 1.5, 71), (1.5, 1, 69), (3, .5, 66)], [(0, 3, 64)], [(1, .5, 63), (1.5, .5, 66), (2, .5, 69), (2.5, 1, 71)]]
    cl = canto(f1, da=16, forte=78) + canto(f1, da=48, forte=80) + canto(f2, da=96, forte=80) + canto(f5, da=112, forte=80)
    tr = canto(f3, da=32, forte=72) + canto(f4, da=64, forte=76) + canto(f4, da=80, forte=80)
    parti = [dict(p=32, v=116, note=umano(swing(bs), 1, .008)), dict(p=71, v=84, pan=50, note=umano(swing(cl), 2)), dict(p=59, v=72, pan=78, note=umano(swing(tr), 3)), dict(p=11, v=70, pan=84, note=umano(vb, 4)),
             dict(p=45, v=66, pan=40, note=umano(pz, 6)), dict(p=40, batteria=True, v=92, note=umano(swing(dr), 5, .006, 4))]
    return parti, 104, 128, .2


def torneo():
    """Torneo: la musica al neon della Bisca, più carica. Sintetizzatori, batteria elettronica, archi e ottoni"""
    A = ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E']
    B = ['F', 'G', 'Am', 'Am', 'F', 'G', 'E', 'E']
    giro = A + A + B + A
    bs, pd, ar, ot, dr = [], [], [], [], []
    for i, c in enumerate(giro):
        r = basso(c, 28)
        quieto = 16 <= i < 20
        bs += [(i * 4 + k / 2, .42, r + (12 if k % 4 == 3 else 0), 100 if k % 2 == 0 else 84) for k in range(8)] if not quieto else [(i * 4, 3.8, r, 90)]
        v = stretto(c, 62)
        pd += [(i * 4, 3.95, n, 66) for n in v]
        w = stretto(c, 74)
        ar += [(i * 4 + k / 4, .22, [*w, w[0] + 12][[0, 1, 2, 3, 2, 1, 2, 1][k % 8]], 60 + 12 * (k % 4 == 0)) for k in range(16)] if i >= 8 or i < 2 else []
        if i >= 24 or i in (22, 23):
            ot += [(i * 4 + b, d, n, 92) for b, d in ((0, .4), (1.5, .4), (3, .4)) for n in v]
        if not quieto:
            dr += [(i * 4 + b, .2, 36, 108) for b in (0, 1, 2, 3)] + [(i * 4 + b, .2, 38, 98) for b in (1, 3)] + [(i * 4 + b + .5, .2, 42 if b < 3 else 46, 66) for b in range(4)] + [(i * 4 + k / 4, .1, 42, 36) for k in range(16)]
        if i % 8 == 7:
            dr += [(i * 4 + 2 + k / 4, .1, [48, 48, 47, 47, 45, 45, 43, 43][k], 80 + 4 * k) for k in range(8)]
        if i in (0, 8, 20, 24):
            dr.append((i * 4, 3, 49, 92))
    mA = [[(0, 1.5, 69), (1.5, 1, 72), (2.5, 1.5, 76)], [(0, 1.5, 77), (1.5, 1, 76), (2.5, 1.5, 72)], [(0, 1.5, 67), (1.5, 1, 72), (2.5, 1.5, 76)], [(0, 3, 74), (3, 1, 71)],
          [(0, 1.5, 72), (1.5, 1, 76), (2.5, 1.5, 81)], [(0, 1.5, 81), (1.5, 1, 79), (2.5, 1.5, 77)], [(0, 1.5, 79), (1.5, 1, 74), (2.5, 1.5, 71)], [(0, 1, 68), (1, 1, 71), (2, 2, 76)]]
    mB = [[(0, 3, 72), (3, 1, 69)], [(0, 3, 74), (3, 1, 71)], [(0, 4, 76)], [(0, 1, 76), (1, 1, 74), (2, 2, 72)], [(0, 2, 77), (2, 2, 76)], [(0, 2, 74), (2, 2, 79)], [(0, 4, 76)], [(0, 1, 71), (1, 1, 74), (2, 2, 80)]]
    parti = [dict(p=38, v=100, note=bs), dict(p=50, v=74, note=pd), dict(p=81, v=46, pan=88, note=ar), dict(p=62, v=74, pan=44, note=ot), dict(p=63, v=78, pan=60, note=canto(mA, da=32, forte=88) + canto(mA, da=96, forte=94)),
             dict(p=0, v=84, pan=54, note=umano(canto(mB, da=64, forte=78), 2)), dict(p=48, v=76, note=canto(mB, da=64, forte=70) + canto(mA, da=96, forte=76, su=-12)), dict(p=24, batteria=True, v=88, note=dr)]
    return parti, 116, 128, .16


BRANI = dict(menu=menu, bisca=bisca, casino=casino, mente=mente, bugie=bugie, torneo=torneo)


def chiudi(nome, x, giro, dove=os.path.join(QUI, '../../src/assets/audio')):
    """dalle tre ripetizioni al file che gira all'infinito"""
    x = filtro(x, 'highpass', 38)
    # equilibrio: bassi al loro posto (il contrabbasso rimbombava) e un po' d'aria in alto, che dai telefoni manca
    basse, alte = filtro(x, 'lowpass', 140, 1), filtro(x, 'highpass', 2600, 1)
    quota = lambda y: 10 * np.log10((filtro(y, 'lowpass', 120, 4) ** 2).sum() / (y ** 2).sum())
    giu = 0
    while quota(x - giu * basse) > -6 and giu < .75:
        giu += .05
    x = x - giu * basse + .5 * alte
    x = x[int((giro - MARGINE) * SR):int((2 * giro + MARGINE) * SR)]
    x = x * db(-19 - pyloudnorm.Meter(SR).integrated_loudness(x))
    x = np.where(np.abs(x) > .6, np.sign(x) * (.6 + .3 * np.tanh((np.abs(x) - .6) / .3)), x)
    # giunzione: la fine del giro sfuma dentro quello che c'era prima dell'inizio, così ricominciando l'onda continua
    m, n, k = int(MARGINE * SR), int(round(giro * SR)), int(.04 * SR)
    y = x[m:m + n].copy()
    s = np.linspace(0, np.pi / 2, k)[:, None]
    y[-k:] = y[-k:] * np.cos(s) ** 2 + x[m - k:m] * np.sin(s) ** 2
    f = os.path.join(dove, f'musica-{nome}.mp3')
    x = np.vstack([y[-m:], y, y[:m]])
    mp3(x, f, 96)
    sf.write(f'/tmp/musica-{nome}.wav', x, SR)
    print(f'{nome}: giro di {giro:.2f}s, {os.path.getsize(f) // 1024} KB, picco {np.abs(x).max():.2f}, salto alla giunzione {np.abs(y[0] - y[-1]).max():.4f} (medio nel brano {np.abs(np.diff(y, axis=0)).mean():.4f})')


def fai(nome):
    parti, bpm, battiti, bagnato = BRANI[nome]()
    assert max(b for q in parti for b, *_ in q['note']) < battiti, nome
    giro = battiti * 60 / bpm
    tre = [{**q, 'note': [(b + g * battiti, d, n, f) for g in range(3) for b, d, n, f in q['note']]} for q in parti]
    chiudi(nome, stanza(suona(tre, bpm, giro * 3), bagnato, 1.4), giro)
    return nome, round(giro, 5)


if __name__ == '__main__':
    p = os.path.join(QUI, '../../src/assets/audio/musiche.json')
    giri = json.load(open(p)) if os.path.exists(p) else {}
    with ThreadPoolExecutor(4) as ex:
        giri.update(ex.map(fai, sys.argv[1:] or ['bugie']))
    json.dump(giri, open(p, 'w'), indent=2)

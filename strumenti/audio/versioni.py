"""
Altre versioni delle musiche, tra cui scegliere. Uso: python3 strumenti/audio/versioni.py cartella [nomi]
Ogni brano è fatto di strati (basso, accordi, melodia, batteria) che entrano ed escono ogni 4 battute.
Con --gioco rifà solo quelle scelte (SCELTE) e le mette in src/assets/audio.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor

from base import *
from musica import TIPI, accordo, basso, chiudi, stretto, swing, umano

TIPI.update({'5': (0, 7, 12), 'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14), 'm11': (0, 3, 10, 17), 'sus2': (0, 2, 7), 'dim': (0, 3, 6, 9)})
MIN5, MAG5, MIN, DOR, MAG = (0, 3, 5, 7, 10), (0, 2, 4, 7, 9), (0, 2, 3, 5, 7, 8, 10), (0, 2, 3, 5, 7, 9, 10), (0, 2, 4, 5, 7, 9, 11)


class Brano:
    """giro = accordi, uno per battuta, ripetuti fino a riempire le battute"""

    def __init__(s, bpm, giro, battute=32, per=4, sw=0., stanza=.16):
        g = giro.split()
        s.bpm, s.n, s.per, s.sw, s.bagnato = bpm, battute, per, sw, stanza
        s.acc = [g[i % len(g)] for i in range(battute)]
        s.strati = []

    def quando(s, i, maschera):
        return maschera[(i // 4) % len(maschera)] != '.'

    def metti(s, p, note, v=90, pan=64, b=0, m='x', batteria=False, seme=1, um=.01, **fx):
        fx.setdefault('liv', -15)
        note = [q for q in note if s.quando(int(q[0] // s.per), m)]
        if s.sw:
            # terzinato: sposta crome o sedicesimi in levare
            note = [(b0 + s.sw * .5, d, n, f) if abs(b0 % 1 - .5) < .02 else (b0 + s.sw * .25, d, n, f) if abs(b0 % .5 - .25) < .02 else (b0, d, n, f) for b0, d, n, f in note]
        s.strati.append((dict(p=p, b=b, v=v, pan=pan, batteria=batteria, note=umano(note, seme + len(s.strati), um, 5)), fx))
        return s

    def basso(s, p, schemi, v=104, forza=96, sotto=28, **k):
        """schemi: per ogni battuta del ciclo [(battito, durata, intervallo dalla fondamentale)]"""
        k.setdefault('liv', -5)
        return s.metti(p, [(i * s.per + b, d, basso(c, sotto) + g, forza if b == 0 else forza - 12) for i, c in enumerate(s.acc) for b, d, g in schemi[i % len(schemi)]], v, um=.006, **k)

    def accordi(s, p, colpi, v=80, forza=66, centro=60, radice=False, strappo=.0, **k):
        k.setdefault('liv', -14 if colpi is LENTO else -10)
        return s.metti(p, [(i * s.per + b + strappo * j, d, n, forza - 3 * j) for i, c in enumerate(s.acc) for b, d in colpi[i % len(colpi)] for j, n in enumerate(stretto(c, centro, radice))], v, **k)

    def arpeggio(s, p, disegno, passo=.5, v=80, forza=70, centro=66, dur=.9, **k):
        """disegno: gradi dell'accordo, None = pausa"""
        out = []
        for i, c in enumerate(s.acc):
            t = stretto(c, centro)
            t = t + [x + 12 for x in t]
            for j in range(int(s.per / passo)):
                g = disegno[(i * int(s.per / passo) + j) % len(disegno)]
                if g is not None:
                    out.append((i * s.per + j * passo, passo * dur, t[g], forza + (8 if j % 4 == 0 else 0)))
        k.setdefault('liv', -10)
        return s.metti(p, out, v, **k)

    def canto(s, p, frasi, tonica, scala, v=90, forza=84, da=0, **k):
        """frasi di 4 battute scritte in gradi della scala; le note lunghe o in battere cadono sull'accordo"""
        out = []
        for q in range(s.n // 4):
            for b, d, g in frasi[q % len(frasi)]:
                n = tonica + 12 * (g // len(scala)) + scala[g % len(scala)]
                r, t = accordo(s.acc[int(q * 4 + b // s.per)])
                buone = {(r + x) % 12 for x in t}
                if (d >= .9 or b % 2 == 0) and n % 12 not in buone:
                    n = min((n + x for x in (-1, 1, -2, 2, -3, 3) if (n + x) % 12 in buone), key=lambda y: abs(y - n), default=n)
                out.append((q * 4 * s.per + b, d, n + da, forza + (6 if b % s.per == 0 else 0)))
        k.setdefault('liv', -6)
        return s.metti(p, out, v, **k)

    def batteria(s, kit, righe, v=92, **k):
        """righe: nota -> disegno di 16 passi per battuta (cifre = forza), o elenco di battute diverse"""
        out = []
        for n, dis in righe.items():
            dis = [dis] if isinstance(dis, str) else dis
            for i in range(s.n):
                r = dis[i % len(dis)]
                out += [(i * s.per + j * s.per / len(r), .15, n, int(c) * 13 + 8) for j, c in enumerate(r) if c.isdigit()]
        k.setdefault('liv', -11 if kit in (8, 40, 48) else -6)
        return s.metti(kit, out, v, batteria=True, um=.005, **k)

    def piatto(s, ogni=8, kit=0, v=60):
        return s.metti(kit, [(i * s.per, 3, 49, 90) for i in range(0, s.n, ogni)], v, batteria=True)

    def suona(s):
        giro = s.n * s.per * 60 / s.bpm
        n = int(giro * 3 * SR)
        tot, bagno = np.zeros((n, 2)), np.zeros((n, 2))
        for q, fx in s.strati:
            if not q['note']:
                continue
            L = s.n * s.per
            x = suona([{**q, 'note': [(b + g * L, d, k, f) for g in range(3) for b, d, k, f in q['note']]}], s.bpm, giro * 3)
            if 'grinta' in fx:
                m = np.abs(x).max()
                x = np.tanh(x / m * fx['grinta']) * m / np.tanh(fx['grinta']) * .8
            if 'lp' in fx:
                x = filtro(x, 'lowpass', fx['lp'])
            if 'hp' in fx:
                x = filtro(x, 'highpass', fx['hp'])
            # ogni strato alla sua forza: il volume degli strumenti campionati varia troppo da uno all'altro
            y = (pesato(x) ** 2).mean(1)
            y = y[:len(y) // 4410 * 4410].reshape(-1, 4410).mean(1)
            x = x * db(fx['liv'] - 14 - 10 * np.log10(y[y > y.max() * .02].mean() + 1e-12))
            if 'pompa' in fx:  # si abbassa a ogni colpo di cassa
                t = (np.arange(n) / SR * s.bpm / 60) % fx.get('pompa_ogni', 1) * 60 / s.bpm
                x = x * (1 - fx['pompa'] * np.exp(-t / .11))[:, None]
            if 'eco' in fx:
                k = int(fx['eco'] * 60 / s.bpm * SR)
                y = filtro(x, 'lowpass', 2800, 1)
                for g in range(1, 5):
                    z = np.zeros_like(x)
                    z[k * g:] = y[:-k * g] * .5 ** g
                    x = x + z[:, ::-1] if g % 2 else x + z
            tot += x
            bagno += x * fx.get('riv', 1)
        w = stanza(bagno, s.bagnato, 1.8)[:n] - bagno
        x = tot + w
        if getattr(s, 'fruscio', 0):
            u = int(round(giro * SR))
            g = np.random.default_rng(9)
            v = np.zeros((u, 2))
            for t in g.integers(0, u - 200, int(giro * 9)):
                v[t:t + 60] += (g.standard_normal((60, 2)) * np.exp(-np.arange(60) / 9)[:, None]) * g.random() ** 3
            v = filtro(v, 'bandpass', [900, 6000]) + filtro(g.standard_normal((u, 2)), 'bandpass', [400, 5000]) * .012
            v = np.tile(v, (4, 1))[:n]
            x = x + v * np.abs(x).max() * s.fruscio
        if getattr(s, 'nastro', 0):  # caldo da cassetta
            m = np.abs(x).max()
            x = filtro(np.tanh(x / m * 1.8) * m, 'lowpass', s.nastro, 1)
        return x, giro


LENTO = [[(0, 3.9)]]
B = {}


def brano(nome, titolo):
    def dec(f):
        B[nome] = (titolo, f)
        return f
    return dec


# ————— Home e menu —————
@brano('menu-a', 'Lo-fi: piano elettrico, batteria morbida, disco che gratta')
def _():
    s = Brano(76, 'Dm9 G13 Cmaj9 Am7 Dm9 G13 Em7 A7b9', 32, sw=.3)
    s.fruscio, s.nastro = .05, 6500
    s.accordi(4, [[(0, 1.4), (1.75, .6), (2.5, 1.3)], [(0, 1.4), (2.75, 1)]], 96, 70, 60, strappo=.02)
    s.basso(33, [[(0, 1.4, 0), (1.75, .5, 0), (2.5, 1.2, 7)], [(0, 1.4, 0), (2.5, .6, 7), (3.25, .6, 10)]], 104, lp=700, riv=0)
    s.batteria(8, {36: ['8.....5..7......', '8.....5...6...4.'], 38: '....7.......7..2', 42: '5.3.5.3.5.3.5.33'}, 86, lp=5200, riv=.4)
    s.canto(11, [[(1, .5, 4), (1.5, .5, 5), (2, 1.5, 4), (5.5, .5, 3), (6, 2, 2)], [(9.5, .5, 1), (10, .5, 2), (10.5, 1.5, 4)]], 72, MIN5, 66, 64, m='..xx..xx', eco=.75)
    return s


@brano('menu-b', 'Passo felpato: contrabbasso, schiocchi di dita e vibrafono, parente dei Bugiardi')
def _():
    s = Brano(96, 'Dm Dm Dm Dm Gm Gm Dm Dm Bb7 A7 Dm Dm Bb7 A7 Dm A7', 32, sw=.3, stanza=.2)
    s.basso(32, [[(0, .8, 0), (1, .8, 7), (2, .8, 10), (3, .4, 12), (3.5, .4, 10)], [(0, .8, 7), (1.5, .4, 3), (2, 1.2, 0)]], 116, sotto=31, riv=.3)
    s.batteria(40, {39: '....5.......5...', 42: '4..34..34..34..3', 37: '..........3.....'}, 88)
    s.accordi(11, [[(1.5, 2)], []], 70, 58, 65, m='.xxxxxxx')
    s.canto(71, [[(.5, .5, 4), (1, .5, 3), (1.5, 1, 2), (3.5, 1.5, 0)], [(8.5, .5, 2), (9, .5, 3), (9.5, 1, 4), (11, .5, 5), (11.5, 2, 4)]], 62, MIN5, 78, 74, m='..xx...x')
    s.canto(59, [[(.5, .5, 5), (1, .5, 4), (1.5, 1.2, 3), (5.5, .5, 3), (6, .5, 2), (6.5, 1.2, 0)]], 74, MIN5, 64, 70, m='....xx..')
    return s


@brano('menu-c', 'Neon di notte: sintetizzatori lenti e larghi')
def _():
    s = Brano(88, 'Am Am F F C C G G Am Am F F Dm Dm Em Em', 32, stanza=.24)
    s.accordi(89, LENTO, 84, 74, 60, True, pompa=.55)
    s.accordi(50, LENTO, 44, 60, 67, True, pompa=.55, lp=2400, m='..xxxxxx')
    s.basso(38, [[(k / 2, .4, 0) for k in range(8)]], 84, 90, pompa=.5, lp=900, riv=0)
    s.batteria(24, {36: '8.......8.......', 38: '....7.......7...', 42: '..3...3...3...3.'}, 82, m='.xxx.xxx')
    s.arpeggio(81, [0, 2, 1, 2, 3, 2, 1, 2], .5, 44, 66, 72, .5, eco=.75, m='x.xx.xxx', lp=3200)
    s.canto(80, [[(0, 3, 4), (3, 1, 5), (4, 3, 3)], [(8, 2, 2), (10, 2, 4), (12, 3.5, 1)]], 69, MIN5, 40, 72, m='...x..xx', eco=1.5, b=8)
    return s


@brano('menu-d', 'Piano bar: trio jazz lento, pianoforte, contrabbasso e spazzole')
def _():
    s = Brano(72, 'Fmaj9 Dm7 Gm7 C9 Am7 D7b9 Gm7 C13 Fmaj9 F9 Bbmaj9 Bbm6 Am7 D7b9 Gm7 C9', 32, sw=.32, stanza=.2)
    s.accordi(0, [[(0, 1.8), (2.5, 1.2)], [(0, .9), (1.5, 2)]], 78, 58, 58, strappo=.025)
    s.basso(32, [[(0, 1.8, 0), (2, 1.6, 7)], [(0, 1.8, 0), (2, .9, 7), (3, .9, 4)]], 104, 88, riv=.3)
    s.batteria(40, {38: '3.2.4.2.3.2.4.2.', 44: '....4.......4...', 51: '4...4.3.4...4.3.'}, 74, m='.xxxxxxx', liv=-14)
    s.canto(0, [[(.5, .5, 2), (1, .5, 4), (1.5, 1.5, 6), (3.5, .5, 5), (4, 2, 4)], [(8.5, .5, 7), (9, .5, 6), (9.5, 1, 5), (11, .5, 4), (11.5, .5, 2), (12, 3, 1)]], 65, MAG, 88, 70, pan=74, da=12, m='.xx.xxx.')
    return s


# ————— Giochi di carte —————
@brano('bisca-a', 'Duello al sole: fischio, chitarra e campana, da western all’italiana')
def _():
    s = Brano(92, 'Dm Dm C C Bb Bb A A Dm Dm F C Bb Gm A A', 32, stanza=.26)
    s.arpeggio(25, [0, 1, 2, 1, 3, 1, 2, 1], .5, 88, 74, 57, .95, pan=44)
    s.basso(43, [[(0, 3, 0)], [(0, 1.8, 0), (2, 1.5, 7)]], 84, 80, m='.xxxxxxx')
    s.batteria(48, {36: '6..4....6.......'}, 74, m='.x.xxxxx')
    s.batteria(0, {54: '....3.......3.33', 37: '..3...3...3...3.'}, 62, m='..xx.xxx', liv=-14)
    s.canto(78, [[(0, 1.5, 0), (1.5, .5, 2), (2, 2, 4), (4, 1, 3), (5, 3, 2)], [(8, 1.5, 4), (9.5, .5, 3), (10, 2, 2), (12, 3.5, 1)]], 74, MIN, 72, 78, m='..xx..xx', eco=1)
    s.canto(26, [[(0, 1, 0), (1, .5, 1), (1.5, 2, 2), (6, .5, 1), (6.5, 1, 0)], [(8, 1, 4), (9, .5, 3), (9.5, 2, 2)]], 62, MIN5, 88, 80, m='....xx..', eco=.75)
    s.metti(14, [(i * 4, 4, 62, 60) for i in range(0, 32, 8)], 62)
    return s


@brano('bisca-b', 'Chitarra sola: arpeggi tranquilli, quasi niente altro')
def _():
    s = Brano(84, 'Am Am G G Fmaj7 Fmaj7 E7 E7 Am C G Dm Am Fmaj7 E7 Am', 32, stanza=.24)
    s.arpeggio(24, [0, 2, 3, 4, 3, 2, 3, 1], .5, 100, 70, 55, 1.6, pan=52, liv=-6)
    s.basso(24, [[(0, 3.6, 12)]], 92, 84, pan=52)
    s.canto(24, [[(0, 1.5, 7), (1.5, .5, 6), (2, 2, 4), (4, 1, 5), (5, 1, 4), (6, 2, 2)], [(8, 1.5, 3), (9.5, .5, 4), (10, 2, 5), (12, 3.5, 4)]], 57, MIN, 92, 82, da=12, pan=76, m='.xx.xxx.')
    s.accordi(49, LENTO, 34, 56, 60, True, m='....xxxx')
    return s


@brano('bisca-c', 'Swing gitano: due chitarre e contrabbasso, allegro')
def _():
    s = Brano(168, 'Am6 Am6 Dm6 Dm6 E7 E7 Am6 Am6 Dm6 Dm6 Am6 Am6 B7 B7 E7 E7', 32, sw=.3, stanza=.12)
    s.accordi(25, [[(0, .25), (1, .18), (2, .25), (3, .18)]], 78, 74, 56, strappo=.012, pan=40, hp=180)
    s.basso(32, [[(0, .9, 0), (2, .9, 7)], [(0, .9, 0), (1, .9, 4), (2, .9, 7), (3, .9, 9)]], 112, 94, riv=.3)
    s.canto(25, [[(0, .5, 4), (.5, .5, 5), (1, .5, 6), (1.5, .5, 7), (2, 1.5, 9), (4.5, .5, 8), (5, .5, 7), (5.5, .5, 5), (6, 1.5, 4), (8.5, .5, 7), (9, .5, 8), (9.5, .5, 9), (10, 1, 11), (11, .5, 9), (11.5, .5, 7), (12, 2, 8)], [(0, 1, 9), (1, .5, 8), (1.5, 1, 7), (3, .5, 5), (3.5, 2, 4), (8, .5, 4), (8.5, .5, 5), (9, .5, 7), (9.5, 1.5, 8), (12, .5, 6), (12.5, .5, 5), (13, 2, 4)]], 57, MIN, 92, 88, pan=80, m='x.xx.xx.')
    s.canto(71, [[(0, 2, 7), (2, 1, 8), (3, 1, 9), (4, 3, 7), (8, 2, 6), (10, 2, 4), (12, 3, 4)]], 57, MIN, 72, 74, da=0, m='.x..x..x')
    s.batteria(40, {38: '3...5.2.3...5.2.'}, 62, m='..xx.xxx', liv=-14)
    return s


@brano('bisca-d', 'Osteria lo-fi: mandolino a sprazzi su una base moderna')
def _():
    s = Brano(82, 'Dm9 Dm9 Gm9 Gm9 Bbmaj7 Bbmaj7 A7 A7', 32, sw=.28)
    s.fruscio, s.nastro = .04, 7000
    s.accordi(24, [[(0, .9), (1.5, .4), (2.75, 1)], [(0, .9), (2.5, 1.3)]], 88, 68, 58, strappo=.02, pan=48)
    s.basso(33, [[(0, 1.3, 0), (1.5, .4, 0), (2.75, 1, 7)], [(0, 1.3, 0), (2.5, .5, 10), (3, .8, 7)]], 106, sotto=31, lp=800, riv=0)
    s.batteria(8, {36: ['8.....6....7....', '8.....6...6...3.'], 38: '....7..2....7...', 42: '4.3.4.3.4.334.3.'}, 82, lp=6000, m='.xxxxxxx')
    s.canto(25, [[(2, .25, 4), (2.25, .25, 4), (2.5, .5, 5), (3, 1.2, 4), (6.5, .5, 3), (7, 1, 2)], [(9.5, .5, 2), (10, .5, 3), (10.5, .25, 4), (10.75, .25, 3), (11, 1.5, 2)]], 74, MIN5, 80, 80, b=16, pan=78, m='.xx.xx.x', eco=.75)
    s.accordi(21, LENTO, 34, 56, 64, m='...xx.xx', b=8)
    return s


# ————— Casinò —————
@brano('casino-a', 'Funk da sala giochi: basso slappato, clavinet e fiati')
def _():
    s = Brano(104, 'Em7 Em7 A7 A7 Em7 Em7 C9 B7', 32, stanza=.1)
    s.basso(36, [[(0, .4, 0), (.75, .2, 0), (1.5, .3, 10), (1.75, .2, 12), (2.5, .4, 0), (3.25, .2, 7), (3.5, .3, 10)], [(0, .4, 0), (.75, .2, 12), (1.5, .3, 0), (2.75, .2, 7), (3, .3, 5), (3.5, .3, 3)]], 100, 98, riv=.1)
    s.accordi(7, [[(.5, .15), (1.25, .15), (1.75, .15), (2.5, .15), (3.75, .15)]], 66, 74, 62, pan=36)
    s.accordi(16, LENTO, 40, 60, 66, pan=88, m='..xx..xx')
    s.batteria(0, {36: ['9..5..7...7.....', '9..5......7..5..'], 38: '....9..2.2..9..3', 42: '5.4.5.4.5.4.5.4.', 46: '..............5.'}, 92, riv=.4)
    s.accordi(61, [[], [(2.5, .2), (3, .2), (3.5, .4)]], 78, 92, 67, m='.x.x.x.x')
    s.canto(66, [[(.5, .5, 2), (1, .5, 3), (1.5, .5, 4), (2, 1.2, 5), (4.5, .5, 4), (5, .5, 3), (5.5, 1, 2)], [(8.5, .5, 5), (9, .5, 4), (9.5, .5, 5), (10, 1.5, 7), (13, .5, 4), (13.5, 1.5, 2)]], 64, MIN5, 70, 84, m='..x...x.')
    return s


@brano('casino-b', 'Colpo grosso: lounge da ladri gentiluomini, bongo, flauto e chitarra')
def _():
    s = Brano(118, 'Am7 Am7 Am7 Am7 Dm7 Dm7 Am7 Am7 F9 F9 E7 E7 Am7 Am7 E7 E7', 32, stanza=.18)
    s.basso(32, [[(0, .9, 0), (1.5, .4, 0), (2, .9, 7), (3, .9, 10)], [(0, .9, 12), (1.5, .4, 10), (2, .9, 7), (3.5, .4, 3)]], 112, riv=.3)
    s.batteria(40, {60: '5..4..4.5.4...4.', 61: '..4...3...4.4...', 70: '3.2.3.2.3.2.3.2.', 37: '....4.......4...', 36: '6.....4.6.......'}, 92)
    s.accordi(26, [[(.5, .2), (2, .3)], [(.5, .2), (1.5, .2), (3, .4)]], 76, 68, 62, pan=38)
    s.accordi(11, [[(0, 3.5)], []], 58, 58, 66, pan=86, m='.xxxxxxx')
    s.canto(73, [[(.5, .5, 4), (1, .5, 5), (1.5, 1, 7), (3, .5, 5), (3.5, 2, 4)], [(8.5, .5, 7), (9, .5, 5), (9.5, 1, 4), (11, .5, 3), (11.5, 2.5, 2)]], 69, MIN5, 78, 76, m='..xx..x.')
    s.accordi(59, [[], [(3, .2), (3.5, .3)]], 60, 86, 70, m='....xxxx')
    return s


@brano('casino-c', 'Blues di mezzanotte: pianoforte e organo, lento e sornione')
def _():
    s = Brano(80, 'G7 C9 G7 G7 C9 C9 G7 E7 A7 D7 G7 D7', 24, sw=.34, stanza=.18)
    s.basso(32, [[(0, .9, 0), (1, .9, 4), (2, .9, 7), (3, .9, 9)], [(0, .9, 10), (1, .9, 9), (2, .9, 7), (3, .9, 4)]], 110, 90, sotto=31, riv=.3)
    s.accordi(16, LENTO, 44, 60, 62, pan=88)
    s.accordi(0, [[(.5, .3), (1.5, .8)], [(1.5, .3), (2.5, 1)]], 68, 64, 60, pan=44)
    s.batteria(40, {51: '5...5.4.5...5.4.', 38: '....5..2....5...', 36: '6.......6....3..', 44: '....4.......4...'}, 86)
    s.canto(0, [[(.5, .5, 5), (1, .5, 6), (1.5, .5, 7), (2, 1.5, 5), (4.5, .5, 4), (5, .5, 3), (5.5, 1.5, 2)], [(8.5, .5, 7), (9, .25, 8), (9.25, .75, 7), (10, 1.5, 5), (12.5, .5, 3), (13, .5, 2), (13.5, 1.5, 0)]], 67, MIN5, 84, 78, pan=74, m='x.xx.x')
    s.canto(26, [[(1, 1, 4), (2.5, .5, 5), (3, 2, 4), (9, 1, 3), (10.5, .5, 2), (11, 2, 0)]], 67, MIN5, 80, 76, m='.x..x.', pan=54)
    return s


@brano('casino-d', 'Swing elettronico: cassa dritta, fiati e pianoforte')
def _():
    s = Brano(122, 'Cm Cm Fm Fm G7 G7 Cm Cm Ab6 Ab6 Fm Fm G7 G7 Cm G7', 32, sw=.26, stanza=.12)
    s.batteria(24, {36: '9...9...9...9...', 38: '....7.......7...', 42: '..5..35...5..35.'}, 92, riv=.3, m='.xxxxxxx')
    s.basso(32, [[(0, .8, 0), (1, .8, 3), (2, .8, 7), (3, .8, 3)], [(0, .8, 0), (1, .8, 7), (2, .8, 12), (3, .8, 7)]], 108, sotto=31, pompa=.4, riv=.2)
    s.accordi(3, [[(.5, .2), (1.5, .2), (2.5, .2), (3.5, .2)]], 74, 74, 62, True, pan=42, pompa=.3)
    s.canto(59, [[(0, .5, 4), (.5, .5, 4), (1.5, .5, 5), (2, 1, 4), (3.5, .5, 2), (4, 1.5, 3)], [(8, .5, 5), (8.5, .5, 5), (9.5, .5, 7), (10, 1, 5), (11.5, .5, 4), (12, 2, 2)]], 72, MIN5, 76, 86, m='x.xx..xx', hp=350)
    s.canto(71, [[(.5, .5, 0), (1, .5, 2), (1.5, .5, 4), (2, .5, 5), (2.5, 1, 7), (8.5, .5, 7), (9, .5, 5), (9.5, .5, 4), (10, .5, 2), (10.5, 1, 0)]], 72, MIN5, 70, 78, m='....xx.x', pan=80)
    s.accordi(61, [[], [(1.5, .2), (3.5, .3)]], 66, 90, 66, True, m='..x...xx')
    return s


# ————— Dama, Forza 4, Navale, Memory —————
@brano('mente-a', 'Silenzioso: pianoforte rado e un tappeto d’archi, senza batteria')
def _():
    s = Brano(66, 'Am7 Am7 Fmaj7 Fmaj7 Cmaj7 Cmaj7 G6 G6 Dm7 Dm7 Am7 Am7 Fmaj7 Fmaj7 G6 G6', 24, stanza=.34)
    s.accordi(49, LENTO, 56, 58, 60, True)
    s.accordi(89, LENTO, 50, 56, 55, True, lp=1800)
    s.basso(0, [[(0, 3.8, 12)], []], 74, 62)
    s.canto(0, [[(0, 2, 4), (2.5, .5, 5), (3, 3, 7), (8, 2, 5), (10.5, .5, 4), (11, 3, 2)], [(1, 1, 7), (2, 3, 8), (8, 1, 5), (9, 1, 4), (10, 4, 4)]], 69, MIN5, 86, 58, eco=1.5)
    return s


@brano('mente-b', 'Lo-fi da studio: chitarra, piano elettrico, batteria soffice')
def _():
    s = Brano(74, 'Cmaj9 Am9 Fmaj9 G13 Em7 Am7 Dm9 G13', 32, sw=.3)
    s.fruscio, s.nastro = .045, 6000
    s.accordi(26, [[(0, 1.3), (1.75, .5), (2.75, 1)], [(0, 1.8), (2.5, 1.2)]], 88, 64, 61, strappo=.03, pan=46)
    s.accordi(4, LENTO, 56, 52, 60, pan=84, m='.xxxxxxx')
    s.basso(33, [[(0, 1.6, 0), (2.5, 1.2, 0)], [(0, 1.6, 0), (2.5, .6, 7), (3.25, .5, 12)]], 100, 86, lp=650, riv=0)
    s.batteria(8, {36: ['7.........6.....', '7.....4...6.....'], 38: '....5.......5...', 42: '3.2.3.2.3.2.3.22'}, 76, lp=4500, m='.xxxxxxx')
    s.canto(108, [[(1.5, .5, 4), (2, 1, 5), (3.5, .5, 4), (4, 2, 2)], [(9.5, .5, 5), (10, .5, 7), (10.5, 1.5, 5)]], 72, MAG5, 70, 62, m='..x..xx.', eco=.75)
    return s


@brano('mente-c', 'Sommergibile: battito basso, sonar e tensione')
def _():
    s = Brano(90, 'Dm Dm Dm Dm Bb Bb Gm A7', 32, stanza=.3)
    s.basso(39, [[(k / 2, .3, 0 if k != 7 else 3) for k in range(8)]], 88, 84, sotto=26, lp=620, riv=.1)
    s.accordi(49, LENTO, 50, 60, 57, True, lp=2200)
    s.batteria(48, {36: '6.....4.........'}, 78, m='..xx.xxx', liv=-12)
    s.batteria(24, {42: '..2...2...2...22', 37: '............3...'}, 70, m='..xxxxxx', liv=-16)
    s.arpeggio(45, [0, None, 1, None, 2, None, 1, 3], .5, 74, 64, 62, .4, m='.xx.xxxx', pan=44)
    s.metti(98, [(i * 4, 2, 86, 56) for i in range(0, 32, 2)], 54, eco=1.5, pan=80)
    s.canto(60, [[(0, 3, 4), (4, 2, 5), (6, 2, 3), (8, 3, 2), (12, 3.5, 1)]], 50, MIN, 74, 70, m='...x..xx')
    return s


@brano('mente-d', 'Ingranaggi: arpeggio elettronico leggero che gira piano')
def _():
    s = Brano(108, 'Em7 Em7 Cmaj7 Cmaj7 G6 G6 D6 D6', 32, stanza=.22)
    s.arpeggio(108, [0, 2, 4, 1, 3, 5, 2, 4], .5, 88, 66, 66, .8, pan=40, eco=.75, liv=-6)
    s.arpeggio(80, [None, 3, None, 2], 1, 34, 66, 72, .4, b=8, pan=88, eco=1.5, m='..xx.xxx')
    s.accordi(89, LENTO, 60, 62, 60, True, pompa=.4)
    s.basso(38, [[(0, 1.4, 0), (1.5, .4, 0), (2.5, 1.2, 0)]], 82, 84, lp=700, riv=0, m='.xxxxxxx')
    s.batteria(25, {36: '7.....5...7.....', 70: '3.2.3.2.3.2.3.2.', 37: '....4.......4...'}, 78, m='..xx.xxx', liv=-12)
    return s


# ————— Torneo —————
@brano('torneo-a', 'Finale epica: tamburi, archi e corni da cinema')
def _():
    s = Brano(100, 'Dm Dm Bb Bb F F C C Dm Dm Bb Bb Gm Gm A A', 32, stanza=.26)
    s.arpeggio(48, [0, 0, 2, 0, 1, 0, 2, 1], .5, 84, 88, 57, .5)
    s.arpeggio(45, [0, 0, 2, 0, 1, 0, 2, 1], .5, 70, 84, 57, .4)
    s.basso(43, [[(0, .8, 12), (1.5, .4, 12), (2, .8, 12), (3, .8, 12)]], 92, 92)
    s.batteria(48, {36: '9..5..7.9..5.7..'}, 94, m='.xxxxxxx')
    s.metti(116, [(i * 4 + b, .4, n, f) for i in range(32) for b, n, f in ((0, 45, 112), (1.5, 50, 84), (2, 45, 100), (3, 50, 88), (3.5, 50, 96))], 92, m='.x.xxxxx', liv=-7)
    s.canto(60, [[(0, 3, 0), (3, 1, 1), (4, 4, 2), (8, 3, 4), (11, 1, 3), (12, 4, 2)], [(0, 3, 4), (3, 1, 5), (4, 4, 4), (8, 2, 5), (10, 2, 3), (12, 4, 4)]], 62, MIN, 104, 98, m='..xx.xxx')
    s.canto(56, [[(0, 3, 4), (3, 1, 5), (4, 4, 4), (8, 2, 5), (10, 2, 3), (12, 4, 4)]], 74, MIN, 78, 98, m='......xx')
    s.accordi(52, LENTO, 64, 84, 65, True, m='....xxxx')
    return s.piatto(8, 48, 70)


@brano('torneo-b', 'Sala giochi: elettronica veloce da cabinato')
def _():
    s = Brano(132, 'Fm Fm Db Db Ab Ab Eb Eb', 32, stanza=.14)
    s.batteria(24, {36: '9...9...9...9...', 38: '....8.......8...', 42: '..6...6...6...6.', 46: '..............4.'}, 92, m='.xxx.xxx', riv=.3)
    s.basso(38, [[(k / 2 + (.0 if k % 2 else .25) if k % 2 == 0 else k / 2, .22, 12 if k % 2 else 0) for k in range(8)]], 92, 96, pompa=.6, riv=.1)
    s.arpeggio(80, [0, 2, 4, 2, 3, 2, 4, 5], .25, 46, 78, 72, .6, eco=.75, pan=40)
    s.accordi(81, [[(0, .3), (.75, .3), (1.5, .6), (2.5, .3), (3.25, .5)]], 48, 84, 63, True, pompa=.5, m='..xx.xxx')
    s.canto(80, [[(0, .75, 4), (.75, .75, 5), (1.5, 1, 7), (3, .5, 5), (3.5, .5, 4), (4, 2, 5), (8, .75, 7), (8.75, .75, 8), (9.5, 1, 9), (11, .5, 8), (11.5, .5, 7), (12, 3, 5)]], 65, MIN5, 60, 88, m='...x..xx', eco=.75)
    return s.piatto(8, 24, 60)


@brano('torneo-c', 'Rock da sfida: chitarre distorte e batteria piena')
def _():
    s = Brano(126, 'E5 E5 G5 A5 E5 E5 C5 D5', 32, stanza=.1)
    ritmo = [(0, .35), (.5, .2), (1, .2), (1.5, .4), (2.5, .2), (3, .35), (3.5, .2)]
    for pan, seme in ((22, 3), (106, 8)):
        s.accordi(30 if pan < 64 else 29, [ritmo], 60, 92, 48, True, pan=pan, seme=seme, hp=90, lp=5200)
    s.basso(34, [[(k / 2, .42, 0) for k in range(8)]], 98, 98, riv=0)
    s.batteria(16, {36: ['9.....7.9.7.....', '9.....7.9.7...6.'], 38: '....9.......9...', 42: '7.5.7.5.7.5.7.5.'}, 94, m='.xxxxxxx', riv=.6)
    s.canto(29, [[(0, 1.5, 5), (1.5, .5, 7), (2, 2, 8), (4.5, .5, 7), (5, .5, 5), (5.5, 1.5, 4), (8, 1.5, 7), (9.5, .5, 8), (10, 2, 9), (12, 3, 7)]], 64, MIN5, 66, 94, m='..x..xx.', eco=.75)
    return s.piatto(4, 16, 66)


@brano('torneo-d', 'Entrata in scena: ritmo hip hop, archi e ottoni secchi')
def _():
    s = Brano(88, 'Cm Cm Ab Ab Fm Fm G7 G7', 32, stanza=.16)
    s.batteria(25, {36: ['9.....7...8.....', '9.....7..8....7.'], 39: '....8.......8...', 42: ['5.4.5.4.5.445.4.', '5.4.5.445.4.5555']}, 96, m='.xxxxxxx', riv=.3)
    s.basso(38, [[(0, 1.3, 0), (1.5, .4, 0), (2.5, 1.2, 0)]], 104, 100, sotto=24, grinta=1.6, lp=900, riv=0)
    s.arpeggio(45, [0, None, 2, 1, None, 2, 3, None], .5, 80, 84, 60, .5)
    s.accordi(48, [[(0, .4), (1.5, .4)], [(0, .4), (2.5, .3), (3, .5)]], 78, 94, 64, True)
    s.accordi(61, [[], [(2.5, .2), (3, .2), (3.5, .4)]], 82, 100, 62, True, m='..xx.xxx')
    s.canto(0, [[(0, .5, 4), (.5, .5, 4), (1, .5, 5), (1.5, 1, 4), (4, .5, 2), (4.5, .5, 2), (5, .5, 3), (5.5, 1, 2), (8, .5, 4), (8.5, .5, 5), (9, .5, 7), (9.5, 1, 5), (12, 2, 3)]], 72, MIN, 78, 84, m='x..x.x.x')
    return s.piatto(8, 25, 50)


# le versioni che si sentono nel gioco, scelte da Filippo il 24/12/2026 (quella dei bugiardi è in musica.py)
SCELTE = {'menu': 'menu-b', 'bisca': 'bisca-a', 'casino': 'casino-b', 'mente': 'mente-b', 'torneo': 'torneo-a'}
GIOCO = os.path.join(QUI, '../../src/assets/audio')


def fai(a):
    nome, file, dove = a
    x, giro = B[nome][1]().suona()
    chiudi(file, x, giro, dove)
    return file, round(giro, 5)


def nel_gioco(scelte):
    """rifà i brani scelti e li mette nel gioco"""
    with ProcessPoolExecutor(4) as ex:
        giri = dict(ex.map(fai, [(v, k, GIOCO) for k, v in scelte.items()]))
    p = os.path.join(GIOCO, 'musiche.json')
    json.dump({**json.load(open(p)), **giri}, open(p, 'w'), indent=2)


if __name__ == '__main__':
    if sys.argv[1] == '--gioco':
        nel_gioco(SCELTE)
    else:
        os.makedirs(sys.argv[1], exist_ok=True)
        with ProcessPoolExecutor(4) as ex:
            giri = dict(ex.map(fai, [(n, n, sys.argv[1]) for n in sys.argv[2:] or B]))
        json.dump({k: [B[k][0], v] for k, v in giri.items()}, open(os.path.join(sys.argv[1], 'versioni.json'), 'w'), ensure_ascii=False, indent=1)

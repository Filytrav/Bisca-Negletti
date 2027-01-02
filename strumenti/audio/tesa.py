"""
Lo strato "teso" delle musiche: si aggiunge al brano, a tempo e sugli stessi accordi, negli ultimi giri di una partita punto a punto
(v2/src/play/tensione.ts decide quando). Uso: python3 strumenti/audio/tesa.py [nomi]. Scrive v2/src/assets/audio/tesa-<brano>.mp3.
Dura esattamente quanto il brano e ha lo stesso pezzetto in più prima e dopo: i due girano sempre insieme.
"""
import sys
from concurrent.futures import ProcessPoolExecutor

import pyloudnorm

from base import *
from musica import MARGINE
from versioni import B, LENTO, SCELTE, Brano

DOVE = os.path.join(QUI, '../../v2/src/assets/audio')


def come(s, **k):
    """un brano vuoto con lo stesso tempo e gli stessi accordi"""
    n = Brano(s.bpm, ' '.join(s.acc), s.n, s.per, s.sw, k.get('stanza', s.bagnato))
    return n


def bisca():
    """western: galoppo di contrabbassi, archi che tremano, rullante militare piano"""
    s = come(B[SCELTE['bisca']][1]())
    s.basso(45, [[(b + d, .2, 0) for b in range(4) for d in (0, .5, .75)]], 100, 92, sotto=38, riv=.5)
    s.accordi(44, LENTO, 84, 74, 62, True, liv=-11)
    s.batteria(48, {38: ['4..23..24..23.22', '4..23..24..25555']}, 74, liv=-15)
    s.metti(47, [(i * 4 + b, .6, {'D': 50, 'C': 48, 'B': 46, 'A': 45, 'F': 41, 'G': 43}[c[0]], f) for i, c in enumerate(s.acc) for b, f in ((0, 96), (2.5, 70), (3, 82))], 90, liv=-9)
    return s


def casino():
    """colpo grosso: contrabbasso che corre, piatto che spinge, archi bassi"""
    s = come(B[SCELTE['casino']][1]())
    s.basso(32, [[(k / 2, .35, g) for k, g in enumerate((0, 0, 12, 0, 7, 0, 10, 7))]], 100, 88, sotto=38, riv=.3)
    s.accordi(44, LENTO, 84, 70, 64, True, liv=-12)
    s.batteria(40, {51: '5.3.6.3.5.3.6.33', 64: '4.....4.4.....44'}, 80, liv=-11)
    return s


def mente():
    """orologio: ticchettio, polso basso, un cuscino d'archi"""
    s = come(B[SCELTE['mente']][1]())
    s.batteria(0, {76: '5...3...5...3...', 77: '..3...2...3...2.'}, 80, liv=-15)
    s.basso(45, [[(k / 2, .3, 0) for k in range(8)]], 96, 84, sotto=36, riv=.5)
    s.accordi(48, LENTO, 76, 62, 62, True, liv=-12)
    return s


def bugie():
    """truffatori: passo più fitto, archi che tremano, colpi bassi"""
    giro = ['Em'] * 8 + ['Am'] * 4 + ['Em'] * 4 + ['C7', 'C7', 'B7', 'B7', 'C7', 'C7', 'B7', 'B7'] + ['Em', 'Em', 'B7', 'Em', 'Am', 'B7', 'Em', 'B7']
    s = Brano(104, ' '.join(giro), 32, sw=.32, stanza=.2)
    s.basso(45, [[(k / 2, .3, 0) for k in range(8)]], 100, 88, sotto=36, riv=.5)
    s.accordi(44, LENTO, 84, 72, 64, True, liv=-11)
    s.batteria(40, {42: '4.3.5.3.4.3.5.3.', 41: '5.........4.....'}, 84, liv=-12)
    return s


def torneo():
    """torneo: ottoni tenuti sotto, tamburi fitti"""
    s = come(B[SCELTE['torneo']][1]())
    s.accordi(44, LENTO, 84, 76, 62, True, liv=-10)
    s.basso(45, [[(k / 2, .3, 0) for k in range(8)]], 96, 88, sotto=38, riv=.4)
    s.batteria(48, {41: '6..4..6.6..4..6.', 38: '..2...2...2...22'}, 84, liv=-10)
    return s


STRATI = dict(bisca=bisca, casino=casino, mente=mente, bugie=bugie, torneo=torneo)


def fai(nome):
    x, giro = STRATI[nome]().suona()
    x = filtro(x, 'highpass', 55)
    x = x[int((giro - MARGINE) * SR):int((2 * giro + MARGINE) * SR)]
    # un paio di decibel sotto al brano: si aggiunge, non lo copre
    x = x * db(-21.5 - pyloudnorm.Meter(SR).integrated_loudness(x))
    x = np.where(np.abs(x) > .5, np.sign(x) * (.5 + .3 * np.tanh((np.abs(x) - .5) / .3)), x)
    m, n, k = int(MARGINE * SR), int(round(giro * SR)), int(.04 * SR)
    y = x[m:m + n].copy()
    s = np.linspace(0, np.pi / 2, k)[:, None]
    y[-k:] = y[-k:] * np.cos(s) ** 2 + x[m - k:m] * np.sin(s) ** 2
    f = os.path.join(DOVE, f'tesa-{nome}.mp3')
    mp3(np.vstack([y[-m:], y, y[:m]]), f, 64, True)
    return f'{nome}: giro {giro:.3f}s, {os.path.getsize(f) // 1024} KB, picco {np.abs(y).max():.2f}'


if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(fai, sys.argv[1:] or STRATI):
            print(r)

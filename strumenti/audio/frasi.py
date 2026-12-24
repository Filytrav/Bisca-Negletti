"""Attrezzi per le frasi suonate, usati da effetti, vittoria, sconfitta e natale."""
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


legno = lambda r=1.0: w('foley-wood-touch', r)
# rullo, tremolo, accordo e note sciolte: (inizio, durata, nota, forza)
rull = lambda b0, b1, n, f0, f1, passo=.125: [(b0 + i * passo, passo, n, f0 + (f1 - f0) * i * passo / max(.01, b1 - b0)) for i in range(int((b1 - b0) / passo))]
trem = lambda b, d, n, f, passo=.125: [(b + i * passo, passo * .9, n, f - 10 * (i % 2)) for i in range(int(d / passo))]
ac = lambda b, d, ns, f: [(b, d, n, f) for n in ns]
nt = lambda *q: [(b, d, n, f) for b, d, n, f in q]


def scrivi_versioni(V, forte, nome):
    d = sys.argv[1]
    os.makedirs(d, exist_ok=True)
    for k, (_, f) in V.items():
        x = livella(sfuma(f(), .001, .3), forte)
        mp3(x, f'{d}/{k}.mp3', 128)
        sf.write(f'{d}/{k}.wav', x, SR)
    json.dump({k: t for k, (t, _) in V.items()}, open(f'{d}/{nome}.json', 'w'), ensure_ascii=False)

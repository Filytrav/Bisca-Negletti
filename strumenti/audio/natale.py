"""Suoni e musiche della scheda di Natale, tra cui scegliere. Uso: python3 strumenti/audio/natale.py cartella
Le melodie sono canti tradizionali, liberi da diritti."""
from effetti import *
from versioni import B, LENTO, Brano, brano
from vittoria import nt, scrivi_versioni


def fila(battute, per, da=0, su=0, f=84):
    """melodia scritta come (nota, durata) una dopo l'altra, battuta per battuta"""
    out = []
    for i, bt in enumerate(battute):
        b = da * per + i * per
        for n, d in bt:
            if n:
                out.append((b, d * .95, n + su, f + 6 * (b % per == 0)))
            b += d
    return out


C, D, E, F, G, A, H, c, d, e, f, g = 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79
g0, h0 = 55, 59
a1 = [[(E, 1), (E, 1), (E, 2)], [(E, 1), (E, 1), (E, 2)], [(E, 1), (G, 1), (C, 1.5), (D, .5)], [(E, 4)], [(F, 1), (F, 1), (F, 1.5), (F, .5)], [(F, 1), (E, 1), (E, 1), (E, .5), (E, .5)]]
JINGLE = a1 + [[(E, 1), (D, 1), (D, 1), (E, 1)], [(D, 2), (G, 2)]] + a1 + [[(G, 1), (G, 1), (F, 1), (D, 1)], [(C, 4)]]
s1 = [[(G, 1.5), (A, .5), (G, 1)], [(E, 3)]]
s2 = [[(A, 2), (A, 1)], [(c, 1.5), (H, .5), (A, 1)]] + s1
SILENT = s1 + s1 + [[(d, 2), (d, 1)], [(H, 3)], [(c, 2), (c, 1)], [(G, 3)]] + s2 + s2 + [[(d, 2), (d, 1)], [(f, 1.5), (d, .5), (H, 1)], [(c, 3)], [(e, 3)], [(c, 1.5), (G, .5), (E, 1)], [(G, 1.5), (F, .5), (D, 1)], [(C, 3)], [(0, 3)]]
d1 = [[(G, 1.5), (F, .5), (E, 1), (D, 1)], [(C, 1), (D, 1), (E, 1), (C, 1)], [(D, .5), (E, .5), (F, .5), (D, .5), (E, 1.5), (D, .5)], [(C, 1), (h0, 1), (C, 2)]]
DECK = d1 + d1 + [[(D, 1.5), (E, .5), (F, 1), (D, 1)], [(E, 1.5), (F, .5), (G, 1), (D, 1)], [(E, .5), (66, .5), (G, 1), (A, .5), (H, .5), (c, 1)], [(H, 1), (A, 1), (G, 2)]] + d1[:2] + [[(A, .5), (A, .5), (A, .5), (A, .5), (G, 1.5), (F, .5)], [(E, 1), (D, 1), (C, 2)]]
WISH = [[(C, 1), (C, .5), (D, .5), (C, .5), (h0, .5)], [(57, 1), (57, 1), (57, 1)], [(D, 1), (D, .5), (E, .5), (D, .5), (C, .5)], [(h0, 1), (g0, 1), (g0, 1)], [(E, 1), (E, .5), (F, .5), (E, .5), (D, .5)], [(C, 1), (57, 1), (g0, .5), (g0, .5)], [(57, 1), (D, 1), (h0, 1)], [(C, 2), (g0, 1)],
        [(C, 1), (C, 1), (C, 1)], [(h0, 2), (h0, 1)], [(C, 1), (h0, 1), (57, 1)], [(g0, 2), (D, 1)], [(E, 1), (D, 1), (C, 1)], [(G, 1), (g0, 1), (g0, .5), (g0, .5)], [(57, 1), (D, 1), (h0, 1)], [(C, 2), (g0, 1)]]


@brano('natale-a', 'Jingle Bells passo felpato: contrabbasso, schiocchi di dita e vibrafono')
def _():
    s = Brano(104, 'C6 C6 C6 C6 F6 C6 D7 G7 C6 C6 C6 C6 F6 C6 G7 C6', 32, sw=.3, stanza=.2)
    s.basso(32, [[(0, .8, 0), (1, .8, 4), (2, .8, 7), (3, .4, 9), (3.5, .4, 7)], [(0, .8, 0), (1.5, .4, 7), (2, .8, 9), (3, .8, 7)]], 114, sotto=31, riv=.3)
    s.batteria(40, {39: '....5.......5...', 42: '4..34..34..34..3'}, 88).batteria(0, {54: '3...3...3...3...'}, 60, hp=4500, liv=-17)
    s.accordi(4, [[(1.5, .4), (3.5, .3)], [(1.5, 1.5)]], 70, 58, 62)
    s.metti(11, fila(JINGLE[:8], 4, su=12), 90, 74, liv=-6).metti(71, fila(JINGLE[8:], 4, 8, 12), 84, 54, liv=-7)
    return s.metti(59, fila(JINGLE[:8], 4, 16, 12), 80, 72, liv=-7, hp=300).metti(11, fila(JINGLE[8:], 4, 24, 12), 90, 74, liv=-6)


@brano('natale-b', 'Astro del ciel: carillon, celesta e neve che scende')
def _():
    s = Brano(84, 'C C C C G7 G7 C C F F C C F F C C G7 G7 C C C G7 C C', 48, per=3, stanza=.34)
    s.accordi(89, [[(0, 2.9)]], 60, 58, 60, True, lp=2200, liv=-14).accordi(49, [[(0, 2.9)]], 60, 58, 57, True, m='......xxxxxx', liv=-14)
    s.arpeggio(46, [0, 1, 2, 3, 2, 1], .5, 70, 56, 60, 1.4, liv=-12)
    return s.metti(10, fila(SILENT, 3, su=12), 96, 58, liv=-5).metti(8, fila(SILENT, 3, 24, 12), 90, 74, liv=-7).metti(73, fila(SILENT, 3, 24), 70, 50, liv=-11)


@brano('natale-c', 'Deck the Halls lo-fi: piano elettrico, batteria soffice, disco che gratta')
def _():
    s = Brano(80, 'Cmaj9 Am7 G9 Cmaj9 Cmaj9 Am7 G9 Cmaj9 G9 Cmaj9 Em7 G6 Cmaj9 Am7 Fmaj7 Cmaj9', 32, sw=.3)
    s.fruscio, s.nastro = .045, 6500
    s.accordi(4, [[(0, 1.5), (1.75, .5), (2.5, 1.2)], [(0, 1.8), (2.5, 1.2)]], 90, 64, 60, strappo=.02)
    s.basso(33, [[(0, 1.6, 0), (2.5, 1.2, 7)], [(0, 1.6, 0), (2.5, .6, 0), (3.25, .5, 7)]], 100, lp=700, riv=0)
    s.batteria(8, {36: ['8.....5...6.....', '8.....5..6......'], 38: '....6.......6...', 42: '4.3.4.3.4.3.4.33'}, 80, lp=5000, m='.xxxxxxx').batteria(0, {54: '3...2...3...2...'}, 60, hp=4500, liv=-19)
    return s.metti(11, fila(DECK, 4, su=12), 90, 70, liv=-6).metti(26, fila(DECK, 4, 16), 90, 52, liv=-6)


@brano('natale-d', 'We Wish You: valzer d’orchestra con archi, corni e sonagli')
def _():
    s = Brano(138, 'C F D7 G E7 Am G7 C C G D7 G C C G7 C', 32, per=3, stanza=.24)
    s.basso(43, [[(0, .9, 12)]], 96, liv=-7).accordi(45, [[(1, .3), (2, .3)]], 84, 72, 60, True)
    s.batteria(0, {54: '6.4.4.'}, 70, hp=4000, liv=-15)
    s.metti(48, fila(WISH, 3, su=12), 94, 54, liv=-6).metti(9, fila(WISH, 3, su=24), 80, 78, liv=-14)
    s.metti(60, fila(WISH, 3, 16, 0), 104, 48, liv=-8).metti(48, fila(WISH, 3, 16, 24), 90, 70, liv=-7).metti(61, [(i * 3, 2.8, n, 80) for i in range(16, 32) for n in stretto(s.acc[i], 60)], 70, liv=-14)
    return s.metti(47, [(i * 3, 1, 48 if s.acc[i][0] in 'CFA' else 43, 90) for i in range(16, 32, 2)], 90, liv=-13)


def sonagli(d, colpi):
    """sonagliera da slitta: tante palline di metallo che tintinnano insieme"""
    g = np.random.default_rng(12)
    x = []
    for t, forte in colpi:
        for _ in range(9):
            f = 3300 * (1 + 1.3 * g.random())
            x.append((modi([f, f * 1.51, f * 2.08], [.07, .045, .03], [1, .6, .4], .3), max(0, t + .022 * g.standard_normal() + .01), -12 + forte - 5 * g.random(), 1.4 * g.random() - .7))
    return mix(*x, dur=d)


passo = lambda n, p, su=0: [(i * p, su - 1 - 4 * (i % 2)) for i in range(n)]
from musica import stretto  # noqa: E402

motivo = lambda pr, da=0, su=24, f=96: dict(p=pr, note=[(da + b, l, E + su, f + 6 * (b % 2 == 0)) for b, l in ((0, .9), (1, .9), (2, 1.8), (4, .9), (5, .9), (6, 2.4))])
SUONI = {
    'natale-in-a': ('Slitta: sonagli veloci e l’attacco di Jingle Bells', lambda: mix((sonagli(3, passo(12, .2)), 0, -3), (frase([motivo(9), motivo(11, su=12), dict(p=32, note=nt((0, .8, 48, 96), (2, .8, 43, 96), (4, .8, 48, 96), (6, 2, 36, 104)))], 150, 3.1, .2, 1.4), 0, 0))),
    'natale-in-b': ('Carillon: l’inizio di Astro del ciel', lambda: frase([dict(p=10, note=nt((0, 1.4, 79, 96), (1.5, .45, 81, 88), (2, .9, 79, 92), (3, 3, 76, 96))), dict(p=8, v=84, note=ac(3, 3, (72, 79, 84), 70)), dict(p=89, v=70, note=ac(0, 5, (60, 64, 67), 64))], 104, 3.2, .3, 1.8)),
    'natale-in-c': ('Neve: campane lontane, coro e luccichio', lambda: mix((frase([dict(p=14, note=nt((0, 3, 72, 96), (.8, 3, 67, 88), (1.6, 3, 76, 92))), dict(p=52, v=84, note=ac(0, 4, (60, 64, 67, 72), 78)), dict(p=46, note=[(.8 + i * .12, 1, n, 72) for i, n in enumerate((72, 76, 79, 84, 88, 91))])], 72, 3.4, .32, 2), 0, 0), (w('shimmer-medium-soft', 1), .5, -14))),
    'natale-in-d': ('Passo felpato: contrabbasso, dita e tre note di vibrafono', lambda: mix((sonagli(2.6, [(.46, 0), (1.38, 0)]), 0, -7), (frase([dict(p=32, note=nt((0, .45, 48, 108), (.5, .45, 52, 100), (1, .45, 55, 104), (1.5, .45, 57, 100), (2, .45, 55, 104), (2.5, .45, 52, 100), (3, 1.8, 48, 112))), dict(p=40, batteria=True, note=nt((.5, .2, 39, 96), (1.5, .2, 39, 96), (2.5, .2, 39, 96))),
        dict(p=11, note=nt((1, .3, 76, 92), (1.5, .3, 76, 92), (2, .8, 76, 96)) + ac(3, 1.8, (76, 79, 81, 86), 84))], 130, 2.7, .2, 1.4), 0, 0))),
}

if __name__ == '__main__':
    from versioni import fai
    from concurrent.futures import ThreadPoolExecutor
    scrivi_versioni(SUONI, -16, 'natale-suoni')
    if 'suoni' in sys.argv:
        sys.exit()
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(fai, [(k, k, sys.argv[1]) for k in B if k.startswith('natale-')]))
    json.dump({k: B[k][0] for k in B if k.startswith('natale-')}, open(sys.argv[1] + '/natale-musiche.json', 'w'), ensure_ascii=False)

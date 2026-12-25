#!/usr/bin/env python3
"""Il brusio del bar: gente che chiacchiera lontano, bicchieri, tazzine e la macchina del caffè.

    python3 strumenti/brusio.py        scrive src/assets/audio/brusio.mp3 (giro da 48 secondi, senza giunzione)

Tutto calcolato, nessuna registrazione: le voci sono sillabe a caso (vocali vere, parole finte), messe in fondo a una sala.
Servono numpy, scipy e ffmpeg.
"""
import os, subprocess
import numpy as np
from scipy import signal

QUI = os.path.dirname(os.path.abspath(__file__))
SR, DUR = 16000, 48
N = SR * DUR
rng = np.random.default_rng(7)
# prime tre formanti delle vocali italiane (voce d'uomo)
VOCALI = np.array([[750, 1300, 2500], [560, 1800, 2550], [400, 2050, 2650], [300, 2250, 2950], [560, 950, 2450], [420, 820, 2400], [320, 760, 2350]], float)


def giro(a, da, x):
    """somma x dentro ad a partendo da `da`: quello che esce in fondo rientra all'inizio"""
    np.add.at(a, (da + np.arange(len(x))) % N, x)


def voce(f0, donna, ritmo, risate=0):
    """una persona che parla a frasi, con le pause di chi ascolta"""
    t, nodi, forza = rng.uniform(0, 2), [], np.zeros(N)
    tono, form = [(0, f0)], [(0, VOCALI[0])]
    while t < DUR - 4:
        n = rng.integers(4, 15)
        su = rng.uniform(.95, 1.2)
        ride = risate and rng.random() < .16
        for i in range(n):
            d = (.17 if ride else rng.uniform(.1, .24)) / ritmo
            c = i / n
            f = f0 * su * (1.35 - .5 * c if ride else 1.1 - .24 * c + (.16 if i == n - 2 and rng.random() < .4 else 0)) * rng.uniform(.96, 1.05)
            tono.append((t + d * .5, f))
            form.append((t + d * .5, VOCALI[0 if ride else rng.integers(len(VOCALI))] * (1.16 if donna else 1) * rng.uniform(.95, 1.05, 3)))
            m = int(d * SR)
            inv = np.sin(np.linspace(0, np.pi, m)) ** (1.6 if ride else .6) * rng.uniform(.55, 1) * (1 - .35 * c)
            a = int(t * SR)
            forza[a:a + m] = np.maximum(forza[a:a + m], inv[: max(0, N - a)])
            t += d * (1.15 if ride else rng.uniform(.88, 1.08))
        t += rng.exponential(1.5) + .35
    x = np.arange(N) / SR
    f = np.interp(x, *zip(*tono)) * (1 + .012 * np.sin(2 * np.pi * 5.1 * x + rng.uniform(0, 6)))
    F = np.stack([np.interp(x, [q[0] for q in form], [q[1][j] for q in form]) for j in range(3)])
    fase = 2 * np.pi * np.cumsum(f) / SR
    out = np.zeros(N)
    for k in range(1, int(3600 / (f0 * .8)) + 1):
        fr = k * f
        g = sum(a / (1 + ((fr - F[j]) / b) ** 2) for j, (a, b) in enumerate([(1, 90), (.55, 120), (.22, 170)]))
        out += np.where(fr < 3800, g * k ** -.35, 0) * np.sin(k * fase + rng.uniform(0, 6))
    # le consonanti: soffi corti tra una sillaba e l'altra
    soffio = signal.sosfilt(signal.butter(2, [1500, 5200], 'band', fs=SR, output='sos'), rng.normal(size=N))
    buco = np.clip(np.gradient(signal.sosfiltfilt(signal.butter(2, 18, fs=SR, output='sos'), forza)) * SR / 14, 0, 1)
    # ognuno comincia in un punto diverso del giro: il bar non ammutolisce mai tutto insieme
    return np.roll(out / (out.std() + 1e-9) * forza + soffio * buco * .5, rng.integers(N))


def suono(parziali, cala, dura=.7):
    x = np.arange(int(dura * SR)) / SR
    return sum(a * np.sin(2 * np.pi * f * x + rng.uniform(0, 6)) * np.exp(-x / (cala * r)) for f, a, r in parziali)


def sala(x, coda, buio):
    """la stanza: riverbero corto e scuro, calcolato in tondo così il giro non si sente"""
    m = int(coda * 3 * SR)
    ir = rng.normal(size=m) * np.exp(-np.arange(m) / (coda * SR / 2.3))
    ir[: int(.012 * SR)] *= .2
    ir = signal.sosfilt(signal.butter(1, buio, fs=SR, output='sos'), ir)
    ir /= np.sqrt((ir ** 2).sum())
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir, N), N)


canali = np.zeros((2, N))
# dodici persone in tre punti della sala, due che ridono volentieri
for i in range(12):
    donna = i % 3 == 1
    v = voce(rng.uniform(175, 225) if donna else rng.uniform(92, 142), donna, rng.uniform(.9, 1.2), i in (3, 7))
    lato, lontano = rng.uniform(.2, .8), rng.uniform(.45, 1)
    for c, g in enumerate((np.cos(lato * np.pi / 2), np.sin(lato * np.pi / 2))):
        canali[c] += (v * .28 * lontano + sala(v, .55, 1700) * .95) * g * lontano
canali /= canali.std()

cose = np.zeros((2, N))
for i in range(11):  # bicchieri e tazzine posate
    vetro = i % 3 != 0
    b = rng.uniform(2300, 3200) if vetro else rng.uniform(1500, 2100)
    s = suono([(b, 1, 1), (b * 1.52, .5, .7), (b * 2.17, .35, .5)] if vetro else [(b, 1, .45), (b * 1.83, .6, .3), (b * .41, .8, .25)], .16 if vetro else .12)
    da, lato = int((i + rng.uniform(.1, .9)) / 11 * N), rng.uniform(.15, .85)
    for q in range(rng.integers(1, 3)):
        for c in range(2):
            giro(cose[c], da + int(q * rng.uniform(.07, .16) * SR), s * rng.uniform(.5, 1) * (lato if c else 1 - lato))
# la lancia del vapore, una volta sola a giro
m = int(3.4 * SR)
v = signal.sosfilt(signal.butter(2, [1800, 5600], 'band', fs=SR, output='sos'), rng.normal(size=m)) * np.interp(np.arange(m) / m, [0, .08, .5, .8, 1], [0, .8, 1, .7, 0])
giro(cose[1], int(21 * SR), v * .5)
giro(cose[0], int(21 * SR), v * .2)
cose = np.stack([c * .35 + sala(c, .6, 3200) * .8 for c in cose])

fondo = np.fft.irfft(np.fft.rfft(rng.normal(size=(2, N))) * (1 / (1 + (np.fft.rfftfreq(N, 1 / SR) / 130) ** 1.6)), N)
mix = canali + cose * 1.5 + fondo / fondo.std() * .28
# scuro e senza rimbombo: deve stare sotto alle carte
sos = np.fft.rfftfreq(N, 1 / SR)
mix = np.fft.irfft(np.fft.rfft(mix) * (1 / (1 + (sos / 2600) ** 3)) * (sos / (sos + 90)), N)
mix *= 10 ** (-22 / 20) / mix.std()
mix = np.tanh(mix * 1.1) / 1.1
print('volume medio %.1f dB, punta %.2f' % (20 * np.log10(mix.std()), abs(mix).max()))
# un pezzetto di giro in più prima e dopo, come nelle musiche: core/brusio.ts gira qui dentro
g = int(.12 * SR)
mix = np.concatenate([mix[:, -g:], mix, mix[:, :g * 2]], 1)
fuori = os.path.join(QUI, '../src/assets/audio/brusio.mp3')
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-ar', '32000', '-b:a', '64k', fuori], input=mix.T.astype('<f4').tobytes(), check=True)
print(os.path.getsize(fuori) // 1024, 'KB')

#!/usr/bin/env python3
"""Il brusio del bar: una pizzeria vera, lasciata naturale: niente voci sovrapposte, rallentate o filtrate a pezzi.

    python3 strumenti/brusio.py     scrive src/assets/audio/brusio.mp3 (giro da 48 secondi, come vuole core/brusio.ts)

Si prende il tratto più calmo, si toglie un filo di acuti (come sentito da qualche tavolo più in là), i colpi più forti
si abbassano come con un cursore del volume e la fine sfuma dentro l'inizio. Servono numpy, scipy, pyloudnorm e ffmpeg.
Scelta da Filippo il 28/12/2026. La fonte è CC0 (nessun obbligo).
"""
import os, subprocess
import numpy as np
from scipy import signal
import pyloudnorm

QUI = os.path.dirname(os.path.abspath(__file__))
SR, DUR, LUFS, SFUMA = 32000, 48, -27, 3
# Restaurant, Joseph Sardin (una pizzeria francese), bigsoundbank.com/restaurant-s0624.html, CC0
FONTE, DA = 'fonti/pizzeria.mp3', 26


def fai():
    da = DA
    r = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(da), '-t', str(DUR + SFUMA), '-i', os.path.join(QUI, FONTE), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True)
    x = np.frombuffer(r.stdout, '<f4').reshape(-1, 2).T.astype(float)
    n, s = DUR * SR, SFUMA * SR
    assert x.shape[1] >= n + s - SR // 10, 'tratto troppo corto'
    x = np.pad(x, ((0, 0), (0, max(0, n + s - x.shape[1]))))[:, :n + s]
    x = signal.sosfilt(signal.butter(2, 90, 'high', fs=SR, output='sos'), x)
    x = signal.sosfilt(signal.butter(1, 3200, fs=SR, output='sos'), x)
    # il cursore: segue il volume in modo morbido e scende solo quando qualcosa supera di 3 dB il livello normale
    livello = np.sqrt(signal.sosfiltfilt(signal.butter(1, 4, fs=SR, output='sos'), (x ** 2).mean(0)).clip(1e-12))
    giu = np.minimum(1, (np.median(livello) * 10 ** (3 / 20) / livello)) ** .8
    x = x * signal.sosfiltfilt(signal.butter(1, 6, fs=SR, output='sos'), giu)
    t = np.linspace(0, np.pi / 2, s)
    y = x[:, :n].copy()
    y[:, :s] = x[:, :s] * np.sin(t) + x[:, n:] * np.cos(t)
    y *= 10 ** ((LUFS - pyloudnorm.Meter(SR).integrated_loudness(y.T)) / 20)
    g = int(.12 * SR)
    y = np.concatenate([y[:, -g:], y, y[:, :g * 2]], 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '96k', os.path.join(QUI, '../src/assets/audio/brusio.mp3')], input=y.T.astype('<f4').tobytes(), check=True)
    print('punta %.2f' % abs(y).max())


fai()

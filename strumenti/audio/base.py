"""Attrezzi comuni: leggere registrazioni, suonare strumenti veri (soundfont FluidR3) e mixare."""
import os
import subprocess
import tempfile

import mido
import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 44100
QUI = os.path.dirname(os.path.abspath(__file__))
FONTI = os.path.join(QUI, 'fonti')
SF2 = os.environ.get('SF2', '/usr/share/sounds/sf2/FluidR3_GM.sf2')

db = lambda x: 10 ** (x / 20)


def stereo(x):
    return np.column_stack([x, x]) if x.ndim == 1 else x


def filtro(x, tipo, f, ordine=2):
    return sosfilt(butter(ordine, f, tipo, fs=SR, output='sos'), x, axis=0)


def velocita(x, r):
    """suona più in fretta (e più acuto) di r volte"""
    if r == 1:
        return x
    n = int(len(x) / r)
    p = np.linspace(0, len(x) - 1, n)
    return np.column_stack([np.interp(p, np.arange(len(x)), x[:, c]) for c in range(x.shape[1])])


def rec(nome, r=1.0, da=0.0, a=None, hp=None, lp=None, fade=0.008):
    """una registrazione da fonti/, tagliata e filtrata, col picco a 1"""
    x, sr = sf.read(os.path.join(FONTI, nome), always_2d=True)
    x = stereo(x[:, 0]) if x.shape[1] == 1 else x
    if sr != SR:
        g = np.gcd(sr, SR)
        x = resample_poly(x, SR // g, sr // g, axis=0)
    x = x[int(da * SR):int(a * SR) if a else None]
    x = velocita(x, r)
    if hp:
        x = filtro(x, 'highpass', hp)
    if lp:
        x = filtro(x, 'lowpass', lp)
    x = sfuma(x, 0.001, fade)
    return x / max(1e-9, np.abs(x).max())


def sfuma(x, dentro=0.001, fuori=0.01):
    x = stereo(np.array(x, float))
    a, b = int(dentro * SR), min(len(x), int(fuori * SR))
    if a:
        x[:a] *= np.linspace(0, 1, a)[:len(x), None]
    if b:
        x[-b:] *= np.linspace(1, 0, b)[:, None] ** 1.5
    return x


def mix(*pezzi, dur=None):
    """pezzi = (suono, quando, dB[, pan -1..1])"""
    n = max(int(p[1] * SR) + len(p[0]) for p in pezzi)
    if dur:
        n = int(dur * SR)
    out = np.zeros((n, 2))
    for p in pezzi:
        x = stereo(p[0]) * db(p[2])
        if len(p) > 3:
            x = x * np.array([np.cos((p[3] + 1) * np.pi / 4), np.sin((p[3] + 1) * np.pi / 4)]) * 1.414
        i = int(p[1] * SR)
        x = x[:max(0, n - i)]
        out[i:i + len(x)] += x
    return out


def tempo(d):
    return np.arange(int(d * SR)) / SR


def modi(freqs, decadimenti, ampiezze, d=0.4):
    """oggetto colpito: ogni modo è una nota che si spegne da sola"""
    t = tempo(d)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / k) for f, k, a in zip(freqs, decadimenti, ampiezze))
    return sfuma(x / max(1e-9, np.abs(x).max()), 0.0008, 0.02)


def rumore(d, seme=0):
    return np.random.default_rng(seme).standard_normal((int(d * SR), 2)) * 0.3


def curva(d, punti):
    """inviluppo a tratti: [(tempo, valore), ...]"""
    return np.interp(tempo(d), [p[0] for p in punti], [p[1] for p in punti])[:, None]


def scivolo(f, amp):
    """tono la cui frequenza segue la curva f (Hz)"""
    x = np.sin(2 * np.pi * np.cumsum(f.ravel()) / SR)
    return stereo(x) * amp


_ir = {}


def stanza(x, quanto=0.18, lunga=0.9, coda=True):
    """riverbero: quanto = parte bagnata"""
    if lunga not in _ir:
        t = tempo(lunga)
        n = np.random.default_rng(7).standard_normal((len(t), 2)) * np.exp(-t * 6.9 / lunga)[:, None]
        n = filtro(filtro(n, 'highpass', 250), 'lowpass', 5200, 1)
        n[:int(0.012 * SR)] = 0
        _ir[lunga] = n / np.sqrt((n ** 2).sum(0))
    x = stereo(x)
    w = np.column_stack([fftconvolve(x[:, c], _ir[lunga][:, c]) for c in (0, 1)])
    out = np.zeros_like(w)
    out[:len(x)] = x
    out += w * quanto
    return out if coda else out[:len(x)]


def suona(parti, bpm=120, dur=None, riverbero=False):
    """
    Suona con strumenti veri. parti = [dict(p=programma, b=banco, v=volume 0-127, pan=0-127, note=[(battito, durata, nota, forza)],
    pieghe=[(battito, semitoni)], batteria=True/False)]. Restituisce lo stereo.
    """
    mid = mido.MidiFile(ticks_per_beat=960)
    meta = mido.MidiTrack()
    meta.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm)))
    mid.tracks.append(meta)
    canali = [c for c in range(16) if c != 9]
    fine = 0
    for i, q in enumerate(parti):
        ch = 9 if q.get('batteria') else canali.pop(0)
        ev = [(0, 0, mido.Message('control_change', channel=ch, control=0, value=q.get('b', 0))),
              (0, 1, mido.Message('program_change', channel=ch, program=q['p'])),
              (0, 2, mido.Message('control_change', channel=ch, control=7, value=q.get('v', 100))),
              (0, 2, mido.Message('control_change', channel=ch, control=10, value=q.get('pan', 64)))]
        if q.get('pieghe'):  # escursione di 12 semitoni
            for c, v in ((101, 0), (100, 0), (6, 12), (38, 0)):
                ev.append((0, 3, mido.Message('control_change', channel=ch, control=c, value=v)))
            for b, s in q['pieghe']:
                ev.append((int(b * 960), 4, mido.Message('pitchwheel', channel=ch, pitch=int(max(-8192, min(8191, s / 12 * 8192))))))
        for b, d, n, f in q['note']:
            a, z = int(max(0, b) * 960), int((max(0, b) + d) * 960)
            ev.append((a, 6, mido.Message('note_on', channel=ch, note=int(n), velocity=int(max(1, min(127, f))))))
            ev.append((max(z, a + 10), 5, mido.Message('note_off', channel=ch, note=int(n), velocity=0)))
            fine = max(fine, z / 960)
        ev.sort(key=lambda e: (e[0], e[1]))
        tr, ora = mido.MidiTrack(), 0
        for t, _, m in ev:
            tr.append(m.copy(time=t - ora))
            ora = t
        mid.tracks.append(tr)
    with tempfile.TemporaryDirectory() as d:
        mid.save(d + '/a.mid')
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.5', '-r', str(SR), '-R', '1' if riverbero else '0', '-C', '0', '-o', 'synth.midi-bank-select=gs',
                        '-O', 'float', '-T', 'wav', '-F', d + '/a.wav', SF2, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x, _ = sf.read(d + '/a.wav', always_2d=True)
    n = int((dur if dur else fine * 60 / bpm + 1.5) * SR)
    if len(x) < n:
        x = np.vstack([x, np.zeros((n - len(x), 2))])
    return x[:n]


def presenza(x, quanto=0.5):
    """armonici dei bassi: i telefoni non suonano sotto i 300 Hz, così il colpo si sente lo stesso"""
    b = norm(filtro(x, 'lowpass', 260))
    a = filtro(filtro(np.tanh(5 * b) + 0.4 * np.abs(b), 'highpass', 330, 3), 'lowpass', 2200)
    return norm(x) + quanto * norm(a)


def norm(x):
    return x / max(1e-9, np.abs(x).max())


def pesato(x):
    """curva K (BS.1770): quanto forte lo sente l'orecchio"""
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x, axis=0)
    return lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y, axis=0)


def forza(x, finestra=0.05):
    """dB del momento più forte del suono"""
    y = (pesato(x) ** 2).mean(1)
    n = int(finestra * SR)
    m = np.convolve(np.pad(y, (0, n)), np.ones(n) / n, 'valid')
    return 10 * np.log10(max(1e-12, m.max()))


def livella(x, obiettivo, tetto=0.89):
    """porta il suono alla forza voluta, schiacciando con dolcezza i picchi oltre il tetto"""
    x = x * db(obiettivo - forza(x))
    g = 0.6 * tetto
    a = np.abs(x)
    return np.where(a > g, np.sign(x) * (g + (tetto - g) * np.tanh((a - g) / (tetto - g))), x)


def mp3(x, dove, kbps, mono=False):
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        sf.write(f.name, x.mean(1) if mono else x, SR, subtype='FLOAT')
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f.name, '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', dove], check=True)

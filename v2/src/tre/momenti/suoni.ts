import { audio } from '../../core/audio'
import { useSettings } from '../../core/settings'

/** Suoni dei momenti forti, fatti al volo: nessun file in più da scaricare. */
type Banco = NonNullable<ReturnType<typeof audio>>
let fruscio: AudioBuffer | null = null
function rumore(ctx: BaseAudioContext) {
  if (fruscio) return fruscio
  fruscio = ctx.createBuffer(1, 44100 * 2, 44100)
  const d = fruscio.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return fruscio
}
/** una nota che si spegne */
function nota(b: Banco, f: number, quando: number, dura: number, forza: number, tipo: OscillatorType = 'sine', fine = f) {
  const o = b.ctx.createOscillator(), g = b.ctx.createGain(), t = b.ctx.currentTime + quando
  o.type = tipo
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, fine), t + dura)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(forza, t + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
  o.connect(g).connect(b.sfx)
  o.start(t)
  o.stop(t + dura + 0.05)
}
/** un soffio di rumore filtrato */
function soffio(b: Banco, f: number, fine: number, quando: number, dura: number, forza: number, q = 1, attacco = 0.02) {
  const s = b.ctx.createBufferSource(), k = b.ctx.createBiquadFilter(), g = b.ctx.createGain(), t = b.ctx.currentTime + quando
  s.buffer = rumore(b.ctx)
  s.loop = true
  k.type = 'bandpass'
  k.Q.value = q
  k.frequency.setValueAtTime(f, t)
  k.frequency.exponentialRampToValueAtTime(fine, t + dura)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(forza, t + attacco)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
  s.connect(k).connect(g).connect(b.sfx)
  s.start(t, Math.random())
  s.stop(t + dura + 0.05)
}
const F = {
  campana: (b: Banco) => [220, 441, 661, 925, 1190].forEach((f, i) => nota(b, f, 0, 3.2 - i * 0.45, 0.34 / (i + 1))),
  campanello: (b: Banco) => [2100, 4230, 5600].forEach((f, i) => nota(b, f, 0, 1.3 - i * 0.3, 0.2 / (i + 1))),
  corda: (b: Banco) => soffio(b, 380, 1500, 0, 0.32, 0.5, 2.5, 0.14),
  schiocco: (b: Banco) => { soffio(b, 1800, 700, 0, 0.13, 0.9, 0.8, 0.003); nota(b, 190, 0, 0.14, 0.3, 'triangle', 80) },
  martello: (b: Banco) => { nota(b, 330, 0, 0.13, 0.7, 'triangle', 170); nota(b, 910, 0, 0.05, 0.3, 'square', 500); soffio(b, 900, 300, 0, 0.09, 0.6, 0.8, 0.002) },
  vetro: (b: Banco) => [2637, 4186, 6100].forEach((f, i) => nota(b, f, i * 0.004, 0.6 - i * 0.12, 0.16 / (i + 1))),
  scivola: (b: Banco) => soffio(b, 2600, 1300, 0, 1.15, 0.2, 1.6, 0.12),
  vapore: (b: Banco) => { soffio(b, 4200, 6500, 0, 1.5, 0.22, 0.7, 0.08); soffio(b, 1500, 900, 1.1, 0.5, 0.1, 1, 0.05) },
  clic: (b: Banco) => { soffio(b, 2600, 1600, 0, 0.03, 0.5, 1, 0.002); nota(b, 900, 0, 0.03, 0.12, 'square', 500) },
  sabbia: (b: Banco) => soffio(b, 5200, 4600, 0, 0.5, 0.05, 1.2, 0.2),
  gatto: (b: Banco) => { nota(b, 620, 0, 0.18, 0.1, 'sawtooth', 860); nota(b, 860, 0.17, 0.4, 0.12, 'sawtooth', 430) },
  scatto: (b: Banco) => { soffio(b, 3200, 2200, 0, 0.04, 0.5, 0.8, 0.002); soffio(b, 2400, 1500, 0.09, 0.05, 0.4, 0.8, 0.002) },
  leva: (b: Banco) => { nota(b, 1300, 0, 0.03, 0.25, 'square', 500); nota(b, 120, 0.02, 0.4, 0.12, 'sawtooth', 118) },
  indietro: (b: Banco) => { nota(b, 300, 0, 0.55, 0.1, 'sawtooth', 2400); soffio(b, 800, 5000, 0, 0.55, 0.25, 1.5, 0.3) },
  porte: (b: Banco) => { for (const [q, f] of [[0, 300], [0.32, 260], [0.68, 215]]) { nota(b, f, q, 0.24, 0.05 - q * 0.04, 'sawtooth', f * 1.45); soffio(b, 700, 260, q, 0.26, 0.4 - q * 0.45, 0.9, 0.02) } },
  gessetto: (b: Banco) => soffio(b, 3400, 2700, 0, 0.11, 0.28, 5, 0.01),
  morso: (b: Banco) => { soffio(b, 2200, 900, 0, 0.09, 0.8, 0.9, 0.003); soffio(b, 1700, 800, 0.11, 0.07, 0.4, 0.9, 0.003) },
  // i tic dei bot: piccoli, si sentono appena
  'tic-sguardo': (b: Banco) => [784, 880, 698].forEach((f, i) => nota(b, f, i * 0.15, 0.17, 0.045, 'sine', f * 1.03)),
  'tic-fissa': (b: Banco) => { nota(b, 95, 0, 0.32, 0.12, 'sawtooth', 148); soffio(b, 420, 900, 0.02, 0.3, 0.1, 6, 0.08) },
  'tic-glitch': (b: Banco) => [0, 0.07, 0.19, 0.24].forEach((q, i) => { soffio(b, 3800 - i * 600, 2600, q, 0.045, 0.22, 0.8, 0.002); nota(b, 1200 + i * 240, q, 0.03, 0.05, 'square') }),
  'tic-stringe': (b: Banco) => { nota(b, 250, 0, 0.13, 0.22, 'sine', 125); nota(b, 170, 0.14, 0.16, 0.16, 'sine', 240) },
  'tic-sorride': (b: Banco) => [0, 0.15, 0.3].forEach((q, i) => { nota(b, 215 - i * 16, q, 0.1, 0.12, 'triangle', 160); soffio(b, 900, 500, q, 0.09, 0.08, 1.2, 0.01) }),
  'tic-dondola': (b: Banco) => [0, 0.13, 0.26, 0.52].forEach((q) => { nota(b, 260, q, 0.06, 0.32, 'triangle', 150); soffio(b, 700, 350, q, 0.04, 0.22, 0.9, 0.002) }),
  gradino: (b: Banco, k = 0) => { const f = 330 * 2 ** ([0, 4, 7, 12, 16][Math.min(4, k)] / 12); nota(b, f, 0, 0.35, 0.3, 'triangle'); nota(b, f * 2, 0, 0.25, 0.12) },
}
export function suono(n: keyof typeof F, k?: number) {
  const b = audio()
  if (b && useSettings.getState().soundOn && !useSettings.getState().muto) F[n](b, k)
}
/** un sottofondo che resta acceso: torna i comandi per alzarlo o spegnerlo */
export function sottofondo(n: 'brusio' | 'pioggia') {
  const b = audio()
  if (!b) return { a: () => {}, via: () => {} }
  const g = b.ctx.createGain()
  g.gain.value = 0.0001
  g.connect(b.sfx)
  const s = (n === 'pioggia' ? [[5200, 0.6, 0.12]] : [[260, 1.2, 0.8], [520, 2, 0.6], [940, 2.6, 0.25]]).map(([f, q, v], i) => {
    const o = b.ctx.createBufferSource(), k = b.ctx.createBiquadFilter(), gg = b.ctx.createGain(), l = b.ctx.createOscillator(), lg = b.ctx.createGain()
    o.buffer = rumore(b.ctx)
    o.loop = true
    o.playbackRate.value = 0.8 + i * 0.13
    k.type = 'bandpass'
    k.frequency.value = f
    k.Q.value = q
    gg.gain.value = v
    // le voci vanno e vengono, la pioggia è costante
    l.frequency.value = 2.3 + i * 1.7
    lg.gain.value = n === 'pioggia' ? 0 : v * 0.6
    l.connect(lg).connect(gg.gain)
    o.connect(k).connect(gg).connect(g)
    o.start(0, i * 0.4)
    l.start()
    return [o, l]
  }).flat()
  return {
    a: (v: number, tempo = 0.4) => g.gain.setTargetAtTime(Math.max(0.0001, v), b.ctx.currentTime, tempo),
    via: () => { g.gain.setTargetAtTime(0.0001, b.ctx.currentTime, 0.1); setTimeout(() => { s.forEach((x) => x.stop()); g.disconnect() }, 600) },
  }
}

import confetti from 'canvas-confetti'
import { useSettings } from './settings'

/** Suoni sintetizzati con Web Audio: niente file audio da scaricare, stile synthwave. */
let ctx: AudioContext | null = null
let sfxBus: GainNode | null = null
export const audio = () => {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    sfxBus = ctx.createGain()
    sfxBus.gain.value = useSettings.getState().sfxVolume
    sfxBus.connect(ctx.destination)
    useSettings.subscribe((s) => sfxBus && sfxBus.gain.setTargetAtTime(s.sfxVolume, ctx!.currentTime, 0.05))
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}
const out = () => sfxBus!

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, delay = 0, slideTo?: number) {
  const a = audio()
  if (!a) return
  const t = a.currentTime + delay
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(out())
  o.start(t)
  o.stop(t + dur + 0.05)
}

function noise(dur: number, vol = 0.12, delay = 0, freq = 2500) {
  const a = audio()
  if (!a) return
  const t = a.currentTime + delay
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
  const src = a.createBufferSource()
  src.buffer = buf
  const f = a.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  const g = a.createGain()
  g.gain.value = vol
  src.connect(f).connect(g).connect(out())
  src.start(t)
}

export type Sfx = 'card' | 'shuffle' | 'take' | 'scopa' | 'move' | 'capture' | 'king' | 'win' | 'lose' | 'turn' | 'click' | 'deal'

export function sfx(name: Sfx) {
  if (!useSettings.getState().soundOn) return
  switch (name) {
    case 'card':
      return noise(0.08, 0.18, 0, 3200)
    case 'deal':
      return noise(0.05, 0.12, 0, 4200)
    case 'shuffle':
      for (let i = 0; i < 9; i++) noise(0.05, 0.1, i * 0.06, 3000 + i * 150)
      return
    case 'take':
      tone(520, 0.12, 'triangle', 0.12)
      return tone(780, 0.16, 'triangle', 0.1, 0.07)
    case 'scopa':
      ;[523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.07, i * 0.07))
      return noise(0.4, 0.08, 0.05, 6000)
    case 'move':
      return tone(220, 0.08, 'square', 0.06, 0, 180)
    case 'capture':
      tone(160, 0.18, 'sawtooth', 0.1, 0, 60)
      return noise(0.12, 0.12, 0, 900)
    case 'king':
      ;[392, 523, 784].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, i * 0.08))
      return
    case 'win':
      ;[523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.06, i * 0.11))
      return
    case 'lose':
      ;[392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, i * 0.16))
      return
    case 'turn':
      return tone(880, 0.12, 'sine', 0.07)
    case 'click':
      return tone(1200, 0.04, 'square', 0.03)
  }
}

export function vibrate(pattern: number | number[]) {
  if (useSettings.getState().vibrationOn && 'vibrate' in navigator) navigator.vibrate(pattern)
}

const NEON = ['#ff2bd6', '#2f7bff', '#3ff0ff', '#9b30ff', '#ffd166']
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const lite = () => useSettings.getState().lite

export function burst(x = 0.5, y = 0.5, count = 60) {
  if (reduced()) return
  confetti({ particleCount: lite() ? Math.ceil(count * 0.35) : count, spread: 70, startVelocity: 35, origin: { x, y }, colors: NEON, scalar: 0.9, ticks: 120 })
}

export function victoryConfetti() {
  if (reduced()) return
  if (lite()) {
    burst(0.5, 0.7, 90)
    return
  }
  const end = Date.now() + 1800
  const frame = () => {
    confetti({ particleCount: 5, angle: 60, spread: 60, origin: { x: 0, y: 0.75 }, colors: NEON })
    confetti({ particleCount: 5, angle: 120, spread: 60, origin: { x: 1, y: 0.75 }, colors: NEON })
    if (Date.now() < end) requestAnimationFrame(frame)
  }
  frame()
}

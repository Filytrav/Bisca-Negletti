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

/** piccola eco (delay con feedback) per dare corpo a vittorie, medaglie e colpi grossi */
let echoIn: GainNode | null = null
function echo() {
  const a = audio()
  if (!a) return out()
  if (!echoIn) {
    echoIn = a.createGain()
    const d = a.createDelay(1)
    d.delayTime.value = 0.16
    const fb = a.createGain()
    fb.gain.value = 0.32
    const lp = a.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 2600
    const wet = a.createGain()
    wet.gain.value = 0.45
    echoIn.connect(d)
    d.connect(lp).connect(fb).connect(d)
    lp.connect(wet).connect(out())
  }
  return echoIn
}

/** variazione casuale leggera, così i suoni ripetuti (carte, dadi) non sembrano tutti uguali */
const vary = (x: number, amt = 0.08) => x * (1 + (Math.random() * 2 - 1) * amt)

type ToneOpt = { type?: OscillatorType; vol?: number; delay?: number; slideTo?: number; attack?: number; wet?: boolean; detune?: number }
function tone(freq: number, dur: number, type: OscillatorType | ToneOpt = 'sine', vol = 0.15, delay = 0, slideTo?: number) {
  const o2: ToneOpt = typeof type === 'object' ? type : { type, vol, delay, slideTo }
  const a = audio()
  if (!a) return
  const t = a.currentTime + (o2.delay ?? 0)
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = o2.type ?? 'sine'
  o.frequency.setValueAtTime(freq, t)
  if (o2.detune) o.detune.value = o2.detune
  if (o2.slideTo) o.frequency.exponentialRampToValueAtTime(o2.slideTo, t + dur)
  const v = o2.vol ?? 0.15
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(v, t + (o2.attack ?? 0.01))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(out())
  if (o2.wet) g.connect(echo())
  o.start(t)
  o.stop(t + dur + 0.05)
}

type NoiseOpt = { vol?: number; delay?: number; freq?: number; to?: number; type?: BiquadFilterType; q?: number; attack?: number; wet?: boolean; curve?: number }
function noise(dur: number, vol: number | NoiseOpt = 0.12, delay = 0, freq = 2500) {
  const n: NoiseOpt = typeof vol === 'object' ? vol : { vol, delay, freq }
  const a = audio()
  if (!a) return
  const t = a.currentTime + (n.delay ?? 0)
  const buf = a.createBuffer(1, Math.max(1, Math.floor(a.sampleRate * dur)), a.sampleRate)
  const d = buf.getChannelData(0)
  const att = Math.floor(d.length * (n.attack ?? 0))
  const curve = n.curve ?? 2
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (i < att ? i / att : (1 - (i - att) / (d.length - att)) ** curve)
  const src = a.createBufferSource()
  src.buffer = buf
  const f = a.createBiquadFilter()
  f.type = n.type ?? 'bandpass'
  f.frequency.setValueAtTime(n.freq ?? 2500, t)
  if (n.to) f.frequency.exponentialRampToValueAtTime(n.to, t + dur)
  if (n.q) f.Q.value = n.q
  const g = a.createGain()
  g.gain.value = n.vol ?? 0.12
  src.connect(f).connect(g).connect(out())
  if (n.wet) g.connect(echo())
  src.start(t)
}

/** accordo: più toni insieme, leggermente sfasati */
const chord = (fs: number[], dur: number, o: ToneOpt = {}) => fs.forEach((f) => tone(f, dur, { type: 'triangle', vol: 0.05, ...o, detune: (Math.random() - 0.5) * 8 }))
/** scintillio: note acute veloci, tipo luccichio */
const sparkle = (delay = 0, n = 6, vol = 0.035) => {
  for (let i = 0; i < n; i++) tone(vary(1800 + Math.random() * 1600, 0.02), 0.14, { type: 'sine', vol, delay: delay + i * 0.045, wet: true })
}
/** colpo secco su legno/tavolo */
const knock = (freq = 180, vol = 0.14, delay = 0) => {
  tone(freq, 0.09, { type: 'sine', vol, delay, slideTo: freq * 0.55 })
  noise(0.04, { vol: vol * 0.7, delay, freq: freq * 9, q: 1.2 })
}

export type Sfx =
  | 'card' | 'shuffle' | 'take' | 'scopa' | 'move' | 'capture' | 'king' | 'win' | 'lose' | 'turn' | 'click' | 'deal'
  // giochi
  | 'diceShake' | 'diceRoll' | 'cupSlam' | 'chips' | 'missile' | 'boom' | 'sink' | 'splash' | 'drop' | 'hop' | 'eat'
  | 'flip' | 'match' | 'miss' | 'bid' | 'liar' | 'reveal' | 'steal' | 'bust' | 'sette'
  // interfaccia
  | 'coin' | 'coinLand' | 'medal' | 'platinum' | 'chat' | 'myTurn' | 'tick' | 'tickUrgent' | 'stamp' | 'whoosh' | 'count' | 'unlock' | 'clutch' | 'heart'

export function sfx(name: Sfx) {
  if (!useSettings.getState().soundOn) return
  switch (name) {
    // ——— base ———
    case 'card':
      noise(0.07, { vol: 0.16, freq: vary(3600), to: 1800, q: 0.8 })
      return knock(vary(240), 0.05, 0.05)
    case 'deal':
      return noise(0.05, { vol: 0.12, freq: vary(4400), to: 2600, q: 0.9 })
    case 'shuffle':
      // mazzo fatto frullare: tanti piccoli fruscii che accelerano, poi il colpo del mazzo pareggiato
      for (let i = 0; i < 14; i++) noise(0.035, { vol: 0.08, delay: i * 0.045 * (1 - i / 40), freq: vary(3200 + i * 90) })
      return knock(200, 0.08, 0.62)
    case 'take':
      tone(523, 0.1, { type: 'triangle', vol: 0.1 })
      tone(784, 0.14, { type: 'triangle', vol: 0.09, delay: 0.06 })
      return noise(0.12, { vol: 0.07, delay: 0.02, freq: 2200, to: 900 })
    case 'scopa':
      ;[523, 659, 784, 1046].forEach((f, i) => tone(f, 0.26, { type: 'sawtooth', vol: 0.06, delay: i * 0.06, wet: true }))
      noise(0.4, { vol: 0.09, delay: 0.04, freq: 6000, to: 1500 })
      return sparkle(0.25, 8)
    case 'move':
      return tone(vary(220), 0.08, { type: 'square', vol: 0.05, slideTo: 170 })
    case 'capture':
      tone(160, 0.18, { type: 'sawtooth', vol: 0.09, slideTo: 60 })
      return noise(0.12, { vol: 0.12, freq: 900 })
    case 'king':
      ;[392, 523, 659, 784].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.09, delay: i * 0.07, wet: true }))
      return sparkle(0.3, 6)
    case 'win':
      // arpeggio arcade + accordo pieno + luccichio
      ;[523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, { type: 'square', vol: 0.035, delay: i * 0.09 }))
      chord([523, 659, 784, 1046], 1.1, { delay: 0.48, vol: 0.05, attack: 0.04, wet: true, type: 'sawtooth' })
      tone(131, 1, { type: 'triangle', vol: 0.12, delay: 0.48 })
      return sparkle(0.55, 10, 0.03)
    case 'lose':
      // "wah wah" da cabinato: note che scendono piegandosi
      ;[392, 370, 349].forEach((f, i) => tone(f, 0.3, { type: 'sawtooth', vol: 0.05, delay: i * 0.28, slideTo: f * 0.94 }))
      return tone(330, 0.9, { type: 'sawtooth', vol: 0.05, delay: 0.84, slideTo: 196 })
    case 'turn':
      tone(880, 0.1, { type: 'sine', vol: 0.06 })
      return tone(1320, 0.14, { type: 'sine', vol: 0.05, delay: 0.07 })
    case 'click':
      return tone(1200, 0.035, { type: 'square', vol: 0.025 })

    // ——— giochi ———
    case 'diceShake':
      // dadi che sbattono nel bicchiere di cuoio
      for (let i = 0; i < 12; i++) knock(vary(700 + Math.random() * 500, 0.1), 0.035, i * 0.05 + Math.random() * 0.02)
      return noise(0.6, { vol: 0.04, freq: 1200, type: 'lowpass' })
    case 'diceRoll':
      // rotolano sul tavolo e rimbalzano sempre più piano
      for (let i = 0; i < 7; i++) knock(vary(900 - i * 60), 0.09 * (1 - i / 9), i * 0.07 + i * i * 0.012)
      return
    case 'cupSlam':
      knock(110, 0.22)
      return noise(0.18, { vol: 0.1, freq: 400, type: 'lowpass' })
    case 'chips':
      // fiches che si impilano
      for (let i = 0; i < 4; i++) tone(vary(3100 + i * 120, 0.03), 0.05, { type: 'triangle', vol: 0.05, delay: i * 0.055 })
      return noise(0.05, { vol: 0.06, freq: 5000, delay: 0.18 })
    case 'missile':
      return tone(1600, 0.45, { type: 'sine', vol: 0.05, slideTo: 300 })
    case 'boom':
      tone(120, 0.5, { type: 'sine', vol: 0.25, slideTo: 35 })
      noise(0.6, { vol: 0.22, freq: 1800, to: 120, type: 'lowpass', curve: 1.5 })
      return noise(0.12, { vol: 0.12, freq: 3000 })
    case 'sink':
      tone(90, 1.1, { type: 'sine', vol: 0.25, slideTo: 28 })
      noise(1.2, { vol: 0.2, freq: 900, to: 80, type: 'lowpass', curve: 1.2, wet: true })
      for (let i = 0; i < 6; i++) tone(vary(500 + i * 90, 0.2), 0.08, { type: 'sine', vol: 0.03, delay: 0.6 + i * 0.09, slideTo: 900 })
      return
    case 'splash':
      noise(0.45, { vol: 0.14, freq: 4000, to: 700, type: 'bandpass', q: 0.6, attack: 0.05 })
      for (let i = 0; i < 4; i++) tone(vary(600, 0.25), 0.07, { type: 'sine', vol: 0.025, delay: 0.25 + i * 0.07, slideTo: 1100 })
      return
    case 'drop':
      // gettone che scende e fa "clack" sul fondo
      tone(1300, 0.16, { type: 'sine', vol: 0.03, slideTo: 500 })
      return knock(vary(420), 0.14, 0.15)
    case 'hop':
      tone(300, 0.12, { type: 'triangle', vol: 0.07, slideTo: 620 })
      return knock(260, 0.09, 0.13)
    case 'eat':
      knock(200, 0.12)
      noise(0.25, { vol: 0.09, freq: 5000, to: 1500, delay: 0.03 })
      return tone(700, 0.2, { type: 'square', vol: 0.03, delay: 0.04, slideTo: 1400 })
    case 'flip':
      return noise(0.06, { vol: 0.11, freq: vary(2800), to: 5200, q: 1 })
    case 'match':
      ;[880, 1320].forEach((f, i) => tone(f, 0.25, { type: 'sine', vol: 0.07, delay: i * 0.08, wet: true }))
      return sparkle(0.12, 5)
    case 'miss':
      return tone(196, 0.22, { type: 'square', vol: 0.03, slideTo: 165 })
    case 'bid':
      return tone(vary(660, 0.03), 0.12, { type: 'triangle', vol: 0.07, slideTo: 880 })
    case 'liar':
      // "Dubito!": colpo da film
      tone(70, 0.6, { type: 'sawtooth', vol: 0.1, slideTo: 45 })
      chord([233, 277, 349], 0.6, { type: 'sawtooth', vol: 0.04, wet: true })
      return knock(120, 0.18)
    case 'reveal':
      noise(0.35, { vol: 0.08, freq: 800, to: 5000, attack: 0.7 })
      return tone(1046, 0.3, { type: 'sine', vol: 0.06, delay: 0.32, wet: true })
    case 'steal':
      noise(0.18, { vol: 0.12, freq: 1200, to: 4500 })
      return tone(330, 0.2, { type: 'square', vol: 0.04, slideTo: 990, delay: 0.05 })
    case 'bust':
      return tone(220, 0.5, { type: 'sawtooth', vol: 0.07, slideTo: 80 })
    case 'sette':
      ;[659, 784, 988, 1318].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.07, delay: i * 0.06, wet: true }))
      return sparkle(0.2, 6)

    // ——— interfaccia ———
    case 'coin':
      // moneta che gira in aria
      for (let i = 0; i < 10; i++) tone(vary(2600, 0.04), 0.04, { type: 'sine', vol: 0.03, delay: i * (0.06 + i * 0.006) })
      return noise(0.25, { vol: 0.04, freq: 2000, to: 6000 })
    case 'coinLand':
      tone(2400, 0.5, { type: 'sine', vol: 0.06, wet: true })
      tone(3600, 0.35, { type: 'sine', vol: 0.03 })
      return knock(500, 0.08)
    case 'medal':
      ;[784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.07, delay: i * 0.07, wet: true }))
      return sparkle(0.3, 8, 0.04)
    case 'platinum':
      // fanfara: ottoni sintetici + timpano + luccichio lungo
      ;[[392, 0], [392, 0.14], [392, 0.28], [523, 0.42]].forEach(([f, d]) => tone(f, 0.16, { type: 'sawtooth', vol: 0.07, delay: d }))
      chord([523, 659, 784, 1046], 1.6, { type: 'sawtooth', vol: 0.05, delay: 0.62, attack: 0.05, wet: true })
      tone(65, 1.4, { type: 'sine', vol: 0.2, delay: 0.62, slideTo: 60 })
      sparkle(0.7, 16, 0.035)
      return sparkle(1.3, 10, 0.025)
    case 'chat':
      tone(vary(900, 0.04), 0.07, { type: 'sine', vol: 0.06, slideTo: 1500 })
      return tone(1700, 0.05, { type: 'sine', vol: 0.03, delay: 0.07 })
    case 'myTurn':
      tone(660, 0.12, { type: 'triangle', vol: 0.07 })
      tone(990, 0.12, { type: 'triangle', vol: 0.07, delay: 0.09 })
      return tone(1320, 0.22, { type: 'sine', vol: 0.06, delay: 0.18, wet: true })
    case 'tick':
      return tone(2000, 0.025, { type: 'square', vol: 0.02 })
    case 'tickUrgent':
      tone(1600, 0.05, { type: 'square', vol: 0.04 })
      return tone(1200, 0.05, { type: 'square', vol: 0.03, delay: 0.12 })
    case 'stamp':
      knock(90, 0.2)
      return noise(0.1, { vol: 0.1, freq: 600, type: 'lowpass' })
    case 'whoosh':
      return noise(0.35, { vol: 0.08, freq: 400, to: 3500, attack: 0.5, q: 1.5 })
    case 'count':
      return tone(vary(1500, 0.05), 0.03, { type: 'square', vol: 0.02 })
    case 'unlock':
      knock(800, 0.08)
      tone(1046, 0.2, { type: 'triangle', vol: 0.06, delay: 0.08, wet: true })
      return tone(1568, 0.3, { type: 'triangle', vol: 0.06, delay: 0.16, wet: true })
    case 'heart':
      // battito: tum-tum
      tone(62, 0.16, { type: 'sine', vol: 0.24, slideTo: 42 })
      return tone(56, 0.2, { type: 'sine', vol: 0.18, delay: 0.24, slideTo: 38 })
    case 'clutch':
      // momento clou: battito basso + risucchio
      tone(55, 0.4, { type: 'sine', vol: 0.22, slideTo: 40 })
      noise(0.5, { vol: 0.07, freq: 3000, to: 300, delay: 0.05 })
      return tone(55, 0.4, { type: 'sine', vol: 0.18, delay: 0.42, slideTo: 40 })
  }
}

/** nota della conta dei punti: sale di mezzo tono in mezzo tono (p da 0 a 1, su un'ottava e mezza) */
export function countNote(p: number) {
  if (!useSettings.getState().soundOn) return
  tone(392 * 2 ** (Math.round(p * 18) / 12), 0.12, { type: 'triangle', vol: 0.07 })
}

/** colpo di una carta pesante: w da 0 a 1 */
export function thump(w: number) {
  if (!useSettings.getState().soundOn) return
  tone(130 - 45 * w, 0.16 + 0.16 * w, { type: 'sine', vol: 0.08 + 0.16 * w, slideTo: 45 })
  noise(0.09 + 0.08 * w, { vol: 0.07 + 0.09 * w, freq: 1500 - 700 * w, to: 200, type: 'lowpass' })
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

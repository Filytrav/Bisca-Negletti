import { audio } from './fx'
import { useSettings } from './settings'

/**
 * Musica di sottofondo generata in tempo reale con Web Audio: un loop synthwave rilassato
 * (pad, basso, arpeggio con eco, batteria morbida). Nessun file da scaricare.
 */

const BPM = 84
const BEAT = 60 / BPM
const STEP = BEAT / 4 // sedicesimi
const BAR_STEPS = 16

// La minore: Am – F – C – G, poi Am – F – G – E
const PROGRESSION: number[][] = [
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [48, 52, 55], // C
  [55, 59, 62], // G
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [55, 59, 62], // G
  [52, 56, 59], // E
]

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

let bus: GainNode | null = null
let delayIn: GainNode | null = null
let timer: number | null = null
let nextTime = 0
let step = 0
let playing = false

function setup(a: AudioContext) {
  if (bus) return
  bus = a.createGain()
  bus.gain.value = 0
  bus.connect(a.destination)
  // eco per l'arpeggio
  delayIn = a.createGain()
  const delay = a.createDelay()
  delay.delayTime.value = BEAT * 0.75
  const fb = a.createGain()
  fb.gain.value = 0.35
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 2200
  delayIn.connect(delay)
  delay.connect(lp).connect(fb).connect(delay)
  lp.connect(bus)
  delayIn.connect(bus)
}

function voice(a: AudioContext, t: number, freq: number, dur: number, type: OscillatorType, vol: number, opts: { cutoff?: number; detune?: number; attack?: number; dest?: AudioNode } = {}) {
  const o = a.createOscillator()
  o.type = type
  o.frequency.value = freq
  if (opts.detune) o.detune.value = opts.detune
  const g = a.createGain()
  const att = opts.attack ?? 0.01
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + att)
  g.gain.setTargetAtTime(0.0001, t + dur * 0.7, dur * 0.25)
  let node: AudioNode = o
  if (opts.cutoff) {
    const f = a.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = opts.cutoff
    node = o.connect(f)
  }
  node.connect(g).connect(opts.dest ?? bus!)
  o.start(t)
  o.stop(t + dur + 0.5)
}

function kick(a: AudioContext, t: number) {
  const o = a.createOscillator()
  const g = a.createGain()
  o.frequency.setValueAtTime(110, t)
  o.frequency.exponentialRampToValueAtTime(40, t + 0.18)
  g.gain.setValueAtTime(0.5, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
  o.connect(g).connect(bus!)
  o.start(t)
  o.stop(t + 0.35)
}

let noiseBuf: AudioBuffer | null = null
function hat(a: AudioContext, t: number, vol: number) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 0.1, a.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const src = a.createBufferSource()
  src.buffer = noiseBuf
  const f = a.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = 7000
  const g = a.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
  src.connect(f).connect(g).connect(bus!)
  src.start(t)
}

function schedule(a: AudioContext) {
  while (nextTime < a.currentTime + 0.25) {
    const bar = Math.floor(step / BAR_STEPS) % PROGRESSION.length
    const s = step % BAR_STEPS
    const chord = PROGRESSION[bar]
    const t = nextTime

    if (s === 0) {
      // pad: tre voci per nota, leggermente scordate
      for (const n of chord) for (const d of [-7, 0, 7]) voice(a, t, hz(n), BAR_STEPS * STEP, 'sawtooth', 0.018, { cutoff: 900, detune: d, attack: 0.6 })
    }
    if (s % 2 === 0) voice(a, t, hz(chord[0] - 24), STEP * 1.6, 'triangle', s % 4 === 0 ? 0.16 : 0.1, { cutoff: 600 })
    if (bar % 2 === 1 || step > BAR_STEPS * 8) {
      // arpeggio (entra dopo il primo giro)
      const notes = [...chord, chord[0] + 12, chord[1] + 12, ...chord.slice().reverse()]
      if (s % 2 === 0) voice(a, t, hz(notes[(s / 2) % notes.length] + 12), STEP * 1.5, 'triangle', 0.035, { dest: delayIn! })
    }
    if (s === 0 || s === 8) kick(a, t)
    if (s % 4 === 2) hat(a, t, 0.05)
    if (s % 2 === 1) hat(a, t, 0.015)

    nextTime += STEP
    step++
  }
}

function start() {
  const a = audio()
  if (!a || playing) return
  setup(a)
  playing = true
  nextTime = a.currentTime + 0.1
  bus!.gain.cancelScheduledValues(a.currentTime)
  bus!.gain.setTargetAtTime(useSettings.getState().musicVolume * 0.6, a.currentTime, 0.8)
  timer = window.setInterval(() => schedule(a), 40)
}

function stop() {
  const a = audio()
  if (!a || !playing) return
  playing = false
  bus!.gain.setTargetAtTime(0, a.currentTime, 0.3)
  const t = timer
  timer = null
  setTimeout(() => t && clearInterval(t), 1200)
}

/** Collega la musica alle impostazioni. Parte al primo tocco (i browser non permettono l'autoplay). */
export function initMusic() {
  let unlocked = false
  const apply = () => {
    const { musicOn, musicVolume } = useSettings.getState()
    if (!unlocked) return
    if (musicOn) start()
    else stop()
    const a = audio()
    if (a && bus && playing) bus.gain.setTargetAtTime(musicVolume * 0.6, a.currentTime, 0.1)
  }
  const unlock = () => {
    unlocked = true
    apply()
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  useSettings.subscribe(apply)
  // in background la musica si ferma
  document.addEventListener('visibilitychange', () => {
    if (!unlocked) return
    if (document.hidden) stop()
    else apply()
  })
}

import { audio } from './fx'
import { useSettings } from './settings'

/**
 * Musica di sottofondo generata in tempo reale con Web Audio, nessun file da scaricare.
 * Ogni "scena" ha il suo brano: il menu è tranquillo, ogni gioco ha un'atmosfera sua.
 * Quando si cambia scena il brano sfuma e parte il nuovo.
 */

export type Scene = 'menu' | 'bisca' | 'casino' | 'mente' | 'bugie' | 'torneo'

/** brano per ogni gioco */
export const SCENE_OF: Record<string, Scene> = {
  briscola: 'bisca',
  scopa: 'bisca',
  tressette: 'bisca',
  settemezzo: 'casino',
  blackjack: 'casino',
  tombola: 'casino',
  dama: 'mente',
  forza4: 'mente',
  dadi: 'bugie',
  bugie: 'bugie',
  rubamazzo: 'bisca',
  chiamata: 'bisca',
  navale: 'mente',
  memory: 'mente',
}

interface Track {
  bpm: number
  /** 0 = dritto, 0.15–0.3 = swing sui sedicesimi dispari */
  swing: number
  /** accordi in note MIDI, una battuta ciascuno */
  chords: number[][]
  pad?: { type: OscillatorType; vol: number; cutoff: number; attack: number; detune: number }
  /** basso: per ogni sedicesimo, intervallo dalla fondamentale (null = pausa) */
  bass?: { steps: (number | null)[]; type: OscillatorType; vol: number; cutoff: number; len: number }
  /** arpeggio: indici nelle note dell'accordo (null = pausa), suonato un'ottava sopra */
  arp?: { steps: (number | null)[]; type: OscillatorType; vol: number; len: number; octave: number; echo: boolean; fromBar?: number }
  /** melodia lunga: una nota per battuta (gradi sull'accordo), di tanto in tanto */
  lead?: { type: OscillatorType; vol: number; every: number }
  kick?: number[]
  snare?: number[]
  hat?: number[]
  hatVol?: number
  rim?: number[]
  /** volume complessivo del brano */
  gain: number
}

const x = null
const TRACKS: Record<Scene, Track> = {
  // Menu: lounge notturna, accordi morbidi stile piano elettrico, quasi niente batteria
  menu: {
    bpm: 70,
    swing: 0.12,
    chords: [
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 62], // Em7
      [50, 53, 57, 60], // Dm7
      [48, 52, 55, 59], // Cmaj7
      [53, 57, 60, 64],
      [52, 55, 59, 62],
      [50, 53, 57, 60],
      [55, 59, 62, 65], // G7
    ],
    pad: { type: 'sine', vol: 0.03, cutoff: 1400, attack: 1.2, detune: 5 },
    bass: { steps: [0, x, x, x, x, x, x, x, 0, x, x, x, x, x, 7, x], type: 'sine', vol: 0.14, cutoff: 400, len: 3 },
    arp: { steps: [x, x, 2, x, x, x, 3, x, x, x, 1, x, x, x, 2, x], type: 'triangle', vol: 0.03, len: 2.5, octave: 12, echo: true },
    hat: [4, 12],
    hatVol: 0.012,
    gain: 0.75,
  },
  // Carte al bar: tarantella leggera in Re minore, mandolino a pizzico e basso che cammina
  bisca: {
    bpm: 104,
    swing: 0.18,
    chords: [
      [50, 53, 57], // Dm
      [55, 58, 62], // Gm
      [57, 61, 64], // A
      [50, 53, 57], // Dm
      [48, 52, 55], // C
      [53, 57, 60], // F
      [55, 58, 62], // Gm
      [57, 61, 64], // A
    ],
    pad: { type: 'sawtooth', vol: 0.01, cutoff: 800, attack: 0.4, detune: 7 },
    bass: { steps: [0, x, x, x, 7, x, x, x, 12, x, x, x, 7, x, x, x], type: 'triangle', vol: 0.15, cutoff: 700, len: 1.5 },
    arp: { steps: [0, 0, 1, x, 2, 2, 1, x, 0, 0, 1, x, 2, 1, 0, x], type: 'square', vol: 0.02, len: 0.6, octave: 12, echo: false },
    lead: { type: 'triangle', vol: 0.035, every: 2 },
    kick: [0, 8],
    rim: [4, 12],
    hat: [2, 6, 10, 14],
    hatVol: 0.03,
    gain: 0.7,
  },
  // Sette e mezzo: swing da casinò, accordi jazz e piatti spazzolati
  casino: {
    bpm: 116,
    swing: 0.28,
    chords: [
      [57, 60, 64, 67], // Am7
      [50, 53, 57, 60], // Dm7
      [55, 59, 62, 65], // G7
      [48, 52, 55, 59], // Cmaj7
      [53, 57, 60, 64], // Fmaj7
      [59, 62, 65, 69], // Bm7b5
      [52, 56, 59, 62], // E7
      [57, 60, 64, 67],
    ],
    pad: { type: 'triangle', vol: 0.02, cutoff: 1600, attack: 0.05, detune: 3 },
    bass: { steps: [0, x, x, x, 4, x, x, x, 7, x, x, x, 9, x, x, x], type: 'triangle', vol: 0.16, cutoff: 600, len: 1.2 },
    arp: { steps: [x, x, x, x, x, x, 3, 2, x, x, x, x, x, 1, x, x], type: 'sine', vol: 0.04, len: 1, octave: 12, echo: true },
    kick: [0, 10],
    snare: [4, 12],
    hat: [0, 3, 4, 7, 8, 11, 12, 15],
    hatVol: 0.025,
    gain: 0.65,
  },
  // Dama e Forza 4: sintetizzatori concentrati, arpeggio ipnotico in Do minore
  mente: {
    bpm: 96,
    swing: 0,
    chords: [
      [48, 51, 55], // Cm
      [44, 48, 51], // Ab
      [51, 55, 58], // Eb
      [46, 50, 53], // Bb
    ],
    pad: { type: 'sawtooth', vol: 0.014, cutoff: 1000, attack: 0.8, detune: 9 },
    bass: { steps: [0, x, 0, x, 0, x, 0, x, 0, x, 0, x, 0, x, 12, x], type: 'sawtooth', vol: 0.06, cutoff: 380, len: 0.8 },
    arp: { steps: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3], type: 'square', vol: 0.016, len: 0.7, octave: 24, echo: true, fromBar: 2 },
    kick: [0, 8],
    hat: [4, 12],
    hatVol: 0.02,
    gain: 0.7,
  },
  // Dadi e Bugie: noir sospettoso, pizzicati e battito cardiaco
  bugie: {
    bpm: 88,
    swing: 0.1,
    chords: [
      [52, 55, 59], // Em
      [48, 52, 55], // C
      [45, 48, 52], // Am
      [47, 51, 54], // B
    ],
    pad: { type: 'sawtooth', vol: 0.012, cutoff: 650, attack: 1.5, detune: 12 },
    bass: { steps: [0, x, x, 0, x, x, x, x, 0, x, x, 0, x, x, x, x], type: 'sine', vol: 0.2, cutoff: 300, len: 1 },
    arp: { steps: [0, x, x, 2, x, x, 1, x, x, 3, x, x, 2, x, 1, x], type: 'triangle', vol: 0.03, len: 0.35, octave: 12, echo: true },
    lead: { type: 'sine', vol: 0.03, every: 4 },
    kick: [0, 3],
    rim: [10],
    hat: [6, 14],
    hatVol: 0.018,
    gain: 0.75,
  },
  // Torneo: il synthwave originale, più carico
  torneo: {
    bpm: 92,
    swing: 0,
    chords: [
      [57, 60, 64],
      [53, 57, 60],
      [48, 52, 55],
      [55, 59, 62],
      [57, 60, 64],
      [53, 57, 60],
      [55, 59, 62],
      [52, 56, 59],
    ],
    pad: { type: 'sawtooth', vol: 0.018, cutoff: 900, attack: 0.6, detune: 7 },
    bass: { steps: [0, x, 0, x, 0, x, 0, x, 0, x, 0, x, 0, x, 0, x], type: 'triangle', vol: 0.13, cutoff: 600, len: 1.6 },
    arp: { steps: [0, x, 1, x, 2, x, 3, x, 4, x, 2, x, 1, x, 0, x], type: 'triangle', vol: 0.035, len: 1.5, octave: 12, echo: true, fromBar: 1 },
    kick: [0, 4, 8, 12],
    snare: [4, 12],
    hat: [2, 6, 10, 14],
    hatVol: 0.04,
    gain: 0.6,
  },
}

const BAR_STEPS = 16
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

let bus: GainNode | null = null
let delay: DelayNode | null = null
let delayIn: GainNode | null = null
let timer: number | null = null
let nextTime = 0
let step = 0
let playing = false
let scene: Scene = 'menu'
let track = TRACKS.menu
let pending: Scene | null = null
let pendingAt = 0

const level = () => useSettings.getState().musicVolume * 0.6 * track.gain

function setup(a: AudioContext) {
  if (bus) return
  bus = a.createGain()
  bus.gain.value = 0
  bus.connect(a.destination)
  // eco per arpeggi e melodia
  delayIn = a.createGain()
  delay = a.createDelay()
  delay.delayTime.value = (60 / track.bpm) * 0.75
  const fb = a.createGain()
  fb.gain.value = 0.32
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
  g.gain.setTargetAtTime(0.0001, t + Math.max(att, dur * 0.7), dur * 0.25)
  let node: AudioNode = o
  if (opts.cutoff) {
    const f = a.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = opts.cutoff
    node = o.connect(f)
  }
  node.connect(g).connect(opts.dest ?? bus!)
  o.start(t)
  o.stop(t + dur + att + 0.6)
}

function kick(a: AudioContext, t: number, vol = 0.45) {
  const o = a.createOscillator()
  const g = a.createGain()
  o.frequency.setValueAtTime(110, t)
  o.frequency.exponentialRampToValueAtTime(40, t + 0.18)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
  o.connect(g).connect(bus!)
  o.start(t)
  o.stop(t + 0.35)
}

let noiseBuf: AudioBuffer | null = null
function noise(a: AudioContext, t: number, vol: number, filter: BiquadFilterType, freq: number, len: number) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 0.3, a.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const src = a.createBufferSource()
  src.buffer = noiseBuf
  const f = a.createBiquadFilter()
  f.type = filter
  f.frequency.value = freq
  const g = a.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  src.connect(f).connect(g).connect(bus!)
  src.start(t)
  src.stop(t + len + 0.05)
}

function rim(a: AudioContext, t: number) {
  const o = a.createOscillator()
  o.type = 'square'
  o.frequency.value = 1700
  const g = a.createGain()
  g.gain.setValueAtTime(0.03, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04)
  o.connect(g).connect(bus!)
  o.start(t)
  o.stop(t + 0.06)
}

function schedule(a: AudioContext) {
  while (nextTime < a.currentTime + 0.25) {
    const T = track
    const STEP = 60 / T.bpm / 4
    // cambio brano: all'inizio della battuta, dopo la sfumata
    if (pending && (step % BAR_STEPS === 0 || nextTime > pendingAt + 0.9)) {
      scene = pending
      pending = null
      track = TRACKS[scene]
      step = 0
      if (delay) delay.delayTime.setValueAtTime((60 / track.bpm) * 0.75, nextTime)
      bus!.gain.setTargetAtTime(level(), nextTime, 0.6)
      continue
    }
    const bar = Math.floor(step / BAR_STEPS)
    const chord = T.chords[bar % T.chords.length]
    const s = step % BAR_STEPS
    const t = nextTime + (s % 2 === 1 ? T.swing * STEP : 0)

    if (s === 0 && T.pad) {
      const p = T.pad
      for (const n of chord) for (const d of [-p.detune, 0, p.detune]) voice(a, t, hz(n), BAR_STEPS * STEP, p.type, p.vol, { cutoff: p.cutoff, detune: d, attack: p.attack })
    }
    const b = T.bass?.steps[s]
    if (T.bass && b != null) voice(a, t, hz(chord[0] - 24 + b), STEP * T.bass.len, T.bass.type, s % 4 === 0 ? T.bass.vol : T.bass.vol * 0.75, { cutoff: T.bass.cutoff })
    const ar = T.arp?.steps[s]
    if (T.arp && ar != null && bar >= (T.arp.fromBar ?? 0)) {
      const notes = [...chord, ...chord.map((n) => n + 12)]
      voice(a, t, hz(notes[ar % notes.length] + T.arp.octave), STEP * T.arp.len, T.arp.type, T.arp.vol, { dest: T.arp.echo ? delayIn! : bus! })
    }
    if (T.lead && s === 0 && bar % T.lead.every === T.lead.every - 1) {
      // una nota lunga e cantabile sopra l'accordo
      const n = chord[(bar >> 1) % chord.length] + 12
      voice(a, t, hz(n), STEP * 10, T.lead.type, T.lead.vol, { attack: 0.15, dest: delayIn! })
      voice(a, t + STEP * 6, hz(chord[(bar + 1) % chord.length] + 12), STEP * 6, T.lead.type, T.lead.vol * 0.8, { attack: 0.1, dest: delayIn! })
    }
    if (T.kick?.includes(s)) kick(a, t, scene === 'bugie' ? 0.35 : 0.45)
    if (T.snare?.includes(s)) noise(a, t, 0.05, 'bandpass', 1800, 0.12)
    if (T.rim?.includes(s)) rim(a, t)
    if (T.hat?.includes(s)) noise(a, t, T.hatVol ?? 0.03, 'highpass', 7000, 0.05)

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
  step = 0
  if (pending) {
    scene = pending
    pending = null
  }
  track = TRACKS[scene]
  bus!.gain.cancelScheduledValues(a.currentTime)
  bus!.gain.setTargetAtTime(level(), a.currentTime, 0.8)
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

/** Cambia brano (sfuma il vecchio e parte il nuovo a inizio battuta). */
export function setMusicScene(next: Scene) {
  if (next === (pending ?? scene)) return
  const a = audio()
  if (!playing || !a || !bus) {
    scene = next
    pending = null
    track = TRACKS[next]
    return
  }
  pending = next
  pendingAt = a.currentTime
  bus.gain.setTargetAtTime(0.0001, a.currentTime, 0.3)
}

/** Collega la musica alle impostazioni. Parte al primo tocco (i browser non permettono l'autoplay). */
export function initMusic() {
  let unlocked = false
  const apply = () => {
    const { musicOn } = useSettings.getState()
    if (!unlocked) return
    if (musicOn) start()
    else stop()
    const a = audio()
    if (a && bus && playing && !pending) bus.gain.setTargetAtTime(level(), a.currentTime, 0.1)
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

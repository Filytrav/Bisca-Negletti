import { colori } from './tinta'
import confetti from 'canvas-confetti'
import effettiUrl from '../assets/audio/effetti.mp3'
import festaUrl from '../assets/audio/festa.mp3'
import suoni from '../assets/audio/suoni.json'
import { audio, duckMusic, loadAudio, touched } from './audio'
import { useSettings } from './settings'

/**
 * Effetti sonori: registrazioni vere e strumenti veri, costruiti in strumenti/audio.
 * Stanno in fila dentro due file (effetti e fanfare); suoni.json dice in quale file e in che punto si trova ognuno.
 */
export type Sfx = keyof typeof suoni
const MAP = suoni as unknown as Record<Sfx, [file: number, takes: [at: number, dur: number][]]>

/** suoni con una melodia: vanno suonati sempre intonati, gli altri cambiano un pochino ogni volta */
const TUNED = new Set<Sfx>(['take', 'steal', 'myTurn', 'miss', 'buzzer', 'right', 'match', 'unlock', 'reveal', 'power', 'packOpen', 'rose', 'dubito', 'handLose', 'bust', 'sonar', 'coin', 'coinLand', 'scopa', 'sette', 'king', 'clutch', 'medal', 'win', 'lose', 'natale', 'draw', 'leave', 'platinum', 'note', 'tick', 'tickUrgent', 'heart', 'xmasBall'])
/** la musica si abbassa per lasciarli sentire (secondi) */
const DUCK: Partial<Record<Sfx, number>> = { win: 2.9, lose: 2.8, natale: 2.4, draw: 2.6, platinum: 5, medal: 1.7, scopa: 1.5, sette: 1.4, king: 1.4, clutch: 1.4, dubito: 1.1, right: 0.7 }

interface Tape {
  buf: AudioBuffer
  /** punto da cui si contano i tempi: ogni telefono aggiunge un ritardo suo quando apre un mp3 */
  zero: number
}
const tapes: (Tape | null)[] = [null, null]
let loading: Promise<void> | null = null
let retryAt = 0

/** il colpetto in testa al file segna il punto zero */
export function findZero(d: Float32Array, rate: number) {
  const n = Math.min(d.length, Math.floor(rate * 0.25))
  let top = 0
  for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i]))
  for (let i = 0; i < n; i++) if (Math.abs(d[i]) > top / 2) return i / rate
  return 0
}

/** scarica i suoni in anticipo, così il primo non arriva in ritardo */
export function loadSounds() {
  if (loading || Date.now() < retryAt) return
  loading = Promise.all(
    [effettiUrl, festaUrl].map(async (url, i) => {
      if (tapes[i]) return
      const buf = await loadAudio(url)
      tapes[i] = { buf, zero: findZero(buf.getChannelData(0), buf.sampleRate) }
    }),
  ).then(
    () => {},
    () => {
      // senza rete: si riprova più tardi, il gioco va avanti muto
      loading = null
      retryAt = Date.now() + 10_000
    },
  )
}

const lastTake: Partial<Record<Sfx, number>> = {}
const lastAt: Partial<Record<Sfx, number>> = {}

function play(name: Sfx, rate = 1, vol = 1) {
  if (!useSettings.getState().soundOn || !touched()) return
  const [file, takes] = MAP[name]
  const tape = tapes[file]
  if (!tape) return loadSounds()
  const desk = audio()
  if (!desk) return
  const { ctx } = desk
  const start = () => {
    // due volte lo stesso suono nello stesso istante non è più bello, è solo più forte
    if (ctx.currentTime - (lastAt[name] ?? -1) < 0.025) return
    lastAt[name] = ctx.currentTime
    // mai la stessa versione due volte di fila
    let k = Math.floor(Math.random() * takes.length)
    if (takes.length > 1 && k === lastTake[name]) k = (k + 1) % takes.length
    lastTake[name] = k
    const [at, dur] = takes[k]
    const src = ctx.createBufferSource()
    src.buffer = tape.buf
    const free = !TUNED.has(name)
    src.playbackRate.value = rate * (free ? 1 + (Math.random() - 0.5) * 0.08 : 1)
    const g = ctx.createGain()
    g.gain.value = vol * (free ? 1 - Math.random() * 0.15 : 1)
    src.connect(g).connect(desk.sfx)
    src.onended = () => g.disconnect()
    src.start(0, tape.zero + at, dur + 0.02)
    if (DUCK[name]) duckMusic(DUCK[name])
  }
  if (ctx.state === 'running') return start()
  // l'audio si sta svegliando: se ci mette troppo il suono è vecchio e si lascia perdere
  const asked = Date.now()
  ctx.resume().then(() => Date.now() - asked < 300 && start(), () => {})
}

/** vol sotto 1 = più piano (es. quando accompagna un altro suono) */
export const sfx = (name: Sfx, vol = 1) => play(name, 1, vol)

/** nota della conta dei punti: sale su una scala allegra di cinque note (p da 0 a 1) */
const SCALE = [-5, -3, 0, 2, 4, 7, 9, 12, 14]
export const countNote = (p: number) => play('note', 2 ** (SCALE[Math.max(0, Math.min(8, Math.round(p * 8)))] / 12))

/** palline dell'albero di Natale: ognuna ha la sua nota (i da 0 a 11), quella registrata è la sesta */
const BALLS = [-12, -10, -7, -5, -3, 0, 2, 5, 7, 9, 12, 14]
export const xmasBall = (i: number) => play('xmasBall', 2 ** (BALLS[i % BALLS.length] / 12))

/** colpo di una carta pesante: w da 0 a 1 */
export const thump = (w: number) => play('thump', 1.2 - 0.35 * w, 0.35 + 0.65 * w)

/** prepara i suoni appena la pagina ha finito di caricarsi (se sono accesi) */
export function initSounds() {
  const go = () => useSettings.getState().soundOn && loadSounds()
  if (document.readyState === 'complete') setTimeout(go, 500)
  else window.addEventListener('load', () => setTimeout(go, 500), { once: true })
  useSettings.subscribe((n, p) => n.soundOn && !p.soundOn && loadSounds())
}

export function vibrate(pattern: number | number[]) {
  if (useSettings.getState().vibrationOn && 'vibrate' in navigator) navigator.vibrate(pattern)
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const lite = () => useSettings.getState().lite

export function burst(x = 0.5, y = 0.5, count = 60) {
  if (reduced()) return
  confetti({ particleCount: lite() ? Math.ceil(count * 0.35) : count, spread: 70, startVelocity: 35, origin: { x, y }, colors: colori(), scalar: 0.9, ticks: 120 })
}

/** tappo a corona visto dall'alto, coi suoi 21 dentini: nel bar si festeggia così */
let tappo: ReturnType<typeof confetti.shapeFromPath> | null = null
const tappi = () => {
  if (useSettings.getState().theme !== 'bar') return {}
  tappo ??= confetti.shapeFromPath({
    path: Array.from({ length: 42 }, (_, i) => {
      const a = (i * Math.PI) / 21, r = i % 2 ? 8.4 : 10
      return `${i ? 'L' : 'M'}${(10 + Math.cos(a) * r).toFixed(1)} ${(10 + Math.sin(a) * r).toFixed(1)}`
    }).join('') + 'Z',
  })
  return { shapes: [tappo], scalar: 1.5, flat: false }
}

export function victoryConfetti() {
  if (reduced()) return
  if (lite()) {
    burst(0.5, 0.7, 90)
    return
  }
  const end = Date.now() + 1800
  const frame = () => {
    confetti({ particleCount: 5, angle: 60, spread: 60, origin: { x: 0, y: 0.75 }, colors: colori(), ...tappi() })
    confetti({ particleCount: 5, angle: 120, spread: 60, origin: { x: 1, y: 0.75 }, colors: colori(), ...tappi() })
    if (Date.now() < end) requestAnimationFrame(frame)
  }
  frame()
}

import biscaUrl from '../assets/audio/musica-bisca.mp3'
import bugieUrl from '../assets/audio/musica-bugie.mp3'
import casinoUrl from '../assets/audio/musica-casino.mp3'
import menteUrl from '../assets/audio/musica-mente.mp3'
import menuUrl from '../assets/audio/musica-menu.mp3'
import nataleUrl from '../assets/audio/musica-natale.mp3'
import torneoUrl from '../assets/audio/musica-torneo.mp3'
import tesaBiscaUrl from '../assets/audio/tesa-bisca.mp3'
import tesaBugieUrl from '../assets/audio/tesa-bugie.mp3'
import tesaCasinoUrl from '../assets/audio/tesa-casino.mp3'
import tesaMenteUrl from '../assets/audio/tesa-mente.mp3'
import tesaTorneoUrl from '../assets/audio/tesa-torneo.mp3'
import giri from '../assets/audio/musiche.json'
import { audio, loadAudio } from './audio'
import { useSettings } from './settings'

/**
 * Musica di sottofondo: un brano per ogni "scena", suonato con strumenti veri (strumenti/audio).
 * Si scarica solo il brano che serve, e solo se la musica è accesa. Quando si cambia scena uno sfuma nell'altro.
 */

export type Scene = 'menu' | 'bisca' | 'casino' | 'mente' | 'bugie' | 'torneo' | 'natale'
const URLS: Record<Scene, string> = { menu: menuUrl, bisca: biscaUrl, casino: casinoUrl, mente: menteUrl, bugie: bugieUrl, torneo: torneoUrl, natale: nataleUrl }

/** lo strato in più per il finale punto a punto (strumenti/audio/tesa.py): dura quanto il brano e ci gira insieme */
const TESE: Partial<Record<Scene, string>> = { bisca: tesaBiscaUrl, casino: tesaCasinoUrl, mente: tesaMenteUrl, bugie: tesaBugieUrl, torneo: tesaTorneoUrl }

/** brano per ogni gioco */
export const SCENE_OF: Record<string, Scene> = {
  briscola: 'bisca',
  scopa: 'bisca',
  tressette: 'bisca',
  settemezzo: 'casino',
  blackjack: 'casino',
  tombola: 'casino',
  intesa: 'casino',
  dama: 'mente',
  forza4: 'mente',
  dadi: 'bugie',
  bugie: 'bugie',
  rubamazzo: 'bisca',
  chiamata: 'bisca',
  navale: 'mente',
  memory: 'mente',
}

/** nei tornei e nelle serate online il brano è uno solo per tutta la stanza; altrimenti (undefined) lo decide il gioco */
export const roomScene = (r: { status: string; tour?: { natale?: boolean }; playlist?: object }): Scene | undefined =>
  r.tour?.natale ? 'natale' : (r.tour || r.playlist) && r.status !== 'lobby' ? 'torneo' : undefined

/** ogni file ha un pezzetto di giro in più prima e dopo: girando qui dentro la giunzione non si sente mai */
const LOOP_FROM = 0.12
const FADE = 0.45

const files = new Map<Scene, Promise<AudioBuffer>>()
/** in memoria restano il brano di adesso e quello del menu: ognuno pesa parecchio */
function load(s: Scene) {
  let f = files.get(s)
  if (!f) {
    f = loadAudio(URLS[s])
    f.catch(() => files.delete(s))
    files.set(s, f)
  }
  for (const k of files.keys()) if (k !== s && k !== 'menu') files.delete(k)
  return f
}

let scene: Scene = 'menu'
let on = false
let now: { scene: Scene; src: AudioBufferSourceNode; gain: GainNode; from: number } | null = null
/** dove era arrivato ogni brano: tornando al menu la musica riprende da lì invece di ricominciare sempre uguale */
const at: Partial<Record<Scene, number>> = {}

function fadeOut() {
  const desk = audio()
  if (!now || !desk) return
  const { src, gain, from, scene: s } = now
  const t = desk.ctx.currentTime
  at[s] = (t - from) % giri[s]
  gain.gain.cancelScheduledValues(t)
  gain.gain.setTargetAtTime(0, t, FADE)
  src.stop(t + FADE * 6)
  src.onended = () => gain.disconnect()
  spegniStrato()
  now = null
}

let tesa = false
let strato: { di: Scene; src: AudioBufferSourceNode; gain: GainNode } | null = null
/** quello già scaricato: uno solo, quello del brano di adesso */
let pronto: { di: Scene; buf: Promise<AudioBuffer> } | null = null
function spegniStrato() {
  const desk = audio()
  if (!strato || !desk) return
  const { src, gain } = strato
  const t = desk.ctx.currentTime
  gain.gain.cancelScheduledValues(t)
  gain.gain.setTargetAtTime(0, t, 1.1)
  src.stop(t + 7)
  src.onended = () => gain.disconnect()
  strato = null
}
async function syncStrato() {
  if (!tesa || !now) return spegniStrato()
  const { scene: di } = now
  const url = TESE[di]
  if (!url || strato?.di === di) return
  if (pronto?.di !== di) pronto = { di, buf: loadAudio(url) }
  const buf = await pronto.buf.catch(() => null)
  if (!buf) return void (pronto = null)
  const desk = audio()
  if (!desk || !tesa || now?.scene !== di || strato) return
  const { ctx, music } = desk
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.loopStart = LOOP_FROM
  src.loopEnd = LOOP_FROM + giri[di]
  const gain = ctx.createGain()
  const t = ctx.currentTime + 0.05
  gain.gain.setValueAtTime(0, t)
  gain.gain.setTargetAtTime(1, t, 1.3)
  src.connect(gain).connect(music)
  // allo stesso punto del brano, se no andrebbero fuori tempo
  src.start(t, LOOP_FROM + ((t - now.from) % giri[di]))
  strato = { di, src, gain }
}
/** il finale è punto a punto (core/tesa.ts): la musica si riempie piano, e piano torna come prima */
export function setTesa(v: boolean) {
  if (v === tesa) return
  tesa = v
  void syncStrato()
}

/** porta la musica allo stato voluto (acceso o spento, e quale brano) */
async function sync() {
  if (!on) return fadeOut()
  if (now?.scene === scene) return
  const want = scene
  fadeOut()
  const buf = await load(want).catch(() => null)
  const desk = audio()
  // mentre si scaricava può essere cambiato tutto
  if (!buf || !desk || !on || scene !== want || now) return
  const { ctx, music } = desk
  const t = ctx.currentTime
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.loopStart = LOOP_FROM
  src.loopEnd = LOOP_FROM + giri[want]
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, t)
  gain.gain.setTargetAtTime(1, t, FADE)
  src.connect(gain).connect(music)
  const start = at[want] ?? 0
  src.start(t, LOOP_FROM + start)
  now = { scene: want, src, gain, from: t - start }
  void syncStrato()
}

/** Cambia brano (sfuma il vecchio e parte il nuovo). */
export function setMusicScene(next: Scene | undefined) {
  scene = next ?? 'bisca'
  // verso il menu si aspetta un attimo: tra due pagine con lo stesso brano la musica non si interrompe
  if (on) setTimeout(() => void sync(), next === 'menu' ? 900 : 0)
}

/** Collega la musica alle impostazioni. Parte al primo tocco (i browser non permettono l'autoplay). */
export function initMusic() {
  let unlocked = false
  const apply = () => {
    const want = unlocked && useSettings.getState().musicOn && !useSettings.getState().muto && !document.hidden
    // spenta e mai accesa: non si crea nemmeno l'audio
    if (want === on && (!on || now)) return
    on = want
    void sync()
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
  document.addEventListener('visibilitychange', apply)
  window.addEventListener('online', apply)
}

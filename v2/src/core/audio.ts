import { useSettings } from './settings'

/**
 * Banco del suono: effetti e musica passano da qui, ognuno col suo volume, e in fondo c'è un limitatore
 * che evita le distorsioni quando partono tanti suoni insieme.
 *   effetti ──────────────┐
 *   musica → abbassamento ┴→ limitatore → rubinetto (Silenzia tutto) → casse
 */
export interface Desk {
  ctx: AudioContext
  sfx: GainNode
  /** qui si collegano i brani */
  music: GainNode
  /** si abbassa da solo durante le fanfare, senza toccare il volume scelto */
  duck: GainNode
}
let desk: Desk | null = null

/** cursore da 0 a 1 → volume: al quadrato, così metà cursore suona davvero come metà */
export const loudness = (v: number, full: number) => v * v * full
const SFX_FULL = 1
const MUSIC_FULL = 0.6

export function audio(): Desk | null {
  if (!desk) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    const ctx = new AC()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -6
    limiter.knee.value = 4
    limiter.ratio.value = 16
    limiter.attack.value = 0.002
    limiter.release.value = 0.15
    const [sfx, music, duck, tutto] = [ctx.createGain(), ctx.createGain(), ctx.createGain(), ctx.createGain()]
    limiter.connect(tutto).connect(ctx.destination)
    sfx.connect(limiter)
    music.connect(duck).connect(limiter)
    const s = useSettings.getState()
    sfx.gain.value = loudness(s.sfxVolume, SFX_FULL)
    music.gain.value = loudness(s.musicVolume, MUSIC_FULL)
    tutto.gain.value = s.muto ? 0 : 1
    useSettings.subscribe((n, p) => {
      if (n.muto !== p.muto) tutto.gain.setTargetAtTime(n.muto ? 0 : 1, ctx.currentTime, 0.04)
      if (n.sfxVolume !== p.sfxVolume) sfx.gain.setTargetAtTime(loudness(n.sfxVolume, SFX_FULL), ctx.currentTime, 0.05)
      if (n.musicVolume !== p.musicVolume) music.gain.setTargetAtTime(loudness(n.musicVolume, MUSIC_FULL), ctx.currentTime, 0.05)
    })
    desk = { ctx, sfx, music, duck }
  }
  // su iPhone, dopo una telefonata, lo stato è "interrupted"
  if (desk.ctx.state !== 'running') void desk.ctx.resume().catch(() => {})
  return desk
}

/** i browser fanno partire l'audio solo dopo un tocco: prima di allora i suoni si saltano */
export const touched = () => navigator.userActivation?.hasBeenActive ?? true

/** la musica scende per qualche secondo, per lasciare la scena a una fanfara */
export function duckMusic(seconds: number) {
  if (!desk) return
  const { ctx, duck } = desk
  const t = ctx.currentTime
  duck.gain.cancelScheduledValues(t)
  duck.gain.setTargetAtTime(0.22, t, 0.06)
  duck.gain.setTargetAtTime(1, t + seconds, 0.5)
}

/** scarica e apre un file audio; non serve che l'utente abbia già toccato lo schermo */
export async function loadAudio(url: string): Promise<AudioBuffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`audio ${res.status}`)
  const data = await res.arrayBuffer()
  const OC = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext
  return new OC(2, 1, 44100).decodeAudioData(data)
}

import url from '../assets/audio/brusio.mp3'
import { audio, loadAudio, loudness } from './audio'
import { useSettings } from './settings'

/**
 * Il brusio del bar in sottofondo (si costruisce con strumenti/brusio.py): gente lontana, bicchieri, la macchina del caffè.
 * Basso apposta: sta sotto a tutto, segue il volume degli effetti e si spegne col suo interruttore.
 */
const GIRO = 48
const PIENO = 0.24
/** durante una partita la gente si abbassa un po': si sentono meglio le carte */
const IN_PARTITA = 0.6

let file: Promise<AudioBuffer> | null = null
let ora: { src: AudioBufferSourceNode; vol: GainNode } | null = null
let voluto = false
let partita = false
let punto = Math.random() * GIRO

const volume = () => loudness(useSettings.getState().sfxVolume, PIENO) * (partita ? IN_PARTITA : 1)

async function allinea() {
  const banco = voluto || ora ? audio() : null
  if (!banco) return
  const t = banco.ctx.currentTime
  if (!voluto) {
    if (!ora) return
    ora.vol.gain.setTargetAtTime(0, t, 0.25)
    ora.src.stop(t + 1.5)
    ora = null
    punto = Math.random() * GIRO
    return
  }
  if (ora) return void ora.vol.gain.setTargetAtTime(volume(), t, 0.8)
  file ??= loadAudio(url)
  const buf = await file.catch(() => (file = null))
  if (!buf || !voluto || ora) return
  const src = banco.ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  // il file ha un pezzetto di giro in più prima e dopo, come le musiche
  src.loopStart = 0.12
  src.loopEnd = 0.12 + GIRO
  const vol = banco.ctx.createGain()
  vol.gain.value = 0
  vol.gain.setTargetAtTime(volume(), banco.ctx.currentTime, 1.2)
  src.connect(vol).connect(banco.duck)
  src.start(0, 0.12 + punto)
  ora = { src, vol }
}

/** seduti al tavolo o in giro per il menu */
export function brusioInPartita(si: boolean) {
  if (partita === si) return
  partita = si
  void allinea()
}

/** parte al primo tocco, come la musica, e tace quando il gioco è in secondo piano */
export function initBrusio() {
  let toccato = false
  const applica = () => {
    const s = useSettings.getState()
    voluto = toccato && s.soundOn && s.brusioOn && !document.hidden
    void allinea()
  }
  const primo = () => {
    toccato = true
    window.removeEventListener('pointerdown', primo)
    window.removeEventListener('keydown', primo)
    applica()
  }
  window.addEventListener('pointerdown', primo)
  window.addEventListener('keydown', primo)
  useSettings.subscribe((n, p) => {
    if (n.soundOn !== p.soundOn || n.brusioOn !== p.brusioOn || n.sfxVolume !== p.sfxVolume) applica()
  })
  document.addEventListener('visibilitychange', applica)
}

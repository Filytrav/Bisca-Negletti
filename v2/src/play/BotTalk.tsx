import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import clsx from 'clsx'
import type { GameId } from '../core/engine'
import { useSettings } from '../core/settings'
import { sfx } from '../core/fx'
import { MOODS, moodOf, talkAt, talkKind, type TalkKind } from '../core/moods'
import { chiSiede, rivale, useConti } from '../core/conti'
import { dialogoAt, fraseConto } from '../core/dialoghi'
import { chiCommenta, commentoAt, voceAt } from '../core/voci'
import { facce, useEndOpen } from './common'
import { useFermo, usePausa } from './pausa'
import type { MatchConfig, Seat } from './useMatch'

/** ultima frase detta da un bot con un carattere */
export const useBotTalk = create<{ seat: number; text: string; key: string; /** a chi lo dice, se parla con un altro bot */ a?: number } | { key: null }>(() => ({ key: null }))

const speak = (cfg: MatchConfig, seat: number, kind: TalkKind, at: number) => {
  if (cfg.mode === 'replay' || Date.now() < parlano) return
  const chi = cfg.seats[seat]
  if (chi?.kind !== 'bot') return
  const mood = moodOf(cfg.game, chi.mood, cfg.seed, seat)
  // con "A sorpresa" il bot parla lo stesso: sono indizi per indovinare chi è
  const text = mood ? talkAt(mood, kind, cfg.seed, at) : !chi.mood && chi.level ? voceAt(chi.level, kind, cfg.seed, at) : null
  if (text) dice(seat, text, `${cfg.seed}-${at}`)
}
let ultima = 0
const dice = (seat: number, text: string, key: string, a?: number) => {
  if (!useSettings.getState().frasi) return
  ultima = Date.now()
  useBotTalk.setState({ seat, text, key, a })
}

/** fino a quando due bot stanno chiacchierando tra loro: gli altri li lasciano finire */
let parlano = 0
let turni: ReturnType<typeof setTimeout>[] = []
const zitti = () => {
  turni.forEach(clearTimeout)
  turni = []
  parlano = 0
}
/** una battuta alla volta; se comincia un momento forte o finisce la partita, il discorso cade lì */
function chiacchiera(cfg: MatchConfig, { posti, d }: NonNullable<ReturnType<typeof dialogoAt>>, at: number) {
  zitti()
  let t = 500
  const poi = (f: () => void, ms: number) => turni.push(setTimeout(() => (useFermo.getState().fermo || usePausa.getState().aperta || useEndOpen.getState().open ? zitti() : f()), ms))
  d.b.forEach((testo, i) => {
    poi(() => dice(posti[i % 2], testo, `${cfg.seed}-d${at}-${i}`, posti[(i + 1) % 2]), t)
    t += 1500 + testo.length * 38
  })
  if (d.fine) poi(() => {
    const ultimo = posti[(d.b.length - 1) % 2], altro = posti[d.b.length % 2]
    facce([cfg.seats[ultimo]], () => true)
    facce([cfg.seats[altro]], () => d.fine === 'ride')
  }, t - 700)
  parlano = Date.now() + t
}

/** presa grossa: uno dei bot la commenta, contento o no. Mai due frasi una sull'altra. */
export function commenta(cfg: MatchConfig, at: number, bene: (p: number) => boolean) {
  if (cfg.mode === 'replay' || Date.now() - ultima < 5000 || Date.now() < parlano) return
  const bot = cfg.seats.flatMap((x, i) => (x.kind === 'bot' && x.level ? [i] : []))
  if (!bot.length) return
  const p = chiCommenta(bot, cfg.seed, at)
  const { level, mood } = cfg.seats[p]
  const carattere = moodOf(cfg.game, mood, cfg.seed, p)
  if (mood && !carattere) return
  const text = commentoAt({ level: level!, mood: carattere }, bene(p), cfg.seed, at)
  // un attimo dopo, quando i punti sono arrivati
  if (text) setTimeout(() => dice(p, text, `${cfg.seed}-c${at}`), 700)
}

/** dopo una mossa: il bot che l'ha fatta ogni tanto dice qualcosa (uguale per tutti online) */
export function talkAfterMove(cfg: MatchConfig, seat: number, move: unknown, at: number) {
  const d = cfg.mode !== 'replay' && useSettings.getState().frasi && Date.now() >= parlano ? dialogoAt(cfg.seats.map((x, i) => chiSiede(cfg.game, x, cfg.seed, i)), cfg.seed, at) : null
  if (d) chiacchiera(cfg, d, at)
  else speak(cfg, seat, talkKind(cfg.game, move), at)
}

/** a inizio partita saluta un bot: prima chi ha un carattere */
export const talkAtStart = (cfg: MatchConfig) => {
  // chi ha un conto in sospeso con te se lo ricorda
  const r = cfg.mode === 'bot' ? rivale(cfg.game, cfg.seats, cfg.seed, useConti.getState().c) : null
  if (r) return dice(r.i, fraseConto(r.chi, r.n, cfg.seed), `${cfg.seed}-conto`)
  const seat = cfg.seats.findIndex((x, i) => x.kind === 'bot' && moodOf(cfg.game, x.mood, cfg.seed, i))
  const bot = cfg.seats.flatMap((x, i) => (x.kind === 'bot' ? [i] : []))
  if (seat >= 0) speak(cfg, seat, 'inizio', 0)
  else if (bot.length) speak(cfg, chiCommenta(bot, cfg.seed, 0), 'inizio', 0)
}

interface Bubble {
  key: string
  text: string
  x: number
  y: number
  below: boolean
  /** sopra la testa di chi sta di lato: stretto, per non coprire chi sta in fondo */
  stretto: boolean
  /** chi sta di fronte parla a fianco della testa: sotto coprirebbe le carte e le pedine */
  fianco: boolean
}

/** Fumetto che esce dall'avatar del bot e sparisce da solo. */
export function BotTalk() {
  const talk = useBotTalk()
  const [bubble, setBubble] = useState<Bubble | null>(null)
  useEffect(() => {
    if (!talk.key) return
    const rect = document.querySelector(`[data-player-tag][data-seat="${talk.seat}"]`)?.getBoundingClientRect()
    if (!rect?.width) return
    // sopra la targhetta ci sono la faccia e le carte del personaggio: il fumetto esce sotto
    const x = rect.left + rect.width / 2, W = window.innerWidth
    // telefono in piedi, in quattro: ai lati sotto la targhetta ci sono le carte in tavola, si parla sopra la testa
    const testa = W < window.innerHeight && Math.abs(x - W / 2) > W * 0.2 && document.querySelectorAll('[data-player-tag]').length <= 4 && rect.top > 190
    const fianco = Math.abs(x - W / 2) < W * 0.12 && rect.top > 104
    const below = !testa && !fianco && rect.bottom + 60 < window.innerHeight
    setBubble({ key: talk.key, text: talk.text, x, y: testa ? rect.top - 142 : fianco ? rect.top - 72 : below ? rect.bottom + 6 : rect.top - 40, below, stretto: testa || fianco, fianco })
    sfx('chat')
    const t = setTimeout(() => setBubble(null), 2600)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talk.key])
  useEffect(() => () => {
    zitti()
    useBotTalk.setState({ key: null })
  }, [])
  const right = !!bubble && (bubble.fianco || bubble.x > window.innerWidth / 2)
  return (
    <AnimatePresence>
      {bubble && (
        <motion.div
          key={bubble.key}
          data-bot-talk
          className={clsx('pointer-events-none fixed z-40', bubble.stretto ? 'max-w-[min(34vw,220px)]' : 'max-w-[min(70vw,260px)]')}
          style={{ top: bubble.y, ...(right ? { right: Math.max(8, window.innerWidth - bubble.x + (bubble.fianco ? 58 : -24)) } : { left: Math.max(8, bubble.x - 24) }) }}
          initial={{ y: bubble.below ? -12 : 12, opacity: 0, scale: 0.6 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
          transition={{ type: 'spring', stiffness: 320, damping: 22 }}
        >
          <div className={clsx('rounded-2xl border border-neon-pink/70 bg-night-950/95 px-3 py-1.5 text-sm font-semibold text-text shadow-[var(--shadow-neon-pink)]', bubble.below ? (right ? 'rounded-tr-sm' : 'rounded-tl-sm') : right ? 'rounded-br-sm' : 'rounded-bl-sm')}>{bubble.text}</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Nel riepilogo: l'ultima parola dei bot, e chi si nascondeva dietro "A sorpresa". */
export function MoodReveal({ seats, game, seed, won }: { seats: Seat[]; game: GameId; seed: number; won: (seat: number) => boolean }) {
  const list = seats.flatMap((x, i) => {
    const mood = x.kind === 'bot' ? moodOf(game, x.mood, seed, i) : undefined
    return mood ? [{ x, i, mood }] : []
  })
  if (!list.length) return null
  const surprise = list.filter(({ x }) => x.mood === 'sorpresa')
  const { x, i, mood } = list[0]
  return (
    <div className="mt-3 text-center text-sm text-muted" data-mood-reveal>
      {surprise.length > 0 ? (
        surprise.map((b) => (
          <p key={b.i}>{b.x.name.replace(' (?)', '')} era <b className="text-neon-gold">{MOODS[b.mood].label.toLowerCase()} {MOODS[b.mood].emoji}</b></p>
        ))
      ) : (
        <p>{x.name}: <i>“{talkAt(mood, won(i) ? 'vince' : 'perde', seed, 1)}”</i></p>
      )}
    </div>
  )
}

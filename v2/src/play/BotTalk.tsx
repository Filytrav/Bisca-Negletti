import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import clsx from 'clsx'
import type { GameId } from '../core/engine'
import { useSettings } from '../core/settings'
import { sfx } from '../core/fx'
import { MOODS, moodOf, talkAt, talkKind, type BotMood, type TalkKind } from '../core/moods'
import type { BotLevel } from '../core/brand'
import { chiSiede, rivale, useConti } from '../core/conti'
import { dialogoAt, fraseConto } from '../core/dialoghi'
import { COMINCIO, RISPOSTE } from '../tema'
import { chiCommenta, commentoAt, voceAt } from '../core/voci'
import { facce, useEndOpen } from './common'
import { useFermo, inPausa } from './pausa'
import type { MatchConfig, Seat } from './useMatch'

/** ultima frase detta da un bot con un carattere */
export const useBotTalk = create<{ seat: number; text: string; key: string; /** a chi lo dice, se parla con un altro bot */ a?: number } | { key: null }>(() => ({ key: null }))

/** con che voce parla chi sta in quel posto: quella della faccia che ha */
function voceDi(cfg: Pick<MatchConfig, 'seats' | 'game'>, seat: number): { level: BotLevel; mood?: BotMood } | null {
  const x = cfg.seats[seat], chi = chiSiede(cfg.game, x)
  if (!chi || (x.mood && !moodOf(cfg.game, x.mood))) return null
  return chi in MOODS ? { level: x.level!, mood: chi as BotMood } : { level: chi as BotLevel }
}

const speak = (cfg: MatchConfig, seat: number, kind: TalkKind, at: number) => {
  if (cfg.mode === 'replay' || Date.now() < parlano) return
  const chi = cfg.seats[seat]
  if (chi?.kind !== 'bot') return
  // ognuno parla da par suo
  const v = voceDi(cfg, seat)
  const text = v && (v.mood ? talkAt(v.mood, kind, cfg.seed, at) : voceAt(v.level, kind, cfg.seed, at))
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
  const poi = (f: () => void, ms: number) => turni.push(setTimeout(() => (useFermo.getState().fermo || inPausa() || useEndOpen.getState().open ? zitti() : f()), ms))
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
  const v = voceDi(cfg, p)
  const text = v && commentoAt(v, bene(p), cfg.seed, at)
  // un attimo dopo, quando i punti sono arrivati
  if (text) setTimeout(() => dice(p, text, `${cfg.seed}-c${at}`), 700)
}

/** si è preso un pomodoro, una ciabatta o una rosa: risponde a modo suo, una frase alla volta. Le persone rispondono da sole */
const giro: Record<string, number> = {}
export function rispondeAlLancio(game: GameId, seats: Seat[], seat: number, kind: keyof (typeof RISPOSTE)['facile']) {
  const v = seats[seat] && voceDi({ game, seats }, seat)
  if (!v || useEndOpen.getState().open) return
  const l = RISPOSTE[v.mood ?? v.level][kind]
  const k = `${v.mood ?? v.level}-${kind}`
  zitti()
  dice(seat, l[(giro[k] = (giro[k] ?? -1) + 1) % l.length], `lancio-${Date.now()}`)
}

/** la bottiglia si è fermata davanti a un bot */
export function diceChiComincia(cfg: MatchConfig, seat: number) {
  const v = voceDi(cfg, seat)
  if (v) dice(seat, COMINCIO[v.mood ?? v.level], `${cfg.seed}-bottiglia`)
}

/** dopo una mossa: il bot che l'ha fatta ogni tanto dice qualcosa (uguale per tutti online) */
export function talkAfterMove(cfg: MatchConfig, seat: number, move: unknown, at: number) {
  const d = cfg.mode !== 'replay' && useSettings.getState().frasi && Date.now() >= parlano ? dialogoAt(cfg.seats.map((x) => chiSiede(cfg.game, x)), cfg.seed, at) : null
  if (d) chiacchiera(cfg, d, at)
  else speak(cfg, seat, talkKind(cfg.game, move), at)
}

/** a inizio partita saluta un bot: prima chi ha un carattere */
export const talkAtStart = (cfg: MatchConfig) => {
  // chi ha un conto in sospeso con te se lo ricorda
  const r = cfg.mode === 'bot' ? rivale(cfg.game, cfg.seats, useConti.getState().c) : null
  if (r) return dice(r.i, fraseConto(r.chi, r.n, cfg.seed), `${cfg.seed}-conto`)
  const seat = cfg.seats.findIndex((x) => x.kind === 'bot' && moodOf(cfg.game, x.mood))
  const bot = cfg.seats.flatMap((x, i) => (x.kind === 'bot' ? [i] : []))
  if (seat >= 0) speak(cfg, seat, 'inizio', 0)
  else if (bot.length) speak(cfg, chiCommenta(bot, cfg.seed, 0), 'inizio', 0)
}

interface Bubble {
  key: string
  text: string
  /** centro della targhetta */
  x: number
  /** di fianco: distanza dall'alto; sopra la testa: distanza dal fondo dello schermo */
  y: number
  /** chi sta in cima allo schermo non ha posto sopra la testa */
  fianco: boolean
  /** mezza targhetta: di fianco si parte da lì */
  largo: number
  /** il primo posto libero intorno a chi parla; `basso` = distanza dal fondo, per chi parla sopra la testa */
  libero?: Libero
}

type Libero = { x: number; max: number; alto?: number; basso?: number }
type Riquadro = { l: number; t: number; r: number; b: number }
const sopra = (a: Riquadro, b: Riquadro) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))

/**
 * Si prova sopra la testa e di fianco, da tutte e due le parti (chi sta in cima allo schermo prima di fianco), poi più stretti:
 * vince il primo posto che non copre le facce e le targhette degli altri né la barra in alto.
 */
function trovaPosto(testo: string, seat: number, x: number, largo: number, testa: number, tag: number, fianco: boolean): Libero | null {
  const W = window.innerWidth, hud = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud')) || 1
  const alta = Math.max(40, tag - testa)
  const pieni: Riquadro[] = [...document.querySelectorAll('.barra-alta > :is(button, h1, div)')].map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom }))
  for (const e of document.querySelectorAll<HTMLElement>('[data-testa]')) {
    if (e.dataset.testa === String(seat)) continue
    const t = e.getBoundingClientRect(), cx = t.left + t.width / 2
    pieni.push({ l: cx - alta * 0.4, r: cx + alta * 0.4, t: t.top, b: t.top + alta })
    const targa = document.querySelector(`[data-player-tag][data-seat="${e.dataset.testa}"]`)?.getBoundingClientRect()
    if (targa?.width) pieni.push({ l: targa.left, r: targa.right, t: targa.top, b: targa.bottom })
  }
  const misura = (max: number) => {
    const riga = testo.length * 7.6 * hud, dentro = max - 26
    const righe = Math.ceil(riga / dentro)
    return { w: Math.min(max, righe > 1 ? max : riga + 26), h: righe * 19.5 * hud + 14 }
  }
  let meglio: Libero | null = null, peggio = Infinity
  for (const m of [Math.min(W * 0.46, 240 * hud), 170 * hud, 120 * hud]) {
    const { w, h } = misura(m)
    const y = Math.max(48, Math.min((testa + tag) / 2 - 30, tag - h + 2))
    const lati = [{ l: x + largo, t: y }, { l: x - largo - w, t: y }]
    if (x > W * 0.62) lati.reverse()
    const verso = x < W / 2 ? [x - w + 52, x - 52] : [x - 52, x - w + 52]
    const cima = verso.map((l) => ({ l: Math.max(8, Math.min(W - 8 - w, l)), t: testa - h - 2 }))
    for (const c of fianco ? [...lati, ...cima] : [...cima, ...lati]) {
      if (c.l < 6 || c.l + w > W - 6 || c.t < 4) continue
      const costo = pieni.reduce((s, p) => s + sopra({ l: c.l, t: c.t, r: c.l + w, b: c.t + h }, p), 0)
      if (costo < peggio - 1) [meglio, peggio] = [{ x: c.l, max: w, ...(c.t === y ? { alto: y } : { basso: window.innerHeight - testa + 2 }) }, costo]
      if (costo < 1) return meglio
    }
  }
  return meglio
}

/** Fumetto che esce dall'avatar del bot e sparisce da solo. */
export function BotTalk() {
  const talk = useBotTalk()
  const [bubble, setBubble] = useState<Bubble | null>(null)
  useEffect(() => {
    if (!talk.key) return
    const rect = document.querySelector(`[data-player-tag][data-seat="${talk.seat}"]`)?.getBoundingClientRect()
    if (!rect?.width) return
    // si parla sopra la testa; chi sta in cima allo schermo di fianco. Mai sotto: lì ci sono carte, dadi e punti
    const cima = document.querySelector(`[data-testa="${talk.seat}"]`)?.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const testa = cima?.top ?? rect.top - 92
    const fianco = testa < 104
    const y = fianco ? Math.max(48, Math.min((testa + rect.top) / 2 - 30, rect.top - 42)) : window.innerHeight - testa + 2
    const libero = trovaPosto(talk.text, talk.seat, x, rect.width / 2, testa, rect.top, fianco)
    setBubble({ key: talk.key, text: talk.text, x, fianco, y, largo: rect.width / 2, libero: libero ?? undefined })
    sfx('chat')
    const t = setTimeout(() => setBubble(null), 2600)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talk.key])
  useEffect(() => () => {
    zitti()
    useBotTalk.setState({ key: null })
  }, [])
  const W = window.innerWidth
  // sopra la testa il fumetto cresce verso il centro; di fianco ci va tutto, perché ai bordi non c'è posto
  const destra = !!bubble && (bubble.libero ? bubble.libero.x < bubble.x - 60 : bubble.x > W * (bubble.fianco ? 0.62 : 0.5))
  return (
    <AnimatePresence>
      {bubble && (
        <motion.div
          key={bubble.key}
          data-bot-talk
          className="pointer-events-none fixed z-40 max-w-[min(46vw,calc(15rem*var(--hud,1)))]"
          style={{
            ...(bubble.libero && { maxWidth: Math.ceil(bubble.libero.max) }),
            ...(bubble.libero?.basso !== undefined ? { bottom: bubble.libero.basso } : bubble.libero ? { top: bubble.libero.alto } : bubble.fianco ? { top: bubble.y } : { bottom: bubble.y }),
            ...(bubble.libero ? { left: bubble.libero.x } : destra ? { right: Math.max(8, W - bubble.x + (bubble.fianco ? bubble.largo : -52)) } : { left: Math.max(8, bubble.x + (bubble.fianco ? bubble.largo : -52)) }),
          }}
          initial={{ y: 12, opacity: 0, scale: 0.6 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
          transition={{ type: 'spring', stiffness: 320, damping: 22 }}
        >
          <div className={clsx('rounded-2xl border border-suo/70 bg-fondo-950/95 px-3 py-1.5 text-balance font-semibold leading-snug text-text shadow-[var(--shadow-suo)]', destra ? 'rounded-br-sm' : 'rounded-bl-sm')} style={{ fontSize: 'calc(.875rem * var(--hud, 1))' }}>{bubble.text}</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Nel riepilogo: l'ultima parola dei bot. */
export function MoodReveal({ seats, game, seed, won }: { seats: Seat[]; game: GameId; seed: number; won: (seat: number) => boolean }) {
  const list = seats.flatMap((x, i) => {
    const mood = x.kind === 'bot' ? moodOf(game, x.mood) : undefined
    return mood ? [{ x, i, mood }] : []
  })
  if (!list.length) return null
  const { x, i, mood } = list[0]
  return (
    <div className="mt-3 text-center text-sm text-muted" data-mood-reveal>
      <p>{x.name}: <i>“{talkAt(mood, won(i) ? 'vince' : 'perde', seed, 1)}”</i></p>
    </div>
  )
}

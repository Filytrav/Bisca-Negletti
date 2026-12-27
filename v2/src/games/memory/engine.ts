import type { Engine, GameResult } from '../../core/engine'
import { fullDeck, rankOf, type CardId } from '../../core/cards'
import { type PowerUses, canUse, picksOf, spendUse, usesOf } from '../../core/picks'
import { createRng, shuffle } from '../../core/rng'

/**
 * Memory dei Negletti: coppie di carte del nostro mazzo coperte sul tavolo.
 * A turno si girano due carte: se sono uguali si prendono e si rigioca, altrimenti si ricoprono e tocca al prossimo.
 * Vince chi ha più coppie. Opzione pairs: 8, 12 o 18 coppie.
 */
export interface MemoryState {
  n: number
  cards: CardId[]
  /** chi ha preso la carta (null = ancora sul tavolo) */
  taken: (number | null)[]
  /** carta girata in attesa della seconda */
  open: number | null
  /** seconda carta sbagliata, in attesa della terza (Terza carta) */
  open2?: number | null
  /** carte già viste scoperte almeno una volta (per i bot e per l'animazione) */
  seen: boolean[]
  turn: number
  scores: number[]
  /** ultima coppia girata */
  last: { a: number; b: number; /** la carta di troppo, con la Terza carta */ c?: number; match: boolean; by: number } | null
  moveCount: number
  /** Sala dei poteri */
  powers?: boolean
  energy?: number[]
  /** carte viste da soli (Lampo) o spostate da noi (Mescola): le conosce solo chi l'ha fatto */
  peeks?: { by: number; i: number }[]
  /** il giocatore di turno ha il Bis: se sbaglia gioca ancora */
  bis?: boolean
  /** poteri scelti da ognuno prima della partita */
  picks?: string[][]
  /** il giocatore di turno ha pronta la Terza carta */
  third?: boolean
  /** Lucchetto: carta che il prossimo giocatore non può toccare nel suo turno */
  lock?: { i: number; by: number } | null
  used?: number[]
  /** usi dei poteri coi limiti (vedi POWER_LIMIT); assente = partita di prima della v105 */
  uses?: PowerUses
  lastPower?: { by: number; t: MemoryPower; n: number; at: number; cells: number[] } | null
}

/** Sala dei poteri: Lampo (guardo una carta da solo), Bis (se sbaglio gioco ancora), Mescola (scambio due carte coperte), Lucchetto (blocco una carta per il turno dopo), Terza carta (se le prime due sono diverse ne giro un'altra). Non fanno perdere il turno. */
export type MemoryPower = 'peek' | 'bis' | 'swap' | 'lock' | 'third'
export type MemoryPowerMove = { t: 'peek'; i: number } | { t: 'bis' } | { t: 'swap'; a: number; b: number } | { t: 'lock'; i: number } | { t: 'third' }
export type MemoryMove = number | MemoryPowerMove
export const MEMORY_MAX_ENERGY = 6
export const MEMORY_COST: Record<MemoryPower, number> = { peek: 3, bis: 5, swap: 4, lock: 4, third: 5 }

export const PAIR_OPTIONS = [8, 12, 18] as const

/** carta col lucchetto per chi gioca adesso (non vale quando restano solo due carte: non si potrebbe finire) */
export const isLocked = (s: MemoryState, i: number) => !!s.lock && s.lock.i === i && s.lock.by !== s.turn && s.taken.filter((t) => t === null).length > 2
/** carta coperta che si può toccare */
export const covered = (s: MemoryState, i: number) => Number.isInteger(i) && s.taken[i] === null && i !== s.open && i !== (s.open2 ?? null) && !isLocked(s, i)

function powerMoves(s: MemoryState): MemoryPowerMove[] {
  if (!s.powers) return []
  const e = s.energy![s.turn]
  const free = s.cards.flatMap((_, i) => (covered(s, i) ? [i] : []))
  const out: MemoryPowerMove[] = []
  const can = (t: MemoryPower) => e >= MEMORY_COST[t] && canUse('memory', s, s.turn, t)
  if (can('peek')) out.push(...free.map((i) => ({ t: 'peek' as const, i })))
  if (can('bis') && !s.bis) out.push({ t: 'bis' })
  if (can('third') && !s.third) out.push({ t: 'third' })
  if (can('lock') && !s.lock) out.push(...free.map((i) => ({ t: 'lock' as const, i })))
  if (can('swap') && s.open === null) free.forEach((a, k) => free.slice(k + 1).forEach((b) => out.push({ t: 'swap', a, b })))
  return out
}

function applyPower(s: MemoryState, m: MemoryPowerMove): MemoryState {
  if (!s.powers) throw new Error('Poteri non attivi')
  const me = s.turn
  const spent = spendUse('memory', s, me, m.t)
  if (s.energy![me] < MEMORY_COST[m.t]) throw new Error('Energia insufficiente')
  const base: MemoryState = {
    ...s,
    ...spent,
    energy: s.energy!.map((e, p) => (p === me ? e - MEMORY_COST[m.t] : e)),
    used: s.used!.map((u, p) => (p === me ? u + 1 : u)),
    lastPower: { by: me, t: m.t, n: (s.lastPower?.n ?? 0) + 1, at: s.moveCount, cells: m.t === 'peek' || m.t === 'lock' ? [m.i] : m.t === 'swap' ? [m.a, m.b] : [] },
  }
  if (m.t === 'peek') {
    if (!covered(s, m.i)) throw new Error('Carta non valida')
    return { ...base, peeks: [...s.peeks!, { by: me, i: m.i }] }
  }
  if (m.t === 'bis') {
    if (s.bis) throw new Error('Bis già pronto')
    return { ...base, bis: true }
  }
  if (m.t === 'third') {
    if (s.third) throw new Error('Terza carta già pronta')
    return { ...base, third: true }
  }
  if (m.t === 'lock') {
    if (s.lock || !covered(s, m.i)) throw new Error('Carta non valida')
    return { ...base, lock: { i: m.i, by: me } }
  }
  if (s.open !== null || m.a === m.b || !covered(s, m.a) || !covered(s, m.b)) throw new Error('Carte non valide')
  const cards = s.cards.slice()
  ;[cards[m.a], cards[m.b]] = [cards[m.b], cards[m.a]]
  const moved = (i: number) => i === m.a || i === m.b
  // chi ha mescolato sa dove sono finite solo le carte che conosceva già
  const other = (i: number) => (i === m.a ? m.b : m.a)
  const knew = [m.a, m.b].filter((i) => s.seen[i] || s.peeks!.some((p) => p.by === me && p.i === i))
  return { ...base, cards, seen: s.seen.map((v, i) => v && !moved(i)), peeks: [...s.peeks!.filter((p) => !moved(p.i)), ...knew.map((i) => ({ by: me, i: other(i) }))] }
}

export const memory: Engine<MemoryState, MemoryMove> = {
  id: 'memory',
  create(seed, n, opts) {
    const pairs = Number(opts?.pairs ?? 12)
    const rand = createRng(seed)
    // figure e assi prima (sono le più belle), poi il resto
    const fancy = (c: CardId) => (rankOf(c) >= 8 || rankOf(c) === 1 ? 1 : 0)
    const pick = shuffle(fullDeck(), rand)
      .sort((a, b) => fancy(b) - fancy(a))
      .slice(0, pairs)
    const cards = shuffle([...pick, ...pick], rand)
    return { n, cards, taken: cards.map(() => null), open: null, seen: cards.map(() => false), turn: Number(opts?.first ?? 0) % n, scores: Array(n).fill(0), last: null, moveCount: 0, ...(opts?.poteri ? { powers: true, energy: Array(n).fill(0), peeks: [], bis: false, used: Array(n).fill(0), lastPower: null, ...picksOf('memory', opts, n), ...usesOf(opts, n) } : {}) }
  },
  current: (s) => s.turn,
  legalMoves: (s) => [...s.cards.flatMap((_, i) => (covered(s, i) ? [i] : [])), ...powerMoves(s)],
  apply(s, i) {
    if (typeof i !== 'number') return applyPower(s, i)
    if (i < 0 || i >= s.cards.length || !covered(s, i)) throw new Error('Carta non valida')
    const seen = s.seen.slice()
    seen[i] = true
    if (s.open === null) return { ...s, open: i, seen, moveCount: s.moveCount + 1 }
    const second = s.open2 ?? null
    // con la Terza carta la nuova può andare con una qualsiasi delle due già girate
    const a = second !== null && s.cards[second] === s.cards[i] ? second : s.open
    const match = s.cards[a] === s.cards[i]
    if (!match && s.third && second === null) return { ...s, open2: i, seen, moveCount: s.moveCount + 1 }
    const taken = s.taken.slice()
    const scores = s.scores.slice()
    if (match) {
      taken[a] = s.turn
      taken[i] = s.turn
      scores[s.turn]++
    }
    let turn = match ? s.turn : (s.turn + 1) % s.n
    let extra: Partial<MemoryState> = {}
    if (s.powers) {
      // 1 energia a tentativo, 1 in più se si sbaglia
      extra = { energy: s.energy!.map((e, p) => (p === s.turn ? Math.min(MEMORY_MAX_ENERGY, e + (match ? 1 : 2)) : e)) }
      if (second !== null) Object.assign(extra, { open2: null, third: false })
      if (!match && s.bis) {
        turn = s.turn
        extra.bis = false
      }
      // il lucchetto dura il turno di chi viene dopo
      if (s.lock && turn !== s.turn && s.lock.by !== s.turn) extra.lock = null
    }
    return { ...s, ...extra, open: null, seen, taken, scores, last: { a, b: i, ...(second !== null ? { c: a === second ? s.open : second } : {}), match, by: s.turn }, turn, moveCount: s.moveCount + 1 }
  },
  isOver: (s) => s.taken.every((t) => t !== null),
  result(s): GameResult {
    const best = Math.max(...s.scores)
    const winners = s.scores.flatMap((v, i) => (v === best ? [i] : []))
    return { teamScores: s.scores.slice(), winners: winners.length === s.n ? [] : winners }
  },
  numPlayers: (s) => s.n,
}

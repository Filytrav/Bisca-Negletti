import type { Engine, GameResult } from '../../core/engine'
import { type PowerUses, canUse, picksOf, spendUse, usesOf } from '../../core/picks'
import { createRng } from '../../core/rng'

/**
 * Dadi bugiardi (Perudo semplificato). 2–6 giocatori, 5 dadi a testa, gli 1 sono jolly.
 * A turno si alza la puntata ("ci sono almeno Q dadi di valore V sul tavolo") oppure si dà del bugiardo
 * a chi ha puntato prima. Si scoprono i bicchieri: chi ha torto perde un dado. Resta in gioco l'ultimo con dadi.
 */
export const START_DICE = 5

export interface Bid {
  q: number
  v: number
  by: number
}

/** Sala dei poteri: Occhiata (un dado altrui), Nuovi dadi (ritiro i miei), Paracadute (se perdo il giro non perdo il dado), Niente jolly (in questo giro gli 1 non valgono), Dado in più (solo per questo giro). Non fanno perdere il turno. */
export type DadiPower = 'peek' | 'reroll' | 'chute' | 'nojoker' | 'extra'
export type DadiMove = { t: 'bid'; q: number; v: number } | { t: 'call' } | { t: DadiPower }
export const DADI_MAX_ENERGY = 6
export const DADI_COST: Record<DadiPower, number> = { peek: 3, reroll: 5, chute: 6, nojoker: 5, extra: 5 }

export interface DadiReveal {
  bid: Bid
  caller: number
  /** dadi che valgono per la puntata (V e jolly) */
  count: number
  loser: number
  dice: number[][]
  /** chi ha perso aveva il Paracadute: niente dado perso */
  saved?: boolean
  /** in quel giro gli 1 non valevano come jolly */
  noJoker?: boolean
}

export interface DadiState {
  n: number
  seed: number
  round: number
  count: number[]
  dice: number[][]
  turn: number
  bid: Bid | null
  /** puntate del giro in corso, per lo storico a schermo */
  bids: Bid[]
  last: DadiReveal | null
  out: number[]
  over: boolean
  winner: number | null
  moveCount: number
  /** Sala dei poteri */
  powers?: boolean
  energy?: number[]
  /** dadi altrui visti in questo giro: chi guarda, di chi, quale */
  peeks?: { by: number; p: number; i: number }[]
  /** paracadute aperti in questo giro */
  chute?: boolean[]
  /** poteri scelti da ognuno prima della partita */
  picks?: string[][]
  /** in questo giro gli 1 non valgono come jolly */
  noJoker?: boolean
  /** chi ha un dado in più in questo giro (è l'ultimo della sua lista) */
  extra?: boolean[]
  used?: number[]
  /** usi dei poteri coi limiti (vedi POWER_LIMIT); assente = partita di prima della v105 */
  uses?: PowerUses
  lastPower?: { by: number; t: DadiPower; n: number; at: number } | null
}

export const roll = (seed: number, round: number, count: number[]) => {
  const rand = createRng(seed * 31 + round * 7919 + 1)
  return count.map((c) => Array.from({ length: c }, () => 1 + Math.floor(rand() * 6)).sort((a, b) => a - b))
}

export const totalDice = (s: DadiState) => s.count.reduce((a, b) => a + b, 0) + (s.over ? 0 : (s.extra ?? []).filter(Boolean).length)
export const matches = (dice: number[], v: number, noJoker = false) => dice.filter((d) => d === v || (d === 1 && !noJoker)).length

export const nextAlive = (s: { count: number[]; n: number }, from: number) => {
  for (let k = 1; k <= s.n; k++) {
    const p = (from + k) % s.n
    if (s.count[p] > 0) return p
  }
  return from
}

export const validRaise = (bid: Bid | null, q: number, v: number, total: number) =>
  v >= 2 && v <= 6 && q >= 1 && q <= total && (!bid || q > bid.q || (q === bid.q && v > bid.v))

/** dadi altrui che posso ancora guardare: prima di chi ha puntato, altrimenti di tutti */
function peekable(s: DadiState) {
  const free = s.dice.flatMap((d, p) => (p === s.turn ? [] : d.flatMap((_, i) => (s.peeks!.some((k) => k.by === s.turn && k.p === p && k.i === i) ? [] : [{ p, i }]))))
  const bidder = free.filter((x) => x.p === s.bid?.by)
  return bidder.length ? bidder : free
}

const canPower = (s: DadiState, t: DadiPower) => !!s.powers && !s.over && canUse('dadi', s, s.turn, t) && s.energy![s.turn] >= DADI_COST[t] && (t === 'chute' ? !s.chute![s.turn] : t === 'peek' ? peekable(s).length > 0 : t === 'nojoker' ? !s.noJoker : t === 'extra' ? !s.extra?.[s.turn] : true)

function applyPower(s: DadiState, t: DadiPower): DadiState {
  if (!canPower(s, t)) throw new Error('Potere non disponibile')
  const me = s.turn
  const n = (s.lastPower?.n ?? 0) + 1
  const rand = createRng(s.seed * 53 + s.moveCount * 977 + n * 13 + 5)
  const base: DadiState = { ...s, ...spendUse('dadi', s, me, t), energy: s.energy!.map((e, p) => (p === me ? e - DADI_COST[t] : e)), used: s.used!.map((u, p) => (p === me ? u + 1 : u)), lastPower: { by: me, t, n, at: s.moveCount } }
  if (t === 'peek') {
    const free = peekable(s)
    return { ...base, peeks: [...s.peeks!, { by: me, ...free[Math.floor(rand() * free.length)] }] }
  }
  if (t === 'chute') return { ...base, chute: s.chute!.map((c, p) => c || p === me) }
  if (t === 'nojoker') return { ...base, noJoker: true }
  if (t === 'extra')
    // in fondo alla lista: i dadi già visti dagli altri restano al loro posto
    return { ...base, extra: s.count.map((_, p) => p === me || !!s.extra?.[p]), dice: s.dice.map((d, p) => (p === me ? [...d, 1 + Math.floor(rand() * 6)] : d)) }
  return {
    ...base,
    dice: s.dice.map((d, p) => (p === me ? d.map(() => 1 + Math.floor(rand() * 6)).sort((a, b) => a - b) : d)),
    // chi aveva visto un mio dado non sa più niente
    peeks: s.peeks!.filter((k) => k.p !== me),
  }
}

/** energia: 1 a chi inizia il turno, più quella guadagnata smascherando un bugiardo */
const charge = (s: DadiState, turn: number, caught?: number) =>
  s.powers ? { energy: s.energy!.map((e, p) => Math.min(DADI_MAX_ENERGY, e + (p === turn ? 1 : 0) + (p === caught ? 1 : 0))) } : {}

export const dadi: Engine<DadiState, DadiMove> = {
  id: 'dadi',
  create(seed, n, opts) {
    const count = Array(n).fill(START_DICE)
    const turn = opts?.first !== undefined ? Number(opts.first) : seed % n
    const extra = opts?.poteri ? { powers: true, energy: count.map((_, p) => (p === turn ? 1 : 0)), peeks: [], chute: Array(n).fill(false), used: Array(n).fill(0), lastPower: null, ...picksOf('dadi', opts, n), ...usesOf(opts, n) } : {}
    return { n, seed, round: 0, count, dice: roll(seed, 0, count), turn, ...extra, bid: null, bids: [], last: null, out: [], over: false, winner: null, moveCount: 0 }
  },
  current: (s) => s.turn,
  numPlayers: (s) => s.n,
  legalMoves(s) {
    if (s.over) return []
    const total = totalDice(s)
    const moves: DadiMove[] = []
    for (let q = s.bid ? s.bid.q : 1; q <= total; q++) for (let v = 2; v <= 6; v++) if (validRaise(s.bid, q, v, total)) moves.push({ t: 'bid', q, v })
    if (s.bid) moves.push({ t: 'call' })
    for (const t of ['peek', 'reroll', 'chute', 'nojoker', 'extra'] as const) if (canPower(s, t)) moves.push({ t })
    return moves
  },
  apply(s, m) {
    if (s.over) throw new Error('Partita finita')
    if (m.t === 'bid') {
      if (!validRaise(s.bid, m.q, m.v, totalDice(s))) throw new Error('Puntata non valida')
      const bid = { q: m.q, v: m.v, by: s.turn }
      const turn = nextAlive(s, s.turn)
      return { ...s, ...charge(s, turn), bid, bids: [...s.bids, bid], turn, moveCount: s.moveCount + 1 }
    }
    if (m.t !== 'call') return applyPower(s, m.t)
    if (!s.bid) throw new Error('Niente da contestare')
    const found = s.dice.reduce((t, d) => t + matches(d, s.bid!.v, s.noJoker), 0)
    const loser = found >= s.bid.q ? s.turn : s.bid.by
    const count = s.count.slice()
    const saved = !!s.chute?.[loser]
    if (!saved) count[loser]--
    const out = count[loser] === 0 ? [...s.out, loser] : s.out
    const last: DadiReveal = { bid: s.bid, caller: s.turn, count: found, loser, dice: s.dice, ...(saved ? { saved: true } : {}), ...(s.noJoker ? { noJoker: true } : {}) }
    const alive = count.filter((c) => c > 0).length
    if (alive <= 1) {
      const winner = count.findIndex((c) => c > 0)
      return { ...s, count, out, last, bid: null, bids: [], over: true, winner, moveCount: s.moveCount + 1 }
    }
    const round = s.round + 1
    const turn = count[loser] > 0 ? loser : nextAlive({ count, n: s.n }, loser)
    const reset = s.powers ? { ...charge(s, turn, loser === s.turn ? undefined : s.turn), peeks: [], chute: s.chute!.map(() => false), ...(s.noJoker ? { noJoker: false } : {}), ...(s.extra ? { extra: s.extra.map(() => false) } : {}) } : {}
    return { ...s, ...reset, count, out, last, round, dice: roll(s.seed, round, count), bid: null, bids: [], turn, moveCount: s.moveCount + 1 }
  },
  isOver: (s) => s.over,
  result(s): GameResult {
    // punteggio = dadi rimasti (solo il vincitore ne ha)
    return { teamScores: s.count.slice(), winners: s.winner === null ? [] : [s.winner] }
  },
}

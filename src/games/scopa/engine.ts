import { fullDeck, rankOf, suitOf, SUITS, type CardId, type Rank } from '../../core/cards'
import { teamOf, type Engine, type GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'

export const PRIMIERA: Record<Rank, number> = { 7: 21, 6: 18, 1: 16, 5: 15, 4: 14, 3: 13, 2: 12, 8: 10, 9: 10, 10: 10 }

export interface ScopaMove {
  card: CardId
  take: CardId[]
}

export interface TeamBreakdown {
  cards: number
  denari: number
  settebello: boolean
  primiera: number
  scope: number
  /** punti assegnati per voce */
  points: { carte: number; denari: number; settebello: number; primiera: number; scope: number; total: number }
}

/** classica · scopone scientifico (4 giocatori, 10 carte a testa, tavolo vuoto) · d'assi (l'asso prende tutto) */
export type ScopaVariant = 'classica' | 'scopone' | 'assi'

export interface ScopaState {
  n: 2 | 4
  variant: ScopaVariant
  target: number
  seed: number
  round: number
  dealer: number
  deck: CardId[]
  table: CardId[]
  hands: CardId[][]
  taken: CardId[][]
  scope: number[]
  lastCapturer: number | null
  turn: number
  totals: number[]
  lastMove: { player: number; card: CardId; take: CardId[]; scopa: boolean } | null
  /** riepilogo dell'ultima smazzata conclusa (per la UI) */
  lastRound: { breakdown: TeamBreakdown[]; leftoverTo: number | null; leftover: CardId[] } | null
  over: boolean
}

function deal(base: Omit<ScopaState, 'deck' | 'table' | 'hands' | 'taken' | 'scope' | 'lastCapturer' | 'turn'>): ScopaState {
  const rand = createRng(base.seed + base.round * 7919)
  const deck = shuffle(fullDeck(), rand)
  const scopone = base.variant === 'scopone'
  const table = scopone ? [] : deck.splice(0, 4)
  const hands: CardId[][] = Array.from({ length: base.n }, () => [])
  const perHand = scopone ? 10 : 3
  for (let r = 0; r < perHand; r++) for (let k = 1; k <= base.n; k++) hands[(base.dealer + k) % base.n].push(deck.shift()!)
  return { ...base, deck, table, hands, taken: [[], []], scope: [0, 0], lastCapturer: null, turn: (base.dealer + 1) % base.n }
}

function subsetsSumming(cards: CardId[], target: number): CardId[][] {
  const out: CardId[][] = []
  const rec = (i: number, sum: number, acc: CardId[]) => {
    if (sum === target && acc.length >= 2) out.push(acc.slice())
    if (sum >= target || i >= cards.length) return
    for (let j = i; j < cards.length; j++) {
      acc.push(cards[j])
      rec(j + 1, sum + rankOf(cards[j]), acc)
      acc.pop()
    }
  }
  rec(0, 0, [])
  return out
}

export function primieraOf(cards: CardId[]) {
  return SUITS.reduce((tot, s) => {
    const vals = cards.filter((c) => suitOf(c) === s).map((c) => PRIMIERA[rankOf(c)])
    return tot + (vals.length ? Math.max(...vals) : 0)
  }, 0)
}

export function breakdown(taken: CardId[][], scope: number[]): TeamBreakdown[] {
  const raw = taken.map((t, i) => ({
    cards: t.length,
    denari: t.filter((c) => suitOf(c) === 'D').length,
    settebello: t.includes('D7'),
    primiera: primieraOf(t),
    scope: scope[i],
  }))
  const better = (k: 'cards' | 'denari' | 'primiera', i: number) => (raw[i][k] > raw[1 - i][k] ? 1 : 0)
  return raw.map((r, i) => {
    const p = {
      carte: better('cards', i),
      denari: better('denari', i),
      settebello: r.settebello ? 1 : 0,
      primiera: better('primiera', i),
      scope: r.scope,
      total: 0,
    }
    p.total = p.carte + p.denari + p.settebello + p.primiera + p.scope
    return { ...r, points: p }
  })
}

export const scopa: Engine<ScopaState, ScopaMove> = {
  id: 'scopa',

  create(seed, numPlayers, opts) {
    const n = (numPlayers === 4 ? 4 : 2) as 2 | 4
    const target = Number(opts?.target ?? 11)
    let variant = (opts?.variant as ScopaVariant) ?? 'classica'
    if (variant === 'scopone' && n !== 4) variant = 'classica'
    // il mazziere è chi siede prima di chi inizia (lancio della moneta), altrimenti a caso
    const dealer = opts?.first !== undefined ? (Number(opts.first) + n - 1) % n : Math.floor(createRng(seed ^ 0x5eed)() * n)
    return deal({ n, variant, target, seed, round: 0, dealer, totals: [0, 0], lastMove: null, lastRound: null, over: false })
  },

  current: (s) => s.turn,
  numPlayers: (s) => s.n,

  legalMoves(s) {
    if (s.over) return []
    const moves: ScopaMove[] = []
    for (const card of s.hands[s.turn]) {
      const r = rankOf(card)
      const equal = s.table.filter((t) => rankOf(t) === r)
      // Scopa d'assi: l'asso prende tutto il tavolo (se in tavola non c'è già un asso)
      if (s.variant === 'assi' && r === 1 && !equal.length && s.table.length) {
        moves.push({ card, take: s.table.slice() })
        continue
      }
      if (equal.length) {
        for (const e of equal) moves.push({ card, take: [e] })
        continue
      }
      const sums = subsetsSumming(s.table, r)
      if (sums.length) for (const take of sums) moves.push({ card, take })
      else moves.push({ card, take: [] })
    }
    return moves
  },

  apply(s, m) {
    const legal = scopa.legalMoves(s).some((x) => x.card === m.card && x.take.length === m.take.length && x.take.every((t) => m.take.includes(t)))
    if (!legal) throw new Error(`Mossa illegale: ${m.card} -> ${m.take.join(',')}`)

    const team = teamOf(s.turn, s.n)
    const hands = s.hands.map((h, p) => (p === s.turn ? h.filter((c) => c !== m.card) : h))
    let table = s.table
    let taken = s.taken
    let scope = s.scope
    let lastCapturer = s.lastCapturer
    let isScopa = false

    if (m.take.length) {
      table = s.table.filter((c) => !m.take.includes(c))
      taken = s.taken.map((t, i) => (i === team ? [...t, m.card, ...m.take] : t))
      lastCapturer = team
      const lastPlayOfRound = s.deck.length === 0 && hands.every((h) => h.length === 0)
      const aceSweep = s.variant === 'assi' && rankOf(m.card) === 1 && !m.take.some((c) => rankOf(c) === 1)
      if (table.length === 0 && !lastPlayOfRound && !aceSweep) {
        isScopa = true
        scope = scope.map((v, i) => (i === team ? v + 1 : v))
      }
    } else {
      table = [...s.table, m.card]
    }

    const next: ScopaState = {
      ...s,
      hands,
      table,
      taken,
      scope,
      lastCapturer,
      turn: (s.turn + 1) % s.n,
      lastMove: { player: s.turn, card: m.card, take: m.take, scopa: isScopa },
    }

    if (hands.some((h) => h.length)) return next

    // mani vuote: si ridistribuisce o si chiude la smazzata
    if (next.deck.length) {
      const deck = next.deck.slice()
      const newHands = next.hands.map((h) => h.slice())
      for (let r = 0; r < 3; r++) for (let k = 1; k <= s.n; k++) newHands[(s.dealer + k) % s.n].push(deck.shift()!)
      return { ...next, deck, hands: newHands }
    }

    // fine smazzata: le carte rimaste vanno all'ultimo che ha preso
    const leftover = next.table
    if (lastCapturer !== null) taken = taken.map((t, i) => (i === lastCapturer ? [...t, ...leftover] : t))
    const bd = breakdown(taken, scope)
    const totals = next.totals.map((t, i) => t + bd[i].points.total)
    const lastRound = { breakdown: bd, leftoverTo: lastCapturer, leftover }
    const [a, b] = totals
    const over = Math.max(a, b) >= s.target && a !== b
    if (over) return { ...next, taken, table: [], totals, lastRound, over: true }
    return { ...deal({ ...next, round: s.round + 1, dealer: (s.dealer + 1) % s.n, totals, lastRound, over: false }), lastMove: next.lastMove }
  },

  isOver: (s) => s.over,

  result(s): GameResult {
    const [a, b] = s.totals
    return { teamScores: s.totals, winners: a === b ? [] : [a > b ? 0 : 1] }
  },
}

import { fullDeck, rankOf, suitOf, type CardId, type Rank, type Suit } from '../../core/cards'
import type { Engine, GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'
import { cardPoints, STRENGTH, trickWinner } from '../briscola/engine'

/**
 * Briscola chiamata (a 5). 8 carte a testa. All'asta si "chiama" un valore, ognuno più basso del precedente
 * (Asso, Tre, Re, Cavallo, Fante, 7 … 2) oppure si passa. Chi vince l'asta sceglie il seme: quel seme è briscola
 * e chi ha la carta chiamata è il suo compagno segreto. Chiamante e compagno fanno squadra contro gli altri tre:
 * servono almeno 61 punti.
 */
export const CALL_ORDER: Rank[] = [1, 3, 10, 9, 8, 7, 6, 5, 4, 2]

export type ChiamataMove = { t: 'call'; rank: Rank } | { t: 'pass' } | { t: 'suit'; suit: Suit } | { t: 'play'; card: CardId }

export interface ChiamataState {
  phase: 'auction' | 'suit' | 'play' | 'over'
  hands: CardId[][]
  /** chi ha aperto l'asta (e la prima mano) */
  starter: number
  turn: number
  call: Rank | null
  caller: number | null
  passed: boolean[]
  /** storico dell'asta, per i fumetti */
  bids: { player: number; rank: Rank | null }[]
  called: CardId | null
  trump: Suit | null
  /** chi ha la carta chiamata (segreto finché non la gioca) */
  partner: number | null
  revealed: boolean
  table: { player: number; card: CardId }[]
  taken: CardId[][]
  lastTrick: { cards: { player: number; card: CardId }[]; winner: number; points: number } | null
  tricks: number
}

const next = (p: number) => (p + 1) % 5

function nextBidder(passed: boolean[], from: number) {
  for (let k = 1; k <= 5; k++) {
    const p = (from + k) % 5
    if (!passed[p]) return p
  }
  return from
}

export const team = (s: ChiamataState, p: number) => (p === s.caller || p === s.partner ? 0 : 1)

export const chiamata: Engine<ChiamataState, ChiamataMove> = {
  id: 'chiamata',
  create(seed, _n, opts) {
    const deck = shuffle(fullDeck(), createRng(seed ^ 0x5ca1))
    const hands = Array.from({ length: 5 }, (_, p) => deck.slice(p * 8, p * 8 + 8))
    const starter = opts?.first !== undefined ? Number(opts.first) : seed % 5
    return { phase: 'auction', hands, starter, turn: starter, call: null, caller: null, passed: [false, false, false, false, false], bids: [], called: null, trump: null, partner: null, revealed: false, table: [], taken: [[], [], [], [], []], lastTrick: null, tricks: 0 }
  },
  current: (s) => s.turn,
  numPlayers: () => 5,
  legalMoves(s) {
    if (s.phase === 'auction') {
      const lower = s.call === null ? CALL_ORDER : CALL_ORDER.slice(CALL_ORDER.indexOf(s.call) + 1)
      const moves: ChiamataMove[] = lower.map((rank) => ({ t: 'call', rank }))
      // l'ultimo rimasto senza chiamate deve chiamare per forza
      const left = s.passed.filter((p) => !p).length
      if (!(left === 1 && s.call === null)) moves.push({ t: 'pass' })
      return moves
    }
    if (s.phase === 'suit') return (['C', 'D', 'S', 'B'] as Suit[]).map((suit) => ({ t: 'suit', suit }))
    if (s.phase === 'play') return s.hands[s.turn].map((card) => ({ t: 'play', card }))
    return []
  },
  apply(s, m) {
    if (s.phase === 'auction') {
      const passed = s.passed.slice()
      let call = s.call
      let caller = s.caller
      if (m.t === 'call') {
        if (call !== null && CALL_ORDER.indexOf(m.rank) <= CALL_ORDER.indexOf(call)) throw new Error('Chiamata troppo alta')
        call = m.rank
        caller = s.turn
      } else if (m.t === 'pass') passed[s.turn] = true
      else throw new Error('Siamo all’asta')
      const bids = [...s.bids, { player: s.turn, rank: m.t === 'call' ? m.rank : null }]
      const left = passed.filter((p) => !p).length
      // fine asta: resta solo chi ha chiamato, oppure qualcuno ha chiamato il 2 (più in basso non si va)
      if ((left === 1 && call !== null) || call === 2) {
        const c = caller!
        return { ...s, passed, call, caller: c, bids, phase: 'suit', turn: c }
      }
      return { ...s, passed, call, caller, bids, turn: nextBidder(passed, s.turn) }
    }
    if (s.phase === 'suit') {
      if (m.t !== 'suit') throw new Error('Scegli il seme')
      const called = `${m.suit}${s.call}` as CardId
      const partner = s.hands.findIndex((h) => h.includes(called))
      return { ...s, phase: 'play', trump: m.suit, called, partner, turn: s.starter }
    }
    if (s.phase !== 'play' || m.t !== 'play') throw new Error('Mossa non valida')
    const hand = s.hands[s.turn]
    if (!hand.includes(m.card)) throw new Error('Carta non in mano')
    const hands = s.hands.map((h, i) => (i === s.turn ? h.filter((c) => c !== m.card) : h))
    const table = [...s.table, { player: s.turn, card: m.card }]
    const revealed = s.revealed || m.card === s.called
    if (table.length < 5) return { ...s, hands, table, revealed, turn: next(s.turn) }
    const winner = trickWinner(table, s.trump!)
    const cards = table.map((t) => t.card)
    const taken = s.taken.map((t, i) => (i === winner ? [...t, ...cards] : t))
    const tricks = s.tricks + 1
    return { ...s, hands, table: [], taken, revealed, turn: winner, tricks, lastTrick: { cards: table, winner, points: cardPoints(cards) }, phase: tricks === 8 ? 'over' : 'play' }
  },
  isOver: (s) => s.phase === 'over',
  result(s): GameResult {
    const pts = [0, 1].map((t) => s.taken.reduce((acc, cards, p) => acc + (team(s, p) === t ? cardPoints(cards) : 0), 0))
    const win = pts[0] >= 61 ? 0 : pts[1] >= 60 && pts[0] < 61 ? 1 : -1
    const scores = [0, 1, 2, 3, 4].map((p) => pts[team(s, p)])
    return { teamScores: scores, winners: [0, 1, 2, 3, 4].filter((p) => team(s, p) === win) }
  },
}

export const teamPoints = (s: ChiamataState) => [0, 1].map((t) => s.taken.reduce((acc, cards, p) => acc + (team(s, p) === t ? cardPoints(cards) : 0), 0))
export const rankStrength = (c: CardId) => STRENGTH[rankOf(c)]
export const isTrump = (s: ChiamataState, c: CardId) => suitOf(c) === s.trump

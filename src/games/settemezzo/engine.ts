import { fullDeck, rankOf, type CardId } from '../../core/cards'
import type { Engine, GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'

/** la matta: il Re di Denari vale quello che serve */
export const MATTA: CardId = 'D10'
export const BETS = [5, 10, 20] as const
export const START_CHIPS = 100

export type SMove = { t: 'bet'; a: number } | { t: 'card' } | { t: 'stop' }
export type SStatus = 'wait' | 'play' | 'stood' | 'bust'

export interface SHandResult {
  banco: number
  /** variazione di fiches per giocatore */
  delta: number[]
  totals: number[]
  reale: boolean[]
  bust: boolean[]
  cards: CardId[][]
}

export interface SetteMezzoState {
  n: number
  seed: number
  /** mano corrente (da 0) e mani totali */
  hand: number
  hands: number
  banco: number
  deck: CardId[]
  /** carte per giocatore: la prima è coperta */
  cards: CardId[][]
  bets: number[]
  status: SStatus[]
  chips: number[]
  turn: number
  lastHand: SHandResult | null
  over: boolean
}

/** valore di una carta senza matta: figure ½ */
export const cardValue = (c: CardId) => (rankOf(c) >= 8 ? 0.5 : rankOf(c))

/** punteggio migliore (la matta prende il valore che porta più vicino a 7½) */
export function scoreOf(cards: CardId[]): number {
  const base = cards.filter((c) => c !== MATTA).reduce((t, c) => t + cardValue(c), 0)
  if (!cards.includes(MATTA)) return base
  const options = [0.5, 1, 2, 3, 4, 5, 6, 7].map((v) => base + v).filter((v) => v <= 7.5)
  return options.length ? Math.max(...options) : base + 0.5
}

export const isReale = (cards: CardId[]) => cards.length === 2 && scoreOf(cards) === 7.5
export const fmt = (v: number) => (v % 1 ? `${Math.floor(v) || ''}½` : String(v))

function dealHand(s: Omit<SetteMezzoState, 'deck' | 'cards' | 'bets' | 'status' | 'turn'>): SetteMezzoState {
  const rand = createRng(s.seed + s.hand * 7919)
  const deck = shuffle(fullDeck(), rand)
  const cards = Array.from({ length: s.n }, () => [deck.shift()!])
  const status: SStatus[] = Array.from({ length: s.n }, () => 'wait')
  const turn = (s.banco + 1) % s.n
  status[turn] = 'play'
  return { ...s, deck, cards, bets: Array(s.n).fill(0), status, turn }
}

/** il prossimo a giocare dopo `p`: gli altri in ordine, il banco per ultimo */
function advance(s: SetteMezzoState): SetteMezzoState {
  if (s.turn === s.banco) return settle(s)
  const next = (s.turn + 1) % s.n
  if (next === s.banco) {
    // se tutti hanno sballato il banco non gioca
    const alive = s.status.some((st, p) => p !== s.banco && st !== 'bust')
    if (!alive) return settle(s)
  }
  const status = s.status.slice()
  status[next] = 'play'
  return { ...s, status, turn: next }
}

function settle(s: SetteMezzoState): SetteMezzoState {
  const b = s.banco
  const scores = s.cards.map(scoreOf)
  const reale = s.cards.map(isReale)
  const bust = s.status.map((st, i) => st === 'bust' || scores[i] > 7.5)
  const delta = Array(s.n).fill(0)
  for (let p = 0; p < s.n; p++) {
    if (p === b) continue
    const bet = s.bets[p]
    let win: number
    if (bust[p]) win = -bet
    else if (bust[b]) win = bet * (reale[p] ? 2 : 1)
    else if (scores[p] > scores[b]) win = bet * (reale[p] ? 2 : 1)
    else win = -bet * (reale[b] && !reale[p] ? 2 : 1) // pari: vince il banco
    delta[p] += win
    delta[b] -= win
  }
  const chips = s.chips.map((c, i) => c + delta[i])
  const lastHand: SHandResult = { banco: b, delta, totals: scores, reale, bust, cards: s.cards }
  const hand = s.hand + 1
  if (hand >= s.hands || chips.some((c) => c <= 0)) {
    return { ...s, chips, lastHand, hand, over: true, status: s.status.map((st) => (st === 'play' ? 'stood' : st)) }
  }
  return dealHand({ n: s.n, seed: s.seed, hand, hands: s.hands, banco: (b + 1) % s.n, chips, lastHand, over: false })
}

export const settemezzo: Engine<SetteMezzoState, SMove> = {
  id: 'settemezzo',

  create(seed, numPlayers, opts) {
    const n = Math.min(4, Math.max(2, numPlayers))
    const giri = Number(opts?.giri ?? 3)
    const banco = Math.floor(createRng(seed ^ 0x75)() * n)
    return dealHand({ n, seed, hand: 0, hands: n * giri, banco, chips: Array(n).fill(START_CHIPS), lastHand: null, over: false })
  },

  current: (s) => s.turn,
  numPlayers: (s) => s.n,

  legalMoves(s) {
    if (s.over) return []
    const p = s.turn
    if (p !== s.banco && s.bets[p] === 0) {
      const max = Math.max(1, s.chips[p])
      const bets = BETS.filter((b) => b <= max)
      return (bets.length ? bets : [max]).map((a) => ({ t: 'bet', a }) as SMove)
    }
    return s.deck.length ? [{ t: 'card' }, { t: 'stop' }] : [{ t: 'stop' }]
  },

  apply(s, m) {
    const legal = settemezzo.legalMoves(s).some((x) => x.t === m.t && (x.t !== 'bet' || (m.t === 'bet' && x.a === m.a)))
    if (!legal) throw new Error(`Mossa illegale: ${JSON.stringify(m)}`)
    const p = s.turn
    if (m.t === 'bet') {
      const bets = s.bets.slice()
      bets[p] = m.a
      return { ...s, bets }
    }
    if (m.t === 'stop') {
      const status = s.status.slice()
      status[p] = 'stood'
      return advance({ ...s, status })
    }
    const deck = s.deck.slice()
    const cards = s.cards.map((c, i) => (i === p ? [...c, deck.shift()!] : c))
    const score = scoreOf(cards[p])
    if (score < 7.5) return { ...s, deck, cards }
    const status = s.status.slice()
    status[p] = score > 7.5 ? 'bust' : 'stood'
    return advance({ ...s, deck, cards, status })
  },

  isOver: (s) => s.over,

  result(s): GameResult {
    const max = Math.max(...s.chips)
    const winners = s.chips.flatMap((c, i) => (c === max ? [i] : []))
    return { teamScores: s.chips.slice(), winners: winners.length === s.n ? [] : winners }
  },
}

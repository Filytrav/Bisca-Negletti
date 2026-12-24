import type { Engine, GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'

/**
 * Blackjack dei Negletti: da 1 a 6 giocatori contro il banco (che gioca da solo, con regole fisse).
 * Mazzo francese doppio, rimescolato a ogni mano. Fiches finte: si parte da 100.
 * Carta: "<valore><seme><mazzo>", es. "Ah0", "10s1", "Kd0".
 */
export type BJCard = string
export type BJRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K'
export type BJSuit = 'h' | 'd' | 'c' | 's'
export const RANKS: BJRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const SUITS: BJSuit[] = ['h', 'd', 'c', 's']
export const START_CHIPS = 100
export const BETS = [5, 10, 25, 50] as const
/** puntata minima: si può puntare quanto si vuole, da 1 fiche a tutte */
export const MIN_BET = 1
export const DECKS = 2

export type BJMove = { t: 'bet'; a: number } | { t: 'hit' } | { t: 'stand' } | { t: 'double' } | { t: 'split' }

export interface BJHand {
  cards: BJCard[]
  bet: number
  done: boolean
  doubled?: boolean
  /** nata da una divisione: il 21 con due carte non è blackjack */
  split?: boolean
}

export type BJOutcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust'

export interface BJHandResult {
  dealer: BJCard[]
  dealerTotal: number
  dealerBJ: boolean
  /** per giocatore, per mano */
  outcomes: BJOutcome[][]
  hands: BJHand[][]
  delta: number[]
}

export interface BlackjackState {
  n: number
  seed: number
  hand: number
  hands: number
  phase: 'bet' | 'play'
  deck: BJCard[]
  dealer: BJCard[]
  chips: number[]
  /** mani di ogni giocatore (più di una dopo "dividi") */
  seats: BJHand[][]
  turn: number
  /** mano attiva del giocatore di turno */
  sub: number
  lastHand: BJHandResult | null
  over: boolean
}

export const rankOf = (c: BJCard) => c.slice(0, -2) as BJRank
export const suitOf = (c: BJCard) => c[c.length - 2] as BJSuit
export const cardPoints = (c: BJCard) => {
  const r = rankOf(c)
  return r === 'A' ? 1 : r === 'J' || r === 'Q' || r === 'K' ? 10 : Number(r)
}

/** totale migliore e se è "morbido" (un asso conta 11) */
export function totalOf(cards: BJCard[]): { total: number; soft: boolean } {
  const base = cards.reduce((t, c) => t + cardPoints(c), 0)
  const ace = cards.some((c) => rankOf(c) === 'A')
  return ace && base + 10 <= 21 ? { total: base + 10, soft: true } : { total: base, soft: false }
}
export const isBlackjack = (h: Pick<BJHand, 'cards' | 'split'>) => h.cards.length === 2 && !h.split && totalOf(h.cards).total === 21

export function makeDeck(): BJCard[] {
  return Array.from({ length: DECKS }, (_, d) => SUITS.flatMap((s) => RANKS.map((r) => `${r}${s}${d}`))).flat()
}

/** fiches già impegnate da un giocatore nella mano in corso */
const committed = (h: BJHand[]) => h.reduce((t, x) => t + x.bet, 0)
const canPlay = (s: Pick<BlackjackState, 'chips'>, p: number) => s.chips[p] >= MIN_BET

function firstBettor(s: BlackjackState, from: number): number {
  for (let p = from; p < s.n; p++) if (canPlay(s, p)) return p
  return -1
}

function newHand(s: BlackjackState): BlackjackState {
  const rand = createRng(s.seed + s.hand * 7919)
  const deck = shuffle(makeDeck(), rand)
  const base = { ...s, deck, dealer: [], seats: Array.from({ length: s.n }, () => []), phase: 'bet' as const, sub: 0 }
  return { ...base, turn: firstBettor(base, 0) }
}

/** prima mano non finita, a partire dal giocatore p */
function nextActive(s: BlackjackState, p: number): { turn: number; sub: number } | null {
  for (let q = p; q < s.n; q++) {
    const i = s.seats[q].findIndex((h) => !h.done)
    if (i >= 0) return { turn: q, sub: i }
  }
  return null
}

function deal(s: BlackjackState): BlackjackState {
  const deck = s.deck.slice()
  const seats = s.seats.map((hs) => hs.map((h) => ({ ...h, cards: [...h.cards] })))
  // due giri: una carta a testa e una al banco
  const dealer: BJCard[] = []
  for (let r = 0; r < 2; r++) {
    for (const hs of seats) if (hs.length) hs[0].cards.push(deck.shift()!)
    dealer.push(deck.shift()!)
  }
  for (const hs of seats) if (hs.length && totalOf(hs[0].cards).total === 21) hs[0].done = true
  const s2: BlackjackState = { ...s, deck, seats, dealer, phase: 'play' }
  // blackjack del banco: si scopre subito
  if (totalOf(dealer).total === 21) return settle(s2)
  const nx = nextActive(s2, 0)
  return nx ? { ...s2, ...nx } : settle(s2)
}

function afterHandDone(s: BlackjackState): BlackjackState {
  const nx = nextActive(s, s.turn)
  return nx ? { ...s, ...nx } : settle(s)
}

function settle(s: BlackjackState): BlackjackState {
  const deck = s.deck.slice()
  const dealer = s.dealer.slice()
  const dealerBJ = isBlackjack({ cards: dealer })
  const someoneAlive = s.seats.some((hs) => hs.some((h) => totalOf(h.cards).total <= 21 && !isBlackjack(h)))
  // il banco tira fino a 17 (si ferma anche sul 17 morbido)
  if (!dealerBJ && someoneAlive) while (totalOf(dealer).total < 17 && deck.length) dealer.push(deck.shift()!)
  const dt = totalOf(dealer).total
  const delta = Array(s.n).fill(0)
  const outcomes = s.seats.map((hs, p) =>
    hs.map((h) => {
      const t = totalOf(h.cards).total
      let o: BJOutcome
      if (t > 21) o = 'bust'
      else if (isBlackjack(h)) o = dealerBJ ? 'push' : 'blackjack'
      else if (dealerBJ) o = 'lose'
      else if (dt > 21 || t > dt) o = 'win'
      else if (t === dt) o = 'push'
      else o = 'lose'
      delta[p] += o === 'blackjack' ? Math.floor(h.bet * 1.5) : o === 'win' ? h.bet : o === 'push' ? 0 : -h.bet
      return o
    }),
  )
  const chips = s.chips.map((c, i) => c + delta[i])
  const lastHand: BJHandResult = { dealer, dealerTotal: dt, dealerBJ, outcomes, hands: s.seats, delta }
  const hand = s.hand + 1
  const base: BlackjackState = { ...s, deck, dealer, chips, lastHand, hand }
  if (hand >= s.hands || chips.every((c) => c < MIN_BET)) return { ...base, over: true }
  return newHand(base)
}

export const blackjack: Engine<BlackjackState, BJMove> = {
  id: 'blackjack',

  create(seed, numPlayers, opts) {
    const n = Math.min(6, Math.max(1, numPlayers))
    const hands = Number(opts?.mani ?? 10)
    return newHand({ n, seed, hand: 0, hands, phase: 'bet', deck: [], dealer: [], chips: Array(n).fill(START_CHIPS), seats: [], turn: 0, sub: 0, lastHand: null, over: false })
  },

  current: (s) => Math.max(0, s.turn),
  numPlayers: (s) => s.n,

  legalMoves(s) {
    if (s.over || s.turn < 0) return []
    const p = s.turn
    if (s.phase === 'bet') {
      // puntate veloci (più "tutto"); con apply vale qualsiasi cifra da 1 alle fiches che hai
      const c = s.chips[p]
      const bets = [...BETS.filter((b) => b < c), c]
      return bets.map((a) => ({ t: 'bet', a }) as BJMove)
    }
    const h = s.seats[p][s.sub]
    if (!h || h.done) return []
    const out: BJMove[] = [{ t: 'hit' }, { t: 'stand' }]
    const free = s.chips[p] - committed(s.seats[p])
    if (h.cards.length === 2 && free >= h.bet) {
      out.push({ t: 'double' })
      if (s.seats[p].length === 1 && cardPoints(h.cards[0]) === cardPoints(h.cards[1])) out.push({ t: 'split' })
    }
    return out
  },

  apply(s, m) {
    const legal =
      m.t === 'bet'
        ? s.phase === 'bet' && !s.over && s.turn >= 0 && Number.isInteger(m.a) && m.a >= MIN_BET && m.a <= s.chips[s.turn]
        : blackjack.legalMoves(s).some((x) => x.t === m.t)
    if (!legal) throw new Error(`Mossa illegale: ${JSON.stringify(m)}`)
    const p = s.turn
    if (m.t === 'bet') {
      const seats = s.seats.map((hs, i) => (i === p ? [{ cards: [], bet: m.a, done: false }] : hs))
      const s2 = { ...s, seats }
      const nx = firstBettor(s2, p + 1)
      return nx >= 0 ? { ...s2, turn: nx } : deal(s2)
    }
    const deck = s.deck.slice()
    const mine = s.seats[p].map((h) => ({ ...h, cards: [...h.cards] }))
    const h = mine[s.sub]
    if (m.t === 'stand') h.done = true
    else if (m.t === 'hit') {
      h.cards.push(deck.shift()!)
      if (totalOf(h.cards).total >= 21) h.done = true
    } else if (m.t === 'double') {
      h.bet *= 2
      h.doubled = true
      h.cards.push(deck.shift()!)
      h.done = true
    } else {
      // dividi: due mani con la stessa puntata, una carta nuova ciascuna; gli assi divisi si fermano lì
      const aces = rankOf(h.cards[0]) === 'A'
      const a: BJHand = { cards: [h.cards[0], deck.shift()!], bet: h.bet, done: aces, split: true }
      const b: BJHand = { cards: [h.cards[1], deck.shift()!], bet: h.bet, done: aces, split: true }
      for (const x of [a, b]) if (totalOf(x.cards).total === 21) x.done = true
      mine.splice(s.sub, 1, a, b)
    }
    const seats = s.seats.map((hs, i) => (i === p ? mine : hs))
    const s2 = { ...s, deck, seats }
    const nx = mine.findIndex((x) => !x.done)
    if (nx >= 0) return { ...s2, sub: nx }
    return afterHandDone(s2)
  },

  isOver: (s) => s.over,

  result(s): GameResult {
    if (s.n === 1) {
      // da solo si gioca contro il banco: vinci se finisci con più fiches di quante ne avevi
      const c = s.chips[0]
      return { teamScores: [c, START_CHIPS], winners: c > START_CHIPS ? [0] : c < START_CHIPS ? [1] : [] }
    }
    const max = Math.max(...s.chips)
    const winners = s.chips.flatMap((c, i) => (c === max ? [i] : []))
    return { teamScores: s.chips.slice(), winners: winners.length === s.n ? [] : winners }
  },
}

import { fullDeck, rankOf, suitOf, type CardId, type Rank, type Suit } from '../../core/cards'
import { teamOf, type Engine, type GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'

export const POINTS: Record<Rank, number> = { 1: 11, 3: 10, 10: 4, 9: 3, 8: 2, 7: 0, 6: 0, 5: 0, 4: 0, 2: 0 }
/** forza di presa: più alto = più forte */
export const STRENGTH: Record<Rank, number> = { 1: 10, 3: 9, 10: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 }

export interface Trick {
  cards: { player: number; card: CardId }[]
  winner: number
  points: number
}

export interface BriscolaState {
  n: 2 | 4
  /** mazzo da cui si pesca dall'inizio; l'ultima carta è la briscola scoperta */
  deck: CardId[]
  briscolaCard: CardId
  trump: Suit
  hands: CardId[][]
  table: { player: number; card: CardId }[]
  /** carte prese per squadra */
  taken: CardId[][]
  turn: number
  lastTrick: Trick | null
  tricksPlayed: number
}

export type BriscolaMove = CardId

export function trickWinner(cards: { player: number; card: CardId }[], trump: Suit): number {
  const lead = suitOf(cards[0].card)
  let best = cards[0]
  for (const c of cards.slice(1)) {
    const s = suitOf(c.card)
    const bs = suitOf(best.card)
    if (s === bs) {
      if (STRENGTH[rankOf(c.card)] > STRENGTH[rankOf(best.card)]) best = c
    } else if (s === trump) {
      best = c
    } else if (bs !== trump && bs !== lead && s === lead) {
      best = c
    }
  }
  return best.player
}

export const cardPoints = (cards: CardId[]) => cards.reduce((t, c) => t + POINTS[rankOf(c)], 0)

export const briscola: Engine<BriscolaState, BriscolaMove> = {
  id: 'briscola',

  create(seed, numPlayers, opts) {
    const n = (numPlayers === 4 ? 4 : 2) as 2 | 4
    const rand = createRng(seed)
    const shuffled = shuffle(fullDeck(), rand)
    const hands: CardId[][] = Array.from({ length: n }, () => [])
    let i = 0
    for (let round = 0; round < 3; round++) for (let p = 0; p < n; p++) hands[p].push(shuffled[i++])
    const briscolaCard = shuffled[i++]
    const deck = [...shuffled.slice(i), briscolaCard]
    return {
      n,
      deck,
      briscolaCard,
      trump: suitOf(briscolaCard),
      hands,
      table: [],
      taken: n === 4 ? [[], []] : [[], []],
      // chi inizia: deciso dal lancio della moneta se c'è, altrimenti a caso
      turn: ((r) => (opts?.first !== undefined ? Number(opts.first) : r))(Math.floor(rand() * n)),
      lastTrick: null,
      tricksPlayed: 0,
    }
  },

  current: (s) => s.turn,
  numPlayers: (s) => s.n,

  legalMoves: (s) => (briscola.isOver(s) ? [] : s.hands[s.turn].slice()),

  apply(s, card) {
    const hand = s.hands[s.turn]
    if (!hand.includes(card)) throw new Error(`Mossa illegale: ${card}`)
    const hands = s.hands.map((h, p) => (p === s.turn ? h.filter((c) => c !== card) : h))
    const table = [...s.table, { player: s.turn, card }]

    if (table.length < s.n) {
      return { ...s, hands, table, turn: (s.turn + 1) % s.n }
    }

    // presa completa
    const winner = trickWinner(table, s.trump)
    const cards = table.map((t) => t.card)
    const team = teamOf(winner, s.n)
    const taken = s.taken.map((t, i) => (i === team ? [...t, ...cards] : t))
    // pesca: prima il vincitore, poi in ordine
    const deck = s.deck.slice()
    for (let k = 0; k < s.n && deck.length; k++) {
      const p = (winner + k) % s.n
      hands[p] = [...hands[p], deck.shift()!]
    }
    return {
      ...s,
      hands,
      deck,
      table: [],
      taken,
      turn: winner,
      lastTrick: { cards: table, winner, points: cardPoints(cards) },
      tricksPlayed: s.tricksPlayed + 1,
    }
  },

  isOver: (s) => s.deck.length === 0 && s.table.length === 0 && s.hands.every((h) => h.length === 0),

  result(s): GameResult {
    const teamScores = s.taken.map(cardPoints)
    const [a, b] = teamScores
    return { teamScores, winners: a === b ? [] : [a > b ? 0 : 1] }
  },
}

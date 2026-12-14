import { fullDeck, rankOf, type CardId } from '../../core/cards'
import type { Engine, GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'

/**
 * Rubamazzo. 2–4 giocatori, ognuno per sé. 3 carte a testa, 4 scoperte in tavola.
 * Giocando una carta puoi prendere dal tavolo le carte dello stesso valore (vanno sul tuo mazzetto)
 * oppure rubare il mazzetto di un avversario se la sua carta in cima ha lo stesso valore.
 * Se non prendi niente la carta resta in tavola. Vince chi ha il mazzetto più alto.
 */
export type Take = { kind: 'table' } | { kind: 'steal'; from: number } | { kind: 'none' }
export interface RubaMove {
  card: CardId
  take: Take
}

export interface RubaLast {
  player: number
  card: CardId
  take: Take
  /** carte prese dal tavolo o numero di carte rubate */
  got: CardId[]
  stolen: number
}

export interface RubaState {
  n: number
  deck: CardId[]
  table: CardId[]
  hands: CardId[][]
  /** mazzetti: l'ultima è la carta in cima, visibile a tutti */
  piles: CardId[][]
  turn: number
  last: RubaLast | null
  /** per i bot "furbi": carte uscite (giocate a vista) */
  seen: CardId[]
  over: boolean
}

const top = (pile: CardId[]) => pile[pile.length - 1]

function dealRound(s: RubaState): RubaState {
  const deck = s.deck.slice()
  const hands = s.hands.map((h) => h.slice())
  for (let r = 0; r < 3; r++) for (let p = 0; p < s.n; p++) if (deck.length) hands[p].push(deck.shift()!)
  return { ...s, deck, hands }
}

export function optionsFor(s: RubaState, card: CardId): Take[] {
  const r = rankOf(card)
  const out: Take[] = []
  for (let p = 0; p < s.n; p++) if (p !== s.turn && s.piles[p].length && rankOf(top(s.piles[p])) === r) out.push({ kind: 'steal', from: p })
  if (s.table.some((c) => rankOf(c) === r)) out.push({ kind: 'table' })
  if (!out.length) out.push({ kind: 'none' })
  return out
}

export const rubamazzo: Engine<RubaState, RubaMove> = {
  id: 'rubamazzo',
  create(seed, numPlayers, opts) {
    const n = Math.max(2, Math.min(4, numPlayers))
    const deck = shuffle(fullDeck(), createRng(seed ^ 0x2b4))
    const table = deck.splice(0, 4)
    const base: RubaState = { n, deck, table, hands: Array.from({ length: n }, () => []), piles: Array.from({ length: n }, () => []), turn: opts?.first !== undefined ? Number(opts.first) : seed % n, last: null, seen: [...table], over: false }
    return dealRound(base)
  },
  current: (s) => s.turn,
  numPlayers: (s) => s.n,
  legalMoves(s) {
    if (s.over) return []
    return s.hands[s.turn].flatMap((card) => optionsFor(s, card).map((take) => ({ card, take })))
  },
  apply(s, m) {
    const hand = s.hands[s.turn]
    if (!hand.includes(m.card)) throw new Error('Carta non in mano')
    const opts = optionsFor(s, m.card)
    if (!opts.some((o) => JSON.stringify(o) === JSON.stringify(m.take))) throw new Error('Presa non valida')
    const hands = s.hands.map((h, i) => (i === s.turn ? h.filter((c) => c !== m.card) : h))
    let table = s.table
    const piles = s.piles.map((p) => p)
    let got: CardId[] = []
    let stolen = 0
    if (m.take.kind === 'table') {
      got = table.filter((c) => rankOf(c) === rankOf(m.card))
      table = table.filter((c) => rankOf(c) !== rankOf(m.card))
      piles[s.turn] = [...piles[s.turn], ...got, m.card]
    } else if (m.take.kind === 'steal') {
      stolen = piles[m.take.from].length
      piles[s.turn] = [...piles[s.turn], ...piles[m.take.from], m.card]
      piles[m.take.from] = []
    } else {
      table = [...table, m.card]
    }
    let next: RubaState = { ...s, hands, table, piles, turn: (s.turn + 1) % s.n, last: { player: s.turn, card: m.card, take: m.take, got, stolen }, seen: [...s.seen, m.card] }
    if (hands.every((h) => h.length === 0)) {
      if (next.deck.length) next = dealRound(next)
      else next = { ...next, over: true }
    }
    return next
  },
  isOver: (s) => s.over,
  result(s): GameResult {
    const sizes = s.piles.map((p) => p.length)
    const best = Math.max(...sizes)
    const winners = sizes.flatMap((v, i) => (v === best ? [i] : []))
    return { teamScores: sizes, winners: winners.length === s.n ? [] : winners }
  },
}

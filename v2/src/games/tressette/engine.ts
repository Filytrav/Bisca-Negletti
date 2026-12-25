import { fullDeck, rankOf, suitOf, type CardId, type Rank, type Suit } from '../../core/cards'
import { teamOf, type Engine, type GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'

/** forza di presa: Tre > Due > Asso > Re > Cavallo > Fante > 7 > 6 > 5 > 4 */
export const T_STRENGTH: Record<Rank, number> = { 3: 10, 2: 9, 1: 8, 10: 7, 9: 6, 8: 5, 7: 4, 6: 3, 5: 2, 4: 1 }
/** valore in terzi di punto: Asso 1 punto, Tre/Due/figure 1/3 */
export const T_THIRDS: Record<Rank, number> = { 1: 3, 2: 1, 3: 1, 10: 1, 9: 1, 8: 1, 7: 0, 6: 0, 5: 0, 4: 0 }

export interface TPlay {
  player: number
  card: CardId
}

export interface TressetteRound {
  /** terzi presi per squadra (senza l'ultima) */
  thirds: number[]
  /** squadra che ha preso l'ultima mano (+1 punto) */
  ultima: number
  /** punti della smazzata per squadra */
  points: number[]
  /** carte prese per squadra (per la conta a fine smazzata) */
  taken: CardId[][]
}

export interface TressetteState {
  n: 2 | 4
  target: number
  seed: number
  round: number
  dealer: number
  /** in 2 giocatori: carte da pescare (scoperte quando pescate) */
  deck: CardId[]
  hands: CardId[][]
  table: TPlay[]
  taken: CardId[][]
  turn: number
  lastTrick: { cards: TPlay[]; winner: number } | null
  /** ultime carte pescate (2 giocatori), visibili a tutti */
  drawn: TPlay[]
  /** carte in mano note a tutti (quelle pescate e non ancora giocate) */
  shown: CardId[][]
  /** semi in cui un giocatore ha dimostrato di non avere carte (non ha risposto) */
  voids: Suit[][]
  tricksPlayed: number
  totals: number[]
  lastRound: TressetteRound | null
  over: boolean
}

export type TressetteMove = CardId

export function tressetteTrickWinner(cards: TPlay[]): number {
  const lead = suitOf(cards[0].card)
  let best = cards[0]
  for (const c of cards.slice(1)) {
    if (suitOf(c.card) === lead && T_STRENGTH[rankOf(c.card)] > T_STRENGTH[rankOf(best.card)]) best = c
  }
  return best.player
}

export const thirdsOf = (cards: CardId[]) => cards.reduce((t, c) => t + T_THIRDS[rankOf(c)], 0)

/** punti di una smazzata: terzi troncati + 1 per l'ultima */
export function roundPoints(taken: CardId[][], ultimaTeam: number): TressetteRound {
  const thirds = taken.map(thirdsOf)
  const points = thirds.map((t, i) => Math.floor((t + (i === ultimaTeam ? 3 : 0)) / 3))
  return { thirds, ultima: ultimaTeam, points, taken }
}

/** sul tavolo manca solo l'ultima carta della smazzata, e chi prende questa mano vince la partita */
export function ultimaDecisiva(s: TressetteState): boolean {
  if (s.over || s.deck.length || s.table.length !== s.n - 1 || s.hands.reduce((t, h) => t + h.length, 0) !== 1) return false
  const mano = [...s.table.map((x) => x.card), ...s.hands.flat()]
  const vince = [0, 1].map((team) => {
    const p = roundPoints(s.taken.map((t, i) => (i === team ? [...t, ...mano] : t)), team).points
    const [a, b] = s.totals.map((t, i) => t + p[i])
    return Math.max(a, b) >= s.target && a !== b ? (a > b ? 0 : 1) : null
  })
  return vince[0] !== vince[1]
}

function deal(base: Omit<TressetteState, 'deck' | 'hands' | 'table' | 'taken' | 'turn' | 'lastTrick' | 'drawn' | 'shown' | 'voids' | 'tricksPlayed'>): TressetteState {
  const rand = createRng(base.seed + base.round * 7919)
  const deck = shuffle(fullDeck(), rand)
  const hands: CardId[][] = Array.from({ length: base.n }, () => [])
  // 10 carte a testa, a gruppi di 5 come al bar
  for (let r = 0; r < 2; r++) for (let k = 1; k <= base.n; k++) hands[(base.dealer + k) % base.n].push(...deck.splice(0, 5))
  return { ...base, deck, hands, table: [], taken: [[], []], turn: (base.dealer + 1) % base.n, lastTrick: null, drawn: [], shown: hands.map(() => []), voids: hands.map(() => []), tricksPlayed: 0 }
}

export const tressette: Engine<TressetteState, TressetteMove> = {
  id: 'tressette',

  create(seed, numPlayers, opts) {
    const n = (numPlayers === 4 ? 4 : 2) as 2 | 4
    const target = Number(opts?.target ?? 21)
    const dealer = opts?.first !== undefined ? (Number(opts.first) + n - 1) % n : Math.floor(createRng(seed ^ 0x3e7)() * n)
    return deal({ n, target, seed, round: 0, dealer, totals: [0, 0], lastRound: null, over: false })
  },

  current: (s) => s.turn,
  numPlayers: (s) => s.n,

  legalMoves(s) {
    if (s.over) return []
    const hand = s.hands[s.turn]
    if (!s.table.length) return hand.slice()
    const lead = suitOf(s.table[0].card)
    const follow = hand.filter((c) => suitOf(c) === lead)
    return follow.length ? follow : hand.slice()
  },

  apply(s, card) {
    if (!tressette.legalMoves(s).includes(card)) throw new Error(`Mossa illegale: ${card}`)
    const hands = s.hands.map((h, p) => (p === s.turn ? h.filter((c) => c !== card) : h))
    const shown = s.shown.map((h, p) => (p === s.turn ? h.filter((c) => c !== card) : h))
    const lead = s.table.length ? suitOf(s.table[0].card) : null
    const voids = lead && suitOf(card) !== lead && !s.voids[s.turn].includes(lead) ? s.voids.map((v, p) => (p === s.turn ? [...v, lead] : v)) : s.voids
    const table = [...s.table, { player: s.turn, card }]
    if (table.length < s.n) return { ...s, hands, shown, voids, table, turn: (s.turn + 1) % s.n }

    const winner = tressetteTrickWinner(table)
    const team = teamOf(winner, s.n)
    const taken = s.taken.map((t, i) => (i === team ? [...t, ...table.map((x) => x.card)] : t))
    // in 2: chi prende pesca per primo, l'altro dopo; le carte pescate si vedono
    const deck = s.deck.slice()
    const drawn: TPlay[] = []
    if (deck.length) {
      for (let k = 0; k < s.n && deck.length; k++) {
        const p = (winner + k) % s.n
        const c = deck.shift()!
        hands[p] = [...hands[p], c]
        shown[p] = [...shown[p], c]
        drawn.push({ player: p, card: c })
      }
    }
    // la carta pescata è pubblica: il seme pescato non è più "mancante"
    const voidsAfter = voids.map((v, p) => v.filter((x) => !drawn.some((d) => d.player === p && suitOf(d.card) === x)))
    const next: TressetteState = { ...s, hands, shown, voids: voidsAfter, deck, table: [], taken, turn: winner, lastTrick: { cards: table, winner }, drawn, tricksPlayed: s.tricksPlayed + 1 }
    if (hands.some((h) => h.length)) return next

    // fine smazzata
    const lastRound = roundPoints(taken, team)
    const totals = s.totals.map((t, i) => t + lastRound.points[i])
    const [a, b] = totals
    if (Math.max(a, b) >= s.target && a !== b) return { ...next, totals, lastRound, over: true }
    return { ...deal({ ...next, round: s.round + 1, dealer: (s.dealer + 1) % s.n, totals, lastRound, over: false }), lastTrick: next.lastTrick }
  },

  isOver: (s) => s.over,

  result(s): GameResult {
    const [a, b] = s.totals
    return { teamScores: s.totals.slice(), winners: a === b ? [] : [a > b ? 0 : 1] }
  },
}

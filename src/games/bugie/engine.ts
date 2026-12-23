import type { Engine, GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'

/**
 * Carte bugiarde. Mazzo francese di sole figure: Fanti, Donne, Re e 2 Jolly (la Donna è 'C', come il Cavallo di prima).
 * A ogni giro esce la carta del tavolo: chi gioca posa da 1 a 3 carte coperte dicendo che sono di quel tipo.
 * Il successivo può crederci e giocare, oppure dire "Bugiardo!": si girano le carte e chi ha torto perde un gettone.
 */
export type Kind = 'F' | 'C' | 'R' | 'J'
export const START_LIVES = 3
export const KIND_NAME: Record<Kind, string> = { F: 'Fante', C: 'Donna', R: 'Re', J: 'Jolly' }
export const KIND_PLURAL: Record<Kind, string> = { F: 'Fanti', C: 'Donne', R: 'Re', J: 'Jolly' }

export type BugieMove = { t: 'play'; cards: number[] } | { t: 'call' }

export interface BugieReveal {
  by: number
  cards: number[]
  caller: number
  liar: boolean
  loser: number
  table: Kind
}

export interface BugieState {
  n: number
  seed: number
  round: number
  /** partita nata prima della v124: le mani possono ripetersi da un giro all'altro */
  free?: boolean
  /** che carte ha avuto ognuno all'inizio del giro, es. 'CFFJR': al giro dopo devono cambiare */
  dealt: string[]
  /** tipo di ogni carta del mazzo (indice = id carta) */
  kinds: Kind[]
  hands: number[][]
  lives: number[]
  table: Kind
  /** carte posate in questo giro (coperte) */
  pile: number[]
  lastPlay: { by: number; cards: number[] } | null
  turn: number
  last: BugieReveal | null
  out: number[]
  over: boolean
  winner: number | null
  moveCount: number
}

export const perKind = (n: number) => (n <= 4 ? 6 : 8)
export const handSize = (n: number) => (n <= 4 ? 5 : 4)

export function makeDeck(n: number): Kind[] {
  const k = perKind(n)
  return [...Array(k).fill('F'), ...Array(k).fill('C'), ...Array(k).fill('R'), 'J', 'J'] as Kind[]
}

function deal(seed: number, round: number, n: number, lives: number[], before?: string[]) {
  // col mazzo piccolo capita spesso la stessa mano per più giri: si rimescola finché tutti hanno carte diverse da prima
  for (let k = 0; ; k++) {
    const d = shuffled(seed + k * 104729, round, n, lives)
    const dealt = d.hands.map((h) => h.map((c) => d.kinds[c]).sort().join(''))
    if (!before || k === 60 || !dealt.some((h, p) => h && h === before[p])) return { ...d, dealt }
  }
}

function shuffled(seed: number, round: number, n: number, lives: number[]) {
  const rand = createRng(seed * 31 + round * 7919 + 3)
  const kinds = makeDeck(n)
  const ids = shuffle(kinds.map((_, i) => i), rand)
  const h = handSize(n)
  let k = 0
  const hands = lives.map((l) => (l > 0 ? ids.slice(k, (k += h)).sort((a, b) => a - b) : []))
  const table = (['F', 'C', 'R'] as const)[Math.floor(rand() * 3)]
  return { kinds, hands, table }
}

export const isTruthful = (s: Pick<BugieState, 'kinds' | 'table'>, c: number) => s.kinds[c] === s.table || s.kinds[c] === 'J'

const alive = (lives: number[]) => lives.map((l, i) => (l > 0 ? i : -1)).filter((i) => i >= 0)

/** chi gioca dopo `from`: il primo vivo con carte in mano; se nessun altro ne ha, il primo vivo (che potrà solo dire Bugiardo) */
function nextTurn(s: Pick<BugieState, 'lives' | 'hands' | 'n'>, from: number) {
  for (let k = 1; k < s.n; k++) {
    const p = (from + k) % s.n
    if (s.lives[p] > 0 && s.hands[p].length) return p
  }
  for (let k = 1; k < s.n; k++) {
    const p = (from + k) % s.n
    if (s.lives[p] > 0) return p
  }
  return from
}

function subsets(hand: number[], max: number): number[][] {
  const out: number[][] = []
  const rec = (start: number, cur: number[]) => {
    if (cur.length) out.push(cur.slice())
    if (cur.length === max) return
    for (let i = start; i < hand.length; i++) rec(i + 1, [...cur, hand[i]])
  }
  rec(0, [])
  return out
}

export const bugie: Engine<BugieState, BugieMove> = {
  id: 'bugie',
  create(seed, n, opts) {
    const lives = Array(n).fill(START_LIVES)
    return { n, seed, round: 0, ...(opts?.costi || opts?.maniLibere ? { free: true } : {}), ...deal(seed, 0, n, lives), lives, pile: [], lastPlay: null, turn: opts?.first !== undefined ? Number(opts.first) : seed % n, last: null, out: [], over: false, winner: null, moveCount: 0 }
  },
  current: (s) => s.turn,
  numPlayers: (s) => s.n,
  legalMoves(s) {
    if (s.over) return []
    const hand = s.hands[s.turn]
    const moves: BugieMove[] = []
    // se nessun altro ha più carte, l'ultimo con carte deve andare a vedere
    const othersHaveCards = s.hands.some((h, p) => p !== s.turn && s.lives[p] > 0 && h.length > 0)
    const forced = !!s.lastPlay && !othersHaveCards
    if (!forced) for (const c of subsets(hand, 3)) moves.push({ t: 'play', cards: c })
    if (s.lastPlay && s.lastPlay.by !== s.turn) moves.push({ t: 'call' })
    if (!moves.length && s.lastPlay) moves.push({ t: 'call' })
    return moves
  },
  apply(s, m) {
    if (s.over) throw new Error('Partita finita')
    if (m.t === 'play') {
      const hand = s.hands[s.turn]
      if (!m.cards.length || m.cards.length > 3 || !m.cards.every((c) => hand.includes(c))) throw new Error('Carte non valide')
      const hands = s.hands.slice()
      hands[s.turn] = hand.filter((c) => !m.cards.includes(c))
      const next = { ...s, hands, pile: [...s.pile, ...m.cards], lastPlay: { by: s.turn, cards: m.cards.slice() }, moveCount: s.moveCount + 1 }
      return { ...next, turn: nextTurn(next, s.turn) }
    }
    if (!s.lastPlay) throw new Error('Niente da contestare')
    const liar = s.lastPlay.cards.some((c) => !isTruthful(s, c))
    const loser = liar ? s.lastPlay.by : s.turn
    const lives = s.lives.slice()
    lives[loser]--
    const out = lives[loser] === 0 ? [...s.out, loser] : s.out
    const last: BugieReveal = { by: s.lastPlay.by, cards: s.lastPlay.cards, caller: s.turn, liar, loser, table: s.table }
    const still = alive(lives)
    if (still.length <= 1) return { ...s, lives, out, last, over: true, winner: still[0] ?? null, moveCount: s.moveCount + 1 }
    const round = s.round + 1
    const fresh = deal(s.seed, round, s.n, lives, s.free ? undefined : s.dealt)
    const turn = lives[loser] > 0 ? loser : still.find((p) => p > loser) ?? still[0]
    return { ...s, ...fresh, lives, out, last, round, pile: [], lastPlay: null, turn, moveCount: s.moveCount + 1 }
  },
  isOver: (s) => s.over,
  result(s): GameResult {
    return { teamScores: s.lives.slice(), winners: s.winner === null ? [] : [s.winner] }
  },
}

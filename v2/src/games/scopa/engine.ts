import { fullDeck, rankOf, suitOf, SUITS, type CardId, type Rank } from '../../core/cards'
import { teamOf, type Engine, type GameResult } from '../../core/engine'
import { hasPower, picksOf } from '../../core/picks'
import { createRng, shuffle } from '../../core/rng'

export const PRIMIERA: Record<Rank, number> = { 7: 21, 6: 18, 1: 16, 5: 15, 4: 14, 3: 13, 2: 12, 8: 10, 9: 10, 10: 10 }

/** carta giocata, con le carte che prende */
export interface ScopaPlay {
  card: CardId
  take: CardId[]
}

/** Sala dei poteri: Sbircia, Calamita (una mia carta con una del tavolo), Scopa d'oro, Scarto (una mia carta col mazzo), Lucchetto (l'avversario non può prendere una carta del tavolo). Non fanno perdere il turno. */
export type ScopaPower = 'peek' | 'magnet' | 'gold' | 'redraw' | 'lock'
export type ScopaPowerMove = { t: 'peek' } | { t: 'magnet'; give: CardId; get: CardId } | { t: 'gold' } | { t: 'redraw'; card: CardId } | { t: 'lock'; card: CardId }
export type ScopaMove = ScopaPlay | ScopaPowerMove
export const isPlay = (m: ScopaMove): m is ScopaPlay => !('t' in m)

export const SCOPA_MAX_ENERGY = 6
export const SCOPA_COST: Record<ScopaPower, number> = { peek: 3, magnet: 5, gold: 6, redraw: 4, lock: 4 }
/** si guadagna 1 energia ogni due carte giocate */
export const SCOPA_CARDS_PER_ENERGY = 2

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
  lastMove: { player: number; card: CardId; take: CardId[]; scopa: boolean; /** contava doppio (Scopa d'oro) */ gold?: boolean } | null
  /** riepilogo dell'ultima smazzata conclusa (per la UI) */
  lastRound: { breakdown: TeamBreakdown[]; leftoverTo: number | null; leftover: CardId[]; /** carte prese per squadra (per la conta) */ taken: CardId[][] } | null
  over: boolean
  /** Sala dei poteri */
  powers?: boolean
  energy?: number[]
  /** carte giocate da ciascuno in tutta la partita (per l'energia) */
  played?: number[]
  /** carte avversarie viste con Sbircia (le mostra solo a chi le ha viste) */
  peeks?: { by: number; card: CardId }[]
  /** chi ha pronta la Scopa d'oro: la sua prossima scopa vale doppio */
  gold?: boolean[]
  /** scope in più per squadra nella smazzata, date dalla Scopa d'oro */
  goldScope?: number[]
  /** Calamita usata in questo turno: la carta giocata non può fare scopa */
  magnet?: boolean
  /** poteri scelti da ognuno prima della partita */
  picks?: string[][]
  /** Lucchetto: carta del tavolo che il giocatore "for" non può prendere nel suo prossimo turno */
  lock?: { card: CardId; for: number } | null
  used?: number[]
  lastPower?: { by: number; t: ScopaPower; n: number; at: number; give?: CardId; get?: CardId } | null
}

function deal(base: Omit<ScopaState, 'deck' | 'table' | 'hands' | 'taken' | 'scope' | 'lastCapturer' | 'turn'>): ScopaState {
  const rand = createRng(base.seed + base.round * 7919)
  const deck = shuffle(fullDeck(), rand)
  const scopone = base.variant === 'scopone'
  const table = scopone ? [] : deck.splice(0, 4)
  const hands: CardId[][] = Array.from({ length: base.n }, () => [])
  const perHand = scopone ? 10 : 3
  for (let r = 0; r < perHand; r++) for (let k = 1; k <= base.n; k++) hands[(base.dealer + k) % base.n].push(deck.shift()!)
  return { ...base, ...(base.powers ? { peeks: [], goldScope: [0, 0], lock: null } : {}), deck, table, hands, taken: [[], []], scope: [0, 0], lastCapturer: null, turn: (base.dealer + 1) % base.n }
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

/** gold: punti in più della Scopa d'oro, che non cambiano il numero di scope fatte */
export function breakdown(taken: CardId[][], scope: number[], gold: number[] = [0, 0]): TeamBreakdown[] {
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
      scope: r.scope + gold[i],
      total: 0,
    }
    p.total = p.carte + p.denari + p.settebello + p.primiera + p.scope
    return { ...r, points: p }
  })
}

/** il giocatore di turno ha una carta del tavolo bloccata? */
export const lockedFor = (s: ScopaState) => !!s.lock && s.lock.for === s.turn

/** le carte che si possono giocare adesso (senza i poteri) */
export function playMoves(s: ScopaState): ScopaPlay[] {
  if (s.over) return []
  const moves: ScopaPlay[] = []
  // la carta col lucchetto per me è come se non ci fosse
  const table = lockedFor(s) ? s.table.filter((c) => c !== s.lock!.card) : s.table
  for (const card of s.hands[s.turn]) {
    const r = rankOf(card)
    const equal = table.filter((t) => rankOf(t) === r)
    // Scopa d'assi: l'asso prende tutto il tavolo (se in tavola non c'è già un asso)
    if (s.variant === 'assi' && r === 1 && !equal.length && table.length) {
      moves.push({ card, take: table.slice() })
      continue
    }
    if (equal.length) {
      for (const e of equal) moves.push({ card, take: [e] })
      continue
    }
    const sums = subsetsSumming(table, r)
    if (sums.length) for (const take of sums) moves.push({ card, take })
    else moves.push({ card, take: [] })
  }
  return moves
}

/** carte avversarie che il giocatore di turno non ha ancora sbirciato */
const unseen = (s: ScopaState) => {
  const known = new Set(s.peeks!.filter((p) => p.by === s.turn).map((p) => p.card))
  return s.hands.flatMap((h, p) => (teamOf(p, s.n) !== teamOf(s.turn, s.n) ? h.filter((c) => !known.has(c)) : []))
}

function powerMoves(s: ScopaState): ScopaPowerMove[] {
  if (!s.powers || s.over) return []
  const e = s.energy![s.turn]
  const out: ScopaPowerMove[] = []
  const can = (t: ScopaPower) => e >= SCOPA_COST[t] && hasPower('scopa', s, s.turn, t)
  if (can('peek') && unseen(s).length) out.push({ t: 'peek' })
  if (can('magnet')) for (const give of s.hands[s.turn]) for (const get of s.table) if (!lockedFor(s) || get !== s.lock!.card) out.push({ t: 'magnet', give, get })
  if (can('gold') && !s.gold![s.turn]) out.push({ t: 'gold' })
  if (can('redraw') && s.deck.length) for (const card of s.hands[s.turn]) out.push({ t: 'redraw', card })
  if (can('lock') && !s.lock) for (const card of s.table) out.push({ t: 'lock', card })
  return out
}

function applyPower(s: ScopaState, m: ScopaPowerMove): ScopaState {
  if (!s.powers || s.over) throw new Error('Poteri non attivi')
  const me = s.turn
  if (!hasPower('scopa', s, me, m.t)) throw new Error('Potere non scelto')
  if (s.energy![me] < SCOPA_COST[m.t]) throw new Error('Energia insufficiente')
  const energy = s.energy!.map((e, p) => (p === me ? e - SCOPA_COST[m.t] : e))
  const used = s.used!.map((u, p) => (p === me ? u + 1 : u))
  const n = (s.lastPower?.n ?? 0) + 1
  const at = s.played!.reduce((a, b) => a + b, 0)
  const base = { ...s, energy, used }
  if (m.t === 'peek') {
    const cards = unseen(s)
    if (!cards.length) throw new Error('Niente da sbirciare')
    const card = cards[Math.floor(createRng(s.seed * 17 + at * 131 + n)() * cards.length)]
    return { ...base, peeks: [...s.peeks!, { by: me, card }], lastPower: { by: me, t: 'peek', n, at } }
  }
  if (m.t === 'magnet') {
    if (!s.hands[me].includes(m.give) || !s.table.includes(m.get) || (lockedFor(s) && s.lock!.card === m.get)) throw new Error('Carta non valida')
    return {
      ...base,
      hands: s.hands.map((h, p) => (p === me ? h.map((c) => (c === m.give ? m.get : c)) : h)),
      table: s.table.map((c) => (c === m.get ? m.give : c)),
      magnet: true,
      lock: s.lock?.card === m.get ? null : (s.lock ?? null),
      peeks: s.peeks!.filter((p) => p.card !== m.give),
      lastPower: { by: me, t: 'magnet', n, at, give: m.give, get: m.get },
    }
  }
  if (m.t === 'redraw') {
    if (!s.deck.length || !s.hands[me].includes(m.card)) throw new Error('Carta non valida')
    const [drawn, ...rest] = s.deck
    const k = Math.floor(createRng(s.seed * 29 + at * 137 + n)() * (rest.length + 1))
    return {
      ...base,
      hands: s.hands.map((h, p) => (p === me ? h.map((c) => (c === m.card ? drawn : c)) : h)),
      deck: [...rest.slice(0, k), m.card, ...rest.slice(k)],
      peeks: s.peeks!.filter((p) => p.card !== m.card),
      lastPower: { by: me, t: 'redraw', n, at },
    }
  }
  if (m.t === 'lock') {
    if (s.lock || !s.table.includes(m.card)) throw new Error('Carta non valida')
    return { ...base, lock: { card: m.card, for: (me + 1) % s.n }, lastPower: { by: me, t: 'lock', n, at } }
  }
  if (s.gold![me]) throw new Error('Scopa d’oro già pronta')
  return { ...base, gold: s.gold!.map((g, p) => g || p === me), lastPower: { by: me, t: 'gold', n, at } }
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
    return deal({ n, variant, target, seed, round: 0, dealer, totals: [0, 0], lastMove: null, lastRound: null, over: false, ...(opts?.poteri ? { powers: true, energy: Array(n).fill(0), played: Array(n).fill(0), gold: Array(n).fill(false), used: Array(n).fill(0), lastPower: null, ...picksOf('scopa', opts, n) } : {}) })
  },

  current: (s) => s.turn,
  numPlayers: (s) => s.n,

  legalMoves: (s) => [...playMoves(s), ...powerMoves(s)],

  apply(s, m) {
    if (!isPlay(m)) return applyPower(s, m)
    const legal = playMoves(s).some((x) => x.card === m.card && x.take.length === m.take.length && x.take.every((t) => m.take.includes(t)))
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
      if (table.length === 0 && !lastPlayOfRound && !aceSweep && !s.magnet) {
        isScopa = true
        scope = scope.map((v, i) => (i === team ? v + 1 : v))
      }
    } else {
      table = [...s.table, m.card]
    }

    let extra: Partial<ScopaState> = {}
    if (s.powers) {
      const me = s.turn
      const played = s.played!.map((c, p) => (p === me ? c + 1 : c))
      const gain = (played[me] % SCOPA_CARDS_PER_ENERGY === 0 ? 1 : 0) + (isScopa ? 1 : 0)
      const golden = isScopa && s.gold![me]
      extra = {
        played,
        magnet: false,
        // il lucchetto dura solo il turno dell'avversario, o finché la carta è sul tavolo
        lock: s.lock && s.lock.for !== me && table.includes(s.lock.card) ? s.lock : null,
        energy: s.energy!.map((e, p) => (p === me ? Math.min(SCOPA_MAX_ENERGY, e + gain) : e)),
        peeks: s.peeks!.filter((p) => p.card !== m.card),
        gold: golden ? s.gold!.map((g, p) => g && p !== me) : s.gold,
        goldScope: golden ? s.goldScope!.map((g, t) => (t === team ? g + 1 : g)) : s.goldScope,
      }
    }

    const next: ScopaState = {
      ...s,
      ...extra,
      hands,
      table,
      taken,
      scope,
      lastCapturer,
      turn: (s.turn + 1) % s.n,
      lastMove: { player: s.turn, card: m.card, take: m.take, scopa: isScopa, ...(isScopa && s.gold?.[s.turn] ? { gold: true } : {}) },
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
    const bd = breakdown(taken, scope, next.goldScope)
    const totals = next.totals.map((t, i) => t + bd[i].points.total)
    const lastRound = { breakdown: bd, leftoverTo: lastCapturer, leftover, taken }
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

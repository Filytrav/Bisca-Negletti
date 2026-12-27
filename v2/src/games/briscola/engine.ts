import { fullDeck, rankOf, suitOf, type CardId, type Rank, type Suit } from '../../core/cards'
import { teamOf, type Engine, type GameResult } from '../../core/engine'
import { type PowerUses, canUse, picksOf, spendUse, usesOf } from '../../core/picks'
import { createRng, shuffle } from '../../core/rng'
import { applySign, availableSigns, type Sign, type SignId } from './signs'

export const POINTS: Record<Rank, number> = { 1: 11, 3: 10, 10: 4, 9: 3, 8: 2, 7: 0, 6: 0, 5: 0, 4: 0, 2: 0 }
/** forza di presa: più alto = più forte */
export const STRENGTH: Record<Rank, number> = { 1: 10, 3: 9, 10: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 }

export interface Trick {
  cards: { player: number; card: CardId }[]
  winner: number
  points: number
  /** punti salvati con l'Assicurazione */
  saved?: { by: number; points: number }[]
}

export interface BriscolaState {
  /** partita coi costi dei poteri di prima della v73 (replay e salvataggi vecchi) */
  oldCosts?: boolean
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
  /** segnali al compagno (solo in 4 e solo se accesi) */
  signs?: Sign[]
  /** Sala dei poteri */
  powers?: boolean
  energy?: number[]
  /** carte avversarie viste con Sbircia (le mostra solo a chi le ha viste) */
  peeks?: { by: number; card: CardId }[]
  /** chi ha attivato il raddoppio sulla presa in corso */
  double?: number | null
  /** poteri scelti da ognuno prima della partita */
  picks?: string[][]
  /** chi ha assicurato la sua carta nella presa in corso */
  insured?: number[]
  /** usi dei poteri coi limiti (vedi POWER_LIMIT); assente = partita di prima della v105 */
  uses?: PowerUses
  /** punti in più per squadra (raddoppi) */
  bonus?: number[]
  used?: number[]
  lastPower?: { by: number; t: BriscolaPower; n: number; card?: CardId } | null
}

/**
 * Mossa: la carta da giocare. Con i poteri anche (nessuno finisce il turno):
 * - sbircia: vedi una carta a caso della mano avversaria
 * - cambio: prendi la briscola scoperta in fondo al mazzo e ci metti una tua carta
 * - raddoppio: se la tua squadra vince la presa in corso, i suoi punti contano doppio
 * - scarto: rimetti una carta nel mazzo e ne peschi un'altra
 * - assicurazione: se perdi la presa in corso, i punti della tua carta restano a te
 */
export type BriscolaPowerMove = { t: 'peek' } | { t: 'swap'; card: CardId } | { t: 'double' } | { t: 'redraw'; card: CardId } | { t: 'insure' }
/** segnale al compagno: non finisce il turno */
export type BriscolaSignMove = { t: 'sign'; sign: SignId }
export type BriscolaMove = CardId | BriscolaPowerMove | BriscolaSignMove
export type BriscolaPower = BriscolaPowerMove['t']
export const BRISCOLA_COST: Record<BriscolaPower, number> = { peek: 3, swap: 6, double: 5, redraw: 4, insure: 6 }
/** costi di prima del 19/12 (v73): valgono per replay e partite salvate prima del cambio */
export const BRISCOLA_COST_V1: Record<BriscolaPower, number> = { peek: 2, swap: 3, double: 4, redraw: 4, insure: 6 }
/** costi della partita: quelli vecchi solo se la partita è nata coi costi vecchi */
export const briscolaCost = (s: { oldCosts?: boolean }) => (s.oldCosts ? BRISCOLA_COST_V1 : BRISCOLA_COST)
export const BRISCOLA_MAX_ENERGY = 6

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

/** ultima presa che può ancora decidere chi vince (o il pareggio) */
export function decisiveTrick(s: BriscolaState) {
  if (s.deck.length || s.hands.some((h) => h.length > 1) || !(s.table.length || s.hands.some((h) => h.length))) return false
  const pts = s.taken.map(cardPoints)
  const left = 120 - pts[0] - pts[1]
  const [a, b] = pts.map((p, t) => p + (s.bonus?.[t] ?? 0))
  return left > 0 && Math.abs(a - b) <= left
}

/** la presa è vinta tagliando un carico: torna il carico battuto e la briscola che lo ha preso */
export function caricoTagliato(cards: { player: number; card: CardId }[], trump: Suit): { battuta: CardId; briscola: CardId } | null {
  if (!cards.length || suitOf(cards[0].card) === trump) return null
  const w = trickWinner(cards, trump)
  const briscola = cards.find((c) => c.player === w)!.card
  if (suitOf(briscola) !== trump) return null
  const carichi = cards.filter((c) => c.card !== briscola && POINTS[rankOf(c.card)] >= 10).sort((a, b) => POINTS[rankOf(b.card)] - POINTS[rankOf(a.card)])
  return carichi.length ? { battuta: carichi[0].card, briscola } : null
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
      ...(opts?.segnali && !opts.poteri && n === 4 ? { signs: [] } : {}),
      ...(opts?.poteri ? { powers: true, ...(opts?.costi === 1 ? { oldCosts: true } : {}), energy: Array(n).fill(0), peeks: [], double: null, bonus: [0, 0], used: Array(n).fill(0), lastPower: null, ...picksOf('briscola', opts, n), ...usesOf(opts, n) } : {}),
    }
  },

  current: (s) => s.turn,
  numPlayers: (s) => s.n,

  legalMoves(s) {
    if (briscola.isOver(s)) return []
    const moves: BriscolaMove[] = s.hands[s.turn].slice()
    for (const { sign } of availableSigns(s)) moves.push({ t: 'sign', sign })
    if (!s.powers) return moves
    const e = s.energy![s.turn]
    const opp = (s.turn + 1) % s.n
    const can = (t: BriscolaPower) => e >= briscolaCost(s)[t] && canUse('briscola', s, s.turn, t)
    if (can('peek') && s.hands[opp].some((c) => !s.peeks!.some((p) => p.by === s.turn && p.card === c))) moves.push({ t: 'peek' })
    if (can('swap') && s.deck.length > 1 && s.deck[s.deck.length - 1] === s.briscolaCard) for (const card of s.hands[s.turn]) moves.push({ t: 'swap', card })
    if (can('double') && s.double == null) moves.push({ t: 'double' })
    if (can('redraw') && s.deck.length > 1) for (const card of s.hands[s.turn]) moves.push({ t: 'redraw', card })
    if (can('insure') && !s.insured?.includes(s.turn)) moves.push({ t: 'insure' })
    return moves
  },

  apply(s, mv) {
    if (typeof mv !== 'string') return mv.t === 'sign' ? applySign(s, mv.sign) : applyPower(s, mv)
    const card = mv
    const hand = s.hands[s.turn]
    if (!hand.includes(card)) throw new Error(`Mossa illegale: ${card}`)
    const hands = s.hands.map((h, p) => (p === s.turn ? h.filter((c) => c !== card) : h))
    const table = [...s.table, { player: s.turn, card }]

    if (table.length < s.n) {
      return { ...s, hands, table, turn: (s.turn + 1) % s.n }
    }
    const extra: Partial<BriscolaState> = {}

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
    let trickExtra: Partial<Trick> = {}
    if (s.powers) {
      const points = cardPoints(cards)
      // assicurazione: chi perde la presa si tiene i punti della sua carta
      const saved = table.flatMap((x) => (s.insured?.includes(x.player) && teamOf(x.player, s.n) !== team && cardPoints([x.card]) ? [{ by: x.player, points: cardPoints([x.card]) }] : []))
      const lost = saved.reduce((t, x) => t + x.points, 0)
      const bonus = s.bonus!.slice()
      // raddoppio: se ha vinto la squadra di chi l'ha attivato
      if (s.double != null && teamOf(s.double, s.n) === team) bonus[team] += points - lost
      if (lost) {
        bonus[team] -= lost
        bonus[1 - team] += lost
        trickExtra = { saved }
      }
      // energia: +1 a tutti a ogni presa, +1 a chi vince una presa da 10 punti o più
      const energy = s.energy!.map((e, p) => Math.min(BRISCOLA_MAX_ENERGY, e + 1 + (p === winner && points >= 10 ? 1 : 0)))
      // le carte sbirciate che non sono più in mano non servono
      const peeks = s.peeks!.filter((pk) => hands.some((h) => h.includes(pk.card)))
      Object.assign(extra, { bonus, energy, peeks, double: null, ...(s.insured ? { insured: [] } : {}) })
    }
    return {
      ...s,
      ...extra,
      hands,
      deck,
      table: [],
      taken,
      turn: winner,
      lastTrick: { cards: table, winner, points: cardPoints(cards), ...trickExtra },
      tricksPlayed: s.tricksPlayed + 1,
    }
  },

  isOver: (s) => s.deck.length === 0 && s.table.length === 0 && s.hands.every((h) => h.length === 0),

  result(s): GameResult {
    const teamScores = s.taken.map((t, i) => cardPoints(t) + (s.bonus?.[i] ?? 0))
    const [a, b] = teamScores
    return { teamScores, winners: a === b ? [] : [a > b ? 0 : 1] }
  },
}

function applyPower(s: BriscolaState, m: BriscolaPowerMove): BriscolaState {
  if (!s.powers) throw new Error('Poteri non attivi')
  const me = s.turn
  const spent = spendUse('briscola', s, me, m.t)
  if (s.energy![me] < briscolaCost(s)[m.t]) throw new Error('Energia insufficiente')
  const energy = s.energy!.slice()
  energy[me] -= briscolaCost(s)[m.t]
  const used = s.used!.slice()
  used[me]++
  const n = (s.lastPower?.n ?? 0) + 1
  if (m.t === 'peek') {
    const opp = (me + 1) % s.n
    const unseen = s.hands[opp].filter((c) => !s.peeks!.some((p) => p.by === me && p.card === c))
    if (!unseen.length) throw new Error('Niente da sbirciare')
    // "a caso" ma uguale per tutti: dipende da quante carte sono già uscite
    const card = unseen[(s.tricksPlayed * 7 + unseen.length * 3 + n) % unseen.length]
    return { ...s, energy, used, peeks: [...s.peeks!, { by: me, card }], lastPower: { by: me, t: 'peek', n } }
  }
  if (m.t === 'swap') {
    if (s.deck.length < 2 || s.deck[s.deck.length - 1] !== s.briscolaCard) throw new Error('La briscola non è più sul tavolo')
    if (!s.hands[me].includes(m.card)) throw new Error('Carta non in mano')
    const hands = s.hands.map((h, p) => (p === me ? [...h.filter((c) => c !== m.card), s.briscolaCard] : h))
    const deck = [...s.deck.slice(0, -1), m.card]
    // la briscola (il seme) resta quella di prima: cambia solo la carta scoperta
    return { ...s, energy, used, hands, deck, briscolaCard: m.card, lastPower: { by: me, t: 'swap', n, card: s.briscolaCard } }
  }
  if (m.t === 'redraw') {
    if (s.deck.length < 2) throw new Error('Mazzo finito')
    if (!s.hands[me].includes(m.card)) throw new Error('Carta non in mano')
    const [drawn, ...rest] = s.deck
    // la carta rimessa finisce in un punto a caso, uguale per tutti, sempre sopra la briscola scoperta
    const at = Math.floor(createRng(s.tricksPlayed * 977 + n * 131 + s.deck.length)() * rest.length)
    const deck = [...rest.slice(0, at), m.card, ...rest.slice(at)]
    const hands = s.hands.map((h, p) => (p === me ? h.map((c) => (c === m.card ? drawn : c)) : h))
    return { ...s, energy, used, hands, deck, peeks: s.peeks!.filter((p) => p.card !== m.card), lastPower: { by: me, t: 'redraw', n } }
  }
  if (m.t === 'insure') {
    if (s.insured?.includes(me)) throw new Error('Carta già assicurata')
    return { ...s, ...spent, energy, used, insured: [...(s.insured ?? []), me], lastPower: { by: me, t: 'insure', n } }
  }
  if (s.double != null) throw new Error('Raddoppio già attivo')
  return { ...s, energy, used, double: me, lastPower: { by: me, t: 'double', n } }
}

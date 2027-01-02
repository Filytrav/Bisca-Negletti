import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { fullDeck, rankOf, suitOf, type CardId, type Suit } from '../../core/cards'
import { shuffle } from '../../core/rng'
import { POINTS, STRENGTH, trickWinner } from '../briscola/engine'
import { CALL_ORDER, chiamata, team, teamPoints, type ChiamataMove, type ChiamataState } from './engine'

const SUITS: Suit[] = ['C', 'D', 'S', 'B']

/** quanto è forte la mano se il seme `suit` fosse briscola */
function handValue(hand: CardId[], suit: Suit) {
  let v = 0
  for (const c of hand) {
    const p = POINTS[rankOf(c)]
    if (suitOf(c) === suit) v += 6 + STRENGTH[rankOf(c)] * 1.5 + p
    else v += p * 0.7 + (rankOf(c) === 1 ? 4 : 0)
  }
  return v
}

/**
 * Il difficile prova ogni carta in tante partite possibili: le carte che non vede si rimescolano tra gli altri (il compagno
 * segreto è chi si ritrova la carta chiamata) e gli altri giocano da medio.
 */
function monteCarlo(s: ChiamataState, cards: CardId[], rand: () => number, samples = 24): Map<CardId, number> {
  const me = s.turn
  const gone = new Set<CardId>([...s.taken.flat(), ...s.table.map((x) => x.card), ...s.hands[me]])
  const hidden = fullDeck().filter((c) => !gone.has(c))
  const out = new Map<CardId, number>(cards.map((c) => [c, 0]))
  for (let i = 0; i < samples; i++) {
    const pool = shuffle(hidden, rand)
    // il chiamante non ha la carta chiamata, se non è uscita e non ce l'ho io (chiamarsi da solo è raro)
    const at = pool.indexOf(s.called!)
    const callerAt = s.caller! === me ? -1 : s.hands.reduce((t, h, p) => (p < s.caller! && p !== me ? t + h.length : t), 0)
    if (at >= 0 && callerAt >= 0 && at >= callerAt && at < callerAt + s.hands[s.caller!].length && pool.length > s.hands[s.caller!].length) {
      const free = pool.map((_, k) => k).filter((k) => k < callerAt || k >= callerAt + s.hands[s.caller!].length)
      const to = free[Math.floor(rand() * free.length)]
      ;[pool[at], pool[to]] = [pool[to], pool[at]]
    }
    const hands = s.hands.map((h, p) => (p === me ? h : pool.splice(0, h.length)))
    const holder = hands.findIndex((h) => h.includes(s.called!))
    const world: ChiamataState = { ...s, hands, partner: holder >= 0 ? holder : s.partner }
    for (const c of cards) {
      let w = chiamata.apply(world, { t: 'play', card: c })
      while (w.phase !== 'over') w = chiamata.apply(w, chiamataBot(w, 'medio', rand))
      const pts = teamPoints(w)
      const mine = team(w, me)
      out.set(c, out.get(c)! + ((mine === 0 ? pts[0] >= 61 : pts[0] < 61) ? 1 : 0) / samples + (pts[mine] - pts[1 - mine]) / 300 / samples)
    }
  }
  return out
}

export function chiamataBot(s: ChiamataState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): ChiamataMove {
  const me = s.turn
  const hand = s.hands[me]
  const legal = chiamata.legalMoves(s)
  const w = MOOD_WEIGHT[level]

  if (s.phase === 'auction') {
    const best = Math.max(...SUITS.map((x) => handValue(hand, x)))
    // più è forte la mano, più si scende con la chiamata
    const noise = level === 'facile' ? (rand() - 0.5) * 30 : (rand() - 0.5) * 6
    // il prudente chiama solo con carte buone, lo spericolato anche senza; il bugiardo ogni tanto finge una mano forte
    const nerve = mood === 'prudente' ? -8 * w : mood === 'spericolato' ? 10 * w : mood === 'bugiardo' && rand() < 0.5 ? 14 * w : 0
    const depth = Math.max(0, Math.min(9, Math.floor((best + noise + nerve - 38) / 5)))
    const want = CALL_ORDER[depth]
    const calls = legal.filter((m): m is { t: 'call'; rank: (typeof CALL_ORDER)[number] } => m.t === 'call')
    const ok = calls.filter((m) => CALL_ORDER.indexOf(m.rank) <= depth)
    if (ok.length) return ok[0]
    if (legal.some((m) => m.t === 'pass')) return { t: 'pass' }
    return calls[0] ?? { t: 'call', rank: want }
  }

  if (s.phase === 'suit') {
    // seme dove ho più forza, evitando di chiamare una carta che ho già (a meno di mano fortissima)
    let bestSuit: Suit = 'C'
    let bv = -Infinity
    for (const x of SUITS) {
      const own = hand.includes(`${x}${s.call}` as CardId)
      const v = handValue(hand, x) - (own ? (mood === 'bugiardo' ? 25 - 15 * w : 25) : 0) + rand() * (level === 'facile' ? 20 : 1)
      if (v > bv) {
        bv = v
        bestSuit = x
      }
    }
    return { t: 'suit', suit: bestSuit }
  }

  // gioco della carta
  const cards = legal.map((m) => (m as { card: CardId }).card)
  if (level === 'facile' && rand() < 0.35) return { t: 'play', card: cards[Math.floor(rand() * cards.length)] }
  if (level === 'difficile' && cards.length > 1) {
    const rate = monteCarlo(s, cards, rand)
    const best = cards.reduce((a, b) => (rate.get(b)! > rate.get(a)! ? b : a))
    if (!mood) return { t: 'play', card: best }
    // segue il carattere solo se costa poco
    const like = playCard(s, 'medio', rand, mood, cards)
    return { t: 'play', card: rate.get(best)! - rate.get((like as { card: CardId }).card)! <= 0.08 ? (like as { card: CardId }).card : best }
  }
  return playCard(s, level, rand, mood, cards)
}

/** la carta "a occhio": con chi sto, chi sta prendendo, quanti punti ci sono in tavola */
function playCard(s: ChiamataState, level: BotLevel, rand: () => number, mood: BotMood | undefined, cards: CardId[]): ChiamataMove {
  const me = s.turn
  const hand = s.hands[me]
  const w = MOOD_WEIGHT[level]
  const trump = s.trump!
  const iAmCaller = me === s.caller
  const iAmPartner = hand.includes(s.called!) || s.partner === me
  const mine = iAmCaller || iAmPartner
  // chi so per certo stare con me
  const friend = (p: number) => {
    if (p === me) return true
    if (mine) return p === s.caller || (s.revealed || iAmPartner ? p === s.partner : false)
    // difensore: il chiamante è nemico, il compagno solo se si è svelato
    if (p === s.caller || (s.revealed && p === s.partner)) return false
    return level === 'difficile' && s.revealed // a carte scoperte gli altri difensori sono amici
  }
  const value = (c: CardId) => POINTS[rankOf(c)] + (suitOf(c) === trump ? 4 + STRENGTH[rankOf(c)] : 0)
  const cheapest = (list: CardId[]) => list.reduce((a, b) => (value(b) < value(a) ? b : a))
  if (!s.table.length) {
    // lo spericolato ogni tanto apre con un carico
    const loads = cards.filter((c) => suitOf(c) !== trump && POINTS[rankOf(c)] >= 10)
    if (mood === 'spericolato' && loads.length && rand() < 0.4 * w) return { t: 'play', card: loads[0] }
    // apro: carta di poco valore, non briscola se posso
    const plain = cards.filter((c) => suitOf(c) !== trump && POINTS[rankOf(c)] === 0)
    return { t: 'play', card: plain.length ? cheapest(plain) : cheapest(cards) }
  }
  const current = trickWinner(s.table, trump)
  const pot = s.table.reduce((t, x) => t + POINTS[rankOf(x.card)], 0)
  const last = s.table.length === 4
  if (friend(current) && (last || level !== 'difficile' || STRENGTH[rankOf(s.table.find((x) => x.player === current)!.card)] >= 8)) {
    // il compagno segreto bugiardo non regala punti al chiamante: così sembra un avversario
    if (mood === 'bugiardo' && iAmPartner && !s.revealed && rand() < 0.9 * w) return { t: 'play', card: cheapest(cards) }
    // la mano è nostra: carico punti senza sprecare briscole
    const loads = cards.filter((c) => suitOf(c) !== trump).sort((a, b) => POINTS[rankOf(b)] - POINTS[rankOf(a)])
    return { t: 'play', card: loads[0] ?? cheapest(cards) }
  }
  const winners = cards.filter((c) => trickWinner([...s.table, { player: me, card: c }], trump) === me)
  // da quanti punti in tavola vale la pena prendere
  const worth = mood === 'prudente' ? 4 + 4 * w : mood === 'spericolato' ? 4 - 4 * w : 4
  if (winners.length && (pot >= worth || (last && mood !== 'prudente') || (last && pot > 0) || (level === 'difficile' && (mood !== 'prudente' || pot > 0)))) return { t: 'play', card: cheapest(winners) }
  return { t: 'play', card: cheapest(cards) }
}

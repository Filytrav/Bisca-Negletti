import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { bugie, handSize, isTruthful, makeDeck, type BugieMove, type BugieState } from './engine'

/** ipergeometrica: probabilità di pescare almeno k "buone" prendendo h carte da N di cui R buone */
export function hyperAtLeast(N: number, R: number, h: number, k: number) {
  if (k <= 0) return 1
  if (R < k || h < k) return 0
  const C = (n: number, r: number) => {
    if (r < 0 || r > n) return 0
    let v = 1
    for (let i = 1; i <= r; i++) v = (v * (n - r + i)) / i
    return v
  }
  let p = 0
  for (let i = k; i <= Math.min(h, R); i++) p += (C(R, i) * C(N - R, h - i)) / C(N, h)
  return p
}

/** probabilità che l'ultima giocata sia sincera, vista da `me` (conosce solo le sue carte) */
function truthChance(s: BugieState, me: number) {
  const lp = s.lastPlay!
  const deck = makeDeck(s.n)
  const goodTotal = deck.filter((k) => k === s.table || k === 'J').length
  const myGood = s.hands[me].filter((c) => isTruthful(s, c)).length
  // carte che non conosco: tutto il mazzo distribuito tranne la mia mano iniziale
  const dealt = s.lives.filter((l) => l > 0).length * handSize(s.n)
  const myInitial = handSize(s.n)
  // le carte già giocate prima dell'ultima giocata contano un po' come "buone" (chi gioca tende a dire il vero)
  const before = s.pile.length - lp.cards.length
  const N = Math.max(1, dealt - myInitial - before)
  const R = Math.max(0, goodTotal - myGood - Math.round(before * 0.6))
  const h = s.hands[lp.by].length + lp.cards.length // carte che aveva prima di giocare
  return hyperAtLeast(N, Math.min(R, N), Math.min(h, N), lp.cards.length)
}

export function bugieBot(s: BugieState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): BugieMove {
  const me = s.turn
  const legal = bugie.legalMoves(s)
  const canCall = legal.some((m) => m.t === 'call')
  const canPlay = legal.some((m) => m.t === 'play')
  if (!canPlay) return { t: 'call' }
  const hand = s.hands[me]
  const weight = MOOD_WEIGHT[level]
  const good = hand.filter((c) => isTruthful(s, c))
  const bad = hand.filter((c) => !isTruthful(s, c))

  if (canCall) {
    const p = truthChance(s, me)
    // chi gioca le sue ultime carte va controllato di più; se io dovrei bluffare, conviene andare a vedere
    const lastCards = s.hands[s.lastPlay!.by].length === 0 ? 0.1 : 0
    const threshold = level === 'facile' ? 0.2 + rand() * 0.3 : level === 'medio' ? 0.45 : 0.42 + (good.length ? 0 : 0.18) + lastCards
    // lo spericolato va a vedere per poco, il prudente solo se è quasi certo
    const doubt = mood === 'spericolato' ? 0.15 * weight : mood === 'prudente' ? -0.08 : 0
    if (p < threshold + doubt) return { t: 'call' }
  }

  if (mood === 'bugiardo' && good.length && bad.length && rand() < 0.4) {
    // ha le carte buone ma ne gioca di false, tenendo le vere per quando lo controllano
    return { t: 'play', cards: bad.slice(0, bad.length > 1 && rand() < 0.3 ? 2 : 1) }
  }
  if (mood === 'spericolato' && good.length && rand() < 0.6 * weight) {
    // tutte le vere insieme, e ogni tanto una falsa in mezzo
    const cards = good.slice(0, 3)
    return { t: 'play', cards: cards.length < 3 && bad.length && rand() < 0.35 ? [...cards, bad[0]] : cards }
  }
  if (mood === 'prudente' && good.length) {
    // poche carte e sempre vere
    const plain = good.filter((c) => s.kinds[c] !== 'J')
    return { t: 'play', cards: (plain.length ? plain : good).slice(0, level === 'medio' ? 2 : 1) }
  }

  if (level === 'facile') {
    const k = 1 + Math.floor(rand() * Math.min(2, hand.length))
    return { t: 'play', cards: hand.slice().sort(() => rand() - 0.5).slice(0, k) }
  }
  // gioca le vere, tenendo il jolly per quando serve
  const plain = good.filter((c) => s.kinds[c] !== 'J')
  const jolly = good.filter((c) => s.kinds[c] === 'J')
  if (plain.length || jolly.length) {
    // il Professore ne gioca una alla volta: le vere durano di più e bluffa meno
    const take = level === 'difficile' ? 1 : 3
    return { t: 'play', cards: (plain.length ? plain : jolly).slice(0, take) }
  }
  // niente carte buone: bluff con una sola carta (due se ne ho tante)
  const k = bad.length >= 4 && rand() < 0.3 ? 2 : 1
  return { t: 'play', cards: bad.slice(0, k) }
}

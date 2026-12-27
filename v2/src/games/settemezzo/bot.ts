import type { BotLevel } from '../../core/brand'
import type { BotMood } from '../../core/moods'
import { fullDeck, type CardId } from '../../core/cards'
import { shuffle } from '../../core/rng'
import { cardValue, MATTA, scoreOf, settemezzo, type SetteMezzoState, type SMove } from './engine'

/** carte che il giocatore non vede: mazzo + prime carte coperte degli altri */
function unseen(s: SetteMezzoState, me: number): CardId[] {
  const seen = new Set<CardId>([...s.cards[me], ...s.cards.flatMap((c, p) => (p === me ? [] : c.slice(1)))])
  return fullDeck().filter((c) => !seen.has(c))
}

/** probabilità di sballare chiedendo un'altra carta */
function bustChance(s: SetteMezzoState, me: number) {
  const pool = unseen(s, me)
  const mine = s.cards[me]
  const bust = pool.filter((c) => scoreOf([...mine, c]) > 7.5).length
  return bust / pool.length
}

/** stima del punteggio di un avversario: carte scoperte + media della coperta */
function estimate(s: SetteMezzoState, p: number, me: number) {
  const visible = s.cards[p].slice(1)
  const pool = unseen(s, me)
  const avg = pool.reduce((t, c) => t + (c === MATTA ? 4 : cardValue(c)), 0) / pool.length
  const vs = visible.reduce((t, c) => t + cardValue(c), 0)
  return Math.min(7.5, vs + avg)
}

function betFor(s: SetteMezzoState, level: BotLevel, rand: () => number, options: number[]): number {
  const first = s.cards[s.turn][0]
  const v = first === MATTA ? 7.5 : cardValue(first)
  if (level === 'facile') return options[Math.floor(rand() * options.length)]
  // carta coperta forte (7, figura o matta) = puntata alta
  const strong = v === 7 || v === 7.5 || v === 0.5
  const idx = strong ? options.length - 1 : v <= 3 ? Math.min(1, options.length - 1) : 0
  return options[idx]
}

/** mondo plausibile: le carte coperte degli altri e il mazzo vengono rimescolati */
function determinize(s: SetteMezzoState, me: number, rand: () => number): SetteMezzoState {
  const pool = shuffle(unseen(s, me), rand)
  // la carta coperta deve essere coerente con quello che si vede: chi non ha sballato non supera 7½
  const cards = s.cards.map((c, p) => {
    if (p === me) return c
    const rest = c.slice(1)
    let i = pool.findIndex((x) => scoreOf([x, ...rest]) <= 7.5)
    if (i < 0) i = pool.length - 1
    return [pool.splice(i, 1)[0], ...rest]
  })
  return { ...s, cards, deck: pool.slice(0, s.deck.length) }
}

/** fiches vinte/perse a fine mano, giocando il resto con la politica "media" */
function playout(s: SetteMezzoState, m: SMove, me: number, rand: () => number) {
  const hand = s.hand
  let w = settemezzo.apply(s, m)
  while (!w.over && w.hand === hand) w = settemezzo.apply(w, setteMezzoBot(w, 'medio', rand))
  return w.lastHand!.delta[me]
}

/** la mossa che piace al carattere (niente = quella del livello) */
function moodMove(s: SetteMezzoState, base: SMove, mood: BotMood, rand: () => number): SMove {
  const moves = settemezzo.legalMoves(s)
  const me = s.turn
  if (base.t === 'bet') {
    const low = moves[0]
    const high = moves[moves.length - 1]
    if (mood === 'prudente') return low
    if (mood === 'spericolato') return rand() < 0.65 ? high : base
    // il bugiardo punta forte con poco e poco con tanto
    if (rand() >= 0.45) return base
    const v = s.cards[me][0] === MATTA ? 7.5 : cardValue(s.cards[me][0])
    return v >= 7 || v === 0.5 ? low : high
  }
  if (moves.length === 1) return base
  const score = scoreOf(s.cards[me])
  if (mood === 'prudente' && score >= 4) return { t: 'stop' }
  if (mood === 'spericolato' && score <= 5.5 && rand() < 0.6) return { t: 'card' }
  return base
}

function monteCarlo(s: SetteMezzoState, rand: () => number, mood?: BotMood, samples = 120): SMove {
  const me = s.turn
  const moves = settemezzo.legalMoves(s)
  if (moves[0].t === 'bet') {
    // il valore atteso è proporzionale alla puntata: si punta forte solo se conviene
    let ev = 0
    const unit = moves[0]
    for (let i = 0; i < samples; i++) ev += playout(determinize(s, me, rand), unit, me, rand)
    const base = ev > 0 ? moves[moves.length - 1] : moves[0]
    // il difficile segue il carattere solo se non è una follia: al massimo perde in media un terzo della puntata
    return mood && ev / samples > -(unit as { a: number }).a / 3 ? moodMove(s, base, mood, rand) : base
  }
  let best: SMove = moves[0]
  let bestEv = -Infinity
  const evs = new Map<string, number>()
  for (const m of moves) {
    let ev = 0
    for (let i = 0; i < samples; i++) ev += playout(determinize(s, me, rand), m, me, rand)
    evs.set(m.t, ev)
    if (ev > bestEv) [best, bestEv] = [m, ev]
  }
  if (!mood) return best
  const want = moodMove(s, best, mood, rand)
  const stake = me === s.banco ? s.bets.reduce((t, b) => t + b, 0) : s.bets[me]
  return (bestEv - (evs.get(want.t) ?? -Infinity)) / samples <= stake * 0.2 ? want : best
}

export function setteMezzoBot(s: SetteMezzoState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): SMove {
  if (level === 'difficile') return monteCarlo(s, rand, mood)
  const base = levelMove(s, level, rand)
  return mood ? moodMove(s, base, mood, rand) : base
}

function levelMove(s: SetteMezzoState, level: BotLevel, rand: () => number): SMove {
  const moves = settemezzo.legalMoves(s)
  if (moves[0].t === 'bet') return { t: 'bet', a: betFor(s, level, rand, moves.map((m) => (m as { a: number }).a)) }
  if (moves.length === 1) return moves[0]
  const me = s.turn
  const score = scoreOf(s.cards[me])
  const isBanco = me === s.banco

  if (level === 'facile') {
    const limit = 4 + rand() * 2
    return score < limit ? { t: 'card' } : { t: 'stop' }
  }

  if (!isBanco) {
    if (score <= 4) return { t: 'card' }
    if (level === 'medio') return score < 5 ? { t: 'card' } : { t: 'stop' }
    // difficile: il pari va al banco, quindi a 5 conviene rischiare se il rischio è basso
    return bustChance(s, me) < (score <= 5 ? 0.45 : 0.25) ? { t: 'card' } : { t: 'stop' }
  }

  // banco: guarda chi è ancora in gioco e quanto ha puntato
  const rivals = s.status.flatMap((st, p) => (p !== me && st === 'stood' ? [p] : []))
  if (!rivals.length) return { t: 'stop' }
  if (level === 'medio') return score < 5 ? { t: 'card' } : { t: 'stop' }
  // difficile: quanto vinco se mi fermo adesso, contro quanto rischio chiedendo
  const atStake = rivals.reduce((t, p) => t + s.bets[p], 0)
  const winNow = rivals.reduce((t, p) => t + (estimate(s, p, me) <= score ? s.bets[p] : -s.bets[p]), 0)
  if (winNow >= atStake * 0.5) return { t: 'stop' }
  return bustChance(s, me) < 0.55 ? { t: 'card' } : { t: 'stop' }
}

/**
 * Per l'allenatore: quanto rende ogni mossa nella mano, in tanti mondi possibili (gli stessi per tutte), in fiches.
 * Per le puntate basta provarne una: la resa è proporzionale a quanto si mette.
 */
export function rateSetteMezzo(s: SetteMezzoState, samples: number, rand: () => number): { moves: SMove[]; runs: number[][] } {
  const me = s.turn
  const moves = settemezzo.legalMoves(s)
  const runs: number[][] = moves.map(() => [])
  for (let i = 0; i < samples; i++) {
    const mondo = determinize(s, me, rand)
    if (moves[0].t === 'bet') {
      const uno = playout(mondo, moves[0], me, rand) / moves[0].a
      moves.forEach((m, k) => runs[k].push(uno * (m as { a: number }).a))
    } else moves.forEach((m, k) => runs[k].push(playout(mondo, m, me, rand)))
  }
  return { moves, runs }
}

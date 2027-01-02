import type { BotLevel } from '../../core/brand'
import type { BotMood } from '../../core/moods'
import { fullDeck, rankOf, suitOf, type CardId } from '../../core/cards'
import { teamOf } from '../../core/engine'
import { hasPower } from '../../core/picks'
import { shuffle } from '../../core/rng'
import { closeByStyle, pickByStyle } from '../style'
import { isPlay, playMoves, scopa, SCOPA_COST, type ScopaMove, type ScopaPlay, type ScopaPower, type ScopaPowerMove, type ScopaState } from './engine'

/** valore "strategico" di una carta per i punti di fine smazzata */
function value(c: CardId) {
  if (c === 'D7') return 10
  const r = rankOf(c)
  let v = 0.5
  if (suitOf(c) === 'D') v += 1.5
  if (r === 7) v += 3
  else if (r === 6) v += 1.2
  else if (r === 1) v += 0.8
  return v
}

/** il Lucchetto l'ho messo io: quella carta resta lì, se no il potere è buttato */
const myLock = (s: ScopaState) => (s.lock && s.lock.for !== s.turn ? s.lock.card : null)
const botMoves = (s: ScopaState) => {
  const locked = myLock(s)
  const all = playMoves(s)
  const keep = locked ? all.filter((m) => !m.take.includes(locked)) : all
  return keep.length ? keep : all
}

const tableSum = (t: CardId[]) => t.reduce((s, c) => s + rankOf(c), 0)

/** Euristica: prendi tanto e bene, non lasciare scope facili, non regalare 7 e denari. */
export function scoreMove(s: ScopaState, m: ScopaPlay) {
  const lastPlay = s.deck.length === 0 && s.hands.every((h, p) => (p === s.turn ? h.length === 1 : h.length === 0))
  if (m.take.length) {
    const remaining = s.table.filter((c) => !m.take.includes(c))
    let v = value(m.card) + m.take.reduce((t, c) => t + value(c), 0)
    const aceSweep = s.variant === 'assi' && rankOf(m.card) === 1 && !m.take.some((c) => rankOf(c) === 1)
    if (remaining.length === 0 && !lastPlay && !aceSweep && !s.magnet) v += 12
    else if (remaining.length && tableSum(remaining) <= 10 && !myLock(s)) v -= 4
    return v
  }
  const after = [...s.table, m.card]
  let v = -value(m.card) * 1.2
  if (tableSum(after) <= 10 && !myLock(s)) v -= 5 // l'avversario può fare scopa
  // tenere in mano i 7 se possibile
  if (rankOf(m.card) === 7) v -= 2
  return v
}

export function heuristicMove(s: ScopaState): ScopaPlay {
  const moves = botMoves(s)
  return moves.reduce((best, m) => (scoreMove(s, m) > scoreMove(s, best) ? m : best))
}

/** quanto piace una mossa al carattere */
export function moodScore(s: ScopaState, m: ScopaPlay, mood: BotMood): number {
  const left = m.take.length ? s.table.filter((c) => !m.take.includes(c)) : [...s.table, m.card]
  const open = left.length > 0 && tableSum(left) <= 10
  // il prudente non lascia scope e cala carte basse di valore
  if (mood === 'prudente') return (open ? -6 : 0) - (m.take.length ? 0 : value(m.card))
  // lo spericolato prende più carte che può, anche se lascia la scopa
  if (mood === 'spericolato') return m.take.length * 2 + (open ? 1 : 0)
  // il bugiardo cala una carta di cui ha la gemella: sembra un regalo, ma se la riprende
  const twin = s.hands[s.turn].some((c) => c !== m.card && rankOf(c) === rankOf(m.card))
  return twin ? (m.take.length ? 1 : 4) : 0
}

function determinize(s: ScopaState, me: number, rand: () => number): ScopaState {
  const seen = new Set<CardId>([...s.hands[me], ...s.table, ...s.taken.flat()])
  const pool = shuffle(fullDeck().filter((c) => !seen.has(c)), rand)
  const hands = s.hands.map((h, p) => (p === me ? h.slice() : pool.splice(0, h.length)))
  return { ...s, hands, deck: pool }
}

function monteCarlo(s: ScopaState, samples: number, rand: () => number, mood?: BotMood): ScopaPlay {
  const me = s.turn
  const team = teamOf(me, s.n)
  const moves = botMoves(s)
  if (moves.length === 1) return moves[0]
  // pre-filtro: le 6 mosse migliori per euristica
  const candidates = moves.sort((a, b) => scoreMove(s, b) - scoreMove(s, a)).slice(0, 6)
  const totals = candidates.map(() => 0)
  for (let i = 0; i < samples; i++) {
    const world = determinize(s, me, rand)
    candidates.forEach((m, k) => {
      let w = scopa.apply(world, m)
      while (w.round === s.round && !w.over) w = scopa.apply(w, heuristicMove(w))
      const gain = w.totals.map((t, j) => t - s.totals[j])
      totals[k] += gain[team] - gain[1 - team]
    })
  }
  let best = 0
  totals.forEach((t, k) => {
    if (t > totals[best]) best = k
  })
  // il difficile segue il carattere solo se in media ci rimette meno di un quarto di punto
  if (mood) return closeByStyle(candidates, (m) => totals[candidates.indexOf(m)] / samples, (m) => moodScore(s, m, mood), 0.25)
  return candidates[best]
}

/** poteri: Calamita se la giocata dopo rende molto di più (settebello, sette), altrimenti Scopa d'oro */
function powerMove(s: ScopaState, level: BotLevel, rand: () => number): ScopaPowerMove | null {
  if (!s.powers || (level === 'facile' && rand() < 0.6)) return null
  const can = (t: ScopaPower) => s.energy![s.turn] >= SCOPA_COST[t] && hasPower('scopa', s, s.turn, t)
  if (can('magnet')) {
    const now = scoreMove(s, heuristicMove(s))
    let best: ScopaPowerMove | null = null
    let gain = 9
    for (const m of scopa.legalMoves(s)) {
      if (isPlay(m) || m.t !== 'magnet') continue
      const next = scopa.apply(s, m)
      const then = heuristicMove(next)
      const v = scoreMove(next, then) - now
      if (v > gain && then.take.length) {
        gain = v
        best = m
      }
    }
    if (best) return best
  }
  if (can('gold') && !s.gold![s.turn]) return { t: 'gold' }
  const best = heuristicMove(s)
  // lucchetto: dopo la mia carta resterebbe una scopa facile, o il settebello
  if (can('lock') && !s.lock) {
    const left = best.take.length ? s.table.filter((c) => !best.take.includes(c)) : s.table
    const after = best.take.length ? left : [...left, best.card]
    if (left.length && after.length && (left.includes('D7') || tableSum(after) <= 10)) return { t: 'lock', card: left.reduce((a, b) => (value(b) > value(a) ? b : a)) }
  }
  // scarto: nessuna presa, si cambia la carta meno utile
  if (can('redraw') && s.deck.length && !best.take.length && scoreMove(s, best) < -2) return { t: 'redraw', card: best.card }
  return null
}

export function scopaBot(s: ScopaState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): ScopaMove {
  const pm = powerMove(s, level, rand)
  if (pm) return pm
  // dopo la Calamita si gioca la presa per cui è stata usata
  if (s.magnet) return heuristicMove(s)
  const moves = botMoves(s)
  if (level === 'facile') {
    // prende quando può, altrimenti carta a caso
    const takes = moves.filter((m) => m.take.length)
    const pool = takes.length && rand() < 0.7 ? takes : moves
    return mood ? pickByStyle(pool, (m) => moodScore(s, m, mood), rand) : pool[Math.floor(rand() * pool.length)]
  }
  if (level === 'medio') return mood ? closeByStyle(moves, (m) => scoreMove(s, m), (m) => moodScore(s, m, mood), 4) : heuristicMove(s)
  return monteCarlo(s, 24, rand, mood)
}

/** ogni tanto una mossa a caso: se si gioca sempre uguale fino in fondo, un solo errore dell'altro falsa il conto */
const SLIP = 0.15
/** per l'allenatore: quanto rende ogni giocata nella smazzata, in tanti mondi possibili (gli stessi per tutte) */
export function rateScopa(s: ScopaState, samples: number, rand: () => number): { moves: ScopaPlay[]; runs: number[][] } {
  const team = teamOf(s.turn, s.n)
  const moves = playMoves(s)
  const runs = moves.map(() => [] as number[])
  const any = (w: ScopaState) => {
    const all = playMoves(w)
    return all[Math.floor(rand() * all.length)]
  }
  for (let i = 0; i < samples; i++) {
    const world = determinize(s, s.turn, rand)
    moves.forEach((m, k) => {
      let w = scopa.apply(world, m)
      while (w.round === s.round && !w.over) w = scopa.apply(w, rand() < SLIP ? any(w) : heuristicMove(w))
      const gain = w.totals.map((t, j) => t - s.totals[j])
      runs[k].push(gain[team] - gain[1 - team])
    })
  }
  return { moves, runs }
}

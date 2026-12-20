import type { BotLevel } from '../../core/brand'
import { blackjack, cardPoints, rankOf, totalOf, type BJMove, type BlackjackState } from './engine'

/** Bot del Blackjack: la "strategia base" semplificata (il facile sbaglia ogni tanto). */
export function blackjackBot(s: BlackjackState, level: BotLevel, rand: () => number = Math.random): BJMove {
  const moves = blackjack.legalMoves(s)
  const has = (t: BJMove['t']) => moves.some((m) => m.t === t)
  if (s.phase === 'bet') {
    const opts = moves.filter((m): m is { t: 'bet'; a: number } => m.t === 'bet')
    // punta circa un decimo delle fiches
    const want = Math.max(5, Math.round(s.chips[s.turn] / 10))
    const pick = opts.reduce((best, m) => (Math.abs(m.a - want) < Math.abs(best.a - want) ? m : best), opts[0])
    return level === 'facile' && rand() < 0.5 ? opts[Math.floor(rand() * opts.length)] : pick
  }
  const h = s.seats[s.turn][s.sub]
  const { total, soft } = totalOf(h.cards)
  const up = cardPoints(s.dealer[0]) === 1 ? 11 : cardPoints(s.dealer[0])
  if (level === 'facile' && rand() < 0.25) return total < 17 ? { t: 'hit' } : { t: 'stand' }
  if (has('split')) {
    const r = rankOf(h.cards[0])
    const v = cardPoints(h.cards[0])
    if (r === 'A' || v === 8) return { t: 'split' }
    if ((v === 2 || v === 3 || v === 7) && up <= 7) return { t: 'split' }
    if (v === 9 && up !== 7 && up < 10) return { t: 'split' }
    if (v === 6 && up <= 6) return { t: 'split' }
  }
  if (has('double') && !soft && (total === 11 || (total === 10 && up <= 9) || (total === 9 && up >= 3 && up <= 6))) return { t: 'double' }
  if (has('double') && soft && total >= 15 && total <= 18 && up >= 4 && up <= 6 && level === 'difficile') return { t: 'double' }
  if (soft) return total <= 17 || (total === 18 && up >= 9) ? { t: 'hit' } : { t: 'stand' }
  if (total <= 11) return { t: 'hit' }
  if (total === 12) return up >= 4 && up <= 6 ? { t: 'stand' } : { t: 'hit' }
  if (total <= 16) return up >= 7 ? { t: 'hit' } : { t: 'stand' }
  return { t: 'stand' }
}

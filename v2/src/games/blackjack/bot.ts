import type { BotLevel } from '../../core/brand'
import type { BotMood } from '../../core/moods'
import { blackjack, cardPoints, rankOf, totalOf, type BJMove, type BlackjackState } from './engine'

/** Bot del Blackjack: la "strategia base" semplificata (il facile sbaglia ogni tanto). */
export function blackjackBot(s: BlackjackState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): BJMove {
  const base = levelMove(s, level, rand)
  if (mood !== 'prudente' && mood !== 'spericolato') return base
  const moves = blackjack.legalMoves(s)
  if (base.t === 'bet') {
    // il prudente punta la metà del solito, lo spericolato molto di più (meno se è bravo)
    const want = Math.max(5, Math.round(s.chips[s.turn] / (mood === 'prudente' ? 20 : level === 'difficile' ? 6 : level === 'medio' ? 5 : 4)))
    return moves.filter((m): m is { t: 'bet'; a: number } => m.t === 'bet').reduce((best, m) => (Math.abs(m.a - want) < Math.abs(best.a - want) ? m : best))
  }
  const { total, soft } = totalOf(s.seats[s.turn][s.sub].cards)
  if (mood === 'prudente') {
    // non raddoppia e con una mano che può sballare si ferma prima (il difficile solo a 16)
    if (base.t === 'double') return { t: 'hit' }
    if (base.t === 'hit' && !soft && total >= (level === 'difficile' ? 16 : 14)) return { t: 'stand' }
    return base
  }
  if (!soft && total >= 10 && total <= 11 && moves.some((m) => m.t === 'double')) return { t: 'double' }
  if (base.t === 'stand' && !soft && total <= 16 && rand() < (level === 'difficile' ? 0.05 : 0.2)) return { t: 'hit' }
  return base
}

function levelMove(s: BlackjackState, level: BotLevel, rand: () => number): BJMove {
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

import type { BotLevel } from '../../core/brand'
import type { BotMood } from '../../core/moods'
import { blackjack, cardPoints, rankOf, START_CHIPS, totalOf, type BJMove, type BlackjackState } from './engine'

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

/** come finisce una mano in media: quante volte la puntata si vince o si perde, con blackjack e raddoppi */
const OUTCOMES: [number, number][] = [[0.045, 1.5], [0.05, 2], [0.335, 1], [0.085, 0], [0.04, -2], [0.445, -1]]
const outcome = (rand: () => number) => {
  let r = rand()
  for (const [p, v] of OUTCOMES) if ((r -= p) < 0) return v
  return -1
}

/**
 * Il difficile punta guardando le fiches degli altri: davanti va piano, dietro nelle ultime mani alza.
 * Prova ogni puntata in tante mani possibili e tiene quella che lo lascia più spesso davanti a tutti alla fine.
 */
function smartBet(s: BlackjackState, all: { t: 'bet'; a: number }[], rand: () => number): BJMove {
  const me = s.turn
  const left = s.hands - s.hand - 1
  // tutto sul tavolo solo all'ultima mano: prima sarebbe un azzardo, e si resterebbe a guardare
  const most = s.chips[me] * (left >= 3 ? 0.25 : left ? 0.5 : 1)
  const opts = all.filter((m, i) => !i || m.a <= most)
  const swing = 11 * Math.sqrt(left)
  const wins = opts.map(() => 0)
  for (let i = 0; i < 400; i++) {
    const mine = outcome(rand)
    // da solo il traguardo è finire sopra le fiches di partenza
    const rivals = s.n === 1 ? [START_CHIPS] : s.chips.flatMap((c, p) => (p === me ? [] : [c + outcome(rand) * (s.seats[p]?.[0]?.bet ?? Math.round(c / 10))]))
    const noise = swing * (rand() + rand() + rand() - 1.5) * 2
    opts.forEach((m, k) => {
      const end = Math.max(0, s.chips[me] + m.a * (mine > 1.5 && m.a * 2 > s.chips[me] ? 1 : Math.max(mine, -s.chips[me] / m.a)))
      const gap = (end ? end + noise : -1) - Math.max(...rivals)
      wins[k] += gap > 0 ? 1 : gap === 0 ? 0.4 : 0
    })
  }
  return opts[wins.indexOf(Math.max(...wins))]
}

function levelMove(s: BlackjackState, level: BotLevel, rand: () => number): BJMove {
  const moves = blackjack.legalMoves(s)
  const has = (t: BJMove['t']) => moves.some((m) => m.t === t)
  if (s.phase === 'bet') {
    const opts = moves.filter((m): m is { t: 'bet'; a: number } => m.t === 'bet')
    if (level === 'difficile') return smartBet(s, opts, rand)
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

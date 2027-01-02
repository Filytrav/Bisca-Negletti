import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { canUse } from '../../core/picks'
import { dadi, DADI_COST, matches, totalDice, validRaise, type DadiMove, type DadiPower, type DadiState } from './engine'

/** probabilità di avere almeno k successi su n prove con probabilità p */
export function atLeast(n: number, k: number, p: number) {
  if (k <= 0) return 1
  if (k > n) return 0
  let sum = 0
  let c = 1 // C(n, i)
  for (let i = 0; i <= n; i++) {
    if (i > 0) c = (c * (n - i + 1)) / i
    if (i >= k) sum += c * p ** i * (1 - p) ** (n - i)
  }
  return sum
}

// un dado sconosciuto vale V oppure è jolly (se in questo giro i jolly valgono)
const chanceOf = (s: DadiState) => (s.noJoker ? 1 / 6 : 1 / 3)

/** probabilità che la puntata (q, v) sia vera vista da `me` */
function chance(s: DadiState, me: number, q: number, v: number, bluffBonus = 0) {
  // i dadi visti con l'Occhiata contano come i miei
  const spied = (s.peeks ?? []).filter((k) => k.by === me).map((k) => s.dice[k.p][k.i])
  const mine = matches(s.dice[me], v, s.noJoker) + matches(spied, v, s.noJoker)
  const unknown = totalDice(s) - s.dice[me].length - spied.length
  const P = chanceOf(s)
  const p = atLeast(unknown, q - mine, P)
  if (!bluffBonus) return p
  return (1 - bluffBonus) * p + bluffBonus * atLeast(unknown, q - mine - 1, P)
}

/** quanto spesso va a vedere: più alto = dubita prima */
const DOUBT: Record<BotMood, number> = { prudente: 0.08, spericolato: -0.14, bugiardo: -0.03 }

/** la puntata scelta dal livello, cambiata dal carattere */
function moodBid(s: DadiState, r: { q: number; v: number }, raises: { q: number; v: number; p: number }[], mood: BotMood | undefined, weight: number, rand: () => number): DadiMove {
  const me = s.turn
  if (mood === 'spericolato' && rand() < 0.5 * weight && validRaise(s.bid, r.q + 1, r.v, totalDice(s)) && chance(s, me, r.q + 1, r.v) > 0.5 - 0.3 * weight) return { t: 'bid', q: r.q + 1, v: r.v }
  if (mood === 'bugiardo' && rand() < 0.6 * weight) {
    // punta su un valore che in mano non ha (o quasi)
    const own = (v: number) => s.dice[me].filter((d) => d === v).length
    const lie = raises.filter((x) => x.p > 0.5 - 0.3 * weight && own(x.v) < own(r.v)).sort((a, b) => own(a.v) - own(b.v) || b.p - a.p)[0]
    if (lie) return { t: 'bid', q: lie.q, v: lie.v }
  }
  return { t: 'bid', q: r.q, v: r.v }
}

export function dadiBot(s: DadiState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): DadiMove {
  const me = s.turn
  const total = totalDice(s)
  const myDice = s.dice[me]
  const P = chanceOf(s)
  const weight = MOOD_WEIGHT[level]

  // le puntate possibili più basse per ogni valore
  const raises: { q: number; v: number; p: number }[] = []
  for (let v = 2; v <= 6; v++) {
    let q = s.bid ? (v > s.bid.v ? s.bid.q : s.bid.q + 1) : 1
    if (!s.bid) q = Math.max(1, Math.floor(matches(myDice, v, s.noJoker) + (total - myDice.length) * P) - (level === 'difficile' ? 0 : 1) + (mood === 'spericolato' && rand() < weight ? 1 : mood === 'prudente' && level !== 'medio' ? -1 : 0))
    if (validRaise(s.bid, q, v, total)) raises.push({ q, v, p: chance(s, me, q, v) })
  }
  if (!s.bid) {
    if (level === 'facile') {
      const r = raises[Math.floor(rand() * raises.length)]
      return moodBid(s, { q: Math.max(1, r.q - 1), v: r.v }, raises, mood, weight, rand)
    }
    raises.sort((a, b) => b.p * (1 + matches(myDice, b.v) * 0.05) - a.p * (1 + matches(myDice, a.v) * 0.05))
    return moodBid(s, raises[0], raises, mood, weight, rand)
  }

  // chi ha cambiato valore probabilmente ne ha qualcuno: il Professore ne tiene conto
  const prev = s.bids.length > 1 ? s.bids[s.bids.length - 2] : null
  const bonus = level === 'difficile' ? (prev && prev.v !== s.bid.v ? 0.45 : 0.25) : 0
  const pTrue = chance(s, me, s.bid.q, s.bid.v, bonus)
  const best = raises.sort((a, b) => b.p - a.p)[0]

  // ha appena tolto i jolly per smascherare la puntata: adesso va a vedere
  const justUsed = s.lastPower?.by === me && s.lastPower.at === s.moveCount ? s.lastPower.t : null
  if (justUsed === 'nojoker') return { t: 'call' }

  // poteri: quando ogni scelta è rischiosa
  if (s.powers && !(level === 'facile' && rand() < 0.6)) {
    const e = s.energy![me]
    const can = (t: DadiPower) => e >= DADI_COST[t] && canUse('dadi', s, me, t)
    const safe = Math.max(best?.p ?? 0, 1 - pTrue)
    // niente jolly: la puntata dell'altro diventa quasi di sicuro una bugia
    if (can('nojoker') && !s.noJoker && safe < 0.75 && 1 - chance({ ...s, noJoker: true }, me, s.bid.q, s.bid.v, bonus) > Math.max(0.75, safe + 0.15)) return { t: 'nojoker' }
    if (safe < 0.62 && can('chute') && !s.chute![me]) return { t: 'chute' }
    if (safe < 0.55 && can('extra') && !s.extra?.[me] && !s.chute![me]) return { t: 'extra' }
    if (safe < 0.55 && can('reroll') && myDice.length >= 3 && !s.chute![me]) return { t: 'reroll' }
    if (safe < 0.6 && can('peek') && total - myDice.length > (s.peeks ?? []).filter((k) => k.by === me).length) return { t: 'peek' }
  }

  const doubt = mood ? DOUBT[mood] * weight : 0
  if (level === 'facile') {
    if (!best || pTrue < 0.25 + rand() * 0.25 + doubt) return { t: 'call' }
    const r = raises[Math.floor(rand() * Math.min(3, raises.length))]
    return moodBid(s, r, raises, mood, weight, rand)
  }
  if (!best) return { t: 'call' }
  const threshold = (level === 'medio' ? 0.4 : 0.45) + doubt
  if (pTrue < threshold && pTrue < best.p) return { t: 'call' }
  if (best.p < 0.3 && pTrue < 0.55) return { t: 'call' }
  // ogni tanto un piccolo bluff per non essere leggibile
  if (level === 'difficile' && raises.length > 1 && rand() < 0.15 && raises[1].p > 0.4) return { t: 'bid', q: raises[1].q, v: raises[1].v }
  return moodBid(s, best, raises, mood, weight, rand)
}

export const _legal = dadi.legalMoves

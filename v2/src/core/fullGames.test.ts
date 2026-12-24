import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { matchFacts } from './matchFacts'
import { totalsOf, useStats } from './stats'
import { teamOf } from './engine'
import { playMoves, scopa, type ScopaState } from '../games/scopa/engine'

/**
 * Ricontrollo con partite intere: il riepilogo si costruisce come in ScopaView (conteggi di tutta la partita)
 * e si registra davvero, per vedere medaglie e sfide di Natale.
 */
const base = useStats.getState()
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-20T12:00:00+01:00') })
  useStats.setState({ ...base, unlocked: {}, natale: {}, trophies: [], remote: {}, totalScope: 0, totalSettebelli: 0 })
})
afterEach(() => vi.useRealTimers())

function fullScopa(seed: number) {
  let s = scopa.create(seed, 2, { target: 21 })
  let r = seed
  const moves: { player: number; move: unknown }[] = []
  const rounds: ScopaState['lastRound'][] = []
  while (!scopa.isOver(s)) {
    const legal = playMoves(s)
    // presa più grande possibile: tante scope, partite lunghe
    r = (r * 1103515245 + 12345) % 2147483648
    const best = [...legal].sort((a, b) => b.take.length - a.take.length)
    const move = r % 3 ? best[0] : legal[r % legal.length]
    const player = scopa.current(s)
    const next = scopa.apply(s, move)
    if (next.lastRound && next.lastRound !== s.lastRound) rounds.push(next.lastRound)
    moves.push({ player, move })
    s = next
  }
  return { s, moves, rounds }
}

describe('partite intere a più smazzate', () => {
  it('Scopa: "Tris di regali", Spazzino e settebelli contano le scope di tutte le smazzate', () => {
    // una partita in cui le 3 scope arrivano solo sommando le smazzate
    let found = false
    for (let seed = 1; seed < 400 && !found; seed++) {
      const { s, moves, rounds } = fullScopa(seed)
      const viewer = 0
      const t = teamOf(viewer, 2)
      const last = rounds[rounds.length - 1]!.breakdown[t]
      const facts = matchFacts({ game: 'scopa', seed, seats: 2, opts: { target: 21 }, moves, viewer })
      if (!(rounds.length > 1 && last.scope < 3 && facts.scope >= 3 && facts.settebelli >= 2)) continue
      found = true
      const won = scopa.result(s).winners[0] === t
      useStats.getState().record({ game: 'scopa', outcome: won ? 'win' : 'lose', vsBotLevel: 'medio', scope: facts.scope, settebello: facts.settebelli > 0, settebelli: facts.settebelli })
      const all = totalsOf(useStats.getState())
      expect(all.natale?.n6).toBeTruthy()
      expect(all.unlocked['scopa-3']).toBeTruthy()
      expect(all.totalScope).toBe(facts.scope)
      expect(all.totalSettebelli).toBe(facts.settebelli)
      expect(!!all.natale?.n1).toBe(won)
    }
    expect(found).toBe(true)
  })
})

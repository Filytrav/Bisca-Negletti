import { describe, expect, it } from 'vitest'
import { matchFacts } from './matchFacts'
import { teamOf, type Engine, type GameId } from './engine'
import { scopa, type ScopaState } from '../games/scopa/engine'
import { tressette, type TressetteState } from '../games/tressette/engine'
import { settemezzo } from '../games/settemezzo/engine'
import { dama } from '../games/dama/engine'
import { dadi } from '../games/dadi/engine'
import { bugie } from '../games/bugie/engine'
import { rubamazzo } from '../games/rubamazzo/engine'
import { navale } from '../games/navale/engine'
import { memory } from '../games/memory/engine'

/** partita intera con mosse a caso (ripetibili) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function play<S, M>(engine: Engine<S, M>, seed: number, n: number, opts?: Record<string, unknown>, onStep?: (a: S, b: S, player: number) => void) {
  let s = engine.create(seed, n, opts)
  let r = seed
  const moves: { player: number; move: unknown }[] = []
  for (let i = 0; i < 5000 && !engine.isOver(s); i++) {
    const legal = engine.legalMoves(s)
    r = (r * 1103515245 + 12345) % 2147483648
    const move = legal[r % legal.length]
    const player = engine.current(s)
    const next = engine.apply(s, move)
    onStep?.(s, next, player)
    moves.push({ player, move: JSON.parse(JSON.stringify(move)) })
    s = next
  }
  expect(engine.isOver(s)).toBe(true)
  return moves
}

describe('conteggi di tutta la partita', () => {
  it('Scopa: scope e settebelli sommati su tutte le smazzate, anche per una partita ripresa', () => {
    let multi = false
    for (let seed = 1; seed <= 12; seed++) {
      const per: { scope: number; sette: number }[] = [{ scope: 0, sette: 0 }, { scope: 0, sette: 0 }]
      let rounds = 0
      const moves = play(scopa, seed, 2, { target: 21 }, (a: ScopaState, b: ScopaState) => {
        if (b.lastRound && b.lastRound !== a.lastRound) {
          rounds++
          b.lastRound.breakdown.forEach((x, t) => {
            per[t].scope += x.scope
            if (x.settebello) per[t].sette++
          })
        }
      })
      if (rounds > 1) multi = true
      for (const viewer of [0, 1]) {
        const f = matchFacts({ game: 'scopa', seed, seats: 2, opts: { target: 21 }, moves, viewer })
        expect(f.scope).toBe(per[viewer].scope)
        expect(f.settebelli).toBe(per[viewer].sette)
      }
    }
    expect(multi).toBe(true)
  })

  it('Tressette: smazzata migliore tra tutte, non solo l\'ultima', () => {
    for (let seed = 1; seed <= 4; seed++) {
      let best = 0
      const moves = play(tressette, seed, 2, undefined, (a: TressetteState, b: TressetteState) => {
        if (b.lastRound && b.lastRound !== a.lastRound) best = Math.max(best, b.lastRound.points[teamOf(0, 2)])
      })
      expect(matchFacts({ game: 'tressette', seed, seats: 2, moves, viewer: 0 }).bestRound).toBe(best)
    }
  })

  it('tutti i giochi con conteggi: partite intere senza errori e conteggi plausibili', () => {
    const games: [GameId, Engine<unknown, unknown>, number][] = [
      ['settemezzo', settemezzo as Engine<unknown, unknown>, 3],
      ['dama', dama as Engine<unknown, unknown>, 2],
      ['dadi', dadi as Engine<unknown, unknown>, 3],
      ['bugie', bugie as Engine<unknown, unknown>, 3],
      ['rubamazzo', rubamazzo as Engine<unknown, unknown>, 2],
      ['navale', navale as Engine<unknown, unknown>, 2],
      ['memory', memory as Engine<unknown, unknown>, 2],
    ]
    const tot: Record<string, number> = {}
    for (const [game, engine, n] of games) {
      for (let seed = 1; seed <= 6; seed++) {
        const opts = game === 'navale' ? { powers: true } : undefined
        const moves = play(engine, seed, n, opts)
        for (let v = 0; v < n; v++) {
          const f = matchFacts({ game, seed, seats: n, opts, moves, viewer: v })
          for (const [k, x] of Object.entries(f)) tot[`${game}.${k}`] = (tot[`${game}.${k}`] ?? 0) + Number(x)
        }
      }
    }
    // con mosse a caso questi fatti capitano di sicuro in 6 partite
    for (const k of ['dama.bestCapture', 'dadi.caught', 'bugie.caught', 'rubamazzo.steals', 'memory.bestRun']) expect(tot[k], k).toBeGreaterThan(0)
  })
})

import { describe, expect, it } from 'vitest'
import { betCode, betDelta, betTargets, chipsOf, readBet } from './bets'
import { createRng } from './rng'
import { GAME_IDS, type GameId } from './engine'
import { bestMoments, momentsOf, MOMENTS } from './moments'
import { PLAYERS } from './playlist'
import { ENGINES } from '../play/useMatch'

/** partita giocata a caso, con le mosse */
function play(game: GameId, n: number, seed: number, opts: Record<string, unknown> = {}) {
  const engine = ENGINES[game]
  const rand = createRng(seed)
  let s = engine.create(seed, n, opts)
  const moves: unknown[] = []
  while (!engine.isOver(s) && moves.length < 5000) {
    const legal = engine.legalMoves(s)
    const m = legal[Math.floor(rand() * legal.length)]
    moves.push(m)
    s = engine.apply(s, m)
  }
  return { engine, game, seed, seats: n, opts, moves, result: engine.result(s) }
}

describe('momenti della serata', () => {
  it('ogni gioco dà momenti validi, con posti veri', () => {
    for (const g of GAME_IDS.filter((x) => x !== 'intesa'))
      for (const n of PLAYERS[g])
        for (let seed = 1; seed <= 6; seed++)
          for (const m of momentsOf(play(g, n, seed))) {
            expect(m.v).toBeGreaterThanOrEqual(MOMENTS[m.k].min)
            expect(m.s.length).toBeGreaterThan(0)
            expect(m.s.every((i) => i >= 0 && i < n)).toBe(true)
            expect(MOMENTS[m.k].text(m.v)).not.toMatch(/undefined|NaN/)
          }
  })
  it('la rimonta spetta solo a chi ha vinto', () => {
    let seen = 0
    for (let seed = 1; seed <= 80; seed++) {
      const p = play('briscola', 2, seed)
      const r = momentsOf(p).find((m) => m.k === 'rimonta')
      if (!r) continue
      seen++
      expect(r.s).toEqual(p.result.winners)
      expect(r.v).toBeGreaterThanOrEqual(25)
    }
    expect(seen).toBeGreaterThan(0)
  })
  it('sceglie i migliori senza ripetere lo stesso colpo', () => {
    const best = bestMoments([{ game: 'scopa', moments: [{ k: 'scope', v: 5, s: [0] }, { k: 'scope', v: 4, s: [1] }] }, { game: 'forza4', moments: [{ k: 'lampo', v: 4, s: [1] }] }, { game: 'dama', moments: null }], 2)
    expect(best.map((m) => [m.k, m.v, m.idx])).toEqual([['scope', 5, 0], ['lampo', 4, 1]])
  })
})

describe('scommesse della serata', () => {
  const win0 = { winners: [0], scores: [] }
  it('in due la puntata raddoppia, il pareggio la restituisce', () => {
    expect(betDelta({ on: 0, a: 20, m: 2 }, win0)).toBe(20)
    expect(betDelta({ on: 1, a: 20, m: 2 }, win0)).toBe(-20)
    expect(betDelta({ on: 0, a: 20, m: 4 }, win0)).toBe(60)
    expect(betDelta({ on: 0, a: 20, m: 2 }, { winners: [], scores: [] })).toBe(0)
  })
  it('chi finisce le fiches ne riceve 10', () => {
    const bets = { 0: { 2: { on: 1, a: 100, m: 2 } }, 1: { 2: { on: 0, a: 10, m: 2 } } }
    expect(chipsOf(2, bets, [win0, win0], 1)).toBe(10)
    expect(chipsOf(2, bets, [win0, win0])).toBe(20)
    expect(chipsOf(1, bets, [win0, win0])).toBe(100)
    expect(chipsOf(1, null, [null])).toBe(100)
  })
  it('a coppie si punta sulla coppia', () => {
    expect(betTargets('briscola', [1, 2, 3, 4])).toEqual([{ on: 1, seats: [1, 3] }, { on: 2, seats: [2, 4] }])
    expect(betTargets('memory', [0, 1, 2])).toHaveLength(3)
  })
  it('scarta le scommesse di un’altra partita o con troppe fiches', () => {
    expect(readBet(betCode(7, 2, 30), 7, 'dama', [2, 0], 100)).toEqual({ on: 2, a: 30, m: 2 })
    expect(readBet(betCode(6, 2, 30), 7, 'dama', [2, 0], 100)).toBeNull()
    expect(readBet(betCode(7, 1, 30), 7, 'dama', [2, 0], 100)).toBeNull()
    expect(readBet(betCode(7, 2, 130), 7, 'dama', [2, 0], 100)).toBeNull()
    expect(readBet(true, 7, 'dama', [2, 0], 100)).toBeNull()
  })
})

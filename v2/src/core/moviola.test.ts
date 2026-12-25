import { describe, expect, it } from 'vitest'
import { ENGINES } from '../play/useMatch'
import { colpoDi } from './moviola'
import type { GameId } from './engine'

/** una partita giocata a caso, come la salva il gioco */
const partita = (game: GameId, seed: number, n: number) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const e = ENGINES[game] as any
  let s = e.create(seed, n), k = seed
  const moves: string[] = []
  while (!e.isOver(s) && moves.length < 900) {
    const l = e.legalMoves(s)
    k = (k * 1103515245 + 12345) % 2147483648
    const m = l[k % l.length]
    moves.push(JSON.stringify(m))
    s = e.apply(s, m)
  }
  return { game, seed, moves, seats: Array.from({ length: n }, (_, i) => ({ name: `G${i}` })) }
}

describe('moviola', () => {
  it.each([['briscola', 2], ['briscola', 4], ['tressette', 4], ['scopa', 2], ['rubamazzo', 3], ['chiamata', 5]] as [GameId, number][])('%s in %i: trova un colpo vero', (game, n) => {
    let trovati = 0
    for (let seed = 1; seed <= 12; seed++) {
      const c = colpoDi(partita(game, seed, n))
      if (!c) continue
      trovati++
      expect(c.sotto.length).toBeGreaterThan(0)
      expect(c.sotto).not.toContain(c.carta)
      expect(c.chi).toBeLessThan(n)
      expect(c.contro).not.toBe(c.chi)
      expect(c.titolo).toMatch(/^[A-Z0-9]/)
    }
    expect(trovati).toBeGreaterThan(3)
  })
  it('gli altri giochi non hanno moviola, e una partita rotta non fa danni', () => {
    expect(colpoDi(partita('forza4', 3, 2))).toBeNull()
    expect(colpoDi({ ...partita('briscola', 3, 2), moves: ['"X9"'] })).toBeNull()
  })
})

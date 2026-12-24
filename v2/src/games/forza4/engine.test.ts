import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { forza4Bot } from './bot'
import { forza4 } from './engine'

const play = (cols: number[]) => cols.reduce((s, c) => forza4.apply(s, c), forza4.create(1, 2))

describe('Forza 4', () => {
  it('riconosce orizzontale, verticale e diagonale', () => {
    expect(play([0, 0, 1, 1, 2, 2, 3]).winner).toBe(0)
    expect(play([0, 1, 0, 1, 0, 1, 0]).winner).toBe(0)
    // diagonale /
    const s = play([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3])
    expect(s.winner).toBe(0)
    expect(s.line).toHaveLength(4)
    expect(forza4.result(s).winners).toEqual([0])
  })
  it('colonna piena non è giocabile', () => {
    const s = play([0, 0, 0, 0, 0, 0])
    expect(forza4.legalMoves(s)).not.toContain(0)
    expect(() => forza4.apply(s, 0)).toThrow()
  })
  it('griglia piena senza quaterne = patta', () => {
    // colonne riempite a coppie sfalsate: nessuna quaterna
    const order = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6]
    const s = play(order)
    expect(s.over).toBe(true)
    expect(s.winner).toBe(null)
    expect(forza4.result(s).winners).toEqual([])
  })
  it('il bot vince subito o blocca', () => {
    const s = play([0, 6, 1, 6, 2]) // Ciano minaccia 3, tocca a Magenta
    expect(forza4Bot(s, 'medio')).toBe(3)
    const t = play([0, 6, 1, 6, 5, 6]) // Magenta minaccia la colonna 6, tocca a Ciano
    expect(forza4Bot(t, 'difficile')).toBe(6)
  })
  it('il Professore batte quasi sempre Zio Lag', () => {
    const rand = createRng(7)
    let wins = 0
    for (let g = 0; g < 6; g++) {
      let s = forza4.create(g, 2)
      const pro = g % 2
      while (!s.over) s = forza4.apply(s, forza4Bot(s, s.turn === pro ? 'difficile' : 'facile', rand))
      if (s.winner === pro) wins++
    }
    expect(wins).toBeGreaterThanOrEqual(5)
  })
})

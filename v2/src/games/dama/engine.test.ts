import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { damaBot } from './bot'
import { dama, legalMovesFor, sqOf, type Board } from './engine'

const empty = (): Board => Array(64).fill(0)

describe('Dama italiana', () => {
  it('12 pedine a testa sulle case scure, casa in basso a destra scura', () => {
    const s = dama.create(0, 2)
    expect(s.board.filter((p) => p === 1).length).toBe(12)
    expect(s.board.filter((p) => p === -1).length).toBe(12)
    expect(s.board[63]).toBe(1)
    expect(s.turn).toBe(0)
  })
  it('il bianco ha 7 mosse iniziali', () => {
    expect(legalMovesFor(dama.create(0, 2).board, 0).length).toBe(7)
  })
  it('presa obbligatoria', () => {
    const b = empty()
    b[sqOf(5, 3)] = 1
    b[sqOf(4, 4)] = -1
    b[sqOf(6, 6)] = 1
    const moves = legalMovesFor(b, 0)
    expect(moves).toHaveLength(1)
    expect(moves[0].captures).toEqual([sqOf(4, 4)])
  })
  it('la pedina non può mangiare la dama', () => {
    const b = empty()
    b[sqOf(5, 3)] = 1
    b[sqOf(4, 4)] = -2
    expect(legalMovesFor(b, 0).every((m) => m.captures.length === 0)).toBe(true)
  })
  it('precedenza: si prende dove si mangiano più pezzi', () => {
    const b = empty()
    b[sqOf(7, 1)] = 1 // presa doppia
    b[sqOf(6, 2)] = -1
    b[sqOf(4, 2)] = -1
    b[sqOf(7, 7)] = 1 // presa singola
    b[sqOf(6, 6)] = -1
    const moves = legalMovesFor(b, 0)
    expect(moves).toHaveLength(1)
    expect(moves[0].captures.length).toBe(2)
  })
  it('precedenza: a parità di pezzi si mangia con la dama', () => {
    const b = empty()
    b[sqOf(5, 1)] = 1
    b[sqOf(4, 2)] = -1
    b[sqOf(5, 5)] = 2
    b[sqOf(4, 6)] = -1
    const moves = legalMovesFor(b, 0)
    expect(moves).toHaveLength(1)
    expect(moves[0].path[0]).toBe(sqOf(5, 5))
  })
  it('precedenza: a parità si mangiano più dame', () => {
    const b = empty()
    b[sqOf(5, 3)] = 2
    b[sqOf(4, 2)] = -1
    b[sqOf(4, 4)] = -2
    const moves = legalMovesFor(b, 0)
    expect(moves).toHaveLength(1)
    expect(moves[0].captures).toEqual([sqOf(4, 4)])
  })
  it('promozione a dama sull’ultima riga', () => {
    const b = empty()
    b[sqOf(1, 1)] = 1
    b[sqOf(7, 7)] = -1
    const s = dama.apply({ board: b, turn: 0, quietPlies: 0, lastMove: null, moveCount: 0 }, { path: [sqOf(1, 1), sqOf(0, 0)], captures: [] })
    expect(s.board[sqOf(0, 0)]).toBe(2)
  })
  it('20 partite bot vs bot terminano', () => {
    for (let g = 0; g < 20; g++) {
      const rand = createRng(g)
      let s = dama.create(g, 2)
      while (!dama.isOver(s)) s = dama.apply(s, damaBot(s, 'facile', rand))
      expect(dama.isOver(s)).toBe(true)
    }
  })
  it('il bot medio batte il facile', () => {
    let wins = 0
    for (let g = 0; g < 6; g++) {
      const rand = createRng(50 + g)
      let s = dama.create(g, 2)
      while (!dama.isOver(s)) s = dama.apply(s, damaBot(s, s.turn === g % 2 ? 'medio' : 'facile', rand))
      const r = dama.result(s)
      if (r.winners[0] === g % 2) wins++
    }
    expect(wins).toBeGreaterThanOrEqual(5)
  }, 60000)
})

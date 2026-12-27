import { describe, expect, it } from 'vitest'
import { at, forza4, JOLLY, type Forza4State } from './engine'
import { forza4Bot } from './bot'
import { createRng } from '../../core/rng'

const fresh = (): Forza4State => forza4.create(1, 2, { poteri: true, first: 0 })

describe('Forza 4 con i poteri', () => {
  it('energia: +1 a ogni turno, chi comincia parte da 1', () => {
    let s = fresh()
    expect(s.energy).toEqual([1, 0])
    s = forza4.apply(s, 2)
    expect(s.energy).toEqual([1, 1])
  })

  it('bomba: toglie un gettone avversario e quelli sopra scendono', () => {
    let s = fresh()
    s = forza4.apply(s, 2) // ciano in basso
    s = forza4.apply(s, 2) // magenta sopra
    s = forza4.apply(s, 2) // ciano sopra
    s = { ...s, energy: [0, 4] }
    s = forza4.apply(s, { t: 'bomb', cell: at(5, 2) }) // magenta fa saltare il ciano in basso
    expect(s.board[at(5, 2)]).toBe(2)
    expect(s.board[at(4, 2)]).toBe(1)
    expect(s.board[at(3, 2)]).toBe(0)
    expect(s.energy![1]).toBe(0)
  })

  it('jolly: vale per chi lo gioca', () => {
    let s = fresh()
    for (const c of [0, 0, 1, 1, 2, 2]) s = forza4.apply(s, c) // ciano 0,1,2 in basso
    s = { ...s, energy: [5, 0] }
    s = forza4.apply(s, { t: 'jolly', col: 3 })
    expect(s.board[at(5, 3)]).toBe(JOLLY)
    expect(s.winner).toBe(0)
  })

  it('blocco: l’avversario non può usare la colonna per un turno', () => {
    let s: Forza4State = { ...fresh(), energy: [3, 0] }
    s = forza4.apply(s, { t: 'block', col: 3 })
    expect(s.turn).toBe(0)
    s = forza4.apply(s, 0)
    expect(forza4.legalMoves(s)).not.toContain(3)
    expect(() => forza4.apply(s, 3)).toThrow()
    s = forza4.apply(s, 1)
    expect(forza4.legalMoves(s)).toContain(3)
  })

  it('blocco: non vale sull’unica colonna rimasta, se no la partita si ferma', () => {
    const board = ['1122112', '2211221', '1122112', '2211221', '1122112', '2211221'].flatMap((r) => [...r].map(Number))
    board[at(0, 6)] = 0
    board[at(1, 6)] = 0
    board[at(2, 6)] = 0
    let s: Forza4State = { ...fresh(), board, moveCount: 39, energy: [3, 0] }
    s = forza4.apply(s, { t: 'block', col: 6 })
    s = forza4.apply(s, 6)
    expect(forza4.isOver(s)).toBe(false)
    expect(forza4.legalMoves(s)).toEqual([6])
    expect(forza4.apply(s, 6).blocked).toBeNull()
  })

  it('due bot con i poteri finiscono la partita', () => {
    const rand = createRng(3)
    let s = forza4.create(2, 2, { poteri: true })
    let n = 0
    while (!forza4.isOver(s) && n++ < 200) s = forza4.apply(s, forza4Bot(s, 'medio', rand))
    expect(forza4.isOver(s)).toBe(true)
  })
})

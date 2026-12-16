import { describe, expect, it } from 'vitest'
import { dama, sqOf, type DamaState } from './engine'
import { damaBot } from './bot'
import { createRng } from '../../core/rng'

/** scacchiera vuota con i pezzi indicati */
const board = (pieces: [number, number, number][]) => {
  const b = Array(64).fill(0)
  for (const [r, c, p] of pieces) b[sqOf(r, c)] = p
  return b
}
const state = (b: number[], energy: [number, number] = [6, 6]): DamaState => ({ ...dama.create(1, 2, { poteri: true }), board: b, energy })

describe('Dama con i poteri', () => {
  it('corazza: il pezzo non si può mangiare per due turni', () => {
    // bianca in 5,1; nera in 4,2 che potrebbe essere mangiata
    let s = state(board([[5, 3, 1], [6, 4, 1], [4, 2, -1], [0, 6, -1]]), [0, 2])
    s = { ...s, turn: 1 }
    s = dama.apply(s, { t: 'armor', sq: sqOf(4, 2) })
    expect(s.turn).toBe(1)
    s = dama.apply(s, { path: [sqOf(0, 6), sqOf(1, 5)], captures: [] })
    // tocca al bianco: niente presa obbligatoria sulla pedina corazzata
    expect(dama.legalMoves(s).every((m) => !('captures' in m) || m.captures.length === 0)).toBe(true)
  })

  it('doppio passo: dopo la mossa si gioca ancora', () => {
    let s = state(board([[5, 1, 1], [5, 3, 1], [0, 0, -1]]), [4, 0])
    s = dama.apply(s, { t: 'double' })
    s = dama.apply(s, { path: [sqOf(5, 1), sqOf(4, 0)], captures: [] })
    expect(s.turn).toBe(0)
    s = dama.apply(s, { path: [sqOf(5, 3), sqOf(4, 4)], captures: [] })
    expect(s.turn).toBe(1)
    expect(s.double).toBeNull()
  })

  it('scambio: due pezzi diversi si scambiano e il turno passa', () => {
    let s = state(board([[5, 1, 1], [3, 3, 2], [0, 0, -1]]), [3, 0])
    s = dama.apply(s, { t: 'swap', a: sqOf(5, 1), b: sqOf(3, 3) })
    expect(s.board[sqOf(5, 1)]).toBe(2)
    expect(s.board[sqOf(3, 3)]).toBe(1)
    expect(s.turn).toBe(1)
  })

  it('una presa dà energia', () => {
    let s = state(board([[5, 1, 1], [4, 2, -1], [0, 0, -1]]), [0, 0])
    s = dama.apply(s, { path: [sqOf(5, 1), sqOf(3, 3)], captures: [sqOf(4, 2)] })
    expect(s.energy).toEqual([1, 1])
  })

  it('due bot con i poteri finiscono la partita', () => {
    const rand = createRng(7)
    let s = dama.create(3, 2, { poteri: true })
    let n = 0
    while (!dama.isOver(s) && n++ < 600) s = dama.apply(s, damaBot(s, n % 2 ? 'medio' : 'facile', rand))
    expect(dama.isOver(s)).toBe(true)
  })
})

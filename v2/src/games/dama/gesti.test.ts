import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { damaBot } from './bot'
import { dama, puoPatta, type DamaState } from './engine'

const avanti = (s: DamaState, n: number) => {
  const rand = createRng(5)
  for (let i = 0; i < n; i++) s = dama.apply(s, damaBot(s, 'facile', rand))
  return s
}

describe('Dama: resa e patta', () => {
  it('chi si arrende perde, anche se ha più pezzi', () => {
    const s = dama.apply(avanti(dama.create(1, 2), 3), { t: 'resa' })
    expect(dama.isOver(s)).toBe(true)
    expect(dama.result(s).winners).toEqual([0]) // toccava al Nero
    expect(dama.legalMoves(s)).toEqual([])
    expect(() => dama.apply(s, { t: 'patta' })).toThrow()
  })

  it('la patta: risponde l’altro, e dopo un no tocca di nuovo a chi l’aveva proposta', () => {
    let s = avanti(dama.create(1, 2), 10)
    const chi = s.turn
    s = dama.apply(s, { t: 'patta' })
    expect(dama.current(s)).toBe(1 - chi)
    expect(dama.legalMoves(s)).toEqual([{ t: 'si' }, { t: 'no' }])
    expect(() => dama.apply(s, dama.legalMoves(avanti(dama.create(1, 2), 10))[0])).toThrow()
    const si = dama.apply(s, { t: 'si' })
    expect(dama.isOver(si)).toBe(true)
    expect(dama.result(si).winners).toEqual([])
    const no = dama.apply(s, { t: 'no' })
    expect(dama.current(no)).toBe(chi)
    expect(dama.isOver(no)).toBe(false)
    expect(puoPatta(no, chi)).toBe(false)
    expect(puoPatta({ ...no, moveCount: no.moveCount + 20 }, chi)).toBe(true)
  })

  it('all’inizio la patta non si propone', () => {
    expect(() => dama.apply(dama.create(1, 2), { t: 'patta' })).toThrow()
  })

  it('il bot accetta solo se è sotto, o se non si mangia da un pezzo', () => {
    const pari = { ...avanti(dama.create(1, 2), 10), board: dama.create(1, 2).board, turn: 0 as const, quietPlies: 0, offerta: true }
    expect(damaBot(pari, 'medio')).toEqual({ t: 'no' })
    expect(damaBot({ ...pari, quietPlies: 40 }, 'medio')).toEqual({ t: 'si' })
    // al Nero mancano tre pedine: è sotto, e risponde lui
    const board = pari.board.slice()
    board.forEach((v, i) => v < 0 && i < 6 && (board[i] = 0))
    expect(damaBot({ ...pari, board }, 'medio')).toEqual({ t: 'si' })
    expect(damaBot({ ...pari, board, turn: 1 }, 'medio')).toEqual({ t: 'no' })
  })
})

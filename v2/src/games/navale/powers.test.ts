import { describe, expect, it } from 'vitest'
import { navale, N, type NavaleState } from './engine'
import { navaleBot } from './bot'
import { createRng } from '../../core/rng'

// flotte fisse: navi sulle righe 0, 2, 4, 6, 8 partendo da sinistra
const FLEET_A = [[0, 1, 2, 3, 4], [20, 21, 22, 23], [40, 41, 42], [60, 61, 62], [80, 81]]
const start = () => {
  let s = navale.create(1, 2, { poteri: true, first: 0 })
  s = navale.apply(s, { t: 'place', ships: FLEET_A })
  s = navale.apply(s, { t: 'place', ships: FLEET_A })
  return s
}

describe('battaglia navale con i poteri', () => {
  it('energia: +1 a ogni turno, +1 per due colpi a segno di fila', () => {
    let s = start()
    expect(s.energy).toEqual([1, 0])
    s = navale.apply(s, { t: 'shot', cell: 0 }) // colpito
    expect(s.energy).toEqual([1, 1])
    s = navale.apply(s, { t: 'shot', cell: 99 }) // acqua
    s = navale.apply(s, { t: 'shot', cell: 1 }) // colpito di nuovo: combo
    expect(s.energy![0]).toBe(3)
  })

  it('siluro: attraversa l’acqua e si ferma sulla prima nave', () => {
    let s: NavaleState = { ...start(), energy: [6, 0] }
    s = navale.apply(s, { t: 'torpedo', row: 4 })
    expect(s.shots[0].map((x) => x.cell)).toEqual([40])
    expect(s.shots[0][0].hit).toBe(true)
    let t: NavaleState = { ...start(), energy: [6, 0] }
    t = navale.apply(t, { t: 'torpedo', row: 1 })
    expect(t.shots[0]).toHaveLength(N) // riga tutta d'acqua
  })

  it('un solo siluro a partita; nelle partite di prima resta senza limite', () => {
    const again = (opts: object) => {
      let s: NavaleState = navale.create(1, 2, { poteri: 1, ...opts })
      s = navale.apply(s, navale.legalMoves(s)[0])
      s = navale.apply(s, navale.legalMoves(s)[0])
      s = navale.apply({ ...s, energy: [6, 0] }, { t: 'torpedo', row: 1 })
      return navale.legalMoves({ ...s, turn: 0, energy: [6, 0] }).some((m) => m.t === 'torpedo')
    }
    expect(again({})).toBe(false)
    expect(again({ costi: 3 })).toBe(true)
  })

  it('siluro in verticale: parte dall’alto lungo la colonna e si ferma sulla prima nave', () => {
    const s0: NavaleState = { ...start(), energy: [6, 0] }
    expect(navale.legalMoves(s0)).toContainEqual({ t: 'torpedo', col: 0 })
    const s = navale.apply(s0, { t: 'torpedo', col: 0 })
    const cells = s.shots[0].map((x) => x.cell)
    // ogni colpo è nella colonna 0, dall'alto, e solo l'ultimo può essere a segno
    expect(cells.every((c, i) => c === i * N)).toBe(true)
    expect(s.shots[0].slice(0, -1).every((x) => !x.hit)).toBe(true)
    expect(s.energy![0]).toBe(0)
  })

  it('bomba a croce e scudo che assorbe un colpo', () => {
    let s: NavaleState = { ...start(), energy: [0, 3] }
    s = { ...s, turn: 1 }
    s = navale.apply(s, { t: 'shield', ship: 0 }) // il giocatore 1 protegge la portaerei
    expect(s.turn).toBe(1) // lo scudo non finisce il turno
    s = navale.apply(s, { t: 'shot', cell: 99 })
    s = { ...s, energy: [4, 0] }
    s = navale.apply(s, { t: 'bomb', cell: 11 }) // croce: 1, 10, 11, 12, 21
    expect(s.last?.blocked).toBe(true)
    const cells = s.shots[0].map((x) => x.cell).sort((a, b) => a - b)
    expect(cells).toEqual([10, 11, 12, 21]) // l'1 è finito sullo scudo
    expect(s.shield![1]).toBeNull()
  })

  it('radar: conta le caselle di nave nel 3×3 senza finire il turno', () => {
    let s: NavaleState = { ...start(), energy: [3, 0] }
    s = navale.apply(s, { t: 'radar', cell: 11 })
    expect(s.scans![0]).toEqual([{ cell: 11, count: 6, after: 0 }])
    expect(s.turn).toBe(0)
    expect(s.energy![0]).toBe(0)
  })

  it('due bot con i poteri finiscono la partita', () => {
    const rand = createRng(5)
    let s = navale.create(9, 2, { poteri: true })
    let n = 0
    while (!navale.isOver(s) && n++ < 400) s = navale.apply(s, navaleBot(s, n % 2 ? 'difficile' : 'medio', rand))
    expect(navale.isOver(s)).toBe(true)
    expect(s.used![0] + s.used![1]).toBeGreaterThan(0)
  })
})

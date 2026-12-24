import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { tressetteBot } from './bot'
import { roundPoints, thirdsOf, tressette, tressetteTrickWinner } from './engine'
import { fullDeck } from '../../core/cards'

describe('Tressette', () => {
  it('10 carte a testa; in 2 restano 20 carte nel mazzo', () => {
    const s2 = tressette.create(7, 2)
    expect(s2.hands.map((h) => h.length)).toEqual([10, 10])
    expect(s2.deck.length).toBe(20)
    const s4 = tressette.create(7, 4)
    expect(s4.hands.map((h) => h.length)).toEqual([10, 10, 10, 10])
    expect(s4.deck.length).toBe(0)
  })
  it('ordine: Tre > Due > Asso > Re; vince solo il seme di uscita', () => {
    expect(tressetteTrickWinner([{ player: 0, card: 'C1' }, { player: 1, card: 'C3' }])).toBe(1)
    expect(tressetteTrickWinner([{ player: 0, card: 'C2' }, { player: 1, card: 'C1' }])).toBe(0)
    expect(tressetteTrickWinner([{ player: 0, card: 'C4' }, { player: 1, card: 'S3' }])).toBe(0)
  })
  it('obbligo di rispondere al seme', () => {
    let s = tressette.create(3, 2)
    const lead = s.hands[s.turn][0]
    s = tressette.apply(s, lead)
    const moves = tressette.legalMoves(s)
    const same = s.hands[s.turn].filter((c) => c[0] === lead[0])
    expect(moves.sort()).toEqual((same.length ? same : s.hands[s.turn]).slice().sort())
  })
  it('il mazzo vale 10 punti e 2/3; con l’ultima la smazzata ne dà 10 o 11', () => {
    expect(thirdsOf(fullDeck())).toBe(32)
    const r = roundPoints([fullDeck().slice(0, 20), fullDeck().slice(20)], 0)
    expect(r.points[0] + r.points[1]).toBeGreaterThanOrEqual(10)
    expect(r.points[0] + r.points[1]).toBeLessThanOrEqual(11)
  })
  for (const n of [2, 4] as const) {
    for (const level of ['facile', 'medio', 'difficile'] as const) {
      it(`partite complete bot ${level} a ${n} giocatori arrivano a 21`, () => {
        const games = level === 'difficile' ? 1 : 20
        for (let g = 0; g < games; g++) {
          const rand = createRng(g + 100)
          let s = tressette.create(g, n, { target: 21 })
          let guard = 0
          while (!tressette.isOver(s) && guard++ < 5000) s = tressette.apply(s, tressetteBot(s, level, rand))
          expect(tressette.isOver(s)).toBe(true)
          expect(Math.max(...s.totals)).toBeGreaterThanOrEqual(21)
        }
      }, 60000)
    }
  }
})

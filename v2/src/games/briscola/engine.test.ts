import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { briscolaBot } from './bot'
import { briscola, cardPoints, trickWinner } from './engine'

describe('Briscola', () => {
  it('distribuisce 3 carte a testa e mette la briscola in fondo al mazzo', () => {
    const s = briscola.create(42, 2)
    expect(s.hands.map((h) => h.length)).toEqual([3, 3])
    expect(s.deck.length).toBe(34)
    expect(s.deck.at(-1)).toBe(s.briscolaCard)
    expect(s.trump).toBe(s.briscolaCard[0])
  })
  it('il seme di uscita batte gli altri semi non briscola', () => {
    expect(trickWinner([{ player: 0, card: 'C2' }, { player: 1, card: 'S1' }], 'D')).toBe(0)
  })
  it('la briscola batte tutto, la più forte vince', () => {
    expect(trickWinner([{ player: 0, card: 'C1' }, { player: 1, card: 'D2' }], 'D')).toBe(1)
    expect(trickWinner([{ player: 0, card: 'D3' }, { player: 1, card: 'D1' }], 'D')).toBe(1)
  })
  it('ordine di forza: Asso > Tre > Re > Cavallo > Fante > 7', () => {
    expect(trickWinner([{ player: 0, card: 'C3' }, { player: 1, card: 'C10' }], 'S')).toBe(0)
    expect(trickWinner([{ player: 0, card: 'C7' }, { player: 1, card: 'C8' }], 'S')).toBe(1)
  })
  it('il mazzo vale 120 punti', () => {
    const s = briscola.create(1, 2)
    expect(cardPoints([...s.deck, ...s.hands.flat()])).toBe(120)
  })
  for (const n of [2, 4] as const) {
    it(`50 partite bot vs bot a ${n} giocatori finiscono con 120 punti totali`, () => {
      for (let g = 0; g < 50; g++) {
        const rand = createRng(g)
        let s = briscola.create(g, n)
        let plies = 0
        while (!briscola.isOver(s)) {
          s = briscola.apply(s, briscolaBot(s, g % 2 ? 'medio' : 'facile', rand))
          plies++
        }
        expect(plies).toBe(40)
        const r = briscola.result(s)
        expect(r.teamScores[0] + r.teamScores[1]).toBe(120)
      }
    })
  }
  it('il bot difficile batte il bot facile nella maggior parte delle partite', () => {
    let wins = 0
    for (let g = 0; g < 30; g++) {
      const rand = createRng(1000 + g)
      let s = briscola.create(1000 + g, 2)
      while (!briscola.isOver(s)) s = briscola.apply(s, briscolaBot(s, s.turn === 0 ? 'difficile' : 'facile', rand))
      if (briscola.result(s).winners[0] === 0) wins++
    }
    expect(wins).toBeGreaterThan(18)
  })
})

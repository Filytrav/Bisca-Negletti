import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { briscolaBot } from './bot'
import { briscola, type BriscolaState } from './engine'
import { availableSigns, signsFor } from './signs'

const start = (): BriscolaState => ({
  ...briscola.create(5, 4, { segnali: 1, first: 0 }),
  trump: 'D',
  hands: [['D1', 'C3', 'S4'], ['S5', 'S6', 'S7'], ['D2', 'C4', 'C5'], ['D10', 'D9', 'B1']],
})

describe('segnali al compagno', () => {
  it('ci sono solo in 4, se accesi e senza poteri', () => {
    expect(briscola.create(1, 4, { segnali: 1 }).signs).toEqual([])
    expect(briscola.create(1, 2, { segnali: 1 }).signs).toBeUndefined()
    expect(briscola.create(1, 4, { segnali: 0 }).signs).toBeUndefined()
    expect(briscola.create(1, 4, { segnali: 1, poteri: 1 }).signs).toBeUndefined()
    // i replay di prima non li hanno
    expect(briscola.legalMoves(briscola.create(1, 4)).every((m) => typeof m === 'string')).toBe(true)
  })

  it('si dice solo la verità, uno per presa, e il turno non passa', () => {
    const s = start()
    expect(availableSigns(s).map((x) => x.sign)).toEqual(['ace', 'load'])
    expect(() => briscola.apply(s, { t: 'sign', sign: 'three' })).toThrow()
    const t = briscola.apply(s, { t: 'sign', sign: 'ace' })
    expect(t.turn).toBe(0)
    expect(t.hands).toEqual(s.hands)
    expect(availableSigns(t)).toEqual([])
    expect(signsFor(t, 2)).toHaveLength(1)
    expect(availableSigns({ ...s, turn: 1 }).map((x) => x.sign)).toEqual(['none'])
    expect(availableSigns({ ...s, turn: 2 })).toEqual([])
  })

  it('gli avversari lo vedono solo se lo beccano; giocata la carta, il segnale sparisce', () => {
    const t = briscola.apply(start(), { t: 'sign', sign: 'ace' })
    const hidden = { ...t, signs: t.signs!.map((x) => ({ ...x, caught: false })) }
    expect(signsFor(hidden, 1)).toEqual([])
    expect(signsFor({ ...t, signs: t.signs!.map((x) => ({ ...x, caught: true })) }, 1)).toHaveLength(1)
    expect(signsFor(briscola.apply(hidden, 'D1'), 2)).toEqual([])
  })

  it('il bot lascia un carico al compagno che ha segnalato l’Asso e gioca ultimo', () => {
    const s = { ...start(), hands: [['D1', 'C3', 'S4'], ['S5', 'S6', 'S7'], ['B3', 'C4', 'C5'], ['D10', 'D9', 'B1']], turn: 2, table: [{ player: 1, card: 'S2' }] } as BriscolaState
    expect(briscolaBot(s, 'medio', () => 0.9)).not.toBe('B3')
    expect(briscolaBot({ ...s, signs: [{ by: 0, sign: 'ace', card: 'D1', at: 0, caught: false }] }, 'medio', () => 0.9)).toBe('B3')
  })

  it('le partite tra bot finiscono e i segnali beccati sono circa uno su quattro', () => {
    let made = 0
    let caught = 0
    for (let seed = 1; seed <= 120; seed++) {
      let s = briscola.create(seed, 4, { segnali: 1 })
      const rand = createRng(seed)
      for (let i = 0; !briscola.isOver(s); i++) {
        expect(i).toBeLessThan(100)
        const m = briscolaBot(s, 'medio', rand)
        s = briscola.apply(s, m)
        if (typeof m !== 'string') {
          made++
          if (s.signs!.at(-1)!.caught) caught++
        }
      }
      const [a, b] = briscola.result(s).teamScores
      expect(a + b).toBe(120)
    }
    expect(made).toBeGreaterThan(100)
    expect(caught / made).toBeGreaterThan(0.15)
    expect(caught / made).toBeLessThan(0.35)
  })
})

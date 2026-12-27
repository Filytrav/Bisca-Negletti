import { describe, expect, it } from 'vitest'
import { briscola, cardPoints, type BriscolaState } from './engine'
import { briscolaBot } from './bot'
import { createRng } from '../../core/rng'

const start = (): BriscolaState => briscola.create(4, 2, { poteri: true, first: 0 })

describe('Briscola con i poteri', () => {
  it('energia: +1 a tutti a ogni presa', () => {
    let s = start()
    s = briscola.apply(s, s.hands[0][0])
    s = briscola.apply(s, s.hands[1][0])
    expect(s.energy!.every((e) => e >= 1)).toBe(true)
  })

  it('sbircia: aggiunge una carta dell’avversario, senza perdere il turno', () => {
    let s: BriscolaState = { ...start(), energy: [3, 0] }
    s = briscola.apply(s, { t: 'peek' })
    expect(s.energy![0]).toBe(0) // costa 3
    expect(s.turn).toBe(0)
    expect(s.peeks).toHaveLength(1)
    expect(s.hands[1]).toContain(s.peeks![0].card)
  })

  it('cambio: la briscola scoperta va in mano, il seme resta', () => {
    let s: BriscolaState = { ...start(), energy: [6, 0] } // costa 6, il massimo
    const trump = s.trump
    const bc = s.briscolaCard
    const mine = s.hands[0][0]
    s = briscola.apply(s, { t: 'swap', card: mine })
    expect(s.hands[0]).toContain(bc)
    expect(s.deck.at(-1)).toBe(mine)
    expect(s.trump).toBe(trump)
  })

  it('raddoppio: i punti della presa contano due volte per chi vince', () => {
    expect(() => briscola.apply({ ...start(), energy: [4, 0] }, { t: 'double' })).toThrow()
    let s: BriscolaState = { ...start(), energy: [5, 0] }
    s = briscola.apply(s, { t: 'double' })
    s = briscola.apply(s, s.hands[0][0])
    s = briscola.apply(s, s.hands[1][0])
    const t = s.lastTrick!
    const team = t.winner
    expect(s.bonus![team]).toBe(team === 0 ? t.points : 0)
    void cardPoints
  })

  it('partite salvate coi costi vecchi continuano coi costi vecchi', () => {
    const old = { ...briscola.create(4, 2, { poteri: true, first: 0, costi: 1 }), energy: [2, 0] } as BriscolaState
    expect(briscola.apply(old, { t: 'peek' }).energy![0]).toBe(0)
  })

  it('due bot con i poteri finiscono la partita', () => {
    const rand = createRng(2)
    let s = briscola.create(8, 2, { poteri: true })
    let k = 0
    while (!briscola.isOver(s) && k++ < 200) s = briscola.apply(s, briscolaBot(s, 'medio', rand))
    expect(briscola.isOver(s)).toBe(true)
  })
})

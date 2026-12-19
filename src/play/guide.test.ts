import { describe, expect, it } from 'vitest'
import { briscolaTip, guidedMatch } from './guide'

const base = { trump: 'D' as const, table: [], tricksPlayed: 0, deck: ['C1', 'B2'] as never[], lastTrick: null }

describe('partita guidata', () => {
  it('è una Briscola contro il bot facile con la guida accesa', () => {
    const cfg = guidedMatch()
    expect(cfg.game).toBe('briscola')
    expect(cfg.opts?.guida).toBe(true)
    expect(cfg.seats[1]).toMatchObject({ kind: 'bot', level: 'facile' })
  })
  it('dice cosa toccare in ogni momento', () => {
    expect(briscolaTip(base, 0, true, 'Bot')).toContain('Denari')
    expect(briscolaTip({ ...base, tricksPlayed: 1, table: [{ player: 1, card: 'C1' }] }, 0, true, 'Bot')).toContain('Asso di Coppe')
    expect(briscolaTip({ ...base, tricksPlayed: 2 }, 0, true, 'Bot')).toContain('Tocca a te aprire')
    expect(briscolaTip({ ...base, tricksPlayed: 12, deck: [] }, 0, true, 'Bot')).toContain('mazzo è finito')
    expect(briscolaTip({ ...base, tricksPlayed: 1, lastTrick: { winner: 0, points: 11 } }, 0, false, 'Bot')).toContain('+11')
    expect(briscolaTip({ ...base, tricksPlayed: 5 }, 0, false, 'Bot')).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { GAME_IDS } from './engine'
import { baseOpts, describeOpts, OPTION_FIELDS } from './gameOptions'
import { whyNotInList } from './playlist'

describe('regole dei giochi nelle serate', () => {
  it.each(GAME_IDS)('%s: regole di partenza tra le scelte e riassunto senza errori', (g) => {
    const opts = baseOpts(g)
    for (const f of OPTION_FIELDS[g]) {
      expect(f.choices.map(([v]) => v)).toContain(opts[f.key] ?? 0)
      for (const [v] of f.choices) expect(typeof describeOpts(g, { ...opts, [f.key]: v })).toBe('string')
    }
    expect(describeOpts(g)).toBe('')
  })
  it('Intesa solo in 4 o più, Tombola solo durante l’evento', () => {
    expect(whyNotInList('intesa', 3, true)).toBeTruthy()
    expect(whyNotInList('intesa', 4, true)).toBeNull()
    expect(whyNotInList('tombola', 2, false)).toBeTruthy()
    expect(whyNotInList('blackjack', 2, false)).toBeNull()
    expect(describeOpts('blackjack', { mani: 5 })).toBe('5 mani')
  })
})

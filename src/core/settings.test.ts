import { describe, expect, it } from 'vitest'
import { mergeSettings, useSettings } from './settings'

describe('scelte su più dispositivi', () => {
  it('il retro scelto sul telefono resta anche se poi sul PC si cambia altro', () => {
    // il PC, rimasto indietro, spegne i suoni prima di aver letto l'account
    useSettings.setState({ cardBack: 'negletti', updatedAt: 100, at: {} })
    useSettings.getState().set({ soundOn: false })
    const patch = mergeSettings(useSettings.getState(), { cardBack: 'natale', soundOn: true, updatedAt: 200, at: { cardBack: 200, soundOn: 50 } })
    expect(patch).toMatchObject({ cardBack: 'natale' })
    expect(patch).not.toHaveProperty('soundOn')
  })
  it('con i dati di prima vale la data unica', () => {
    expect(mergeSettings({ updatedAt: 100 }, { cardBack: 'oro', updatedAt: 200 })).toMatchObject({ cardBack: 'oro', updatedAt: 200 })
    expect(mergeSettings({ updatedAt: 300 }, { cardBack: 'oro', updatedAt: 200 })).toBeNull()
    expect(mergeSettings({ updatedAt: 300 }, { cardBack: 'oro', updatedAt: 200 }, true)).toMatchObject({ cardBack: 'oro' })
  })
})

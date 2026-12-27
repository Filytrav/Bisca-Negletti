// @vitest-environment jsdom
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

describe('dalla 9 alla 10', () => {
  const passa = (s: Record<string, unknown>) => useSettings.persist.getOptions().migrate!(s, 9) as ReturnType<typeof useSettings.getState>
  it('"Effetti leggeri" acceso diventa Leggera, chi aveva scelto la grafica la tiene', () => {
    expect(passa({ qualita: 'auto', lite: true })).toMatchObject({ qualita: 'bassa', lite: true })
    expect(passa({ qualita: 'alta', lite: false })).toMatchObject({ qualita: 'alta', lite: false })
  })
  it('il brusio si sente come prima, e resta zitto se lo erano gli effetti', () => {
    expect(passa({ sfxVolume: 0.8, soundOn: true })).toMatchObject({ brusioVolume: 0.5, brusioOn: true })
    expect(passa({ sfxVolume: 0.8, soundOn: false })).toMatchObject({ brusioOn: false })
  })
})

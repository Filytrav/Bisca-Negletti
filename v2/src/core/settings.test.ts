// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mergeSettings, useSettings } from './settings'

describe('scelte su più dispositivi', () => {
  it('il retro scelto sul telefono resta anche se poi sul PC si cambia altro', () => {
    // il PC, rimasto indietro, spegne i suoni prima di aver letto l'account
    useSettings.setState({ cardBack: 'logo', updatedAt: 100, at: {} })
    useSettings.getState().set({ soundOn: false })
    const patch = mergeSettings(useSettings.getState(), { cardBack: 'stecche', soundOn: true, updatedAt: 200, at: { cardBack: 200, soundOn: 50 } })
    expect(patch).toMatchObject({ cardBack: 'stecche' })
    expect(patch).not.toHaveProperty('soundOn')
  })
  it('con i dati di prima vale la data unica', () => {
    expect(mergeSettings({ updatedAt: 100 }, { cardBack: 'slot', updatedAt: 200 })).toMatchObject({ cardBack: 'slot', updatedAt: 200 })
    expect(mergeSettings({ updatedAt: 300 }, { cardBack: 'oro', updatedAt: 200 })).toBeNull()
    expect(mergeSettings({ updatedAt: 300 }, { cardBack: 'oro', updatedAt: 200 }, true)).toMatchObject({ cardBack: 'slot' })
  })
})

describe('dalla 9 alla 10', () => {
  const passa = (s: Record<string, unknown>) => useSettings.persist.getOptions().migrate!(s, 9) as ReturnType<typeof useSettings.getState>
  it('"Effetti leggeri" acceso diventa Leggera, chi aveva scelto la grafica la tiene', () => {
    expect(passa({ qualita: 'auto', lite: true })).toMatchObject({ qualita: 'bassa', lite: true })
    expect(passa({ qualita: 'alta', lite: false })).toMatchObject({ qualita: 'alta', lite: false })
  })
  it('il brusio parte molto basso per tutti, resta zitto se lo erano gli effetti, e chi lo aveva più basso lo tiene', () => {
    expect(passa({ sfxVolume: 0.8, soundOn: true })).toMatchObject({ brusioVolume: 0.2, brusioOn: true })
    expect(passa({ sfxVolume: 0.8, soundOn: false })).toMatchObject({ brusioOn: false })
    expect(passa({ brusioVolume: 0.1 })).toMatchObject({ brusioVolume: 0.1 })
  })
})

describe('dorsi e tavoli tolti', () => {
  it('chi li aveva si ritrova quello che si vince nello stesso modo, anche se arrivano dalla 1', () => {
    const passa = (s: Record<string, unknown>) => useSettings.persist.getOptions().migrate!(s, 9) as ReturnType<typeof useSettings.getState>
    expect(passa({ cardBack: 'arcade', table: 'pixel' })).toMatchObject({ cardBack: 'biliardo', table: 'banco' })
    expect(passa({ cardBack: 'negletti', table: 'velluto' })).toMatchObject({ cardBack: 'logo', table: 'velluto' })
    expect(passa({})).toMatchObject({ cardBack: 'logo', table: null })
    expect(mergeSettings({ updatedAt: 100 }, { cardBack: 're-natale', table: 'spazio', updatedAt: 200 })).toMatchObject({ cardBack: 'gatto', table: 'saloon' })
    expect(mergeSettings({ updatedAt: 100 }, { cardBack: 'neon', table: null, updatedAt: 200 })).toMatchObject({ cardBack: 'logo', table: null })
  })
})

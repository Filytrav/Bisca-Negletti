// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { cella, COLONNE, righe } from './fogli'
import { daFoglio, MAZZI, mazzoDi } from './mazzi'
import { mergeSettings, SYNCED, useSettings } from './settings'

const fogli = Object.keys(import.meta.glob('/public/v2/carte/*.webp'))

describe('mazzi', () => {
  it('si parte dal Saloon, e un mazzo sconosciuto torna quello', () => {
    expect(useSettings.getState().mazzo).toBe('saloon')
    for (const id of ['boh', undefined, 'velluto', 'negletti']) expect(mazzoDi(id, undefined, true).id).toBe('saloon')
    expect(daFoglio(mazzoDi('bar', {}, true))).toBe(true)
    expect(daFoglio(mazzoDi('classico', {}, true))).toBe(false)
  })
  it('gli altri li ha solo chi li riceve, e chi li dà', () => {
    expect(mazzoDi('bar', undefined, false).id).toBe('saloon')
    expect(mazzoDi('bar', { voi: 1 }, false).id).toBe('saloon')
    expect(mazzoDi('bar', { bar: 1 }, false).id).toBe('bar')
    expect(mazzoDi('voi', undefined, true).id).toBe('voi')
  })
  it('ogni mazzo ha i suoi due fogli, e nessuno due volte lo stesso nome', () => {
    for (const m of MAZZI) for (const f of Object.values(m.fogli)) expect(fogli).toContain(`/public/${f}`)
    expect(new Set(MAZZI.map((m) => m.id)).size).toBe(MAZZI.length)
  })
  it('tutte le carte stanno dentro al loro foglio', () => {
    for (const f of ['C1', 'B10', 'A-h', 'K-s', 'jolly']) {
      const { fr, i } = cella(f)
      expect(i).toBeGreaterThanOrEqual(0)
      expect(i).toBeLessThan(COLONNE * righe(fr))
    }
  })
  it('la scelta segue l’account', () => {
    expect(SYNCED).toContain('mazzo')
    expect(mergeSettings({ updatedAt: 1 }, { mazzo: 'bar', updatedAt: 2 })).toMatchObject({ mazzo: 'bar' })
  })
})

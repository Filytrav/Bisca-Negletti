// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { cella, COLONNE, righe } from './fogli'
import { daFoglio, MAZZI, mazzoDi } from './mazzi'
import { mergeSettings, SYNCED, useSettings } from './settings'

const fogli = Object.keys(import.meta.glob('/public/v2/carte/*.webp'))

describe('mazzi', () => {
  it('si parte dal Negletti, e un mazzo sconosciuto torna quello', () => {
    expect(useSettings.getState().mazzo).toBe('negletti')
    expect(mazzoDi('boh')).toBe(MAZZI[0])
    expect(mazzoDi(undefined)).toBe(MAZZI[0])
    expect(daFoglio(mazzoDi('velluto'))).toBe(true)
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
    expect(mergeSettings({ updatedAt: 1 }, { mazzo: 'velluto', updatedAt: 2 })).toMatchObject({ mazzo: 'velluto' })
  })
})

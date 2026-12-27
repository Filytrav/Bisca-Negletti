import { describe, expect, it } from 'vitest'
import suoni from '../assets/audio/suoni.json'
import { findZero } from './fx'
import { loudness } from './audio'
import { roomScene } from './music'

describe('suoni', () => {
  it('nel nastro nessun suono si accavalla col successivo', () => {
    for (const file of [0, 1]) {
      const all = Object.values(suoni as unknown as Record<string, [number, [number, number][]]>)
        .filter(([f]) => f === file)
        .flatMap(([, takes]) => takes)
        .sort((a, b) => a[0] - b[0])
      expect(all.length).toBeGreaterThan(5)
      all.slice(1).forEach(([at], i) => expect(at).toBeGreaterThan(all[i][0] + all[i][1] + 0.02))
    }
  })
  it('trova il colpetto in testa anche se il telefono aggiunge un ritardo', () => {
    const d = new Float32Array(44100)
    d[100] = 0.05 // rumorino di compressione
    d.fill(0.8, 5515, 5559)
    expect(findZero(d, 44100)).toBeCloseTo(5515 / 44100, 5)
  })
  it('a zero il volume è muto', () => {
    expect(loudness(0, 1)).toBe(0)
    expect(loudness(1, 1)).toBe(1)
  })
  it('la Coppa di Natale ha la sua musica, gli altri tornei quella del torneo', () => {
    expect(roomScene({ status: 'lobby', tour: { natale: true } })).toBe('natale')
    expect(roomScene({ status: 'playing', tour: {} })).toBe('torneo')
    expect(roomScene({ status: 'playing', playlist: {} })).toBe('torneo')
    expect(roomScene({ status: 'playing' })).toBeUndefined()
  })
})

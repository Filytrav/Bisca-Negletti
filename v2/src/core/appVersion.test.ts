import { describe, expect, it } from 'vitest'
import { APP_VERSION, roomVersions } from './appVersion'

const seats = [
  { kind: 'human', name: 'Filo', uid: 'a' },
  { kind: 'human', name: 'Gigi', uid: 'b' },
  { kind: 'bot', name: 'Prof' },
  null,
]

describe('versione del gioco', () => {
  it('è il numero della cache del service worker', () => {
    expect(APP_VERSION).toBeGreaterThanOrEqual(70)
  })
  it('stessa versione: si gioca', () => {
    expect(roomVersions(seats, { a: 70, b: 70 }, 'a', 70)).toEqual({ newest: 70, meOld: false, old: [] })
  })
  it('un amico con la pagina vecchia (anche di prima della v70) va aggiornato', () => {
    expect(roomVersions(seats, { a: 70, b: 69 }, 'a', 70).old).toEqual(['Gigi'])
    expect(roomVersions(seats, { a: 70, b: true }, 'a', 70).old).toEqual(['Gigi'])
  })
  it('la mia pagina è la vecchia: la ricarico', () => {
    expect(roomVersions(seats, { a: 70, b: 71 }, 'a', 70)).toEqual({ newest: 71, meOld: true, old: [] })
  })
  it('chi non è collegato non blocca', () => {
    expect(roomVersions(seats, { a: 70 }, 'a', 70).old).toEqual([])
  })
})

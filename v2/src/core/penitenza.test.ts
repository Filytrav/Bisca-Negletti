// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { conPena, penaDi, penitenze } from './penitenza'

describe('penitenza', () => {
  it('copre l’accessorio senza toglierlo', () => {
    expect(conPena('a3', 'asino')).toBe('a3~~~asino')
    expect(conPena('a3~dama~corona', 'asino')).toBe('a3~dama~corona~asino')
    expect(penaDi('a3~dama~corona~asino')).toBe('asino')
    for (const a of ['a3', 'a3~dama', 'a3~~corona', 'a3~dama~corona']) expect(conPena(conPena(a, 'asino'), null)).toBe(a)
  })
  it('in due perde l’altro, col pareggio nessuno', () => {
    expect(penitenze('briscola', { teamScores: [70, 50], winners: [0] }, [true, true])).toEqual({ dentro: [1], fuori: [0] })
    expect(penitenze('briscola', { teamScores: [60, 60], winners: [] }, [true, true])).toEqual({ dentro: [], fuori: [] })
  })
  it('coi soli bot niente', () => {
    expect(penitenze('briscola', { teamScores: [50, 70], winners: [1] }, [true, false])).toEqual({ dentro: [], fuori: [] })
  })
  it('a coppie la squadra, ognuno per sé solo l’ultimo', () => {
    expect(penitenze('scopa', { teamScores: [11, 6], winners: [0] }, [true, true, true, true])).toEqual({ dentro: [1, 3], fuori: [0, 2] })
    expect(penitenze('rubamazzo', { teamScores: [20, 12, 8], winners: [0] }, [true, true, true])).toEqual({ dentro: [2], fuori: [0] })
    // l'ultimo è un bot: nessuna persona si mette il cappello
    expect(penitenze('rubamazzo', { teamScores: [20, 12, 8], winners: [0] }, [true, true, false])).toEqual({ dentro: [], fuori: [0] })
  })
})

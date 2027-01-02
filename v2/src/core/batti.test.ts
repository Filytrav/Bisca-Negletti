// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { chiaveSfida, confronta, daCodice, inCodice, preparaSfida, punti, segnaTentativo, siSfida, tentativo } from './batti'
import { ENGINES } from '../play/useMatch'

const seats = [{ name: 'Io', kind: 'human' as const, avatar: 'a3' }, { name: 'Zio Lag', kind: 'bot' as const, level: 'medio' as const, avatar: 'bot-medio' }]
const esito = { scores: [78, 42], winners: [0], team: 0 }

describe('batti la mia mano', () => {
  beforeEach(() => localStorage.clear())
  it('il link si porta dietro la stessa partita, e niente che non serva', () => {
    const s = preparaSfida('Calò', 'briscola', 123456, { bestOf: 3, first: 1, batti: 'x' }, seats, esito)
    const d = daCodice(inCodice(s))!
    expect(d).toMatchObject({ nome: 'Calò', game: 'briscola', seed: 123456, opts: { first: 1 }, io: 0, esito })
    expect(d.opts).not.toHaveProperty('bestOf')
    expect(d.opts).not.toHaveProperty('batti')
    expect(d.bots[0]).toMatchObject({ name: 'Zio Lag', level: 'medio', avatar: 'bot-medio' })
    expect(ENGINES.briscola.create(d.seed, 2, { ...d.opts, batti: 'k' })).toEqual(ENGINES.briscola.create(123456, 2, { first: 1 }))
    expect(inCodice(s).length).toBeLessThan(250)
  })
  it('un link rotto o scritto a mano non apre niente', () => {
    for (const c of ['', 'boh', btoa('{}'), btoa('[1,"x","tombola",1,{},0,[],[1],[0],0]'), btoa('[1,"x","briscola",1,{},3,[],[1],[0],0]')]) expect(daCodice(c)).toBeNull()
  })
  it('un link scritto a mano non fa vincere la sfida del giorno, e al tavolo ci sta chi ci può stare', () => {
    const link = (game: string, opts: object, bots: number) => btoa(JSON.stringify([1, 'x', game, 1, opts, 0, Array(bots).fill(['Zio Lag', 'bot-facile', 'facile', '']), [1, 0], [0], 0]))
    expect(daCodice(link('briscola', { daily: '2027-01-02', tour: 1, guida: true, first: 1 }, 1))?.opts).toEqual({ first: 1 })
    expect(daCodice(link('briscola', {}, 2))).toBeNull()
  })
  it('prima conta vincere, poi lo stacco', () => {
    const e = (a: number, b: number) => ({ scores: [a, b], winners: a > b ? [0] : a < b ? [1] : [], team: 0 })
    expect(confronta(e(61, 59), e(50, 70))).toBeGreaterThan(0)
    expect(confronta(e(80, 40), e(78, 42))).toBeGreaterThan(0)
    expect(confronta(e(60, 60), e(61, 59))).toBeLessThan(0)
    expect(confronta(e(78, 42), e(78, 42))).toBe(0)
    expect(punti(esito)).toBe('78\u00a0a\u00a042')
  })
  it('una prova sola: il primo esito resta', () => {
    const k = chiaveSfida('abc')
    segnaTentativo(k, { iniziata: true })
    expect(tentativo(k)?.esito).toBeUndefined()
    segnaTentativo(k, { esito })
    segnaTentativo(k, { esito: { scores: [120, 0], winners: [0], team: 0 } })
    expect(tentativo(k)?.esito).toEqual(esito)
  })
  it('solo coi bot, e non nella sfida del giorno', () => {
    expect(siSfida('briscola', {}, seats)).toBe(true)
    expect(siSfida('briscola', { daily: '2027-01-02' }, seats)).toBe(false)
    expect(siSfida('tombola', {}, seats)).toBe(false)
    expect(siSfida('briscola', {}, [seats[0], seats[0]])).toBe(false)
  })
})

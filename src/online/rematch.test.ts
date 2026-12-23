import { describe, expect, it, vi } from 'vitest'
vi.mock('./firebase', () => ({ ensureUser: vi.fn(), getRtdb: vi.fn(), firebaseEnabled: false }))
import { rematchState, swapGames, keepPowers } from './rematch'
import { seatsToGiveBack } from './rooms'

const human = (uid: string) => ({ kind: 'human' as const, name: uid.toUpperCase(), uid })
const held = (uid: string, idle = false) => ({ kind: 'bot' as const, name: `${uid} (bot)`, was: uid, wasName: uid.toUpperCase(), ...(idle ? { idle: true } : {}) })
const zio = { kind: 'bot' as const, name: 'Zio Lag' }
const T = 1_000_000

describe('rivincita', () => {
  it('tutti nella stanza: si parte solo quando hanno detto sì tutti', () => {
    const room = { host: 'a', seats: [human('a'), human('b'), zio], presence: { a: 1, b: 1 }, rematchVotes: { a: true } }
    const s = rematchState(room, {}, T, T + 5000)
    expect(s).toMatchObject({ asked: true, allReady: false, canForce: false, left: 25, starter: 'a' })
    expect(s.missing.map((x) => x.uid)).toEqual(['b'])
    expect(rematchState({ ...room, rematchVotes: { a: true, b: true } }, {}, T, T).allReady).toBe(true)
  })
  it('dopo 30 secondi si può partire con un bot', () => {
    const room = { host: 'a', seats: [human('a'), human('b')], presence: { a: 1, b: 1 }, rematchVotes: { a: true } }
    expect(rematchState(room, {}, T, T + 29_000).canForce).toBe(false)
    expect(rematchState(room, {}, T, T + 30_000).canForce).toBe(true)
  })
  it('chi è uscito ma ha il gioco aperto si aspetta, chi l’ha chiuso no', () => {
    const room = { host: 'a', seats: [human('a'), human('b')], presence: { a: 1 }, rematchVotes: { a: true } }
    expect(rematchState(room, { b: {} }, T, T)).toMatchObject({ allReady: false, canForce: false })
    expect(rematchState(room, {}, T, T)).toMatchObject({ allReady: false, canForce: true })
    // non so ancora se ha il gioco aperto: aspetto
    expect(rematchState(room, null, T, T).canForce).toBe(false)
  })
  it('un sì di chi poi è uscito non vale', () => {
    const room = { host: 'a', seats: [human('a'), human('b')], presence: { a: 1 }, rematchVotes: { a: true, b: true } }
    expect(rematchState(room, { b: {} }, T, T).allReady).toBe(false)
  })
  it('un bot tiene già il posto: si aspetta chi può ancora tornare, se no si parte', () => {
    const room = { host: 'a', seats: [human('a'), held('b')], presence: { a: 1 }, rematchVotes: { a: true } }
    expect(rematchState(room, { b: {} }, T, T).missing.map((x) => x.name)).toEqual(['B'])
    expect(rematchState(room, {}, T, T).allReady).toBe(true)
  })
  it('se l’host non risponde parte chi ha detto sì; "Avanti" tra le smazzate non è un sì', () => {
    const seats = [human('a'), human('b'), human('c')]
    expect(rematchState({ host: 'a', seats, presence: { a: 1, b: 1, c: 1 }, rematchVotes: { a: 'avanti:1:2', c: true } }, {}, T, T).starter).toBe('c')
    expect(rematchState({ host: 'a', seats, presence: { a: 1 }, rematchVotes: {} }, {}, null, T)).toMatchObject({ asked: false, allReady: false, canForce: false, starter: null })
  })
  it('chi non ha risposto resta in panchina finché non chiede il posto', () => {
    const seats = [human('a'), held('b', true)]
    expect(seatsToGiveBack({ seats, presence: { a: 1, b: 1 } })).toEqual([])
    expect(seatsToGiveBack({ seats, presence: { a: 1, b: 1 }, rematchVotes: { b: 'torno' } })).toEqual([1])
  })
  it('giochi tra cui cambiare', () => {
    expect(swapGames(5, false)).toEqual(expect.arrayContaining(['chiamata', 'dadi', 'bugie']))
    expect(swapGames(5, false)).not.toContain('tombola')
    expect(swapGames(4, true)).not.toContain('intesa')
    expect(keepPowers({ poteri: true }, 'dama', 2)).toBe(true)
    expect(keepPowers({ poteri: true }, 'tressette', 2)).toBe(false)
    expect(keepPowers({}, 'dama', 2)).toBe(false)
  })
})

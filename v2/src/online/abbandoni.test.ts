import { describe, expect, it, vi } from 'vitest'
vi.mock('./firebase', () => ({ ensureUser: vi.fn(), getRtdb: vi.fn(), getFs: vi.fn(), firebaseEnabled: false }))
import { chiManca, esito } from './abbandoni'
import { inStanza, type Room, type RoomSeat } from './rooms'

const uno = (uid: string): RoomSeat => ({ kind: 'human', name: uid.toUpperCase(), uid })
const tiene = (uid: string, idle = false): RoomSeat => ({ kind: 'bot', name: `${uid} (bot)`, was: uid, ...(idle ? { idle: true } : {}) })
const bot: RoomSeat = { kind: 'bot', name: 'Zio Lag', level: 'facile' }

describe('chi lascia la partita', () => {
  it('ha perso contro chi è rimasto nell’altra squadra', () => {
    const r = { game: 'briscola' as const, seats: [uno('a'), tiene('b'), uno('c'), uno('d')], presence: { a: 1, c: 1, d: 1 } }
    expect(chiManca(r, [0, 1, 2, 3], 'a')).toEqual([{ uid: 'b', contro: [{ uid: 'a', name: 'A' }, { uid: 'c', name: 'C' }] }])
  })
  it('vale anche se il bot non l’aveva ancora sostituito, non per i bot veri né per chi non ha risposto alla rivincita', () => {
    const r = { game: 'dama' as const, seats: [uno('a'), uno('b')], presence: { a: 1 } }
    expect(chiManca(r, [0, 1], 'a')).toEqual([{ uid: 'b', contro: [{ uid: 'a', name: 'A' }] }])
    expect(chiManca({ ...r, seats: [uno('a'), bot] }, [0, 1], 'a')).toEqual([])
    expect(chiManca({ ...r, seats: [uno('a'), tiene('b', true)] }, [0, 1], 'a')).toEqual([])
    // se ne sono andati tutti gli avversari: nessuno contro cui aver perso
    expect(chiManca({ game: 'briscola', seats: [uno('a'), tiene('b'), tiene('c'), bot], presence: { a: 1 } }, [0, 1, 2, 3], 'a').map((x) => x.uid)).toEqual(['b'])
  })
  it('il biglietto si conta una volta, solo se ero seduto lì e non sono tornato in tempo', () => {
    const b = { code: 'X', seed: 1, quando: 1000 }
    const c = { contata: false, seduto: true, davantiDa: null }
    expect(esito(b, 2000, c)).toBe('conta')
    expect(esito(b, 2000, { ...c, contata: true })).toBe('butta')
    expect(esito(b, 2000, { ...c, seduto: false })).toBe('aspetta')
    expect(esito(b, 2000, { ...c, davantiDa: 500 })).toBe('aspetta')
    expect(esito(b, 2000, { ...c, davantiDa: 1500 })).toBe('conta') // tornato a partita finita
    expect(esito(b, 1000 + 15 * 86_400_000, c)).toBe('butta')
  })
})

describe('torniamo in stanza', () => {
  it('resta seduto chi c’è, il gioco di prima è pronto e i posti liberi tornano sei', () => {
    const room = { code: 'X', game: 'briscola', n: 4, opts: { bestOf: 3 }, host: 'c', status: 'playing', seed: 1, seats: [tiene('b'), uno('a'), bot, uno('c')], moves: [], presence: { a: 1, c: 1 }, tally: { 1: 2, 3: 1 } } as unknown as Room
    const s = inStanza(room, room.presence, 99)
    expect(s).toMatchObject({ status: 'lobby', n: 6, seed: 99, daScegliere: true, ultimo: { game: 'briscola', n: 4, opts: { bestOf: 3 } }, moves: null, tally: { 0: 2, 1: 1 } })
    expect(Object.values(s.seats).map((x) => (x as RoomSeat).uid)).toEqual(['a', 'c'])
  })
})

import { describe, expect, it, vi } from 'vitest'
vi.mock('./firebase', () => ({ ensureUser: vi.fn(), getRtdb: vi.fn(), firebaseEnabled: false }))
import { destino } from './pulizia'

const T = 1_800_000_000_000, H = 3600_000
const stanza = (x: object = {}) => ({ host: 'a', status: 'finished' as const, createdAt: T, startedAt: T + H, moves: { 0: { t: T + 2 * H } }, seats: { 0: { uid: 'a' }, 1: { uid: 'b' } }, ...x })

describe('stanze finite', () => {
  it('spariscono un giorno dopo l’ultima mossa, non prima', () => {
    expect(destino(stanza(), 'a', T + 25 * H)).toBe('resta')
    expect(destino(stanza(), 'a', T + 27 * H)).toBe('butta')
    // anche se chi ospitava non torna più, ci pensa chi era seduto
    expect(destino(stanza(), 'b', T + 27 * H)).toBe('butta')
  })
  it('quelle degli altri e quelle con qualcuno dentro non si toccano', () => {
    expect(destino(stanza(), 'c', T + 99 * H)).toBe('lascia')
    expect(destino(stanza({ presence: { b: 1 } }), 'a', T + 99 * H)).toBe('resta')
  })
  it('un torneo o una serata a metà si tengono una settimana', () => {
    const playlist = { seq: [{}, {}, {}], idx: 1, phase: 'board', results: { 0: {} } } as never
    expect(destino(stanza({ status: 'playing', playlist }), 'a', T + 48 * H)).toBe('resta')
    expect(destino(stanza({ status: 'playing', playlist }), 'a', T + 200 * H)).toBe('butta')
  })
})

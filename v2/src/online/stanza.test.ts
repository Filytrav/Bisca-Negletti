import { describe, expect, it, vi } from 'vitest'
vi.mock('./firebase', () => ({ ensureUser: vi.fn(), getRtdb: vi.fn(), firebaseEnabled: false }))
import { BRAND } from '../core/brand'
import { chiVede, linkStanza, postiPer, type RoomSeat } from './rooms'

const uno = (uid: string): RoomSeat => ({ kind: 'human', name: uid, uid })
const bot: RoomSeat = { kind: 'bot', name: 'Zio Lag', level: 'facile' }
describe('stanza', () => {
  it('il link da Windows e da Discord porta al sito, dal browser resta quello della pagina', () => {
    expect(linkStanza('ABCD', { protocol: 'bisca:', origin: 'bisca://gioco', pathname: '/' }, false)).toBe(`${BRAND.sito}#/stanza/ABCD`)
    expect(linkStanza('ABCD', { protocol: 'https:', origin: 'https://x.discordsays.com', pathname: '/' }, true)).toBe(`${BRAND.sito}#/stanza/ABCD`)
    expect(linkStanza('ABCD', { protocol: 'https:', origin: 'https://a.it', pathname: '/bisca/' }, false)).toBe('https://a.it/bisca/#/stanza/ABCD')
  })
  it('cambiando gioco le persone restano sedute prima dei bot', () => {
    expect(postiPer([uno('a'), null, bot, uno('b'), null, null], 2).map((s) => s?.uid)).toEqual(['a', 'b'])
    expect(postiPer([uno('a'), null, bot, null], 4).map((s) => s?.kind ?? null)).toEqual(['human', 'bot', null, null])
  })
  it('una stanza nuova non la vede nessuno, e "tutti" si sceglie a parte', () => {
    expect(chiVede({ public: false })).toBe('nessuno')
    expect(chiVede({ public: true })).toBe('amici')
    expect(chiVede({ public: true, perTutti: true })).toBe('tutti')
  })
})

import { describe, expect, it, vi } from 'vitest'
vi.mock('./firebase', () => ({ ensureUser: vi.fn(), getRtdb: vi.fn(), firebaseEnabled: false }))
import { BRAND } from '../core/brand'
import { cambiaGioco, chiVede, giraPosti, linkStanza, postiPer, type RoomSeat } from './rooms'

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
  it('cambiando squadre chi ospita gira tra tutti i compagni, e nessuno perde il posto', () => {
    let posti = ['io', 'a', 'b', 'c']
    const compagni = Array.from({ length: 3 }, () => (posti = giraPosti(posti))[2])
    expect([...compagni].sort()).toEqual(['a', 'b', 'c'])
    expect(posti).toEqual(['io', 'a', 'b', 'c'])
    expect(giraPosti([uno('a'), null, null, uno('b')]).map((s) => s?.uid)).toEqual(['a', 'b', undefined, undefined])
  })
  it('una stanza nuova non la vede nessuno, e "tutti" si sceglie a parte', () => {
    expect(chiVede({ public: false })).toBe('nessuno')
    expect(chiVede({ public: true })).toBe('amici')
    expect(chiVede({ public: true, perTutti: true })).toBe('tutti')
  })
  it('cambiando gioco chi si è appena seduto tiene il posto', () => {
    const base = { game: 'briscola' as const, n: 6, rematchVotes: { a: 'voglio:scopa' }, seats: { 0: uno('a'), 3: uno('nuovo') } }
    const dopo = cambiaGioco(base, 'forza4', 2, {})
    expect(Object.values(dopo.seats!).map((s) => s?.uid)).toEqual(['a', 'nuovo'])
    expect(dopo.rematchVotes).toBeNull()
    // altri posti ma stesso gioco: le proposte restano
    expect(cambiaGioco(base, 'briscola', 4, {}).rematchVotes).toEqual({ a: 'voglio:scopa' })
    // nel frattempo si è seduto il terzo e il gioco è da due: non si caccia nessuno
    const tre = { ...base, seats: { ...base.seats, 4: uno('terzo') } }
    expect(cambiaGioco(tre, 'forza4', 2, {})).toBe(tre)
  })
})

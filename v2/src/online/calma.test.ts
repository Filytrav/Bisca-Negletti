import { describe, expect, it, vi } from 'vitest'
vi.mock('./firebase', () => ({ ensureUser: vi.fn(), getRtdb: vi.fn(), firebaseEnabled: false }))
import { ENGINES } from '../play/useMatch'
import { opzioniStanza } from '../play/opzioniStanza'
import { daButtare, FERMA_MS, giaViste, GIORNO_S, inCalma, quantoManca } from './calma'
import type { Room } from './rooms'
import { situazione } from './segueCalme'

const T = 1_800_000_000_000
const CALMA_S = 7 * GIORNO_S
const stanza = (x: Partial<Room> = {}): Room => ({ code: 'ABCDEF', game: 'forza4', n: 2, host: 'a', status: 'playing', seed: 7, coin: true, tempo: CALMA_S, startedAt: T, presence: {}, moves: [], seats: [{ kind: 'human', name: 'Ada', uid: 'a' }, { kind: 'human', name: 'Bea', uid: 'b' }], ...x })

/** gioca n mosse valide, una all'ora, ognuno col suo uid */
function gioca(r: Room, n: number): Room {
  const e = ENGINES[r.game]
  let s = e.create(r.seed, r.n, opzioniStanza(r))
  const moves: Room['moves'] = []
  while (moves.length < n && !e.isOver(s)) {
    const m = e.legalMoves(s)[0]
    moves.push({ m: JSON.stringify(m), by: r.seats[e.current(s)]!.uid!, t: T + (moves.length + 1) * 3600_000 })
    s = e.apply(s, m)
  }
  return { ...r, moves }
}

describe('partite con calma', () => {
  it('vale solo per le stanze singole col tempo a giorni', () => {
    expect(inCalma(stanza())).toBe(true)
    expect(inCalma(stanza({ tempo: 120 }))).toBe(false)
    expect(inCalma(stanza({ game: 'intesa' }))).toBe(false)
    expect(inCalma(stanza({ playlist: { name: 'x' } as Room['playlist'] }))).toBe(false)
  })
  it('dice a tutti e due la stessa cosa: tocca a uno solo', () => {
    for (const game of ['forza4', 'briscola', 'scopa', 'dama', 'tressette', 'dadi', 'bugie'] as const)
      for (const n of [0, 1, 2, 3]) {
        const r = gioca(stanza({ game }), n)
        const a = situazione(r, 'a', T + 5 * 3600_000)!, b = situazione(r, 'b', T + 5 * 3600_000)!
        expect([a.stato, b.stato].sort(), `${game} dopo ${n}`).toEqual(['altri', 'tua'])
        expect(a.tocca).toBe(a.stato === 'tua')
      }
  })
  it('il tempo parte dall’ultima mossa, e scaduto si può aprire', () => {
    const r = gioca(stanza(), 1), chi = r.moves[0].by
    expect(situazione(r, chi, T + 2 * 86_400_000)!.stato).toBe('altri')
    const s = situazione(r, chi, r.moves[0].t! + CALMA_S * 1000 + 1)!
    expect(s.stato).toBe('scaduta')
    expect(s.tocca).toBe(true)
  })
  it('finita: si vede una volta, poi solo se qualcuno vuole la rivincita', () => {
    const r = gioca(stanza(), 99)
    expect(situazione(r, 'a', T)!).toMatchObject({ stato: 'finita', tocca: true })
    expect(situazione(r, 'a', T, r.seed)!.tocca).toBe(false)
    const voti = { ...r, rematchVotes: { b: true } }
    expect(situazione(voti, 'a', T, r.seed)!).toMatchObject({ tocca: true, rivincita: ['Bea'] })
    expect(situazione({ ...voti, rematchVotes: { a: true, b: true } }, 'a', T, r.seed)!.tocca).toBe(false)
  })
  it('sala d’attesa, posto di un bot, stanza dove non ci sono', () => {
    expect(situazione(stanza({ status: 'lobby', seats: [stanza().seats[0], null] }), 'a', T)!).toMatchObject({ stato: 'attesa', liberi: 1, tocca: false })
    expect(situazione(stanza({ status: 'lobby' }), 'a', T)!.tocca).toBe(true)
    expect(situazione(stanza(), 'z', T)).toBeNull()
  })
  it('si butta dopo un mese ferma', () => {
    const c = situazione(stanza(), 'a', T)!
    expect(daButtare(c, T + FERMA_MS - 1)).toBe(false)
    expect(daButtare(c, T + FERMA_MS + 1)).toBe(true)
  })
  it('chi torna rivede solo le mosse dopo la sua', () => {
    const m = (by: string) => ({ m: by, by })
    expect(giaViste([m('a'), m('b'), m('a'), m('b')], 'a')).toEqual(['a', 'b', 'a'])
    expect(giaViste([m('b')], 'a')).toEqual([])
  })
  it('scrive il tempo in parole', () => {
    expect([60_000, 90 * 60_000, 3600_000 * 30, 86_400_000 * 3].map(quantoManca)).toEqual(['1 minuto', '2 ore', '30 ore', '3 giorni'])
  })
})

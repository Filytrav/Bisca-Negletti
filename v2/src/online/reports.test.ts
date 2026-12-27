// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameId } from '../core/engine'
import { ENGINES, type MatchConfig } from '../play/useMatch'
import { getLiveMatch, setLiveMatch } from '../core/liveMatch'
import { addNote, mergeReports, buildReport, flushReports, matchJson, queued, sendReport } from './reports'

// il repo ha un .env col Firebase vero: qui non si deve mai toccare
vi.mock('./firebase', () => ({ firebaseEnabled: false, ensureUser: () => Promise.reject(new Error('mai nei test')), getFs: () => { throw new Error('mai nei test') } }))

const cfg = (game: GameId): MatchConfig => ({ game, seed: 4242, mode: 'online', mySeat: 1, roomCode: 'ABCD', opts: {}, seats: [{ kind: 'human', name: 'Uno' }, { kind: 'bot', name: 'Due', level: 'medio' }] as MatchConfig['seats'] })

describe('tasto Segnala', () => {
  beforeEach(() => {
    localStorage.clear()
    setLiveMatch(null)
  })

  it.each(['briscola', 'scopa', 'navale', 'memory'] as const)('dalla segnalazione di %s si rifà la stessa partita', (game) => {
    const e = ENGINES[game]
    let s = e.create(4242, 2, {})
    const moves: unknown[] = []
    for (let i = 0; i < 12 && !e.isOver(s); i++) {
      const m = e.legalMoves(s)[0]
      s = e.apply(s, m)
      moves.push(m)
    }
    const back = JSON.parse(matchJson({ cfg: cfg(game), moves }))
    let t = e.create(back.seed, back.seats.length, back.opts)
    for (const m of back.moves) t = e.apply(t, m)
    expect(t).toEqual(s)
    expect(back.n).toBe(moves.length)
  })

  it('una partita troppo lunga tiene il numero di mosse', () => {
    const back = JSON.parse(matchJson({ cfg: cfg('briscola'), moves: Array(5000).fill('C1') }))
    expect(back.moves).toBeUndefined()
    expect(back.n).toBe(5000)
  })

  it('senza partita si segnala lo stesso, e senza rete resta in attesa (le ultime 6)', async () => {
    expect(getLiveMatch()).toBeNull()
    expect(buildReport().match).toBeUndefined()
    // un controllo a vuoto non deve far credere mandate quelle dopo
    expect(await flushReports()).toBe(true)
    for (let i = 0; i < 8; i++) expect(await sendReport()).toBe('in attesa')
    expect(queued()).toHaveLength(6)
  })

  it('la descrizione si aggiunge alla stessa segnalazione, anche se era già partita', async () => {
    const r = buildReport()
    await sendReport(r)
    await addNote(r, '  il punteggio è sbagliato  ')
    expect(queued()).toHaveLength(1)
    expect(queued()[0]).toMatchObject({ id: r.id, note: 'il punteggio è sbagliato' })
    const other = { ...buildReport(), id: 'altra' }
    expect(mergeReports([r, other], queued()).map((x) => [x.id, x.note])).toEqual([[r.id, 'il punteggio è sbagliato'], ['altra', undefined]])
    await addNote(r, 'x'.repeat(500))
    expect(queued()[0].note).toHaveLength(200)
  })
})

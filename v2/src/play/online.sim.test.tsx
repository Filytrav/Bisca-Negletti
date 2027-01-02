// @vitest-environment jsdom
import { ALL_POWERS } from '../core/picks'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GAME_IDS, type GameId } from '../core/engine'
import { createRng } from '../core/rng'
import { lineupFor } from '../core/playlist'
import { useAttimo } from '../online/attimo'
import { useMatch, type MatchConfig } from './useMatch'

/**
 * Simulazione dell'online: due (o più) client con useMatch, un "database" finto che accetta la mossa
 * numero i solo se non c'è già (come le regole Firebase) e la rimanda a tutti. Ogni client gioca a caso
 * quando tocca a lui. La partita deve finire ed essere identica per tutti.
 */
const server: { moves: string[] } = { moves: [] }
vi.mock('../online/rooms', () => ({
  pushMove: async (_code: string, index: number, move: unknown) => {
    if (server.moves[index] === undefined) server.moves[index] = JSON.stringify(move)
  },
}))
vi.mock('./botClient', () => ({ askBot: async () => 0 }))

const OPTS: Partial<Record<GameId, Record<string, unknown>>> = { memory: { pairs: 8 }, settemezzo: { giri: 2 }, scopa: { target: 11 }, tressette: { target: 11 } }

async function simulate(game: GameId, n: number, seed: number, extra: Record<string, unknown> = {}) {
  server.moves = []
  const rand = createRng(seed)
  const seats = Array.from({ length: n }, (_, i) => ({ name: `P${i}`, kind: 'remote' as const, uid: `u${i}` }))
  const cfgs: MatchConfig[] = seats.map((_, me) => ({ game, seed, opts: { ...(OPTS[game] ?? {}), ...extra, first: 0 }, mode: 'online', roomCode: 'TEST', isHost: me === 0, mySeat: me, seats: seats.map((s, i) => (i === me ? { ...s, kind: 'human' } : s)) }))
  const hooks = cfgs.map((cfg) => renderHook(({ moves }) => useMatch<unknown, unknown>(cfg, moves), { initialProps: { moves: [] as string[] } }))
  let stuck = 0
  for (let step = 0; step < 4000; step++) {
    const sync = () => hooks.forEach((h) => h.rerender({ moves: [...server.moves] }))
    let acted = false
    for (const h of hooks) {
      const m = h.result.current
      if (m.canAct) {
        const legal = m.engine.legalMoves(m.state)
        const mv = legal[Math.floor(rand() * legal.length)]
        await act(async () => {
          m.submit(mv)
        })
        acted = true
      }
    }
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    await act(async () => sync())
    await act(async () => {
      vi.advanceTimersByTime(4000)
    })
    if (hooks.every((h) => h.result.current.over)) break
    stuck = acted ? 0 : stuck + 1
    if (stuck > 30) break
  }
  const states = hooks.map((h) => JSON.stringify(h.result.current.state))
  const over = hooks.map((h) => h.result.current.over)
  const turn = hooks.map((h) => ({ cur: h.result.current.current, canAct: h.result.current.canAct, busy: h.result.current.busy }))
  hooks.forEach((h) => h.unmount())
  return { states, over, turn, moves: server.moves.length }
}

describe('online simulato', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
  })
  afterEach(() => vi.useRealTimers())

  // Intesa non ha bot: si gioca a voce, la prova è nei test del suo motore
  const cases: [GameId, number][] = GAME_IDS.filter((g) => g !== 'intesa').flatMap((g) => (g === 'chiamata' ? [[g, 5]] : [[g, 2]]) as [GameId, number][])
  cases.push(['briscola', 4], ['memory', 3], ['dadi', 4], ['rubamazzo', 3])
  it.each(cases)('%s in %i: la partita finisce uguale per tutti', async (game, n) => {
    const r = await simulate(game, n, 4242)
    expect(r.over.every(Boolean), `bloccata: ${JSON.stringify(r.turn)} dopo ${r.moves} mosse`).toBe(true)
    expect(new Set(r.states).size).toBe(1)
  })

  // Sala dei poteri: anche coi poteri (mosse a caso, poteri compresi) la partita resta uguale per tutti
  it.each(['navale', 'forza4', 'dama', 'briscola', 'scopa', 'dadi', 'memory'] as GameId[])('%s coi poteri nuovi scelti prima: la partita finisce uguale per tutti', async (game) => {
    const fresh = ALL_POWERS[game]!.slice(-3)
    const r = await simulate(game, 2, 778, { poteri: 1, picks: [fresh, fresh] })
    expect(r.over.every(Boolean), `bloccata: ${JSON.stringify(r.turn)} dopo ${r.moves} mosse`).toBe(true)
    expect(new Set(r.states).size).toBe(1)
  }, 30000)
  it.each(['navale', 'forza4', 'dama', 'briscola', 'scopa', 'dadi', 'memory'] as GameId[])('%s coi poteri: la partita finisce uguale per tutti', async (game) => {
    const r = await simulate(game, 2, 777, { poteri: 1 })
    expect(r.over.every(Boolean), `bloccata: ${JSON.stringify(r.turn)} dopo ${r.moves} mosse`).toBe(true)
    expect(new Set(r.states).size).toBe(1)
  })

  it('lineup della serata coerente', () => {
    expect(lineupFor('memory', 2, 0)).toEqual([0, 1])
  })
})

describe('tempo massimo per mossa', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    server.moves = []
    useAttimo.setState({ attivo: null })
  })
  afterEach(() => vi.useRealTimers())
  const apri = (isHost: boolean) => {
    const cfg: MatchConfig = { game: 'forza4', seed: 7, opts: { first: 0 }, mode: 'online', roomCode: 'TEST', isHost, mySeat: 1, tempo: 30, seats: [{ name: 'Lento', kind: 'remote', uid: 'a' }, { name: 'Io', kind: 'human', uid: 'b' }] }
    return renderHook(() => useMatch<unknown, unknown>(cfg, []))
  }
  const passa = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

  it('scaduto il tempo, chi ospita fa giocare un bot', async () => {
    const h = apri(true)
    await passa(29_000)
    expect(server.moves).toHaveLength(0)
    await passa(4000)
    expect(server.moves).toEqual(['0'])
    h.unmount()
  })
  it('gli altri non muovono al posto suo', async () => {
    const h = apri(false)
    await passa(60_000)
    expect(server.moves).toHaveLength(0)
    h.unmount()
  })
  it('durante "Un attimo" il tempo non corre e nessuno può muovere', async () => {
    const h = apri(true)
    await passa(20_000)
    await act(async () => useAttimo.setState({ attivo: { nome: 'Lento', mio: false, fine: Date.now() + 120_000 } }))
    await passa(60_000)
    expect(server.moves).toHaveLength(0)
    expect(h.result.current.busy).toBe(true)
    h.unmount()
  })
})

describe('chi se ne va proprio quando tocca a lui', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    server.moves = []
    useAttimo.setState({ attivo: null })
  })
  afterEach(() => vi.useRealTimers())
  const io = { name: 'Io', kind: 'human' as const, uid: 'b' }, via = { name: 'Via', kind: 'remote' as const, uid: 'a' }, bot = { name: 'Via (bot)', kind: 'bot' as const, level: 'medio' as const }
  const cfg = (isHost: boolean, primo: MatchConfig['seats'][number]): MatchConfig => ({ game: 'forza4', seed: 7, opts: OPZ, mode: 'online', roomCode: 'TEST', isHost, mySeat: 1, tempo: 120, seats: [primo, io] })
  const OPZ = { first: 0 }, NIENTE: string[] = []
  const passa = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

  it('il bot che prende il suo posto gioca subito', async () => {
    const h = renderHook((c: MatchConfig) => useMatch<unknown, unknown>(c, NIENTE), { initialProps: cfg(true, via) })
    await passa(60_000)
    expect(server.moves).toHaveLength(0)
    h.rerender(cfg(true, bot))
    await passa(4000)
    expect(server.moves).toEqual(['0'])
    h.unmount()
  })
  it('se se ne va chi ospita, i bot li muove chi resta', async () => {
    const h = renderHook((c: MatchConfig) => useMatch<unknown, unknown>(c, NIENTE), { initialProps: cfg(false, bot) })
    await passa(5000)
    expect(server.moves).toHaveLength(0)
    h.rerender(cfg(true, bot))
    await passa(4000)
    expect(server.moves).toEqual(['0'])
    h.unmount()
  })
})

describe('mosse che cambiano dopo essere arrivate', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useAttimo.setState({ attivo: null })
    server.moves = []
  })
  afterEach(() => vi.useRealTimers())
  const seats = [{ name: 'A', uid: 'a' }, { name: 'B', uid: 'b' }]
  const apri = (me: number, extra: Partial<MatchConfig> = {}) => {
    const cfg: MatchConfig = { game: 'forza4', seed: 7, opts: { first: 0 }, mode: 'online', roomCode: 'TEST', isHost: me === 1, mySeat: me, seats: seats.map((s, i) => ({ ...s, kind: i === me ? 'human' : 'remote' })), ...extra }
    return renderHook(({ moves }) => useMatch<unknown, unknown>(cfg, moves), { initialProps: { moves: [] as string[] } })
  }
  const passa = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
  const arriva = async (h: ReturnType<typeof apri>, moves: string[]) => {
    await act(async () => h.rerender({ moves }))
    await passa(4000)
  }

  it('se sul server ha vinto un’altra mossa, il tavolo torna uguale per tutti', async () => {
    const a = apri(0), b = apri(1)
    // chi perde la gara vede prima la sua mossa, poi quella vera allo stesso posto
    await arriva(a, ['0'])
    await arriva(a, ['2'])
    await arriva(b, ['2'])
    expect(JSON.stringify(a.result.current.state)).toBe(JSON.stringify(b.result.current.state))
    // e si va avanti
    await arriva(a, ['2', '4'])
    await arriva(b, ['2', '4'])
    expect(a.result.current.history).toHaveLength(2)
    expect(a.result.current.canAct).toBe(true)
    expect(JSON.stringify(a.result.current.state)).toBe(JSON.stringify(b.result.current.state))
    a.unmount()
    b.unmount()
  })
  it('una mossa illeggibile non ferma il gioco', async () => {
    const a = apri(0)
    await arriva(a, ['{rotta'])
    expect(a.result.current.history).toHaveLength(0)
    a.unmount()
  })
  // il primo gettone al centro non vale
  it('dopo una mossa scartata il bot del tempo gioca ancora', async () => {
    const b = apri(1, { tempo: 30 })
    await arriva(b, ['3'])
    expect(b.result.current.history).toHaveLength(0)
    await passa(60_000)
    expect(server.moves[1]).toBe('0')
    b.unmount()
  })
})

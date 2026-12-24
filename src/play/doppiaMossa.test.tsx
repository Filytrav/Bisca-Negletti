// @vitest-environment jsdom
import { act, render, renderHook, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { scoreOf, settemezzo, type SetteMezzoState, type SMove } from '../games/settemezzo/engine'
import type { ScopaMove, ScopaState } from '../games/scopa/engine'
import SetteMezzoView from './SetteMezzoView'
import { ENGINES, useMatch, type MatchConfig, type Seat } from './useMatch'

const pushMove = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../core/fx', () => ({ sfx: () => {}, vibrate: () => {}, burst: () => {}, victoryConfetti: () => {}, countNote: () => {}, initAudio: () => {} }))
vi.mock('../online/rooms', () => ({ pushMove }))
vi.mock('./botClient', () => ({
  askBot: async (game: keyof typeof ENGINES, _level: string, state: unknown) => ENGINES[game].legalMoves(state)[0],
}))

class RO {
  observe() {}
  disconnect() {}
  unobserve() {}
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('ResizeObserver', RO)
  pushMove.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
/** a passi: tra un passo e l'altro React aggiorna lo schermo, come nel gioco vero */
const wait = async (ms: number) => {
  for (let t = 0; t < ms; t += 100) await act(async () => void (await vi.advanceTimersByTimeAsync(100)))
}
const io: Seat = { name: 'Io', kind: 'human' }
const bot = (name: string): Seat => ({ name, kind: 'bot', level: 'facile' })

it('Scopa a 4: due tocchi sullo stesso tasto valgono una mossa sola', async () => {
  const errori = vi.spyOn(console, 'error').mockImplementation(() => {})
  const cfg: MatchConfig = { game: 'scopa', seed: 3, opts: { first: 0 }, mode: 'bot', mySeat: 0, seats: [io, bot('A'), bot('B'), bot('C')] }
  const { result } = renderHook(() => useMatch<ScopaState, ScopaMove>(cfg))
  for (let i = 0; i < 40 && !result.current.canAct; i++) await wait(500)
  expect(result.current.canAct).toBe(true)
  const prima = result.current.history.length
  // il tasto che svanisce tiene il "submit" di quando era vivo
  const { submit, legal } = { submit: result.current.submit, legal: ENGINES.scopa.legalMoves(result.current.state)[0] }
  let esiti: boolean[] = []
  await act(async () => {
    esiti = [submit(legal), submit(legal)]
  })
  await act(async () => void esiti.push(submit(legal)))
  expect(esiti).toEqual([true, false, false])
  for (let i = 0; i < 40 && !result.current.canAct; i++) await wait(500)
  expect(result.current.history.slice(prima).filter((h) => h.player === 0)).toHaveLength(1)
  expect(result.current.history.length).toBe(prima + 4)
  expect(errori).not.toHaveBeenCalled()
})

it('una mossa non valida si scarta e la partita va avanti', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const cfg: MatchConfig = { game: 'chiamata', seed: 3, mode: 'local', seats: [io, io, io, io, io] }
  const { result } = renderHook(() => useMatch<unknown, unknown>(cfg))
  await act(async () => void result.current.submit({ t: 'play', card: 'C1' }))
  await wait(3000)
  expect(result.current.history).toHaveLength(0)
  expect(result.current.canAct).toBe(true)
  await act(async () => void result.current.submit({ t: 'call', rank: 1 }))
  await wait(3000)
  expect(result.current.history).toHaveLength(1)
})

it('online su un telefono lento: il bot manda la sua mossa una volta sola', async () => {
  const cfg: MatchConfig = { game: 'forza4', seed: 3, opts: { first: 1 }, mode: 'online', isHost: true, roomCode: 'ABCD', mySeat: 0, seats: [io, bot('A')] }
  const { result, rerender } = renderHook(({ mosse }: { mosse: string[] }) => useMatch<unknown, unknown>(cfg, mosse), { initialProps: { mosse: [] as string[] } })
  for (let i = 0; i < 10 && !pushMove.mock.calls.length; i++) await wait(500)
  expect(pushMove).toHaveBeenCalledTimes(1)
  // la rete ci mette tanto: il bot aspetta
  await wait(10000)
  expect(pushMove).toHaveBeenCalledTimes(1)
  const m = ENGINES.forza4.legalMoves(result.current.state)[0]
  rerender({ mosse: [JSON.stringify(m)] })
  await wait(5000)
  expect(result.current.history).toHaveLength(1)
  expect(pushMove).toHaveBeenCalledTimes(1)
  expect(result.current.canAct).toBe(true)
})

it('Sette e mezzo: SBALLATO sparisce anche se la mossa dopo arriva subito', async () => {
  // una partita ripresa in cui la prossima carta mi fa sballare e poi tocca a un altro
  const opts = { giri: 3 }
  const trova = () => {
    for (let seed = 1; seed < 300; seed++) {
      let s = settemezzo.create(seed, 4, opts) as SetteMezzoState
      const moves: string[] = []
      for (let i = 0; i < 40 && !settemezzo.isOver(s) && s.hand === 0; i++) {
        const l = settemezzo.legalMoves(s)
        const m: SMove = l.find((x) => x.t === 'card') ?? l[0]
        const p = settemezzo.current(s)
        const dopo = settemezzo.apply(s, m)
        if (m.t === 'card' && p === 0 && dopo.hand === 0 && scoreOf(dopo.cards[0]) > 7.5 && settemezzo.current(dopo) !== 0) return { seed, moves, m, dopo }
        moves.push(JSON.stringify(m))
        s = dopo
      }
    }
    throw new Error('nessuna partita adatta')
  }
  const { seed, moves, m, dopo } = trova()
  const ferma = settemezzo.legalMoves(dopo)[0]
  const altro: Seat = { name: 'Altro', kind: 'remote' }
  const cfg: MatchConfig = { game: 'settemezzo', seed, opts, mode: 'replay', mySeat: 0, seats: [io, altro, altro, altro], resume: moves }
  const vista = (mosse: string[]) => <MemoryRouter><SetteMezzoView cfg={cfg} remoteMoves={mosse} onRematch={() => {}} /></MemoryRouter>
  const r = render(vista([]))
  await wait(4000)
  r.rerender(vista([JSON.stringify(m)]))
  await wait(300)
  expect(screen.queryByText('SBALLATO!')).toBeTruthy()
  r.rerender(vista([JSON.stringify(m), JSON.stringify(ferma)]))
  await wait(4000)
  expect(screen.queryByText('SBALLATO!')).toBeNull()
})

// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { Suspense, type ComponentType } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameId } from '../core/engine'
import { useSettings } from '../core/settings'
import { useStats } from '../core/stats'
import type { BugieMove, BugieState } from '../games/bugie/engine'
import type { MemoryState } from '../games/memory/engine'
import { crossCells, type NavaleMove, type NavaleState } from '../games/navale/engine'
import BugieView from './BugieView'
import type { GameViewProps } from './GameView'
import MemoryView from './MemoryView'
import NavaleView from './NavaleView'
import { ENGINES, type MatchConfig } from './useMatch'

/**
 * Sfide di Natale giocate nelle viste vere: il gesto che completa la sfida è l'ULTIMA mossa della partita,
 * il caso in cui il conteggio arrivava dopo il riepilogo.
 */
vi.mock('../core/fx', () => ({ sfx: () => {}, vibrate: () => {}, burst: () => {}, victoryConfetti: () => {}, initAudio: () => {} }))

class RO {
  observe() {}
  disconnect() {}
  unobserve() {}
}

async function play(game: GameId, View: ComponentType<GameViewProps>, opts: Record<string, unknown>, next: (s: never, turn: number) => unknown) {
  const cfg: MatchConfig = { game, seed: 99, opts: { ...opts, first: 0 }, mode: 'online', roomCode: 'T', mySeat: 0, seats: [{ name: 'Io', kind: 'human', uid: 'a' }, { name: 'Leo', kind: 'remote', uid: 'b' }] }
  const e = ENGINES[game]
  let s = e.create(cfg.seed, 2, cfg.opts)
  const moves: string[] = []
  const ui = () => (
    <MemoryRouter>
      <Suspense>
        <View cfg={cfg} remoteMoves={[...moves]} />
      </Suspense>
    </MemoryRouter>
  )
  const r = render(ui())
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
  await wait(3000)
  for (let i = 0; i < 400 && !e.isOver(s); i++) {
    const m = next(s as never, e.current(s))
    s = e.apply(s, m)
    moves.push(JSON.stringify(m))
    r.rerender(ui())
    await wait(6000)
    // tra un giro e l'altro si va avanti col tasto, come al tavolo
    const avanti = r.queryByText(/Prossimo giro|Avanti|Prossima mano/)
    if (avanti) {
      act(() => avanti.closest('button')!.click())
      await wait(2000)
    }
  }
  await wait(9000)
  expect(e.isOver(s)).toBe(true)
  r.unmount()
  return s
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-20T12:00:00+01:00') })
  vi.stubGlobal('ResizeObserver', RO)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  useSettings.setState({ lite: true })
  useStats.setState({ natale: {}, unlocked: {}, remote: {} })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('sfide di Natale decise dall’ultima mossa', () => {
  it('Pacco bomba: l’ultima nave va giù con la bomba', async () => {
    const s = (await play('navale', NavaleView as ComponentType<GameViewProps>, { poteri: 1 }, (st: NavaleState, turn) => {
      const legal = ENGINES.navale.legalMoves(st) as NavaleMove[]
      if (st.phase === 'place') return legal[0]
      const done = new Set(st.shots[turn].map((x) => x.cell))
      if (turn === 1) return legal.find((m) => m.t === 'shot' && !st.ships[0]!.flat().includes(m.cell))
      const left = st.ships[1]!.flat().filter((c) => !done.has(c))
      const boom = legal.find((m) => m.t === 'bomb' && left.every((c) => crossCells(m.cell).includes(c)))
      if (boom) return boom
      // si lascia per ultima una nave intera e si va a vuoto finché c'è energia per la bomba
      const keep = st.ships[1]!.reduce((a, b) => (a.length <= b.length ? a : b))
      const target = left.find((c) => !keep.includes(c))
      if (target !== undefined) return { t: 'shot', cell: target }
      return legal.find((m) => m.t === 'shot' && !left.includes(m.cell) && !left.some((c) => crossCells(c).includes(m.cell)))
    })) as NavaleState
    expect(s.last?.power).toBe('bomb')
    expect(Object.keys(useStats.getState().natale ?? {})).toEqual(['n5'])
  })

  it('Babbo Bugiardo: il terzo bugiardo chiude la partita', async () => {
    const s = (await play('bugie', BugieView as ComponentType<GameViewProps>, {}, (st: BugieState, turn) => {
      const legal = ENGINES.bugie.legalMoves(st) as BugieMove[]
      const call = legal.find((m) => m.t === 'call')
      const truthful = (m: BugieMove) => {
        const t = ENGINES.bugie.apply(st, m) as BugieState
        const c = (ENGINES.bugie.legalMoves(t) as BugieMove[]).find((x) => x.t === 'call')
        return !c || !(ENGINES.bugie.apply(t, c) as BugieState).last!.liar
      }
      const liar = call && (ENGINES.bugie.apply(st, call) as BugieState).last!.liar
      const plays = legal.filter((m) => m.t === 'play')
      if (turn === 0) return liar || !plays.length ? call : (plays.find(truthful) ?? plays[0])
      return plays.find((m) => !truthful(m)) ?? plays[0] ?? call
    })) as BugieState
    expect(s.last?.liar).toBe(true)
    expect(Object.keys(useStats.getState().natale ?? {})).toContain('n7')
  })

  it('Memoria di renna: le ultime tre coppie di fila', async () => {
    let missed = false
    await play('memory', MemoryView as ComponentType<GameViewProps>, { pairs: 8 }, (st: MemoryState, turn) => {
      const legal = ENGINES.memory.legalMoves(st) as number[]
      const twin = legal.find((i) => i !== st.open && st.open !== null && st.cards[i] === st.cards[st.open])
      const wrong = legal.find((i) => i !== twin)!
      if (st.open === null) return legal[0]
      if (turn === 1) return wrong
      // due coppie, un errore, due coppie, un errore… poi le ultime tre
      const found = st.scores[0]
      if ((found === 2 || found === 4 || (found === 5 && !missed)) && !skip.has(found)) {
        skip.add(found)
        if (found === 5) missed = true
        return wrong
      }
      return twin
    })
    expect(Object.keys(useStats.getState().natale ?? {})).toEqual(['n9'])
  })
})
const skip = new Set<number>()

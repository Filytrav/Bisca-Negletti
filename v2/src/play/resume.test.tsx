// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentType } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { GameId } from '../core/engine'
import BugieView from './BugieView'
import DadiView from './DadiView'
import type { GameViewProps } from './GameView'
import TressetteView from './TressetteView'
import { ENGINES, type MatchConfig } from './useMatch'

vi.mock('../core/fx', () => ({ sfx: () => {}, vibrate: () => {}, burst: () => {}, victoryConfetti: () => {}, countNote: () => {}, initAudio: () => {}, thump: () => {} }))

class RO {
  observe() {}
  disconnect() {}
  unobserve() {}
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('ResizeObserver', RO)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** partita ripresa al primo momento in cui un giro è finito e tocca a me */
async function resumed(game: GameId, View: ComponentType<GameViewProps>) {
  const e = ENGINES[game]
  const opts = { first: 0, target: 11 }
  let s = e.create(5, 2, opts)
  const moves: string[] = []
  while ((s as { round: number }).round < 1 || e.current(s) !== 0) {
    const l = e.legalMoves(s)
    const m = l[(moves.length * 7) % l.length]
    moves.push(JSON.stringify(m))
    s = e.apply(s, m)
    if (e.isOver(s)) throw new Error('finita troppo presto')
  }
  const cfg: MatchConfig = { game, seed: 5, opts, mode: 'bot', mySeat: 0, seats: [{ name: 'Io', kind: 'human' }, { name: 'Zio Lag', kind: 'bot', level: 'facile' }], resume: moves }
  const r = render(<MemoryRouter><View cfg={cfg} onRematch={() => {}} /></MemoryRouter>)
  await act(async () => {
    vi.advanceTimersByTime(6000)
  })
  return r
}

it('Dadi bugiardi ripresa dopo una sfida: si può puntare', async () => {
  await resumed('dadi', DadiView)
  expect(screen.queryByText(/non ci cred/)).toBeNull()
  expect(screen.getByRole('button', { name: 'Più' })).toBeTruthy()
})

it('Carte bugiarde ripresa dopo una sfida: si può giocare', async () => {
  await resumed('bugie', BugieView)
  expect(screen.queryByText(/perd(i|e) un gettone/)).toBeNull()
  // in versione 2 le carte in mano sono oggetti 3D, con un tasto per ognuna
  expect(document.querySelectorAll('[data-carta]').length).toBeGreaterThan(0)
})

it('Tressette, smazzata nuova: nei mazzetti non restano le carte di quella prima', async () => {
  await resumed('tressette', TressetteView)
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Avanti/ }))
  })
  for (let i = 0; i < 8; i++) await act(async () => void vi.advanceTimersByTime(1000))
  // la mano nuova è in tavola, non più il riepilogo
  expect(screen.queryByRole('button', { name: /Avanti/ })).toBeNull()
  expect(screen.queryByText(/^sue · [1-9]/)).toBeNull()
  expect(screen.queryByText(/^tue · [1-9]/)).toBeNull()
})

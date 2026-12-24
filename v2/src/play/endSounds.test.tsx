// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { useSettings } from '../core/settings'
import { EndModal, useTourCtx, type EndInfo } from './common'

const heard = vi.hoisted(() => [] as string[])
vi.mock('../core/fx', async (orig) => ({ ...(await orig<typeof import('../core/fx')>()), sfx: (n: string) => heard.push(n), victoryConfetti: () => {}, vibrate: () => {} }))

const end = (winners: number[], teamScores: number[]) => {
  heard.length = 0
  const info: EndInfo = { result: { winners, teamScores }, viewerTeam: 0, teamNames: ['Io', 'Bot'], summary: { game: 'forza4', vs: 'bot' } as unknown as EndInfo['summary'] }
  vi.useFakeTimers()
  render(<MemoryRouter><EndModal open info={info} /></MemoryRouter>)
  act(() => void vi.advanceTimersByTime(6000))
  return heard.filter((s) => ['win', 'lose', 'draw'].includes(s))
}
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  useTourCtx.setState({ spectator: false })
})

it('a fine partita ogni esito ha il suo suono, e chi guarda non sente niente', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  useSettings.setState({ lite: true })
  expect(end([0], [1, 0])).toEqual(['win'])
  cleanup()
  expect(end([1], [0, 1])).toEqual(['lose'])
  cleanup()
  expect(end([], [0, 0])).toEqual(['draw'])
  cleanup()
  useTourCtx.setState({ spectator: true })
  expect(end([], [0, 0])).toEqual([])
})

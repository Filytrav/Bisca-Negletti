// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { useStats } from '../core/stats'
import { TopBar } from './common'
import { ReactionDock } from './ReactionDock'

vi.mock('../core/fx', () => ({ sfx: () => {}, vibrate: () => {}, victoryConfetti: () => {} }))

it('nella partita il pulsante della chat sta nella barra in alto, non sul tavolo', async () => {
  vi.useFakeTimers()
  const { container } = render(
    <MemoryRouter>
      <TopBar game="briscola" />
      <ReactionDock uid="me" open={false} setOpen={() => {}} onSend={() => {}} />
    </MemoryRouter>,
  )
  await act(async () => {
    vi.advanceTimersByTime(500)
  })
  const slot = container.querySelector('[data-chat-slot]')!
  expect(slot.querySelector('[aria-label="Chat e reazioni"]')).toBeTruthy()
  vi.useRealTimers()
})

it('gli sticker di Natale li vede solo chi ha aperto il regalo', () => {
  const count = () => {
    const r = render(<ReactionDock uid="me" open setOpen={() => {}} onSend={() => {}} />)
    const n = r.baseElement.querySelectorAll('img[src*="stickers/natale-"]').length
    r.unmount()
    return n
  }
  expect(count()).toBe(0)
  useStats.setState({ natale: { aperto: 1 } })
  expect(count()).toBe(3)
})

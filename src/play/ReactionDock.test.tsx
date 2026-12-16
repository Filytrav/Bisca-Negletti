// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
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

// @vitest-environment jsdom
import { act, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { useStats } from '../core/stats'
import { TopBar } from './common'
import { daNascondere, ReactionDock } from './ReactionDock'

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
    fireEvent.click(r.getByText('Sticker'))
    const n = r.baseElement.querySelectorAll('img[src*="stickers/natale-"]').length
    r.unmount()
    return n
  }
  expect(count()).toBe(0)
  useStats.setState({ natale: { aperto: 1 } })
  expect(count()).toBe(3)
})

it('chi non è tra gli amici si legge solo se usa frasi pronte o sticker', () => {
  expect(daNascondere('t:ciao bello', 'altro', 'io', ['amico'])).toBe(true)
  expect(daNascondere('t:ciao bello', 'amico', 'io', ['amico'])).toBe(false)
  expect(daNascondere('t:ciao bello', 'io', 'io', [])).toBe(false)
  expect(daNascondere('😂', 'altro', 'io', [])).toBe(false)
})

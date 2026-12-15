// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { TournamentBoard } from './TournamentBoard'

vi.mock('../core/fx', () => ({ sfx: () => {}, victoryConfetti: () => {}, vibrate: () => {} }))

const players = ['Filippo', 'Marco', 'Luca', 'Gio'].map((name) => ({ name }))
const seq = [{ game: 'briscola' as const, opts: {} }, { game: 'scopa' as const, opts: {} }]

describe('tabellone del torneo in più giocatori', () => {
  it('a coppie in quattro vincono i due compagni', () => {
    const r = { winners: [0, 2], scores: [80, 40, 80, 40], bonus: false }
    render(<MemoryRouter><TournamentBoard seq={seq} results={[r, r]} players={players} viewer={0} /></MemoryRouter>)
    expect(screen.getByText('Re della Bisca, in coppia!')).toBeTruthy()
    expect(screen.getByText('Vincono tu e Luca')).toBeTruthy()
  })

  it('in tre a metà torneo mostra la classifica', () => {
    const r = { winners: [1], scores: [2, 9, 4], bonus: false }
    render(<MemoryRouter><TournamentBoard seq={seq} results={[r]} players={players.slice(0, 3)} viewer={0} onNext={() => {}} /></MemoryRouter>)
    expect(screen.getByText('Vince Marco · 9')).toBeTruthy()
    expect(screen.getByText('Partita 2 di 2')).toBeTruthy()
  })
})

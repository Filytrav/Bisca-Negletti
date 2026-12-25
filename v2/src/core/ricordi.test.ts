import { beforeEach, describe, expect, it } from 'vitest'
import { daAppendere, fotoDi, useRicordi, type Ricordo } from './ricordi'
import type { Replay } from './replays'
import { ENGINES } from '../play/useMatch'

const partita = (seed: number): Replay => {
  const e = ENGINES.briscola
  let s = e.create(seed, 2), k = seed
  const moves: string[] = []
  while (!e.isOver(s)) {
    const l = e.legalMoves(s)
    k = (k * 1103515245 + 12345) % 2147483648
    moves.push(JSON.stringify(l[k % l.length]))
    s = e.apply(s, l[k % l.length])
  }
  const r = e.result(s)
  return { id: `p${seed}`, at: seed, game: 'briscola', seed, seats: [{ name: 'Io' }, { name: 'Zio Lag', bot: true }], mySeat: 0, moves, scores: r.teamScores, winners: r.winners }
}
const foto = (id: string, g: Ricordo['g'], peso: number): Ricordo => ({ id, g, peso, titolo: id, testo: '', t: Number(id), con: [] })

describe('muro dei ricordi', () => {
  beforeEach(() => useRicordi.setState({ l: [], viste: [] }))
  it('scatta le foto dei colpi miei, una per partita e una volta sola', () => {
    const p = Array.from({ length: 25 }, (_, i) => partita(i + 1))
    useRicordi.getState().scatta(p)
    const { l } = useRicordi.getState()
    expect(l.length).toBeGreaterThan(2)
    expect(l.length).toBeLessThan(25)
    useRicordi.getState().scatta(p)
    expect(useRicordi.getState().l).toEqual(l)
    // una foto staccata non torna
    useRicordi.getState().stacca(l[0].id)
    useRicordi.getState().scatta(p)
    expect(useRicordi.getState().l).toHaveLength(l.length - 1)
  })
  it('sullo stesso telefono con un amico non si sa di chi è il colpo: niente foto', () => {
    for (let i = 1; i < 12; i++) expect(fotoDi({ ...partita(i), seats: [{ name: 'A' }, { name: 'B' }] })).toBeNull()
  })
  it('sul muro prima un gioco per foto, poi le più belle', () => {
    const l = [foto('1', 'scopa', 90), foto('2', 'scopa', 80), foto('3', 'dama', 45), foto('4', 'scopa', 70)]
    expect(daAppendere(l, 3).map((x) => x.id)).toEqual(['3', '2', '1'])
  })
})

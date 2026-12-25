import { beforeEach, expect, it } from 'vitest'
import { ENGINES } from '../play/useMatch'
import { bugieBot } from '../games/bugie/bot'
import { isTruthful, type BugieMove, type BugieState } from '../games/bugie/engine'
import { useConti } from './conti'
import { createRng } from './rng'
import { haIlTic, TIC_SU_CENTO } from './tic'

beforeEach(() => useConti.setState({ c: {}, fila: {}, taglie: {}, presi: 0 }))

it('il manifesto esce alla terza sconfitta di fila, una volta sola, e si riscuote battendolo', () => {
  const { segna } = useConti.getState()
  expect([segna('facile', false, 'scopa'), segna('facile', false, 'scopa')]).toEqual([null, null])
  expect(segna('facile', false, 'dama')).toEqual({ chi: 'facile', che: 'ricercato', n: 3 })
  expect(segna('facile', false, 'dama')).toBeNull()
  expect(useConti.getState().taglie.facile).toMatchObject({ g: 'dama', n: 4 })
  expect(segna('medio', true, 'dama')).toBeNull()
  expect(segna('facile', true, 'dama')).toEqual({ chi: 'facile', che: 'preso', n: 4 })
  expect(useConti.getState()).toMatchObject({ taglie: {}, presi: 1, c: { facile: [1, 4], medio: [1, 0] } })
})
it('una vittoria in mezzo fa ripartire il conto', () => {
  const { segna } = useConti.getState()
  for (const v of [false, false, true, false, false]) expect(segna('prudente', v, 'scopa')).toBeNull()
  expect(segna('prudente', false, 'scopa')?.che).toBe('ricercato')
})
it('il tic non dice niente: chi mente e chi dice il vero ce l’hanno uguale', () => {
  const conta = { vero: [0, 0], falso: [0, 0] }
  for (let seed = 1; seed <= 400; seed++) {
    const e = ENGINES.bugie, r = createRng(seed)
    let s = e.create(seed, 4) as BugieState
    for (let k = 0; k < 400 && !s.over; k++) {
      const m = bugieBot(s, 'medio', r) as BugieMove
      const prima = s
      s = e.apply(s, m) as BugieState
      if (m.t !== 'play') continue
      const x = conta[m.cards.every((c) => isTruthful(prima, c)) ? 'vero' : 'falso']
      x[0]++
      if (haIlTic(seed, s.moveCount)) x[1]++
    }
  }
  expect(Math.min(conta.vero[0], conta.falso[0])).toBeGreaterThan(1500)
  for (const [n, t] of Object.values(conta)) expect(Math.abs((t / n) * 100 - TIC_SU_CENTO)).toBeLessThan(3)
})

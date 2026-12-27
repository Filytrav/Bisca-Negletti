import { beforeEach, describe, expect, it } from 'vitest'
import { eLaPrimaVolta, segnaProposta } from './primaVolta'

const memoria = new Map<string, string>()
beforeEach(() => {
  memoria.clear()
  globalThis.localStorage = { getItem: (k: string) => memoria.get(k) ?? null, setItem: (k: string, v: string) => void memoria.set(k, v) } as Storage
})

describe('proposta della partita guidata', () => {
  it('si fa una volta sola per gioco', () => {
    expect(eLaPrimaVolta('scopa', 0)).toBe(true)
    segnaProposta('scopa')
    expect(eLaPrimaVolta('scopa', 0)).toBe(false)
    expect(eLaPrimaVolta('dama', 0)).toBe(true)
  })
  it('non si fa a chi ci ha già giocato', () => {
    expect(eLaPrimaVolta('scopa', 3)).toBe(false)
  })
  it('sta zitta se il telefono non ricorda niente', () => {
    globalThis.localStorage = { getItem: () => { throw new Error('no') } } as unknown as Storage
    expect(eLaPrimaVolta('scopa', 0)).toBe(false)
  })
})

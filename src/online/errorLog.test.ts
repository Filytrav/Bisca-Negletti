import { describe, expect, it } from 'vitest'
import { entryOf } from './errorLog'

describe('registro errori', () => {
  it('tiene messaggio, primo pezzo dello stack, versione e schermata, accorciati', () => {
    const err = new Error('x'.repeat(500))
    const e = entryOf(err, '#/partita')
    expect(e.msg).toHaveLength(300)
    expect(e.where).toBe('#/partita')
    expect(e.v).toBeGreaterThan(0)
    expect((e.stack ?? '').split('\n').length).toBeLessThanOrEqual(4)
    expect(entryOf('solo testo').msg).toBe('solo testo')
  })
})

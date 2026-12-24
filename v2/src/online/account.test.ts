import { describe, expect, it } from 'vitest'
import { accountEmail, nickKey, validNick } from './firebase'

describe('account Negletti', () => {
  it('stesso nick con maiuscole e accenti = stesso account', () => {
    expect(nickKey('Filò')).toBe(nickKey('filo'))
    expect(accountEmail('Il Capo')).toBe('il_capo@negletti.app')
  })
  it('caratteri strani diventano codici validi', () => {
    expect(accountEmail('Neg😎')).toMatch(/^neg[a-z0-9]+@negletti\.app$/)
  })
  it('lunghezza del nick', () => {
    expect(validNick('ab')).not.toBeNull()
    expect(validNick('Filo')).toBeNull()
  })
})

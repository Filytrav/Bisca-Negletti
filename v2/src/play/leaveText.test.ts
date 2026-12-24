import { expect, it } from 'vitest'
import { leaveText } from './common'

it('uscendo dalla partita il messaggio dice cosa succede davvero', () => {
  expect(leaveText('/stanza/ABCD', 'briscola')).toContain('Un bot gioca al posto tuo')
  expect(leaveText('/stanza/ABCD', 'intesa')).not.toContain('bot')
  expect(leaveText('/partita', 'scopa')).toContain('resta salvata')
  expect(leaveText('/partita', 'intesa')).toContain('andrà persa')
  expect(leaveText('/torneo/gioco', 'dama')).toBe('Il torneo in corso andrà perso.')
})

import { describe, expect, it } from 'vitest'
import { missingFor } from './roundGate'

describe('"Avanti" online', () => {
  const humans = [{ uid: 'a', name: 'Filo' }, { uid: 'b', name: 'Gigi' }]
  it('si aspetta chi non ha ancora premuto per questa smazzata', () => {
    expect(missingFor('avanti:1:smazzata-2', humans, { a: 'avanti:1:smazzata-2', b: 'avanti:1:smazzata-1' })).toEqual(['Gigi'])
  })
  it('un voto per la rivincita non vale come "Avanti"', () => {
    expect(missingFor('avanti:1:smazzata-2', humans, { a: true, b: 'avanti:1:smazzata-2' })).toEqual(['Filo'])
  })
  it('tutti pronti', () => {
    expect(missingFor('k', humans, { a: 'k', b: 'k' })).toEqual([])
  })
})

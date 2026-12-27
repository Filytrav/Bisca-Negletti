import { describe, expect, it, vi } from 'vitest'
vi.mock('./firebase', () => ({ nickKey: (n: string) => n.trim().toLowerCase(), firebaseEnabled: false }))
import { apri, chiudi, leggiCodice, scriviCodice } from './recupero'

const CODICE = 'ABCDEFGH23456789'
describe('codice di recupero', () => {
  it('si scrive a gruppi di quattro e si rilegge anche scritto male', () => {
    expect(scriviCodice(CODICE)).toBe('ABCD-EFGH-2345-6789')
    expect(leggiCodice(' abcd efgh-2345 6789 ')).toBe(CODICE)
  })
  it('riapre la password solo con nick e codice giusti', async () => {
    const { id, ...p } = await chiudi('Pippo', CODICE, 'segreta1')
    const leggi = async (x: string) => (x === id ? p : null)
    expect(p.dati).not.toContain('segreta1')
    expect(await apri('pippo ', CODICE, leggi)).toBe('segreta1')
    expect(await apri('pluto', CODICE, leggi)).toBeNull()
    expect(await apri('pippo', CODICE.replace('A', 'B'), leggi)).toBeNull()
  })
})

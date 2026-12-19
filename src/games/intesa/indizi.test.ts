import { describe, expect, it } from 'vitest'
import { INDIZI } from './indizi'
import { normalizza, radice } from './forme'
import { PAROLE } from './parole'

describe('frasi dei bot', () => {
  it('ogni parola è nell’archivio, ha almeno 2 frasi e nessun indizio ha la sua radice', () => {
    const archivio = new Set(PAROLE.map((p) => p.parola))
    const male: string[] = []
    for (const [w, frasi] of Object.entries(INDIZI)) {
      if (!archivio.has(w)) male.push(`${w}: non è nell'archivio`)
      if (frasi.length < 2) male.push(`${w}: poche frasi`)
      const r = radice(w)
      for (const x of frasi.flat()) if (normalizza(x).startsWith(r)) male.push(`${w}: ${x}`)
    }
    expect(male).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { siTorna } from './indietro'

describe('freccia indietro', () => {
  it('torna alle pagine del menu da cui si è arrivati', () => {
    for (const p of ['/', '/?crew', '/profilo?scheda=statistiche', '/gioco/scopa', '/replay', '/eventi', '/torneo']) expect(siTorna(p, '/regole/dama')).toBe(true)
  })
  it('non rientra in partite, stanze e moduli già compilati', () => {
    for (const p of ['/partita', '/stanza/ABC123', '/torneo/gioco', '/replay/7', '/allenatore/7', '/evento/nuovo', undefined]) expect(siTorna(p, '/')).toBe(false)
  })
  it('non resta sulla stessa pagina', () => expect(siTorna('/torneo', '/torneo')).toBe(false))
})

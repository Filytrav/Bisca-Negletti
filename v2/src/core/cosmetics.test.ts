// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { TAVOLI } from '../tema'
import { TABLES_LARGHE } from './art'
import { COSMETICS, pezziDi, SET } from './cosmetics'
import { DORSI } from './fogli'

const immagini = Object.keys(import.meta.glob(['/public/art/backs/*.webp', '/public/art/tables/*.webp']))
it('ogni dorso e ogni tavolo ha la sua immagine e il suo posto', () => {
  for (const c of COSMETICS) {
    if (c.kind === 'back') {
      expect(DORSI).toContain(c.id)
      expect(immagini).toContain(`/public/art/backs/${c.id}.webp`)
    } else {
      expect(TABLES_LARGHE[c.id]).toBe(TAVOLI[c.id].largo)
      expect(immagini).toContain(`/public/art/tables/${TAVOLI[c.id].largo}.webp`)
    }
  }
  expect(DORSI.length).toBe(COSMETICS.filter((c) => c.kind === 'back').length + 1)
})
it('i set: un tavolo e un dorso veri, mai lo stesso pezzo due volte', () => {
  const tutti = SET.flatMap((s) => pezziDi(s))
  expect(tutti.every(Boolean)).toBe(true)
  expect(new Set(tutti.map((c) => c.id)).size).toBe(tutti.length)
  for (const s of SET) expect(pezziDi(s).map((c) => c.kind)).toEqual(s.tavolo ? ['table', 'back'] : ['back'])
})

import { expect, test } from 'vitest'
import { mesePrima, nomeMese, riassunto, segnaNelMese, unisciMesi, type Mesi } from './mese'

const g = (s: string) => new Date(`${s}T12:00:00Z`)
test('un mese si conta da solo, e ne restano tre', () => {
  let m: Mesi = {}
  m = segnaNelMese(m, { game: 'briscola', esito: 'win', da: [], colpo: { k: 'scopone', v: 3 } as never }, g('2027-01-03'))
  m = segnaNelMese(m, { game: 'briscola', esito: 'win', da: [] }, g('2027-01-04'))
  m = segnaNelMese(m, { game: 'scopa', esito: 'lose', da: ['bot-medio', 'bot-medio', 'n:Gino'] }, g('2027-01-05'))
  m = segnaNelMese(m, { game: 'scopa', esito: 'lose', da: ['bot-medio'] }, g('2027-01-05'))
  const r = riassunto(m['2027-01'])
  expect(r).toMatchObject({ partite: 4, vinte: 2, fila: 2, gioco: { g: 'briscola', n: 2 }, nera: { chi: 'bot-medio', n: 2 } })
  for (const d of ['2027-02-01', '2027-03-01', '2027-04-01']) m = segnaNelMese(m, { game: 'scopa', esito: 'draw', da: [] }, g(d))
  expect(Object.keys(m)).toEqual(['2027-04', '2027-03', '2027-02'])
})
test('telefono e computer si sommano', () => {
  const uno = segnaNelMese({}, { game: 'scopa', esito: 'win', da: [] }, g('2027-01-03')), due = segnaNelMese({}, { game: 'scopa', esito: 'lose', da: ['n:Gino'] }, g('2027-01-03'))
  expect(riassunto(unisciMesi([uno, due])['2027-01'])).toMatchObject({ partite: 2, vinte: 1, fila: 1, nera: undefined })
  expect(mesePrima('2027-01')).toBe('2026-12')
  expect(nomeMese('2027-01')).toBe('gennaio')
})

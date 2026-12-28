import { describe, expect, it } from 'vitest'
import { CHANGELOG } from './changelog'
import { CREDITI, PRIVACY } from './pagine'
import { blocchiDi, comprimi, creditiDi, leggiTesto, linkBuono, novitaDi, paragrafi, privacyDi, type Blocco } from './testi'

const b = (id: string, testo = id): Blocco => ({ id, titolo: id, testo })
const base = [b('a'), b('b'), { ...b('c'), licenza: ['x.txt', 'Leggi'] as [string, string] }]

describe('pagine a blocchi', () => {
  it('uguali al gioco: non si salva niente', () => expect(comprimi(base, base)).toEqual({}))
  it('si salva solo quello che cambia, e il gioco può aggiornare il resto', () => {
    const mie = comprimi(base, [b('b', 'mio'), b('a'), base[2], b('nuovo')])
    expect(mie.blocchi).toEqual([{ id: 'b', titolo: 'b', testo: 'mio' }, { id: 'a' }, { id: 'c' }, { id: 'nuovo', titolo: 'nuovo', testo: 'nuovo' }])
    const dopo = [b('a', 'aggiornato'), b('b'), b('arrivato'), base[2]]
    expect(blocchiDi(dopo, mie).map((x) => [x.id, x.testo])).toEqual([['b', 'mio'], ['arrivato', 'arrivato'], ['a', 'aggiornato'], ['c', 'c'], ['nuovo', 'nuovo']])
  })
  it('un blocco tolto resta tolto, una licenza no', () => {
    const mie = comprimi(base, [b('a')])
    expect(mie.tolti).toEqual(['b', 'c'])
    expect(blocchiDi(base, mie).map((x) => x.id)).toEqual(['a', 'c'])
  })
})

describe('come si scrive', () => {
  it('elenchi, grassetto, link e nomi', () => {
    const [p, ul, ul2] = paragrafi('Ciao **a {autore}**, scrivi a {contatto}.\n- uno\n- [due](https://x.it)\n\n- tre', { autore: 'Io', contatto: 'io@x.it' })
    expect(p).toEqual({ p: ['Ciao ', { b: ['a ', 'Io'] }, ', scrivi a ', { a: 'io@x.it', href: 'mailto:io@x.it' }, '.'] })
    expect(ul).toEqual({ ul: [['uno'], [{ a: 'due', href: 'https://x.it' }]] })
    expect(ul2).toEqual({ ul: [['tre']] })
    expect(paragrafi('{autore}', { autore: '' })).toEqual([{ p: [{ manca: 'nome e cognome' }] }])
  })
  it('niente link strani', () => {
    expect(['https://a.it', 'mailto:a@b.it', '/impostazioni?scheda=account'].every(linkBuono)).toBe(true)
    expect(['javascript:alert(1)', '//altro.it', 'data:text/html,x', 'http://'].some(linkBuono)).toBe(false)
    expect(paragrafi('[qui](javascript:alert)')).toEqual([{ p: ['qui'] }])
  })
  it('i testi del gioco si leggono tutti, coi link buoni', () => {
    const valori = { gioco: 'G', autore: 'A', contatto: 'c@c.it', gruppo: 'N' }
    for (const x of [...CREDITI, ...PRIVACY]) expect(JSON.stringify(paragrafi(x.testo, valori)), x.id).not.toMatch(/\*\*|\]\(|\{(gioco|autore|contatto|gruppo)\}|"manca"/)
  })
})

it('dal database scritto male tornano i testi del gioco', () => {
  for (const x of [null, 3, 'boh', '[]', '"x"']) for (const q of ['crediti', 'privacy', 'novita', 'benvenuto'] as const) {
    const v = leggiTesto(q, x)
    if (q === 'crediti') expect(creditiDi(v as never)).toEqual(creditiDi(null))
    if (q === 'privacy') expect(privacyDi(v as never)).toEqual(privacyDi(null))
    if (q === 'novita') expect(novitaDi(v as never)).toHaveLength(CHANGELOG.length)
  }
  expect(creditiDi(leggiTesto('crediti', '{"autore":"Io","grazie":[{"nome":"Tu"},{"per":"x"},3]}') as never)).toMatchObject({ autore: 'Io', grazie: [{ nome: 'Tu' }] })
})

it('le novità scritte dal bancone vanno al posto loro', () => {
  const mie = [{ v: '2.13.1', date: 'x', items: ['mia'] }, { v: '2.14', date: 'y', items: ['cambiata'] }, { v: '3.0', date: 'z', items: ['ultima'] }]
  const l = novitaDi(mie), i = l.findIndex((c) => c.v === '2.13.1')
  expect(l[0].v).toBe('3.0')
  expect([l[i - 1].v, l[i - 1].items[0], l[i + 1].v]).toEqual(['2.14', 'cambiata', '2.13'])
  expect(l).toHaveLength(CHANGELOG.length + 2)
})

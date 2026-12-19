import { describe, expect, it } from 'vitest'
import { indiziDi } from './indizi'
import { indizioValido, intesa, teamsFor, timeLeft, VIA_MS, type IntesaMove, type IntesaState } from './engine'
import { rispostaGiusta } from './forme'

const play = (s: IntesaState, ms: IntesaMove[]) => ms.reduce((st, m) => intesa.apply(st, m), s)

describe('Intesa dei Negletti', () => {
  it('squadre: insieme fino a 3, poi pari contro dispari', () => {
    expect(teamsFor(3)).toEqual([[0, 1, 2]])
    expect(teamsFor(5)).toEqual([[0, 2, 4], [1, 3]])
  })

  it('giusta, sbagliata, passo e tempo scaduto', () => {
    let s = intesa.create(1, 4, {})
    s = play(s, [{ t: 'via', at: 0 }])
    const t0 = VIA_MS
    s = play(s, [
      { t: 'prenoto', at: t0 + 2000 },
      { t: 'esito', ok: true, at: t0 + 3000 },
      { t: 'passo', at: t0 + 4000 },
      { t: 'prenoto', at: t0 + 8000 },
      { t: 'esito', ok: false, at: t0 + 9000 },
    ])
    expect(s.scores).toEqual([0, 0])
    expect(s.manches[0].parole.map((p) => p.esito)).toEqual(['giusta', 'passo', 'sbagliata'])
    expect(s.manches[0].parole[0].ms).toBe(2000)
    // 2 s fino al primo Prenoto, 1 s fino al Passo, 2 s dopo la pausa: il giudizio e la pausa non contano
    expect(timeLeft(s, t0 + 9000)).toBe(55_000)
    s = play(s, [{ t: 'tempo', at: t0 + 70_000 }])
    expect(s.phase).toBe('pronti')
    expect(intesa.current(s)).toBe(1)
  })

  it('raddoppio e irregolare', () => {
    let s = intesa.create(2, 4, {})
    s = play(s, [{ t: 'raddoppio', at: 0 }, { t: 'via', at: 0 }, { t: 'prenoto', at: 5000 }, { t: 'esito', ok: true, at: 5500 }, { t: 'irregolare', at: 7000 }])
    expect(s.scores[0]).toBe(1)
    expect(s.doubles).toEqual([1, 2])
  })

  it('la partita finisce dopo 3 manche a squadra (in coppia senza spareggio se c’è un vincitore)', () => {
    let s = intesa.create(3, 2, {})
    let at = 0
    for (let k = 0; k < 3; k++) {
      s = play(s, [{ t: 'via', at }, { t: 'prenoto', at: at + 4000 }, { t: 'esito', ok: true, at: at + 4500 }, { t: 'tempo', at: at + 70_000 }])
      at += 100_000
    }
    expect(intesa.isOver(s)).toBe(true)
    expect(intesa.result(s)).toEqual({ teamScores: [3], winners: [0] })
  })

  it('risposte con forme diverse', () => {
    expect(rispostaGiusta('gatto', 'i Gatti')).toBe(true)
  })
})

describe('Intesa scritta e Allenamento', () => {
  it('indizi a turno, radice bloccata, risposta controllata dal gioco', () => {
    let s = intesa.create(5, 6, { scritta: true })
    expect(s.durMs).toBe(90_000)
    s = play(s, [{ t: 'via', at: 0 }])
    const w = s.word!
    const sugg = s.teams[0].filter((p) => p !== s.manches[0].guesser)
    expect(indizioValido(w, w)).toBe(false)
    expect(indizioValido('caffè', 'caffettiera')).toBe(false)
    expect(indizioValido('caffè', 'tazzina')).toBe(true)
    s = play(s, [{ t: 'indizio', w: 'tazzina', by: sugg[0], at: 4000 }])
    expect(s.clues).toHaveLength(1)
    // non è il suo turno: non vale
    s = play(s, [{ t: 'indizio', w: 'nero', by: sugg[0], at: 5000 }])
    expect(s.clues).toHaveLength(1)
    s = play(s, [{ t: 'prenoto', at: 6000 }, { t: 'risposta', w: `il ${w.toUpperCase()}`, at: 7000 }])
    expect(s.scores[0]).toBe(1)
    expect(s.clues).toHaveLength(0)
  })

  it('Allenamento: una manche sola, parole con le frasi dei bot', () => {
    const s = intesa.create(9, 3, { bot: true, manche: 1 })
    expect(s.words.every((w) => indiziDi(w).length > 0)).toBe(true)
    const end = play(s, [{ t: 'via', at: 0 }, { t: 'tempo', at: 70_000 }])
    expect(intesa.isOver(end)).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'
import { ATTIMO_MS, attimoInCorso, passati, trattiFermi } from './attimo'
import { CLOCK_GRACE_MS, replayClock } from './clock'
import { restaTempo, tempoVale } from './tempo'

const T = 1_000_000
describe('un attimo: la pausa per tutti', () => {
  it('dura al massimo due minuti, e chi l’ha chiesta può ripartire prima', () => {
    expect(attimoInCorso({ a: { da: T } }, T + ATTIMO_MS - 1)).toEqual({ uid: 'a', fine: T + ATTIMO_MS })
    expect(attimoInCorso({ a: { da: T } }, T + ATTIMO_MS)).toBeNull()
    expect(attimoInCorso({ a: { da: T, a: T + 5000 } }, T + 4000)).toEqual({ uid: 'a', fine: T + 5000 })
    expect(attimoInCorso({ a: { da: T, a: T + 5000 } }, T + 6000)).toBeNull()
    expect(attimoInCorso(null, T)).toBeNull()
  })
  it('due pause insieme: comanda quella che finisce dopo, e il tempo non si conta due volte', () => {
    const due = { a: { da: T, a: T + 10_000 }, b: { da: T + 4000, a: T + 20_000 } }
    expect(attimoInCorso(due, T + 5000)?.uid).toBe('b')
    expect(trattiFermi(due)).toEqual([[T, T + 20_000]])
    expect(passati(T - 1000, T + 21_000, trattiFermi(due))).toBe(2000)
  })
  it('l’orologio della Dama non scorre durante la pausa', () => {
    const da = T + CLOCK_GRACE_MS
    const mossa = da + 70_000
    expect(replayClock([mossa], 1, T, 60_000, 0).flagged).toBe(0)
    const r = replayClock([mossa], 1, T, 60_000, 0, [[da + 2000, da + 62_000]])
    expect(r.flagged).toBeNull()
    expect(r.used[0]).toBe(10_000)
  })
  it('il tempo per mossa non vale dove c’è già un altro orologio', () => {
    expect(tempoVale('briscola')).toBe(true)
    expect(tempoVale('dama')).toBe(true)
    expect(tempoVale('dama', { clock: 5 })).toBe(false)
    expect(tempoVale('intesa')).toBe(false)
    expect(tempoVale('tombola')).toBe(false)
  })
})

describe('tempo per mossa uguale per tutti', () => {
  const T0 = 5_000_000, tempo = 30_000
  it('si conta dall’ora della mossa: chi arriva dopo o ricarica vede quello che resta davvero', () => {
    expect(restaTempo({ tempo, ultima: T0 }, T0)).toBe(30_000)
    expect(restaTempo({ tempo, ultima: T0 }, T0 + 12_000)).toBe(18_000)
    expect(restaTempo({ tempo, ultima: T0 }, T0 + 40_000)).toBe(-10_000)
  })
  it('la scena della mossa, il riepilogo e le pause non consumano tempo', () => {
    expect(restaTempo({ tempo, ultima: T0, scena: 5000 }, T0 + 2000)).toBe(33_000)
    expect(restaTempo({ tempo, ultima: T0, scena: 5000 }, T0 + 6000)).toBe(29_000)
    expect(restaTempo({ tempo, ultima: T0, ripresa: T0 + 50_000 }, T0 + 51_000)).toBe(29_000)
    expect(restaTempo({ tempo, ultima: T0, fermi: [[T0 + 5000, T0 + 65_000]] }, T0 + 70_000)).toBe(20_000)
  })
})

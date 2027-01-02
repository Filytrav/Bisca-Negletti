/** Conti sui giorni scritti come 2026-12-27, senza orari di mezzo: servono al calendario degli eventi. */
const ms = (g: string) => Date.parse(`${g}T12:00:00Z`)
const GIORNO = 86_400_000
export const piuGiorni = (g: string, n: number) => new Date(ms(g) + n * GIORNO).toISOString().slice(0, 10)
export const giorniTra = (da: string, a: string) => Math.round((ms(a) - ms(da)) / GIORNO)
/** 0 = domenica, 5 = venerdì */
export const giornoDi = (g: string) => new Date(ms(g)).getUTCDay()
export const SETTIMANA = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato']
/** il primo di quei giorni della settimana, da `g` compreso in poi */
export const prossimo = (ogni: number, g: string) => piuGiorni(g, (ogni - giornoDi(g) + 7) % 7)
/** mese scritto come 2026-12 */
export const altroMese = (m: string, n: number) => {
  const [anno, mese] = m.split('-').map(Number)
  return new Date(Date.UTC(anno, mese - 1 + n, 1)).toISOString().slice(0, 7)
}
/** le settimane del mese, dal lunedì alla domenica: ai bordi ci sono i giorni dei mesi vicini */
export function settimane(mese: string): string[][] {
  const primo = `${mese}-01`
  let g = piuGiorni(primo, -((new Date(ms(primo)).getUTCDay() + 6) % 7))
  const fuori: string[][] = []
  do {
    fuori.push(Array.from({ length: 7 }, (_, i) => piuGiorni(g, i)))
    g = piuGiorni(g, 7)
  } while (g.startsWith(mese))
  return fuori
}
/** il pezzo di periodo che cade in una settimana: da che colonna parte e quante ne copre */
export function striscia(sett: string[], da: string, a: string): { col: number; n: number; inizio: boolean; fine: boolean } | null {
  if (da > a || a < sett[0] || da > sett[6]) return null
  const inizio = da >= sett[0], fine = a <= sett[6]
  const col = inizio ? giorniTra(sett[0], da) : 0
  return { col, n: (fine ? giorniTra(sett[0], a) : 6) - col + 1, inizio, fine }
}

import type { StatsSnapshot } from './stats'

/**
 * Medaglia e cornice per chi c'era dalla versione 1. La 1 e la 2 usano gli stessi salvataggi:
 * chi ha giocato, vinto medaglie o coppe prima di questo giorno c'era.
 * Si scrive il giorno in cui la 2 prende il posto della 1 ('2027-01-31T21:00'), e poi non si tocca più.
 * Se è null la medaglia non esiste per nessuno.
 */
export const USCITA_V2: string | null = '2026-12-28T22:30'

export const CORNICE_VETERANI = 'dalla-uno'

export function eraDellaUno(t: StatsSnapshot, uscita = USCITA_V2) {
  if (!uscita) return false
  const giorno = Date.parse(uscita)
  const date = [
    ...Object.values(t.unlocked ?? {}),
    ...(t.trophies ?? []).map((x) => x.date),
    ...Object.values(t.games ?? {}).map((g) => g?.last ?? 0),
    ...Object.values(t.weekly ?? {}),
    ...Object.values(t.natale ?? {}),
  ]
  // le medaglie molto vecchie hanno come data 1
  return date.some((d) => d >= 1 && d < giorno)
}

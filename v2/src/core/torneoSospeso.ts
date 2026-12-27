import type { LocalTour } from '../screens/Tournament'
import type { TourResult } from './tournament'

/** Torneo contro i bot o "passa il telefono" lasciato a metà. Ce n'è uno solo; la partita in corso sta con le altre (savedGame.ts). */
export interface TorneoSospeso {
  tour: LocalTour
  results: TourResult[]
  /** chi ha vinto la moneta */
  first: number | null
  /** seme con cui era stata aperta la pagina: dopo "Rifai" quello del torneo è un altro, ma ricaricando si riparte da qui */
  radice: number
  t: number
}

const KEY = 'bisca-negletti:torneo'
const MAX_AGE = 7 * 86_400_000

export function torneoSospeso(): TorneoSospeso | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as TorneoSospeso | null
    return s?.tour?.seq && Array.isArray(s.results) && Date.now() - s.t <= MAX_AGE ? s : null
  } catch {
    return null
  }
}
export function salvaTorneo(s: Omit<TorneoSospeso, 't'>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...s, t: Date.now() }))
  } catch {
    /* spazio pieno o modalità privata: pazienza */
  }
}
export function buttaTorneo() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* niente */
  }
}

import type { GameId } from './engine'

/** cosa consigliare a chi gioca su uno schermo dove tavolo e scritte non ci stanno bene */
export type Avviso = 'di-lato' | 'in-piedi' | 'piccolo' | 'finestra'

/** quanti si siedono al massimo prima che il tavolo, col telefono in piedi, si riempia */
const AFFOLLATI: Partial<Record<GameId, number>> = { blackjack: 6, dadi: 6 }

/**
 * Qui le scritte finiscono sopra a carte, dadi o facce. Le misure vengono dalle foto di strumenti/schermi:
 * se si sistema l'impaginazione di un gioco, vanno riviste insieme.
 */
export function staStretto(w: number, h: number, game: GameId, giocatori: number) {
  // questi due di lato hanno i posti tutti attorno al tavolo e reggono anche un po' più bassi
  if (w > h) return h < (AFFOLLATI[game] ? 275 : 300)
  if (h < 480) return true
  return giocatori >= (AFFOLLATI[game] ?? Infinity) && (h < 600 || w < 330)
}

/** misure più o meno a telefono girato: le barre del browser si riprendono un po' di altezza */
const girato = (w: number, h: number): [number, number] => (w > h ? [h * 1.17, w * 0.83] : [h * 1.2, w * 0.86])

export function avvisoSchermo(w: number, h: number, tocco: boolean, game: GameId, giocatori: number): Avviso | null {
  if (!staStretto(w, h, game, giocatori)) return null
  if (!tocco) return 'finestra'
  if (staStretto(...girato(w, h), game, giocatori)) return 'piccolo'
  return w > h ? 'in-piedi' : 'di-lato'
}

/* chi ha già risposto "gioco così" non se lo sente ripetere, per quel gioco e quel consiglio */
const CHIAVE = 'bisca-negletti:avvisi-schermo'
function letti(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
export const giaDetto = (a: Avviso, game: GameId) => letti().includes(`${a}:${game}`)
export function segnaDetto(a: Avviso, game: GameId) {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify([...new Set([...letti(), `${a}:${game}`])]))
  } catch {
    /* senza memoria lo si rilegge la prossima volta */
  }
}

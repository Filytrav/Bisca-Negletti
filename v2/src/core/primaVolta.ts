import type { GameId } from './engine'

/** A chi abbiamo già proposto "Impara giocando", gioco per gioco: la domanda si fa una volta sola. */
const CHIAVE = 'bisca-negletti:proposta-guidata'
function proposti(): string[] | null {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    // senza memoria lo si chiederebbe a ogni apertura: meglio stare zitti
    return null
  }
}

export function eLaPrimaVolta(game: GameId, giocate: number) {
  const gia = proposti()
  return giocate === 0 && !!gia && !gia.includes(game)
}

export function segnaProposta(game: GameId) {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify([...new Set([...(proposti() ?? []), game])]))
  } catch {
    /* vedi sopra */
  }
}

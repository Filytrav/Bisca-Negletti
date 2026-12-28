import { useBar } from './bar'
import type { GameId } from './engine'

/** Come hai giocato l'ultima volta a ogni gioco (livello, giocatori, regole): la scheda del gioco si apre già così. Solo su questo dispositivo. */
const KEY = 'bisca-negletti:scelte'

function tutte(): Record<string, Record<string, unknown>> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

/**
 * Legge una scelta alla volta: se manca, o non è più tra quelle possibili, vale quella di partenza decisa dal bancone
 * (core/partenze.ts) e, senza, quella del gioco.
 */
export function sceltePer(game: GameId | undefined) {
  const s = (game && tutte()[game]) || {}, p = (game && useBar.getState().partenze[game]) || {}
  return <T>(chiave: string, base: T, possibili: readonly T[]): T => [s[chiave], p[chiave]].map((x) => x as T).find((x) => possibili.includes(x)) ?? base
}

export function segnaScelte(game: GameId, scelte: Record<string, unknown>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...tutte(), [game]: scelte }))
  } catch {
    /* pazienza: la prossima volta si parte da capo */
  }
}

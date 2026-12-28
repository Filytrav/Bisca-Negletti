import { GAME_IDS, type GameId } from './engine'
import { useSettings } from './settings'
import type { StatsSnapshot } from './stats'

/** quanti giochi ci finiscono da soli, solo perché li fai spesso */
const DA_SOLI = 5

/** "I tuoi": prima quelli con la stella, poi quelli che giochi di più */
export function iTuoi(preferiti: GameId[], giochi: Partial<StatsSnapshot['games']>): GameId[] {
  const partite = (g: GameId) => giochi[g]?.played ?? 0
  const perPartite = (l: GameId[]) => [...l].sort((a, b) => partite(b) - partite(a))
  const stelle = perPartite(GAME_IDS.filter((g) => preferiti.includes(g)))
  return [...stelle, ...perPartite(GAME_IDS.filter((g) => partite(g) > 0 && !preferiti.includes(g))).slice(0, DA_SOLI)]
}

export function cambiaStella(g: GameId) {
  const { preferiti, set } = useSettings.getState()
  set({ preferiti: preferiti.includes(g) ? preferiti.filter((x) => x !== g) : [...preferiti, g] })
}

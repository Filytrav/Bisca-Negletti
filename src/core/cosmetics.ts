import { GAME_IDS } from './engine'
import { PLATINUM, type StatsSnapshot } from './stats'

/** Retri delle carte e tavoli che si sbloccano giocando (medaglie, platini, vittorie, sfide, tornei). */
export type CosmeticKind = 'back' | 'table'
export interface Cosmetic {
  id: string
  kind: CosmeticKind
  name: string
  /** cosa serve per sbloccarlo */
  text: string
  need: (t: StatsSnapshot) => number
  target: number
}

const medals = (t: StatsSnapshot) => Object.keys(t.unlocked ?? {}).length
const plats = (t: StatsSnapshot) => GAME_IDS.filter((g) => t.unlocked?.[PLATINUM[g].id]).length
const wins = (t: StatsSnapshot) => GAME_IDS.reduce((s, g) => s + (t.games?.[g]?.won ?? 0), 0)

export const COSMETICS: Cosmetic[] = [
  { id: 'oro', kind: 'back', name: 'Oro zecchino', text: 'Sblocca 10 medaglie', need: medals, target: 10 },
  { id: 'arcade', kind: 'back', name: 'Sala giochi', text: 'Vinci 25 partite', need: wins, target: 25 },
  { id: 'galassia', kind: 'back', name: 'Galassia', text: 'Platina 3 giochi', need: plats, target: 3 },
  { id: 'leggenda', kind: 'back', name: 'Leggenda Negletta', text: 'Platina 8 giochi', need: plats, target: 8 },
  { id: 'velluto', kind: 'table', name: 'Velluto rosso', text: 'Sblocca 5 medaglie', need: medals, target: 5 },
  { id: 'pixel', kind: 'table', name: 'Pixel arcade', text: 'Vinci 3 sfide del giorno', need: (t) => t.dailyWins ?? 0, target: 3 },
  { id: 'spazio', kind: 'table', name: 'Stazione spaziale', text: 'Platina 5 giochi', need: plats, target: 5 },
  { id: 'salaoro', kind: 'table', name: 'Sala d’oro', text: 'Vinci 3 tornei', need: (t) => t.tournamentsWon ?? 0, target: 3 },
]

export const isUnlocked = (c: Cosmetic, t: StatsSnapshot) => c.need(t) >= c.target
export const unlockedIds = (t: StatsSnapshot) => COSMETICS.filter((c) => isUnlocked(c, t)).map((c) => c.id)
export const cosmetic = (id: string) => COSMETICS.find((c) => c.id === id)

/** illustrazioni presenti (quelle che mancano le disegna il codice) */
export const BACK_ART = new Set<string>(['oro', 'arcade', 'galassia', 'leggenda'])
export const TABLE_ART = new Set<string>(['velluto', 'salaoro', 'pixel', 'spazio'])

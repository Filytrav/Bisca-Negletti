import { VOCI, VOCI_CARATTERE } from '../tema'
import type { BotLevel, BotMood, TalkKind } from '../tema/tipi'
import { hashString } from './rng'

/**
 * Il modo di parlare dei bot. Poche frasi corte, mai consigli e mai indizi sulle carte che hanno.
 * Come per i caratteri, tutto dipende da seme e numero della mossa: online le vedono uguali tutti.
 */


const pesca = (lista: string[], chiave: string, quanto: number) => {
  const h = hashString(chiave)
  return (h % 1000) / 1000 < quanto ? lista[Math.floor(h / 1000) % lista.length] : null
}
/** frase di un bot senza carattere dopo la sua mossa, o niente */
export function voceAt(level: BotLevel, kind: TalkKind, seed: number, at: number): string | null {
  if (kind === 'inizio') return pesca(VOCI[level].inizio, `voce-${seed}-inizio`, 1)
  return kind === 'gioca' ? pesca(VOCI[level].gioca, `voce-${seed}-${at}`, 0.08) : null
}
/** commento a una presa grossa, o niente */
export const commentoAt = (chi: { level: BotLevel; mood?: BotMood }, bene: boolean, seed: number, at: number) =>
  pesca((chi.mood ? VOCI_CARATTERE[chi.mood] : VOCI[chi.level])[bene ? 'bene' : 'male'], `commento-${seed}-${at}`, 0.4)
/** chi commenta, tra più bot */
export const chiCommenta = (bot: number[], seed: number, at: number) => bot[hashString(`chi-${seed}-${at}`) % bot.length]

export { VOCI, VOCI_CARATTERE }

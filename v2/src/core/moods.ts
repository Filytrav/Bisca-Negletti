import { MOODS } from '../tema'
import type { BotLevel, BotMood, TalkKind } from '../tema/tipi'
import type { GameId } from './engine'
import { hashString } from './rng'

/**
 * Carattere dei bot: si sceglie a parte dal livello e non è obbligatorio (senza, il bot gioca come sempre).
 * Il livello dice quanto è bravo, il carattere come gioca.
 */
/** quello che si sceglie: 'sorpresa' ne pesca uno a caso a ogni partita */
export type MoodChoice = BotMood | 'sorpresa'



/** quanto pesa il carattere: più il bot è bravo, meno si lascia trascinare (così il livello conta sempre) */
export const MOOD_WEIGHT: Record<BotLevel, number> = { facile: 1, medio: 0.7, difficile: 0.35 }

/** tutti i caratteri: nei tornei e nelle serate, dove i giochi cambiano */
export const ALL_MOODS: BotMood[] = ['prudente', 'spericolato', 'bugiardo']
/** i caratteri che hanno senso in ogni gioco: il Bugiardo solo dove c'è qualcosa da far credere */
export const GAME_MOODS: Partial<Record<GameId, BotMood[]>> = {
  dadi: ALL_MOODS,
  bugie: ALL_MOODS,
  settemezzo: ALL_MOODS,
  briscola: ALL_MOODS,
  scopa: ALL_MOODS,
  tressette: ALL_MOODS,
  chiamata: ALL_MOODS,
  memory: ALL_MOODS,
  blackjack: ['prudente', 'spericolato'],
  rubamazzo: ['prudente', 'spericolato'],
  dama: ['prudente', 'spericolato'],
  forza4: ['prudente', 'spericolato'],
  navale: ['prudente', 'spericolato'],
}

/** il carattere vero in questa partita: 'sorpresa' dipende dal seme, quindi cambia alla rivincita ed è uguale per tutti online */
export function moodOf(game: GameId, choice: MoodChoice | undefined, seed: number, seat: number): BotMood | undefined {
  const list = GAME_MOODS[game]
  if (!choice || !list) return undefined
  if (choice === 'sorpresa') return list[hashString(`carattere-${seed}-${seat}`) % list.length]
  return list.includes(choice) ? choice : undefined
}

/** nome e avatar: con "A sorpresa" si vede solo il livello, altrimenti non sarebbe una sorpresa */
export const moodName = (base: string, choice?: MoodChoice, number?: number) => {
  const name = choice && choice !== 'sorpresa' ? MOODS[choice][number ? 'short' : 'name'] : base
  return `${name}${number ? ` ${number}` : ''}${choice === 'sorpresa' && !number ? ' (?)' : ''}`
}
/** facce disegnate per i caratteri: chi non ne ha una mostra quella del livello */
const MOOD_ART: BotMood[] = ['prudente', 'spericolato', 'bugiardo']
export const moodAvatar = (level: BotLevel, choice?: MoodChoice) => (choice && choice !== 'sorpresa' && MOOD_ART.includes(choice) ? `bot-${choice}` : `bot-${level}`)

/** che cosa ha appena fatto il bot, per scegliere la frase */
export function talkKind(game: GameId, move: unknown): TalkKind {
  const t = typeof move === 'object' && move ? (move as { t?: string }).t : undefined
  if (game === 'chiamata') return t === 'call' ? 'punta' : t === 'pass' ? 'sto' : 'gioca'
  if (t === 'call') return 'accusa'
  if (t === 'bid' || t === 'bet') return 'punta'
  if (game === 'settemezzo' || game === 'blackjack') return t === 'stop' || t === 'stand' ? 'sto' : 'carta'
  return 'gioca'
}

/** quanto spesso parla: poche volte, così non stanca */
const TALK_CHANCE: Record<TalkKind, number> = { inizio: 1, vince: 1, perde: 1, accusa: 0.55, punta: 0.16, gioca: 0.14, carta: 0.2, sto: 0.2 }

/** la frase per questa mossa, o niente. Dipende solo da seme e numero della mossa: online la vedono uguale tutti. */
export function talkAt(mood: BotMood, kind: TalkKind, seed: number, at: number): string | null {
  const h = hashString(`frase-${seed}-${at}-${kind}`)
  if ((h % 1000) / 1000 >= TALK_CHANCE[kind]) return null
  const lines = MOODS[mood].lines[kind]
  return lines[Math.floor(h / 1000) % lines.length]
}

export { MOODS }
export type { BotMood, TalkKind }

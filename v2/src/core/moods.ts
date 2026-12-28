import { BOTS, MOODS } from '../tema'
import type { BotLevel, BotMood, Chi, TalkKind } from '../tema/tipi'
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

/** il carattere vero in questa partita, se in questo gioco ha senso. Chi è "A sorpresa" passa prima da `siedono` */
export function moodOf(game: GameId, choice: MoodChoice | undefined): BotMood | undefined {
  const list = GAME_MOODS[game]
  if (!choice || !list || choice === 'sorpresa') return undefined
  return list.includes(choice) ? choice : undefined
}

export const moodName = (base: string, choice?: MoodChoice, number?: number) => {
  const name = choice === 'sorpresa' ? 'chi capita' : choice ? MOODS[choice][number ? 'short' : 'name'] : base
  return `${name}${number ? ` ${number}` : ''}`
}
/** facce disegnate per i caratteri: chi non ne ha una mostra quella del livello */
const MOOD_ART: BotMood[] = ['prudente', 'spericolato', 'bugiardo']
export const moodAvatar = (level: BotLevel, choice?: MoodChoice) => (choice && choice !== 'sorpresa' && MOOD_ART.includes(choice) ? `bot-${choice}` : `bot-${level}`)

/** tutti i personaggi che possono sedersi al tavolo */
const TUTTI = [...(Object.keys(BOTS) as BotLevel[]), ...ALL_MOODS] as Chi[]
/** che personaggio è, dalla faccia. Quanto è bravo lo dice il livello, che è un'altra cosa */
export const chiDa = (avatar?: string): Chi | undefined => TUTTI.find((c) => avatar === `bot-${c}`)
/**
 * Contro più bot si siedono facce diverse, tutte brave uguale: prima quella scelta, poi le altre a caso (dal seme).
 * `presi`: le facce già al tavolo.
 */
export function compagnia(level: BotLevel, mood: MoodChoice | undefined, quanti: number, seed: number, presi: (string | undefined)[] = []): { name: string; avatar: string }[] {
  const scelto: Chi = mood && mood !== 'sorpresa' ? mood : level
  const caso = (c: Chi) => hashString(`tavolo-${seed}-${c}`)
  const liberi = TUTTI.filter((c) => !presi.includes(`bot-${c}`)).sort((a, b) => Number(b === scelto) - Number(a === scelto) || caso(a) - caso(b))
  return Array.from({ length: quanti }, (_, i) => {
    const c = liberi[i] ?? scelto
    // uno contro uno: nome intero
    if (quanti === 1 && !presi.length && mood !== 'sorpresa') return { name: moodName(BOTS[level].name, mood), avatar: moodAvatar(level, mood) }
    return { name: `${nomeDi(c)}${liberi[i] ? '' : ` ${i + 1}`}`, avatar: `bot-${c}` }
  })
}
const nomeDi = (c: Chi) => (c in BOTS ? (BOTS[c as BotLevel].corto ?? BOTS[c as BotLevel].name) : MOODS[c as BotMood].name)

type Posto = { kind: string; name: string; avatar?: string; mood?: MoodChoice; sorpresa?: boolean }
/**
 * "A sorpresa": a ogni partita si siede un personaggio diverso, con la sua faccia, il suo nome e il suo carattere.
 * Lo decide il seme, quindi alla rivincita cambia e online è lo stesso per tutti. Prima i caratteri che valgono nel gioco
 * (senza gioco, nei tornei, tutti), poi chi è libero. `sorpresa` resta segnato: così la partita dopo si pesca di nuovo.
 */
export function siedono<P extends Posto | null>(seats: P[], seed: number, game?: GameId): P[] {
  const pesca = (s: P) => s?.kind === 'bot' && (s.mood === 'sorpresa' || !!s.sorpresa)
  if (!seats.some(pesca)) return seats
  const presi = new Set(seats.filter((s) => s && !pesca(s)).map((s) => s!.avatar))
  const adatti = game ? (GAME_MOODS[game] ?? []) : ALL_MOODS
  const caso = (c: Chi) => hashString(`sorpresa-${seed}-${c}`)
  const fila = TUTTI.filter((c) => !presi.has(`bot-${c}`)).sort((a, b) => Number(adatti.includes(b as BotMood)) - Number(adatti.includes(a as BotMood)) || caso(a) - caso(b))
  let i = 0
  return seats.map((s) => {
    if (!pesca(s)) return s
    const c = fila[i++ % fila.length], { mood: _via, ...resto } = s!
    return { ...resto, name: nomeDi(c), avatar: `bot-${c}`, sorpresa: true, ...(c in BOTS ? {} : { mood: c as BotMood }) } as unknown as P
  })
}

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

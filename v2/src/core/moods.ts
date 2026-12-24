import type { BotLevel } from './brand'
import type { GameId } from './engine'
import { hashString } from './rng'

/**
 * Carattere dei bot: si sceglie a parte dal livello e non è obbligatorio (senza, il bot gioca come sempre).
 * Il livello dice quanto è bravo, il carattere come gioca.
 */
export type BotMood = 'prudente' | 'spericolato' | 'bugiardo'
/** quello che si sceglie: 'sorpresa' ne pesca uno a caso a ogni partita */
export type MoodChoice = BotMood | 'sorpresa'

/** momenti in cui un bot può parlare. Mai frasi che dicono se sta bluffando davvero. */
export type TalkKind = 'inizio' | 'gioca' | 'punta' | 'accusa' | 'carta' | 'sto' | 'vince' | 'perde'

export const MOODS: Record<BotMood, { label: string; emoji: string; name: string; /** per i tavoli con più bot: resta spazio per il numero */ short: string; text: string; quote: string; lines: Record<TalkKind, string[]> }> = {
  prudente: {
    label: 'Prudente',
    emoji: '🛡️',
    name: 'Zia Cautela',
    short: 'Cautela',
    text: 'Rischia poco e aspetta il tuo errore.',
    quote: 'Chi va piano arriva a riscuotere.',
    lines: {
      inizio: ['Con calma, eh.', 'Io non ho fretta.', 'Prima guardo, poi gioco.'],
      gioca: ['Pianino pianino…', 'Meglio non strafare.', 'Vado sul sicuro.'],
      punta: ['Poco, ma buono.', 'Non mi allargo.', 'Il minimo indispensabile.'],
      accusa: ['Questa non mi torna.', 'Fammi controllare…', 'Mi sa che esageri.'],
      carta: ['Solo una, piccola.', 'Oddio, va bene, una.'],
      sto: ['Mi accontento.', 'Per me va bene così.', 'Non si sa mai.'],
      vince: ['La pazienza paga.', 'Visto? Senza correre.'],
      perde: ['Lo sapevo, ho rischiato troppo.', 'La prossima volta resto a casa.'],
    },
  },
  spericolato: {
    label: 'Spericolato',
    emoji: '🔥',
    name: 'Cugino All-In',
    short: 'All-In',
    text: 'Attacca sempre e rischia volentieri.',
    quote: 'Se non rischi, che sei venuto a fare?',
    lines: {
      inizio: ['Si va a tutta!', 'Oggi sbanco.', 'Tenetevi forte!'],
      gioca: ['Boom!', 'E andiamo!', 'Tutto dentro!'],
      punta: ['Alzo!', 'Troppo poco per me.', 'Chi mi ferma?'],
      accusa: ['Ma quando mai!', 'Scopri, scopri!', 'Non ci casco!'],
      carta: ['Ancora! Ancora!', 'Un’altra, dai!'],
      sto: ['Mi fermo, ma mi costa.', 'Ok, adesso tocca a voi.'],
      vince: ['Ve l’avevo detto!', 'Chi non risica non rosica!'],
      perde: ['Rifacciamo, doppio o niente!', 'È stato bellissimo lo stesso.'],
    },
  },
  bugiardo: {
    label: 'Bugiardo',
    emoji: '🎭',
    name: 'Don Frottola',
    short: 'Frottola',
    text: 'Bluffa spesso e cerca di confonderti.',
    quote: 'Io? Mai detta una bugia in vita mia.',
    lines: {
      inizio: ['Giuro che gioco pulito.', 'Fidati di me.', 'Oggi solo verità.'],
      gioca: ['Guarda che faccia onesta.', 'Tutto regolare.', 'Parola mia.'],
      punta: ['Giuro su mia nonna.', 'Mai stato così sincero.', 'Fidati, dai.'],
      accusa: ['Tra bugiardi ci si riconosce.', 'A me non la racconti.'],
      carta: ['Una carta, per amicizia.', 'Mi serve proprio questa… forse.'],
      sto: ['Ho un punto che non ti dico.', 'Vai pure tu. Pensaci bene.'],
      vince: ['Non ho barato. Quasi.', 'La verità vince sempre, no?'],
      perde: ['Vi ho fatto vincere io.', 'Tutto calcolato.'],
    },
  },
}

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

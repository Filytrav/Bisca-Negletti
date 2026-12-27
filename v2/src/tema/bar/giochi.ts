import type { BotLevel } from '../tipi.ts'

/** I giochi e chi sta dall'altra parte del tavolo. Qui il nome del gruppo non compare: lo usano tutte e due le versioni. */
export const GIOCHI = {
  briscola: { corto: 'Briscola', classic: 'Briscola', tagline: 'Carichi, lisci e briscole' },
  scopa: { corto: 'Scopa', classic: 'Scopa', tagline: 'Settebello, primiera e scope' },
  tressette: { corto: 'Tressette', classic: 'Tressette', tagline: 'Tre, due, asso e l’ultima' },
  settemezzo: { corto: 'Sette e mezzo', classic: 'Sette e mezzo', tagline: 'Matta, banco e sballati' },
  tombola: { corto: 'Tombola', classic: 'Tombola', tagline: 'Ambo, terno e smorfia' },
  blackjack: { corto: 'Blackjack', classic: 'Blackjack', tagline: 'Ventuno o niente' },
  dama: { corto: 'Dama', classic: 'Dama italiana', tagline: 'Presa obbligatoria, niente pietà' },
  forza4: { corto: 'Forza 4', classic: 'Forza 4', tagline: 'Quattro in fila e sei leggenda' },
  dadi: { corto: 'Dadi', classic: 'Dadi bugiardi', tagline: 'Bicchieri coperti, facce di bronzo' },
  bugie: { corto: 'Bugie', classic: 'Carte bugiarde', tagline: 'Tre Re. Fidati.' },
  rubamazzo: { corto: 'Rubamazzo', classic: 'Rubamazzo', tagline: 'Quel mazzetto era tuo. Era.' },
  chiamata: { corto: 'Chiamata', classic: 'Briscola chiamata', tagline: 'In cinque, e il compagno è un mistero' },
  navale: { corto: 'Battaglia', classic: 'Battaglia navale', tagline: 'Colpito. Affondato. Bullizzato.' },
  memory: { corto: 'Memory', classic: 'Memory', tagline: 'Chi si ricorda, vince. Chi no, offre.' },
  intesa: { corto: 'Intesa', classic: 'Intesa', tagline: 'Una parola a testa, e che Dio ce la mandi buona' },
} as const

export const BOTS: Record<BotLevel, { name: string; /** nome corto, quando al tavolo sono in tanti */ corto?: string; quote: string }> = {
  facile: { name: 'Zio Lag', quote: 'Scusate, mi si è bloccato il controller.' },
  medio: { name: 'Nonna Ping', quote: 'Ai miei tempi si giocava con 300 di ping.' },
  difficile: { name: 'Il Professore Glitch', corto: 'Prof. Glitch', quote: 'Ho già calcolato le tue prossime tre mosse.' },
}

/** chi sta al bancone, estrae i numeri della Tombola e tiene il banco */
export const BANCO = 'Don Fiches'

type Gioco = (typeof GIOCHI)[keyof typeof GIOCHI]
/** i nomi dei giochi come li vuole una versione */
export const conNome = (nome: (g: Gioco) => string) =>
  Object.fromEntries(Object.entries(GIOCHI).map(([id, g]) => [id, { ...g, name: nome(g) }])) as unknown as { [K in keyof typeof GIOCHI]: { name: string; classic: (typeof GIOCHI)[K]['classic']; tagline: string } }

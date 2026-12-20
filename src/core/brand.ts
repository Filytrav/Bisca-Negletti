/**
 * Tutti i nomi "di lore" in un posto solo: cambia qui per rinominare sito, giochi e bot.
 */
export const BRAND = {
  siteName: 'La Bisca dei Negletti',
  shortName: 'Bisca Negletti',
  tagline: 'Carte, dadi, dama e battaglie navali per Negletti veri. Con la crew o contro i bot.',
  logo: 'brand/negletti-512.png',
}

export const GAME_NAMES = {
  briscola: { name: 'Briscola dei Negletti', classic: 'Briscola', tagline: 'Carichi, lisci e briscole' },
  scopa: { name: 'Scopa dei Negletti', classic: 'Scopa', tagline: 'Settebello, primiera e scope' },
  tressette: { name: 'Tressette dei Negletti', classic: 'Tressette', tagline: 'Tre, due, asso e l’ultima' },
  settemezzo: { name: 'Sette e mezzo dei Negletti', classic: 'Sette e mezzo', tagline: 'Matta, banco e sballati' },
  tombola: { name: 'Tombola dei Negletti', classic: 'Tombola', tagline: 'Ambo, terno e smorfia' },
  blackjack: { name: 'Blackjack dei Negletti', classic: 'Blackjack', tagline: 'Ventuno o niente' },
  dama: { name: 'Dama dei Negletti', classic: 'Dama italiana', tagline: 'Presa obbligatoria, niente pietà' },
  forza4: { name: 'Forza 4 dei Negletti', classic: 'Forza 4', tagline: 'Quattro in fila e sei leggenda' },
  dadi: { name: 'Dadi dei Negletti', classic: 'Dadi bugiardi', tagline: 'Bicchieri coperti, facce di bronzo' },
  bugie: { name: 'Bugie dei Negletti', classic: 'Carte bugiarde', tagline: 'Tre Re. Fidati.' },
  rubamazzo: { name: 'Rubamazzo dei Negletti', classic: 'Rubamazzo', tagline: 'Quel mazzetto era tuo. Era.' },
  chiamata: { name: 'Chiamata dei Negletti', classic: 'Briscola chiamata', tagline: 'In cinque, e il compagno è un mistero' },
  navale: { name: 'Battaglia dei Negletti', classic: 'Battaglia navale', tagline: 'Colpito. Affondato. Bullizzato.' },
  memory: { name: 'Memory dei Negletti', classic: 'Memory', tagline: 'Chi si ricorda, vince. Chi no, offre.' },
  intesa: { name: 'Intesa dei Negletti', classic: 'Intesa', tagline: 'Una parola a testa, e che Dio ce la mandi buona' },
} as const

export type BotLevel = 'facile' | 'medio' | 'difficile'

export const BOTS: Record<BotLevel, { name: string; quote: string }> = {
  facile: { name: 'Zio Lag', quote: 'Scusate, mi si è bloccato il controller.' },
  medio: { name: 'Nonna Ping', quote: 'Ai miei tempi si giocava con 300 di ping.' },
  difficile: { name: 'Il Professore Glitch', quote: 'Ho già calcolato le tue prossime tre mosse.' },
}

export const LOSE_LINES = [
  'Negletto anche stavolta.',
  'Rage quit consentito.',
  'GG, ma non troppo.',
  'Il lag non è una scusa. Forse.',
  'Ritenta, campione.',
]

export const WIN_LINES = ['GG EZ.', 'Re della Bisca.', 'Negletto ma imbattibile.', 'Flawless victory.']

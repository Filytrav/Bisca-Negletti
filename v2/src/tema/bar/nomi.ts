import type { BotLevel } from '../tipi.ts'

/** Tutti i nomi della Bisca: gruppo, sito, giochi, personaggi e frasi di fine partita. */
const GRUPPO = 'Negletti'
const DEI = `dei ${GRUPPO}`
const LOCALE = 'La Bisca'

export const BRAND = {
  /** come si chiamano quelli del gruppo, e la coda dei nomi: "Briscola dei Negletti" */
  gruppo: GRUPPO,
  dei: DEI,
  /** uno del gruppo: "Benvenuto, Negletto" */
  uno: 'Negletto',
  /** il locale, da solo (prima riga del titolo) e nelle frasi: "Numeri della Bisca" */
  locale: LOCALE,
  delLocale: 'della Bisca',
  nelLocale: 'nella Bisca',
  alLocale: 'alla Bisca',
  siteName: `${LOCALE} ${DEI}`,
  shortName: `Bisca ${GRUPPO}`,
  tagline: 'Carte, dadi, dama e battaglie navali per Negletti veri. Con la crew o contro i bot.',
  logo: 'brand/negletti-512.png',
  /** colore della barra del telefono e dello sfondo mentre si apre (index.html e manifest) */
  sfondo: '#1d1411',
  /** testo dell'anteprima quando si manda il link */
  descrizione: `Carte, dadi, dama e altri giochi ${DEI}, online con la crew o contro i bot.`,
  invito: 'Ti hanno invitato al tavolo: Briscola, Scopa, Dama e altri 12 giochi al bar, con la crew o contro i bot.',
  sito: 'https://filytrav.github.io/Bisca-Negletti/',
}

export const GAME_NAMES = {
  briscola: { name: `Briscola ${DEI}`, classic: 'Briscola', tagline: 'Carichi, lisci e briscole' },
  scopa: { name: `Scopa ${DEI}`, classic: 'Scopa', tagline: 'Settebello, primiera e scope' },
  tressette: { name: `Tressette ${DEI}`, classic: 'Tressette', tagline: 'Tre, due, asso e l’ultima' },
  settemezzo: { name: `Sette e mezzo ${DEI}`, classic: 'Sette e mezzo', tagline: 'Matta, banco e sballati' },
  tombola: { name: `Tombola ${DEI}`, classic: 'Tombola', tagline: 'Ambo, terno e smorfia' },
  blackjack: { name: `Blackjack ${DEI}`, classic: 'Blackjack', tagline: 'Ventuno o niente' },
  dama: { name: `Dama ${DEI}`, classic: 'Dama italiana', tagline: 'Presa obbligatoria, niente pietà' },
  forza4: { name: `Forza 4 ${DEI}`, classic: 'Forza 4', tagline: 'Quattro in fila e sei leggenda' },
  dadi: { name: `Dadi ${DEI}`, classic: 'Dadi bugiardi', tagline: 'Bicchieri coperti, facce di bronzo' },
  bugie: { name: `Bugie ${DEI}`, classic: 'Carte bugiarde', tagline: 'Tre Re. Fidati.' },
  rubamazzo: { name: `Rubamazzo ${DEI}`, classic: 'Rubamazzo', tagline: 'Quel mazzetto era tuo. Era.' },
  chiamata: { name: `Chiamata ${DEI}`, classic: 'Briscola chiamata', tagline: 'In cinque, e il compagno è un mistero' },
  navale: { name: `Battaglia ${DEI}`, classic: 'Battaglia navale', tagline: 'Colpito. Affondato. Bullizzato.' },
  memory: { name: `Memory ${DEI}`, classic: 'Memory', tagline: 'Chi si ricorda, vince. Chi no, offre.' },
  intesa: { name: `Intesa ${DEI}`, classic: 'Intesa', tagline: 'Una parola a testa, e che Dio ce la mandi buona' },
} as const

export const BOTS: Record<BotLevel, { name: string; /** nome corto, quando al tavolo sono in tanti */ corto?: string; quote: string }> = {
  facile: { name: 'Zio Lag', quote: 'Scusate, mi si è bloccato il controller.' },
  medio: { name: 'Nonna Ping', quote: 'Ai miei tempi si giocava con 300 di ping.' },
  difficile: { name: 'Il Professore Glitch', corto: 'Prof. Glitch', quote: 'Ho già calcolato le tue prossime tre mosse.' },
}

export const LOSE_LINES = [
  'Negletto anche stavolta.',
  'Rage quit consentito.',
  'GG, ma non troppo.',
  'Il lag non è una scusa. Forse.',
  'Ritenta, campione.',
]

export const WIN_LINES = ['GG EZ.', 'Re della Bisca.', 'Negletto ma imbattibile.', 'Flawless victory.']

/** chi sta al bancone, estrae i numeri della Tombola e tiene il banco */
export const BANCO = 'Don Fiches'

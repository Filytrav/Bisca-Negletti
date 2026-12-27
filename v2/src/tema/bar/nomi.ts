import { conNome } from './giochi.ts'

export { BANCO, BOTS } from './giochi.ts'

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
  /** "Consiglio da Negletto", nelle regole */
  daUno: 'da Negletto',
  /** la medaglia di chi platina tutto, e il dorso di chi ne platina 8 */
  definitivo: 'Il Negletto definitivo',
  leggenda: 'Leggenda Negletta',
  /** il locale, da solo (prima riga del titolo) e nelle frasi: "Numeri della Bisca" */
  locale: LOCALE,
  delLocale: 'della Bisca',
  nelLocale: 'nella Bisca',
  alLocale: 'alla Bisca',
  siteName: `${LOCALE} ${DEI}`,
  shortName: `Bisca ${GRUPPO}`,
  tagline: 'Carte, dadi, dama e battaglie navali per Negletti veri. Con gli amici o contro i bot.',
  logo: 'brand/negletti-512.png',
  /** colore della barra del telefono e dello sfondo mentre si apre (index.html e manifest) */
  sfondo: '#1d1411',
  /** testo dell'anteprima quando si manda il link */
  descrizione: `Carte, dadi, dama e altri giochi ${DEI}, online con gli amici o contro i bot.`,
  invito: 'Ti hanno invitato al tavolo: Briscola, Scopa, Dama e altri 12 giochi al bar, con gli amici o contro i bot.',
  /** coda interna degli account con nick e password: non si vede mai, e non si cambia più dopo il primo account */
  dominio: 'negletti.app',
  sito: 'https://filytrav.github.io/Bisca-Negletti/',
}

/** il nome per intero ha la coda del gruppo: "Briscola dei Negletti" */
export const GAME_NAMES = conNome((g) => `${g.corto} ${DEI}`)

export const LOSE_LINES = [
  'Negletto anche stavolta.',
  'Rage quit consentito.',
  'GG, ma non troppo.',
  'Il lag non è una scusa. Forse.',
  'Ritenta, campione.',
]

export const WIN_LINES = ['GG EZ.', 'Re della Bisca.', 'Negletto ma imbattibile.', 'Flawless victory.']

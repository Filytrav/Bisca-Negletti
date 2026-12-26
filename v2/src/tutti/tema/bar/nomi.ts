import { conNome } from '../../../tema/bar/giochi.ts'

export { BANCO, BOTS } from '../../../tema/bar/giochi.ts'

/**
 * I nomi della versione per tutti. PROVVISORI: si decidono insieme a Filippo, e si cambiano solo qui.
 * Quello che resta uguale alla nostra (giochi, personaggi) arriva da src/tema/bar/giochi.ts.
 */
const GRUPPO = 'Senza Nome'
const DEI = GRUPPO
const LOCALE = 'Il Bar'

export const BRAND: typeof import('../../../tema/bar/nomi.ts').BRAND = {
  gruppo: GRUPPO,
  dei: DEI,
  uno: 'Senza Nome',
  daUno: 'da esperto',
  definitivo: 'Re del bar',
  leggenda: 'Leggenda del bar',
  locale: LOCALE,
  delLocale: 'del Bar',
  nelLocale: 'nel Bar',
  alLocale: 'al Bar',
  siteName: `${LOCALE} ${DEI}`,
  shortName: LOCALE,
  tagline: 'Carte, dadi, dama e battaglie navali al bancone. Con gli amici o contro i bot.',
  logo: 'brand/logo-512.png',
  sfondo: '#1d1411',
  descrizione: 'Carte, dadi, dama e altri giochi da bar, online con gli amici o contro i bot.',
  invito: 'Ti hanno invitato al tavolo: Briscola, Scopa, Dama e tanti altri giochi da bar, con gli amici o contro i bot.',
  // da decidere col nome: il primo account che si crea lo fissa per sempre
  dominio: 'giocatori.invalid',
  sito: 'https://esempio.invalid/',
}

/** al gioco basta il suo nome: "Briscola", non "Briscola di qualcuno" */
export const GAME_NAMES = conNome((g) => g.classic)

export const LOSE_LINES = ['Anche stavolta niente.', 'Rage quit consentito.', 'GG, ma non troppo.', 'Il lag non è una scusa. Forse.', 'Ritenta, campione.']
export const WIN_LINES = ['GG EZ.', 'Re del bar.', 'Imbattibile.', 'Flawless victory.']

/**
 * Chi c'è dietro al gioco. Questo file si può cambiare quando si vuole: esce da solo in Crediti e Privacy.
 * Per ringraziare qualcuno: una riga in più in GRAZIE, tra le parentesi quadre. Esce un manifesto appeso al muro dei Crediti.
 * "per" e "ritratto" si possono anche togliere; il ritratto è uno dei personaggi (a1…a16), senza c'è il logo.
 *
 *   { nome: 'Mario Rossi', per: 'prove online e idee', ritratto: 'a4' },
 */
export const GRAZIE: { nome: string; per?: string; ritratto?: string }[] = [
  { nome: 'Calogero Di Pane Masi', per: 'idee, prove, grafica e scelte sui giochi', ritratto: 'a6' },
  { nome: 'Antonino Ricciardo Calderaro', per: 'prove, grafica e scelte sui giochi', ritratto: 'a10' },
]
/** quello che spetta a chi sta sui manifesti */
export const RICOMPENSA = 'caffè pagato a vita'

/** due parole su come è nato il gioco, sul foglio sotto ai manifesti. Vuota: il foglio non c'è */
export const COME_E_NATA = ''

/** nome e cognome di chi fa il gioco, come li vuole scritti */
export const AUTORE = 'Filippo Emanuele Travaglia'

/** casella di posta del gioco. Questa è d'esempio e non arriva a nessuno: finché resta, l'uscita si ferma (strumenti/sito.mjs) */
export const CONTATTO = 'bisca@example.com'

import type { BotLevel } from './brand'
import type { BotMood } from './moods'
import { hashString } from './rng'

/**
 * I bot si parlano tra loro, come al bar. Mai consigli e mai indizi sulle carte che hanno in mano.
 * Tutto dipende da seme e numero della mossa: online le sentono uguali tutti.
 */
export type Chi = BotLevel | BotMood
export interface Dialogo {
  /** chi parla per primo e chi risponde */
  tra: [Chi, Chi]
  /** le battute si alternano: prima lui, poi l'altro */
  b: string[]
  /** faccia di chi ascolta l'ultima battuta */
  fine?: 'ride' | 'offeso'
}

export const DIALOGHI: Dialogo[] = [
  // Zio Lag e Nonna Ping
  { tra: ['facile', 'medio'], b: ['Nonna, ti è caduta una carta.', 'Dove, tesoro?', 'Niente, volevo vedere le tue.', 'Lag, arrivi tardi pure a guardare.'], fine: 'offeso' },
  { tra: ['medio', 'facile'], b: ['Lag, tocca a te da un’ora.', 'A me risulta un secondo.', 'Risulta male, tesoro.'], fine: 'offeso' },
  { tra: ['medio', 'facile'], b: ['Hai mangiato?', 'Sta caricando il panino.', 'Povero figlio.'] },
  // Zio Lag e Prof. Glitch
  { tra: ['facile', 'difficile'], b: ['Prof, chi vince stasera?', 'Io, al 97 per cento.', 'E il 3 che avanza?', 'Cortesia.'], fine: 'offeso' },
  { tra: ['difficile', 'facile'], b: ['Hai otto secondi di ritardo.', 'Nel 2009 ne avevo dodici.', 'Un progresso notevole.'], fine: 'ride' },
  // Nonna Ping e Prof. Glitch
  { tra: ['difficile', 'medio'], b: ['Nonna, il metodo vuole rigore.', 'Io uso il mattarello.', 'Metodo valido.'], fine: 'ride' },
  { tra: ['medio', 'difficile'], b: ['Prof, copriti che è freddo.', 'Il camice è termico.', 'È un lenzuolo, tesoro.'], fine: 'offeso' },
  // Zia Cautela
  { tra: ['prudente', 'medio'], b: ['Ping, chiudi la porta che fa corrente.', 'È già chiusa.', 'Allora chiudila meglio.'] },
  { tra: ['prudente', 'facile'], b: ['Lag, vai piano.', 'Più piano di così mi scollego.', 'Ecco, bravo.'], fine: 'ride' },
  { tra: ['difficile', 'prudente'], b: ['La fortuna non esiste.', 'Io intanto tocco ferro.', 'Statisticamente non serve.', 'E io tocco lo stesso.'] },
  // Cugino All-In
  { tra: ['spericolato', 'prudente'], b: ['Zia, mi presti venti euro?', 'Ti ho prestato la macchina.', 'Appunto, servono per la macchina.'], fine: 'offeso' },
  { tra: ['prudente', 'spericolato'], b: ['Metti giù quei gomiti.', 'Zia, è la mia mossa speciale.', 'È maleducazione.'], fine: 'offeso' },
  { tra: ['spericolato', 'medio'], b: ['Nonna, punto tutto!', 'Non si punta niente, qui.', 'Allora punto il doppio!'], fine: 'offeso' },
  { tra: ['difficile', 'spericolato'], b: ['Hai mai letto le regole?', 'Aspetto che esca il film.', 'Ne soffro.'], fine: 'ride' },
  { tra: ['spericolato', 'facile'], b: ['Zio, sei un fulmine!', 'Grazie!', 'Era ironico.', 'Arrivato adesso.'], fine: 'ride' },
  // Don Frottola
  { tra: ['bugiardo', 'medio'], b: ['Da giovane ho battuto un campione.', 'Sì, a rubamazzo, e aveva sei anni.', 'Era molto alto.'], fine: 'ride' },
  { tra: ['bugiardo', 'prudente'], b: ['Signora, di me si può fidare.', 'L’ultima volta mi è sparito l’ombrello.', 'Lo sto custodendo.'], fine: 'offeso' },
  { tra: ['difficile', 'bugiardo'], b: ['Lei mente nel 100% dei casi.', 'Non è vero.', 'Ecco, 101.'], fine: 'offeso' },
  { tra: ['bugiardo', 'spericolato'], b: ['Ti vendo il segreto per vincere.', 'Quanto vuoi?', 'Un caffè.', 'Due! Rilancio!'], fine: 'ride' },
  { tra: ['bugiardo', 'facile'], b: ['Zio, la tua linea va benissimo.', 'Davvero?', 'No.'], fine: 'offeso' },
  // stesso personaggio, due sedie
  { tra: ['facile', 'facile'], b: ['Ma tu chi sei?', 'Sono te, con un po’ di ritardo.', 'Ah, ecco perché.'], fine: 'ride' },
  { tra: ['medio', 'medio'], b: ['Bella quella maglia.', 'L’ho fatta io.', 'Anch’io.'], fine: 'ride' },
  { tra: ['difficile', 'difficile'], b: ['Lei è in errore, collega.', 'No, lei è in errore.', 'Finalmente una discussione seria.'] },
  { tra: ['prudente', 'prudente'], b: ['Prego, prima lei.', 'No no, si figuri.', 'Ci faranno chiudere il bar.'] },
  { tra: ['spericolato', 'spericolato'], b: ['Tutto!', 'Il doppio di tutto!', 'Mi piaci, cugino.'], fine: 'ride' },
  { tra: ['bugiardo', 'bugiardo'], b: ['Io dico sempre la verità.', 'Io pure.', 'Che bella serata tra gente onesta.'], fine: 'ride' },
]

/** ogni quante mosse può partire una chiacchierata */
const OGNI = 18
/** la chiacchierata che comincia dopo questa mossa, o niente. `chi` ha un posto vuoto per le persone e per chi non si deve scoprire. */
export function dialogoAt(chi: (Chi | null)[], seed: number, at: number): { posti: [number, number]; d: Dialogo } | null {
  const giro = Math.floor(at / OGNI)
  if (giro > 3 || at % OGNI !== 5 + (hashString(`quando-${seed}-${giro}`) % 10) || hashString(`parlano-${seed}-${giro}`) % 10 > 6) return null
  const buoni: { posti: [number, number]; d: Dialogo }[] = []
  for (const d of DIALOGHI)
    chi.forEach((a, i) => chi.forEach((b, j) => i !== j && a === d.tra[0] && b === d.tra[1] && buoni.push({ posti: [i, j], d })))
  // si parte da un punto a caso e si va avanti: nella stessa partita non si ripetono
  return buoni.length > giro ? buoni[(hashString(`quale-${seed}`) + giro) % buoni.length] : null
}

/* ---------------- il conto in sospeso ---------------- */
type Conto = { sopra: string[]; sotto: string[]; pari: string[] }
/** come ti accoglie chi se lo ricorda: {io} sono le sue vittorie, {tu} le tue */
const CONTO: Record<Chi, Conto> = {
  facile: { sopra: ['Siamo {io} a {tu} per me. Appena si aggiorna.'], sotto: ['{tu} a {io} per te. Era la linea.', 'Ancora tu? {tu} a {io}, me lo ricordo.'], pari: ['{tu} pari. Connessi alla pari.'] },
  medio: { sopra: ['{io} a {tu} per la nonna, tesoro.', 'Sei qui per la rivincita? Siamo {io} a {tu}.'], sotto: ['{tu} a {io}. Stasera niente biscotti.', 'Ti ho lasciato vincere: {tu} a {io}.'], pari: ['{tu} pari. Vediamo chi sparecchia.'] },
  difficile: { sopra: ['{io} a {tu}. I dati parlano chiaro.'], sotto: ['{tu} a {io}. Campione non significativo.', '{tu} a {io}: anomalia da correggere.'], pari: ['{tu} pari. Equilibrio instabile.'] },
  prudente: { sopra: ['{io} a {tu} per me. Non mi monto la testa.'], sotto: ['{tu} a {io}. Io intanto lo segno.'], pari: ['{tu} pari. Lasciamo tutto così?'] },
  spericolato: { sopra: ['{io} a {tu}! Raddoppiamo?'], sotto: ['{tu} a {io}? Stasera ribalto tutto!'], pari: ['{tu} pari! Chi perde paga da bere!'] },
  bugiardo: { sopra: ['Siamo {io} a {tu}, e stavolta è vero.'], sotto: ['Siamo dieci a zero per me. Come {tu} a {io}?'], pari: ['{tu} pari, ma io ero distratto.'] },
}
/** [vinte da te, vinte da lui] */
export function fraseConto(chi: Chi, [tu, lui]: [number, number], seed: number): string {
  const l = CONTO[chi][lui > tu ? 'sopra' : lui < tu ? 'sotto' : 'pari']
  return l[hashString(`conto-${seed}`) % l.length].replace('{tu}', `${tu}`).replace('{io}', `${lui}`)
}

import type { BotLevel } from './brand'
import type { BotMood, TalkKind } from './moods'
import { hashString } from './rng'

/**
 * Il modo di parlare dei bot. Poche frasi corte, mai consigli e mai indizi sulle carte che hanno.
 * Come per i caratteri, tutto dipende da seme e numero della mossa: online le vedono uguali tutti.
 */
type Voce = { inizio: string[]; gioca: string[]; bene: string[]; male: string[] }

export const VOCI: Record<BotLevel, Voce> = {
  facile: {
    inizio: ['Mi sentite? Mi vedete?', 'Un attimo, sto caricando.', 'Oggi la linea va benissimo.'],
    gioca: ['Aspetta… ecco.', 'Scusate il ritardo.', 'Ecco, è partita.', 'L’avevo giocata un minuto fa.'],
    bene: ['Visto? Zero ritardo!', 'Arrivata in tempo!', 'Con la linea buona non mi ferma nessuno!'],
    male: ['Colpa del router!', 'Mi è saltata la linea!', 'No, avevo schiacciato l’altra!'],
  },
  medio: {
    inizio: ['Vi ho portato i biscotti.', 'Fate i bravi, che vi vedo.', 'Chi vuole il caffè?'],
    gioca: ['Questa te la regala la nonna.', 'Hai mangiato, oggi?', 'Senza occhiali, eh.', 'Tieni, tesoro.'],
    bene: ['Eh, l’esperienza…', 'Grazie, tesoro.', 'La nonna ne sa una più di voi.'],
    male: ['Alla nonna, poi!', 'Ma guarda che educazione!', 'E io che ti facevo le lasagne.'],
  },
  difficile: {
    inizio: ['Cominciamo la lezione.', 'Prendete appunti.', 'Ho già fatto i conti.'],
    gioca: ['Come volevasi dimostrare.', 'Procediamo.', 'Statisticamente corretto.', 'Segue dal teorema.'],
    bene: ['Era nei calcoli.', 'Elementare.', 'Voto: dieci.'],
    male: ['Anomalia statistica.', 'Devo rivedere il modello.', 'Impossibile. Ricalcolo.'],
  },
}
/** chi ha un carattere commenta a modo suo le prese grosse (le altre frasi sono in moods.ts) */
export const VOCI_CARATTERE: Record<BotMood, Pick<Voce, 'bene' | 'male'>> = {
  prudente: { bene: ['Piano piano si arriva.', 'Che bellezza, senza correre.'], male: ['Ahia, lo sapevo.', 'Dovevo starmene buona.'] },
  spericolato: { bene: ['Boom, tutto mio!', 'Ancora, ancora!'], male: ['La prossima la raddoppio!', 'Mi sto solo scaldando.'] },
  bugiardo: { bene: ['Fortuna, giuro.', 'Non guardatemi così.'], male: ['Era tutto previsto.', 'Ve l’ho lasciata io.'] },
}

const pesca = (lista: string[], chiave: string, quanto: number) => {
  const h = hashString(chiave)
  return (h % 1000) / 1000 < quanto ? lista[Math.floor(h / 1000) % lista.length] : null
}
/** frase di un bot senza carattere dopo la sua mossa, o niente */
export function voceAt(level: BotLevel, kind: TalkKind, seed: number, at: number): string | null {
  if (kind === 'inizio') return pesca(VOCI[level].inizio, `voce-${seed}-inizio`, 1)
  return kind === 'gioca' ? pesca(VOCI[level].gioca, `voce-${seed}-${at}`, 0.08) : null
}
/** commento a una presa grossa, o niente */
export const commentoAt = (chi: { level: BotLevel; mood?: BotMood }, bene: boolean, seed: number, at: number) =>
  pesca((chi.mood ? VOCI_CARATTERE[chi.mood] : VOCI[chi.level])[bene ? 'bene' : 'male'], `commento-${seed}-${at}`, 0.4)
/** chi commenta, tra più bot */
export const chiCommenta = (bot: number[], seed: number, at: number) => bot[hashString(`chi-${seed}-${at}`) % bot.length]

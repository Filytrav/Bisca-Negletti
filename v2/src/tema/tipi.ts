/** Che forma hanno i pezzi di un tema: chi ne scrive uno nuovo riempie questi. */
export type BotLevel = 'facile' | 'medio' | 'difficile'
export type BotMood = 'prudente' | 'spericolato' | 'bugiardo'
/** momenti in cui un bot può parlare. Mai frasi che dicono se sta bluffando davvero. */
export type TalkKind = 'inizio' | 'gioca' | 'punta' | 'accusa' | 'carta' | 'sto' | 'vince' | 'perde'
export type Caratteri = Record<BotMood, { label: string; emoji: string; name: string; /** per i tavoli con più bot: resta spazio per il numero */ short: string; text: string; quote: string; lines: Record<TalkKind, string[]> }>
export type Voce = { inizio: string[]; gioca: string[]; bene: string[]; male: string[] }
export type Chi = BotLevel | BotMood
export interface Dialogo {
  /** chi parla per primo e chi risponde */
  tra: [Chi, Chi]
  /** le battute si alternano: prima lui, poi l'altro */
  b: string[]
  /** faccia di chi ascolta l'ultima battuta */
  fine?: 'ride' | 'offeso'
}
export type Conto = { sopra: string[]; sotto: string[]; pari: string[] }

/** come cala la carta (tre/modi.ts) */
export type Modo = 'scatti' | 'piano' | 'gira' | 'sbatte' | 'esita' | 'lancia' | 'rimbalza'

/* ---------------- personaggi animati ---------------- */
export type P2 = [number, number]
export interface Vivo {
  /** centro della rotellina luminosa sul cappello (u, v), di fronte e di tre quarti */
  rotella?: [P2, P2]
  /** testa: centro e mezzi lati (u, v), di fronte e di tre quarti */
  viso: [[number, number, number, number], [number, number, number, number]]
  /** occhi: u del sinistro, u del destro, v, mezza larghezza */
  occhi: [[number, number, number, number], [number, number, number, number]]
  /** di tre quarti, se le mani non sono al solito posto: mani e punto dove stringono le carte */
  lato?: { mani: [P2, P2]; dita: [number, number, number] }
}
/** le 16 figure dell'atlante: le prime sei anche di tre quarti (+6) */
export const CALMO = 0, CHIUSI = 1, PARLA = 2, FELICE = 3, DELUSO = 4, SOSPETTOSO = 5
export const GIOCA = 12, PUGNO = 13, ESULTA = 14, DISPERATO = 15
export type Mossa = 'fermo' | 'salta' | 'balla' | 'inchino' | 'batte' | 'trema' | 'crolla' | 'offeso' | 'sprofonda' | 'sbircia' | 'guarda'
/** faccia, secondi, movimento del corpo */
export type Battuta = [faccia: number, dura: number, mossa: Mossa]
export interface Finale {
  vince: Battuta[]
  perde: Battuta[]
}
export type Intento = 'riposo' | 'carte' | 'sceglie' | 'tavolo' | 'giocatore' | 'te' | 'sistema' | 'sbuffa'
/** il carattere: come si muove quando non sta giocando */
export interface Indole {
  /** quanto fa durare le cose (1 = normale, meno = irrequieto) */
  calma: number
  /** quello che fa più volentieri */
  ama: Intento
  /** quanto sta proteso verso il tavolo */
  sporge?: number
  /** Zio Lag: ogni tanto si blocca. Prof. Glitch: ogni tanto si scompone */
  vezzo?: 'lag' | 'glitch'
}
/** il gesto che scappa a un personaggio dopo che ha dichiarato qualcosa. Arriva a caso: non dice se mente. */
export type Tic = 'sguardo' | 'fissa' | 'glitch' | 'stringe' | 'sorride' | 'dondola'

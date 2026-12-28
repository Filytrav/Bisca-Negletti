/**
 * I colori della Sera da bar per la scena 3D e per quello che si disegna a mano. Le pagine usano colori.css:
 * dove un colore c'è in tutti e due i posti, il valore deve essere lo stesso.
 */
export const TEMA = { id: 'bar', nome: 'Sera da bar', /** barra del telefono intorno al gioco */ barra: '#1d1411' }

/** mio = quello che va bene a chi guarda, suo = l'avversario */
export type Voce3D = 'mio' | 'suo' | 'terzo' | 'oro'
export const EFFETTI: Record<Voce3D, string> = { mio: '#93d6b0', suo: '#f07a55', terzo: '#c08a55', oro: '#ffc765' }
/** il colore di ogni posto al tavolo (bicchieri dei dadi, coppie di Memory) */
export const POSTI = ['#93d6b0', '#f07a55', '#ffc765', '#7fb0b8', '#9cc46a', '#e0862a']
/** i coriandoli della festa: ottone, panno e velluto */
export const CORIANDOLI = ['#ffc765', '#e0862a', '#c43d2c', '#4f9a63', '#fff0d0']
/** il fondo dei ritratti senza immagine: velluto, panno, ottone, terracotta */
export const RITRATTI = ['#d9574a', '#4f9a94', '#c98a4b', '#7fb98a', '#ffc765', '#e8853a', '#a9c15c', '#d97b6c']
/** pedine della Dama e gettoni di Forza 4: il primo è sempre chi muove per primo */
export const PEDINE = { nomi: ['Avorio', 'Rosso'], colori: ['#f0deb4', '#d2452f'], lati: ['#c9a874', '#7a1c12'] }
/** le fiche, per valore */
export const FICHE: Record<number, string> = { 1: '#eadfca', 5: '#b8392b', 10: '#2c6670', 25: '#2f7a4c', 50: '#c9762c', 100: '#231a15', 500: '#e0b04a' }
/** semi francesi: nero e rosso da carta vera, scaldati */
export const SEMI_FRANCESI = { h: '#c5342b', d: '#c5342b', c: '#2b211c', s: '#2b211c' }

/** la sala: luci, insegna, pareti e mobili */
export interface Sala {
  buio: string
  lampada: string
  /** le tre luci colorate della stanza */
  a: string
  b: string
  c: string
  muro: string
  legno: string
  /** luce calda: lampada sul panno e bordo del banco */
  caldo: string
  forza: number
  /** luce d'ambiente, cuscini degli sgabelli, sedie dei giocatori, cornici delle copertine */
  aria: string
  cuscini: [string, string]
  sedia: string
  cornice: string
  /** l'insegna alla parete */
  ottone: string
}
export const SALA: Sala = {
  buio: '#120b08', lampada: '#ffc37a', a: '#ff9d62', b: '#ffd28c', c: '#e0664f', muro: '#66473a', legno: '#5c3924', caldo: '#ffb45c', forza: 1.05,
  aria: '#ffd9b0', cuscini: ['#6b1f1c', '#23452f'], sedia: '#4a2a1a', cornice: '#3a2114', ottone: '#dda75e',
}

export interface Tappeto {
  /** immagini in public/art/tables: di traverso e, se c'è, in piedi */
  largo: string
  alto?: string
  bordo: string
  filo: string
}
/** il tavolo di tutti i giorni e quelli che si sbloccano (gli id sono in core/cosmetics.ts) */
export const TAVOLO: Tappeto = { largo: 'bar-wide', alto: 'bar', bordo: '#5a3018', filo: '#ffb347' }
export const TAVOLI: Record<string, Tappeto> = {
  velluto: { largo: 'velluto', bordo: '#4a1420', filo: '#e0b03c' },
  banco: { largo: 'banco', bordo: '#4a2a18', filo: '#d9b25c' },
  rodeo: { largo: 'rodeo', bordo: '#5a3216', filo: '#e0a03c' },
  salone: { largo: 'salone', bordo: '#3a2418', filo: '#d9b98a' },
  saloon: { largo: 'saloon', bordo: '#4e2a16', filo: '#e0a868' },
  salaoro: { largo: 'salaoro', bordo: '#3a2810', filo: '#ffd166' },
  baita: { largo: 'baita-wide', alto: 'baita', bordo: '#5c2c18', filo: '#ff5a4d' },
}

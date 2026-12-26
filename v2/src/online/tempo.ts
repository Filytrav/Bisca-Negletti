import { create } from 'zustand'
import type { GameId } from '../core/engine'
import { passati } from './attimo'

/** Tempo massimo per una mossa, in secondi: lo sceglie chi ospita. Scaduto, muove un bot al posto di chi non risponde. */
export const TEMPI: [number, string][] = [[0, 'Senza'], [30, '30 s'], [60, '1 min'], [120, '2 min']]
export const TEMPO_BASE = 120
/** la mossa può essere già in viaggio: chi ospita aspetta ancora un attimo prima di metterci il bot */
export const TEMPO_GRAZIA_MS = 1500

/** Intesa ha la sua clessidra, la Tombola la guida chi ospita, e nella Dama con l'orologio chi finisce il tempo ha già perso */
export const tempoVale = (game: GameId, opts?: Record<string, unknown>) => game !== 'intesa' && game !== 'tombola' && !(game === 'dama' && opts?.clock)

/** all'inizio c'è da vedere la moneta e le carte che si danno; coi poteri anche la spiegazione da leggere */
export const AVVIO_MS = 7000, AVVIO_POTERI_MS = 20_000

/**
 * Quanto resta (ms) a chi è di turno, uguale su tutti i telefoni: si conta con l'ora del server dell'ultima mossa,
 * non da quando il proprio tavolo è pronto. Ricaricare la pagina quindi non fa ripartire l'orologio.
 * Può venire più lungo del tempo per mossa: vuol dire che l'orologio non è ancora partito.
 * `scena`: la mossa di prima si guarda. `ripresa`: ora in cui è finito il riepilogo tra una smazzata e l'altra. `fermi`: le pause.
 */
export function restaTempo(x: { tempo: number; ultima: number; scena?: number; ripresa?: number; fermi?: [number, number][] }, ora: number) {
  const da = Math.max(x.ultima + (x.scena ?? 0), x.ripresa ?? 0)
  return x.tempo + Math.max(0, da - ora) - passati(da, ora, x.fermi)
}

/** le ore del server della partita in corso, dalla schermata della stanza: inizio e ogni mossa */
export const useOreServer = create<{ inizio?: number; mosse: (number | undefined)[]; /** chi è nella stanza adesso (uid) */ qui: string[] }>(() => ({ mosse: [], qui: [] }))

/** quanto resta a chi è di turno (ora locale della scadenza), per l'orologino in alto */
export const useTempo = create<{ fine: number | null; /** secondi pieni della mossa: finché l'orologio non parte si vedono questi */ pieno?: number; mio: boolean; /** il bot ha appena giocato per questo nome */ scaduto: string | null }>(() => ({ fine: null, mio: false, scaduto: null }))

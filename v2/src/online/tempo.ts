import { create } from 'zustand'
import type { GameId } from '../core/engine'

/** Tempo massimo per una mossa, in secondi: lo sceglie chi ospita. Scaduto, muove un bot al posto di chi non risponde. */
export const TEMPI: [number, string][] = [[0, 'Senza'], [30, '30 s'], [60, '1 min'], [120, '2 min']]
export const TEMPO_BASE = 120
/** la mossa può essere già in viaggio: chi ospita aspetta ancora un attimo prima di metterci il bot */
export const TEMPO_GRAZIA_MS = 1500

/** Intesa ha la sua clessidra, la Tombola la guida chi ospita, e nella Dama con l'orologio chi finisce il tempo ha già perso */
export const tempoVale = (game: GameId, opts?: Record<string, unknown>) => game !== 'intesa' && game !== 'tombola' && !(game === 'dama' && opts?.clock)

/** quanto resta a chi è di turno (ora locale della scadenza), per l'orologino in alto */
export const useTempo = create<{ fine: number | null; mio: boolean; /** il bot ha appena giocato per questo nome */ scaduto: string | null }>(() => ({ fine: null, mio: false, scaduto: null }))

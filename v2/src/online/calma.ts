import { create } from 'zustand'
import type { GameId } from '../core/engine'
import { useSettings } from '../core/settings'
import type { Room } from './rooms'
import { tempoVale } from './tempo'

/**
 * Partite con calma: una stanza col tempo per mossa in giorni. Ognuno apre quando può, gioca e chiude.
 * Nessuno viene sostituito perché è uscito, i posti restano presi anche in sala d'attesa, e il menu dice quando tocca a te.
 * Niente notifiche. Niente import di Firebase qui.
 */
export const GIORNO_S = 86_400
/** i tempi da giorni che si possono scegliere in una stanza */
export const TEMPI_CALMA: [number, string][] = [[GIORNO_S, '1 giorno'], [7 * GIORNO_S, '1 settimana']]

export const inCalma = (r: Pick<Room, 'tempo' | 'tour' | 'playlist' | 'daScegliere' | 'game' | 'opts'>) =>
  (r.tempo ?? 0) >= GIORNO_S && !r.tour && !r.playlist && !r.daScegliere && tempoVale(r.game, r.opts)

/** Le mie: codice → seme dell'ultima partita già contata (0 = nessuna). Stanno nelle impostazioni, così seguono l'account e nessun dispositivo conta due volte. */
export function segnaCalma(code: string, seme?: number) {
  const { calme, set } = useSettings.getState()
  if (code in calme && (seme === undefined || calme[code] === seme)) return
  set({ calme: { ...calme, [code]: seme ?? 0 } })
}
export function scordaCalma(code: string) {
  const { calme, set } = useSettings.getState()
  if (!(code in calme)) return
  const { [code]: _via, ...resto } = calme
  set({ calme: resto })
}

export type StatoCalma = 'attesa' | 'tua' | 'altri' | 'bot' | 'scaduta' | 'finita'
export interface Calma {
  code: string
  game: GameId
  poteri: boolean
  /** gli altri al tavolo */
  con: string[]
  stato: StatoCalma
  /** di chi è il turno, quando non è mio */
  chi?: string
  /** ora del server in cui scade la mossa */
  scade?: number
  /** c'è qualcosa da fare o da vedere */
  tocca: boolean
  /** partita finita: chi vuole la rivincita */
  rivincita?: string[]
  /** posti ancora liberi, in sala d'attesa */
  liberi?: number
  /** ultima cosa successa (ora del server) */
  ultima: number
}

/** le partite con calma da mostrare nel menu, quelle dove tocca a te per prime. null = non ancora lette */
export const useCalme = create<{ lista: Calma[] | null }>(() => ({ lista: null }))

/** quanto si tiene una partita finita, e una dove non succede più niente */
export const FINITA_MS = 7 * GIORNO_S * 1000, FERMA_MS = 30 * GIORNO_S * 1000
export const daButtare = (c: Calma, ora: number) => ora - c.ultima > (c.stato === 'finita' ? FINITA_MS : FERMA_MS)

/** "2 giorni", "5 ore", "20 minuti" */
export function quantoManca(ms: number) {
  const min = Math.max(1, Math.round(ms / 60_000)), ore = Math.round(min / 60), giorni = Math.round(ore / 24)
  const conta = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`
  return ore >= 36 ? conta(giorni, 'giorno', 'giorni') : min >= 90 ? conta(ore, 'ora', 'ore') : conta(min, 'minuto', 'minuti')
}

/** Rientrando si parte da dopo la mia ultima mossa: quello che hanno fatto gli altri nel frattempo lo si guarda. */
export const giaViste = (moves: Room['moves'], uid: string) => moves.slice(0, moves.reduce((k, m, i) => (m.by === uid ? i + 1 : k), 0)).map((m) => m.m)

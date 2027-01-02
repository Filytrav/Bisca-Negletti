import { useCallback, useEffect, useRef } from 'react'
import { create } from 'zustand'
import { serverNow } from '../online/clock'
import { useReplayRun } from '../core/replays'
import { useSettings } from '../core/settings'

/** Menu di pausa aperto, o avviso dello schermo stretto da leggere. Da soli o sullo stesso telefono il gioco si ferma davvero; online va avanti. */
/** cose che si possono fare solo in questo gioco: compaiono nel menu di pausa (la Dama: resa e patta) */
export interface Gesto { id: string; testo: string; nota?: string; /** prima di farlo si chiede conferma */ sicuro?: string; run: () => void }
export const useGesti = create<{ gesti: Gesto[] }>(() => ({ gesti: [] }))
export const usePausa = create<{ aperta: boolean; avviso: boolean }>(() => ({ aperta: false, avviso: false }))
/** bot e tempi si fermano finché uno dei due è aperto */
export const inPausa = (p = usePausa.getState()) => p.aperta || p.avviso

/** i momenti forti si possono fare? Non con gli Effetti leggeri, né per chi chiede meno movimento, né mentre si rivede una partita */
export const conMomenti = () => !useSettings.getState().lite && !useReplayRun.getState().active && typeof window !== 'undefined' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
/** quanto durano gli sguardi prima dell'ultima carta (tre/momenti/carte) */
export const DUELLO_MS = 2950
/** quanto dura in più il volo di una carta calata a modo suo (tre/modi) */
export const MODO_MS = 420

/** un momento forte è in scena (tre/momenti): le mosse nuove, anche quelle che arrivano da internet, aspettano la fine */
export const useFermo = create<{ fermo: boolean }>(() => ({ fermo: false }))

/**
 * Orologio dell'Intesa: con l'avviso dello schermo aperto sta fermo, poi riparte da dov'era. Online (`siFerma` falso) è sempre l'ora vera.
 * Con la pausa invece corre apposta: nella Sfida del giorno, che ha la classifica, regalerebbe tempo per pensare. Il menu lo dice.
 */
export function useOra(siFerma: boolean) {
  const o = useRef({ perso: 0, dal: null as number | null })
  useEffect(() => {
    if (!siFerma) return
    const segna = () => {
      const x = o.current, ferma = usePausa.getState().avviso
      if (ferma && x.dal === null) x.dal = serverNow()
      else if (!ferma && x.dal !== null) {
        x.perso += serverNow() - x.dal
        x.dal = null
      }
    }
    segna()
    return usePausa.subscribe(segna)
  }, [siFerma])
  return useCallback(() => (o.current.dal ?? serverNow()) - o.current.perso, [])
}

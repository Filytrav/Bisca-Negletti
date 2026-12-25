import { create } from 'zustand'
import { useReplayRun } from '../core/replays'
import { useSettings } from '../core/settings'

/** Menu di pausa aperto. Da soli o sullo stesso telefono il gioco si ferma davvero; online va avanti. */
export const usePausa = create<{ aperta: boolean }>(() => ({ aperta: false }))

/** i momenti forti si possono fare? Non con gli Effetti leggeri, né per chi chiede meno movimento, né mentre si rivede una partita */
export const conMomenti = () => !useSettings.getState().lite && !useReplayRun.getState().active && typeof window !== 'undefined' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
/** quanto durano gli sguardi prima dell'ultima carta (tre/momenti/carte) */
export const DUELLO_MS = 2950

/** un momento forte è in scena (tre/momenti): le mosse nuove, anche quelle che arrivano da internet, aspettano la fine */
export const useFermo = create<{ fermo: boolean }>(() => ({ fermo: false }))

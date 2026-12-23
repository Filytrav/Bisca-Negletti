import { useCallback, useEffect, useRef } from 'react'

/** false = partita ripresa a metà: la durata non si salva (la imposta GameView) */
let timed = true
export const setTimed = (on: boolean) => {
  timed = on
}

/** oltre le 3 ore è una partita dimenticata aperta: non si conta */
const MAX_S = 3 * 3600

/**
 * Durata della partita in corso, in secondi: parte quando si comincia a giocare e si ferma alla fine.
 * Contro i bot e col telefono che gira non conta il tempo con l'app chiusa; online sì, perché gli altri giocano.
 */
export function usePlayTime(playing: boolean) {
  const t = useRef({ start: 0, end: 0, hidden: 0, since: 0 })
  useEffect(() => {
    if (!playing) {
      t.current.end = Date.now()
      return
    }
    const hiddenNow = () => document.visibilityState === 'hidden'
    t.current = { start: Date.now(), end: 0, hidden: 0, since: hiddenNow() ? Date.now() : 0 }
    const onChange = () => {
      const x = t.current
      if (hiddenNow()) x.since ||= Date.now()
      else if (x.since) {
        x.hidden += Date.now() - x.since
        x.since = 0
      }
    }
    document.addEventListener('visibilitychange', onChange)
    return () => {
      document.removeEventListener('visibilitychange', onChange)
      // finita ad app chiusa: anche l'ultimo pezzo non si è giocato
      if (t.current.since) t.current.hidden += Date.now() - t.current.since
      t.current.since = 0
    }
  }, [playing])
  return useCallback((online: boolean): number | undefined => {
    const x = t.current
    if (!timed || !x.start) return undefined
    const s = Math.round(((x.end || Date.now()) - x.start - (online ? 0 : x.hidden)) / 1000)
    return s > 0 && s <= MAX_S ? s : undefined
  }, [])
}

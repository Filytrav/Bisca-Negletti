import { passati } from './attimo'

/** Ora del server Firebase (stimata): serve al tempo della Dama online, uguale per tutti. Niente import di Firebase qui. */
export const serverClock = { offset: 0 }
export const serverNow = () => Date.now() + serverClock.offset
/** secondi di grazia all'inizio (sfida e lancio della moneta) prima che parta l'orologio */
export const CLOCK_GRACE_MS = 7000

/**
 * Ripercorre le mosse con le loro ore del server: tempo usato da ciascuno, ora dell'ultima mossa, di chi è il turno,
 * quante mosse valgono (una mossa arrivata a tempo scaduto non conta) e chi ha perso per tempo.
 * Nella Dama il turno passa a ogni mossa. `fermi`: le pause chieste con "Un attimo", che non consumano tempo.
 */
export function replayClock(times: (number | undefined)[], count: number, startedAt: number, clockMs: number, first: number, fermi: [number, number][] = []) {
  const used = [0, 0]
  let last = startedAt + CLOCK_GRACE_MS
  let turn = first
  let valid = count
  let flagged: number | null = null
  for (let i = 0; i < count; i++) {
    const t = times[i]
    if (t === undefined) break
    const spent = passati(last, t, fermi)
    if (used[turn] + spent > clockMs) {
      flagged = turn
      valid = i
      break
    }
    used[turn] += spent
    last = Math.max(last, t)
    turn = 1 - turn
  }
  return { used, last, turn, valid, flagged }
}

import { create } from 'zustand'

/**
 * "Un attimo": online chi è seduto può fermare la partita per tutti, una volta a partita e al massimo due minuti.
 * Nella stanza c'è pause/<uid> = { da, a? } con le ore del server: chi l'ha chiesta la può chiudere prima.
 * Niente import di Firebase qui.
 */
export interface Attimo {
  da: number
  a?: number
}
export type Attimi = Record<string, Attimo>
export const ATTIMO_MS = 120_000

const fine = (x: Attimo) => Math.min(x.a ?? Infinity, x.da + ATTIMO_MS)

/** la pausa che tiene ferma la partita adesso: se due l'hanno chiesta insieme, quella che finisce dopo */
export function attimoInCorso(pause: Attimi | null | undefined, ora: number): { uid: string; fine: number } | null {
  let ultima: { uid: string; fine: number } | null = null
  for (const [uid, x] of Object.entries(pause ?? {})) if (x.da && fine(x) > ora && fine(x) > (ultima?.fine ?? 0)) ultima = { uid, fine: fine(x) }
  return ultima
}

/** tratti di tempo in cui si era fermi, in ordine e senza contare due volte le pause una sopra l'altra */
export function trattiFermi(pause: Attimi | null | undefined): [number, number][] {
  const uniti: [number, number][] = []
  for (const [da, a] of Object.values(pause ?? {}).filter((x) => x.da).map((x): [number, number] => [x.da, fine(x)]).sort((x, y) => x[0] - y[0])) {
    const prima = uniti[uniti.length - 1]
    if (prima && da <= prima[1]) prima[1] = Math.max(prima[1], a)
    else uniti.push([da, a])
  }
  return uniti
}
/** millisecondi passati davvero tra due ore, tolte le pause */
export const passati = (da: number, a: number, fermi: [number, number][] = []) => Math.max(0, a - da - fermi.reduce((t, [x, y]) => t + Math.max(0, Math.min(a, y) - Math.max(da, x)), 0))

/** lo aggiorna la schermata della stanza, lo leggono il tavolo e il menu di pausa */
export const useAttimo = create<{
  attivo: { nome: string; mio: boolean; fine: number } | null
  fermi: [number, number][]
  /** non l'ho ancora usato in questa partita */
  chiedi: (() => void) | null
  riprendi: (() => void) | null
}>(() => ({ attivo: null, fermi: [], chiedi: null, riprendi: null }))

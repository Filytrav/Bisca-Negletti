import { teamOfIn, type GameId } from './engine'
import type { ListResult } from './playlist'

/**
 * Scommesse della serata: chi guarda un gioco punta fiches finte su chi vince.
 * Le fiches valgono solo per quella serata: non si salvano da nessun'altra parte.
 */
export const BET_START = 100
/** chi resta senza fiches ne riceve comunque queste da Don Fiches per la scommessa dopo */
export const BET_GIFT = 10
/** si può puntare solo all'inizio: dopo queste mosse le scommesse sono chiuse */
export const BET_MOVES = 8

export interface Bet {
  /** posto della stanza su cui si punta (in coppia vale la coppia) */
  on: number
  /** fiches puntate */
  a: number
  /** quante volte la puntata si incassa: una per ogni squadra in gioco */
  m: number
}
/** gioco → posto di chi punta → scommessa */
export type ListBets = Record<number, Record<number, Bet> | null>

/** fiches vinte (o perse) con una scommessa; pareggio: si riprende la puntata */
export function betDelta(b: Bet, r: ListResult | null | undefined): number {
  if (!r || !r.winners?.length) return 0
  return r.winners.includes(b.on) ? b.a * (b.m - 1) : -b.a
}

/** fiches di un posto prima del gioco numero idx (senza idx: adesso) */
export function chipsOf(seat: number, bets: ListBets | null | undefined, results: (ListResult | null | undefined)[], idx = results.length): number {
  let c = BET_START
  for (let i = 0; i < idx; i++) {
    const b = bets?.[i]?.[seat]
    if (b) c += betDelta(b, results[i])
    if (c < BET_GIFT) c = BET_GIFT
  }
  return c
}

/** su chi si può puntare: un posto per squadra, con i compagni */
export function betTargets(game: GameId, lineup: number[]): { on: number; seats: number[] }[] {
  const teams = new Map<number, number[]>()
  lineup.forEach((ri, i) => {
    const t = teamOfIn(game, i, lineup.length)
    teams.set(t, [...(teams.get(t) ?? []), ri])
  })
  return [...teams.values()].map((seats) => ({ on: seats[0], seats }))
}

/** la scommessa viaggia nel posto "pronto" di chi guarda, poi l'host la registra: bet:<seme>:<posto>:<fiches> */
export const betCode = (seed: number, on: number, a: number) => `bet:${seed}:${on}:${a}`

/** legge e controlla una scommessa; null = non valida (altra partita, posto o cifra sbagliati) */
export function readBet(v: unknown, seed: number, game: GameId, lineup: number[], chips: number): Bet | null {
  if (typeof v !== 'string') return null
  const x = v.split(':')
  if (x.length !== 4 || x[0] !== 'bet' || x[1] !== String(seed)) return null
  const on = Number(x[2])
  const a = Number(x[3])
  const targets = betTargets(game, lineup)
  if (!targets.some((t) => t.on === on) || !Number.isInteger(a) || a < 1 || a > chips) return null
  return { on, a, m: targets.length }
}

import { createRng, shuffle } from './rng'

/**
 * Tabellone a eliminazione diretta degli eventi.
 * Ogni sfida è un torneo uno contro uno (la scaletta dell'evento); chi vince passa al turno dopo.
 * Le chiavi sono `r{turno}m{indice}`. Nei posti: uid, null = turno libero (bye), '?' = ancora da decidere.
 */
export interface EvMatch {
  a: string | null
  b: string | null
  winner?: string | null
  /** codice della stanza online in cui si gioca */
  room?: string
  scores?: number[]
}
export type Bracket = Record<string, EvMatch>

export const PENDING = '?'
export const key = (r: number, i: number) => `r${r}m${i}`
export const sizeFor = (n: number) => 2 ** Math.max(1, Math.ceil(Math.log2(Math.max(2, n))))
export const roundsFor = (n: number) => Math.log2(sizeFor(n))

/** Crea il primo turno (i bye contro giocatori diversi, mai bye contro bye) e fa avanzare chi ha il turno libero. */
export function makeBracket(uids: string[], seed: number): Bracket {
  const rng = createRng(seed)
  const players = shuffle([...uids], rng)
  const size = sizeFor(players.length)
  const byes = size - players.length
  const pairs: [string | null, string | null][] = []
  let p = 0
  for (let i = 0; i < size / 2; i++) pairs.push(i < byes ? [players[p++], null] : [players[p++], players[p++]])
  const order = shuffle(pairs, rng)
  const b: Bracket = {}
  order.forEach(([a, bb], i) => (b[key(0, i)] = { a, b: bb }))
  const R = Math.log2(size)
  for (let r = 1; r < R; r++) for (let i = 0; i < size / 2 ** (r + 1); i++) b[key(r, i)] = { a: PENDING, b: PENDING }
  return advance(b, size)
}

/** Riempie i turni successivi con i vincitori e chiude da solo le sfide con un turno libero. */
export function advance(br: Bracket, size: number): Bracket {
  const b: Bracket = Object.fromEntries(Object.entries(br).map(([k, m]) => [k, { ...m }]))
  const R = Math.log2(size)
  const winnerOf = (r: number, i: number) => {
    const w = b[key(r, i)]?.winner
    return w === undefined ? PENDING : w
  }
  for (let r = 0; r < R; r++) {
    for (let i = 0; i < size / 2 ** (r + 1); i++) {
      const m = b[key(r, i)]
      if (r > 0) {
        m.a = winnerOf(r - 1, 2 * i)
        m.b = winnerOf(r - 1, 2 * i + 1)
      }
      if (m.winner === undefined && m.a !== PENDING && m.b !== PENDING) {
        if (m.a === null) m.winner = m.b
        else if (m.b === null) m.winner = m.a
      }
    }
  }
  return b
}

/** Registra il vincitore di una sfida e fa avanzare il tabellone. */
export function report(br: Bracket, size: number, k: string, winner: string, scores?: number[]): Bracket {
  const m = br[k]
  if (!m || m.winner !== undefined) return br
  return advance({ ...br, [k]: { ...m, winner, ...(scores ? { scores } : {}) } }, size)
}

export const championOf = (br: Bracket, size: number) => {
  const w = br[key(Math.log2(size) - 1, 0)]?.winner
  return w === undefined ? null : w
}

/** La sfida (ancora da giocare) di un giocatore, se ce n'è una pronta. */
export function myMatch(br: Bracket, size: number, uid: string): { key: string; round: number; opp: string } | null {
  const R = Math.log2(size)
  for (let r = 0; r < R; r++)
    for (let i = 0; i < size / 2 ** (r + 1); i++) {
      const m = br[key(r, i)]
      if (m.winner !== undefined) continue
      if (m.a === uid && m.b && m.b !== PENDING) return { key: key(r, i), round: r, opp: m.b }
      if (m.b === uid && m.a && m.a !== PENDING) return { key: key(r, i), round: r, opp: m.a }
    }
  return null
}

/** Piazzamento finale: 1 vincitore, 2 finalista, 3 semifinalisti, 5 quarti, 9 ottavi. */
export function placeOf(br: Bracket, size: number, uid: string): number | null {
  const R = Math.log2(size)
  if (championOf(br, size) === uid) return 1
  for (let r = R - 1; r >= 0; r--)
    for (let i = 0; i < size / 2 ** (r + 1); i++) {
      const m = br[key(r, i)]
      if ((m.a === uid || m.b === uid) && m.winner !== undefined && m.winner !== uid) return 2 ** (R - 1 - r) + 1
    }
  return null
}

export function roundName(r: number, total: number) {
  const left = total - r
  return left === 1 ? 'Finale' : left === 2 ? 'Semifinale' : left === 3 ? 'Quarti' : 'Ottavi'
}

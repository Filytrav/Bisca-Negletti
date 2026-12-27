import { GAME_IDS, type GameId } from './engine'
import type { StatsSnapshot } from './stats'

/** Un giocatore coi suoi progressi (tutti i dispositivi) */
export interface Player {
  uid: string
  name: string
  avatar?: string
  stats: StatsSnapshot
}

export interface WinRow {
  uid: string
  name: string
  avatar?: string
  played: number
  won: number
}

export interface GameNumbers {
  game: GameId
  /** partite, contate per ogni giocatore (una partita online in due vale due) */
  played: number
  /** durata media in secondi, se ce n'è almeno una misurata */
  avg: number | null
  /** partite misurate */
  timed: number
  longest: number
  /** chi vince di più */
  best: WinRow | null
}

/** sotto questo numero di partite la percentuale non dice niente */
export const MIN_PLAYED = 5

/** percentuale più alta tra chi ha giocato abbastanza; a parità chi ha vinto di più */
export function rankWinners(rows: WinRow[], min = MIN_PLAYED): WinRow[] {
  return rows.filter((r) => r.played >= min && r.won > 0).sort((a, b) => b.won / b.played - a.won / a.played || b.won - a.won)
}

/** I numeri di tutta la Bisca: per gioco e in tutto. `online` = solo le partite tra persone in stanza. */
export function bisca(players: Player[], online = false) {
  const count = (p: Player, g: GameId): [number, number] => {
    const st = p.stats.games?.[g]
    return online ? [st?.online?.[0] ?? 0, st?.online?.[1] ?? 0] : [st?.played ?? 0, st?.won ?? 0]
  }
  const row = (p: Player, [played, won]: [number, number]): WinRow => ({ uid: p.uid, name: p.name, avatar: p.avatar, played, won })
  const games: GameNumbers[] = GAME_IDS.map((game) => {
    const rows = players.map((p) => row(p, count(p, game)))
    const timed = players.reduce((t, p) => t + (p.stats.games?.[game]?.time?.[0] ?? 0), 0)
    const secs = players.reduce((t, p) => t + (p.stats.games?.[game]?.time?.[1] ?? 0), 0)
    return {
      game,
      played: rows.reduce((t, r) => t + r.played, 0),
      avg: timed ? secs / timed : null,
      timed,
      longest: Math.max(0, ...players.map((p) => p.stats.games?.[game]?.longest ?? 0)),
      best: rankWinners(rows)[0] ?? null,
    }
  })
  const total = players.map((p) =>
    row(
      p,
      GAME_IDS.map((g) => count(p, g)).reduce<[number, number]>((t, c) => [t[0] + c[0], t[1] + c[1]], [0, 0]),
    ),
  )
  return {
    games,
    played: games.reduce((t, g) => t + g.played, 0),
    seconds: players.reduce((t, p) => t + GAME_IDS.reduce((s, g) => s + (p.stats.games?.[g]?.time?.[1] ?? 0), 0), 0),
    players: total.filter((r) => r.played > 0).length,
    winners: rankWinners(total),
  }
}

/** 45 s · 6 min · 1 h 20 min */
export function durationText(s: number) {
  if (s < 60) return `${Math.round(s)} s`
  const m = Math.round(s / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
}

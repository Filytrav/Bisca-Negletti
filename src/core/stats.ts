import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { GAME_IDS, type GameId } from './engine'

export interface Achievement {
  id: string
  title: string
  text: string
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-win', title: 'Primo sangue', text: 'Vinci la tua prima partita' },
  { id: 'cappotto', title: 'Cappotto', text: 'Vinci a Briscola senza far prendere punti' },
  { id: 'centoventi', title: 'Oltre i 90', text: 'Fai almeno 90 punti a Briscola' },
  { id: 'scopa-1', title: 'Prima scopa', text: 'Fai la tua prima scopa' },
  { id: 'scopa-3', title: 'Spazzino', text: 'Fai 3 scope nella stessa partita' },
  { id: 'settebello', title: 'Il bello dei sette', text: 'Prendi il settebello 10 volte' },
  { id: 'presa-3', title: 'Combo x3', text: 'Mangia 3 pezzi in una mossa a Dama' },
  { id: 'dama-5', title: 'Fabbrica di dame', text: 'Fai 5 dame in una partita' },
  { id: 'streak-5', title: 'In serie', text: 'Vinci 5 partite di fila' },
  { id: 'streak-10', title: 'Inarrestabile', text: 'Vinci 10 partite di fila' },
  { id: 'prof', title: 'Bocciato il Professore', text: 'Batti il bot difficile' },
  { id: 'online', title: 'La crew è servita', text: 'Vinci una partita online' },
  { id: 'torneo', title: 'Re della Bisca', text: 'Vinci un torneo' },
  { id: 'reale', title: 'Sette e mezzo reale', text: 'Fai 7½ con due carte a Sette e mezzo' },
  { id: 'napoli', title: 'Smazzata perfetta', text: 'Fai almeno 9 punti in una smazzata a Tressette' },
  { id: 'forza4-lampo', title: 'Forza 4 lampo', text: 'Vinci a Forza 4 usando al massimo 6 gettoni' },
  { id: 'occhio-falco', title: 'Occhio di falco', text: 'Smaschera 3 bugiardi in una partita a Dadi' },
  { id: 'faccia-bronzo', title: 'Faccia di bronzo', text: 'Bluffa 3 volte senza farti scoprire in una partita a Carte bugiarde' },
]

export interface GameStats {
  played: number
  won: number
  streak: number
  bestStreak: number
  lost?: number
  draws?: number
  /** online: [giocate, vinte] */
  online?: [number, number]
  /** contro i bot per livello: [giocate, vinte] */
  bots?: Partial<Record<'facile' | 'medio' | 'difficile', [number, number]>>
  /** ultima partita (ms) */
  last?: number
}

/** una riga della cronologia (solo su questo dispositivo) */
export interface HistoryEntry {
  g: GameId
  o: 'win' | 'lose' | 'draw'
  t: number
  online?: boolean
  bot?: 'facile' | 'medio' | 'difficile'
  /** punti miei e migliore avversario */
  me?: number
  opp?: number
}

export interface MatchSummary {
  game: GameId
  outcome: 'win' | 'lose' | 'draw'
  vsBotLevel?: 'facile' | 'medio' | 'difficile'
  online?: boolean
  /** statistiche specifiche */
  briscolaPoints?: number
  opponentPoints?: number
  scope?: number
  settebello?: boolean
  kingsMade?: number
  reale?: boolean
  bestRound?: number
  bestCapture?: number
  /** gettoni usati per vincere a Forza 4 */
  discsUsed?: number
  /** bugiardi smascherati ai Dadi */
  caught?: number
  /** bluff passati lisci alle Carte bugiarde */
  bluffs?: number
  /** punteggio finale: mio e del miglior avversario */
  myScore?: number
  oppScore?: number
}

/** Le statistiche di un dispositivo (quelle degli altri arrivano dalla sincronizzazione online). */
export interface StatsSnapshot {
  games: Record<GameId, GameStats>
  streak: number
  totalScope: number
  totalSettebelli: number
  bestCapture: number
  unlocked: Record<string, number>
  tournamentsWon?: number
}

interface StatsState extends StatsSnapshot {
  /** statistiche degli altri dispositivi dello stesso account, per id dispositivo */
  remote: Record<string, StatsSnapshot>
  history: HistoryEntry[]
  record: (m: MatchSummary) => Achievement[]
  /** fine torneo: restituisce gli obiettivi sbloccati */
  recordTournament: (won: boolean) => Achievement[]
}

export const snapshotOf = (s: StatsSnapshot): StatsSnapshot => ({
  games: s.games,
  streak: s.streak,
  totalScope: s.totalScope,
  totalSettebelli: s.totalSettebelli,
  bestCapture: s.bestCapture,
  unlocked: s.unlocked,
  tournamentsWon: s.tournamentsWon ?? 0,
})


/** Totali su tutti i dispositivi: partite e vittorie si sommano, i record prendono il massimo. */
export function totalsOf(s: StatsState): StatsSnapshot {
  const all = [snapshotOf(s), ...Object.values(s.remote ?? {})]
  const games = Object.fromEntries(
    GAME_IDS.map((g) => {
      const list = all.map((x) => x.games?.[g] ?? empty())
      const pair = (f: (x: GameStats) => [number, number] | undefined): [number, number] => [sum(list.map((x) => f(x)?.[0] ?? 0)), sum(list.map((x) => f(x)?.[1] ?? 0))]
      const st: GameStats = {
        played: sum(list.map((x) => x.played)),
        won: sum(list.map((x) => x.won)),
        streak: s.games[g]?.streak ?? 0,
        bestStreak: Math.max(...list.map((x) => x.bestStreak)),
        lost: sum(list.map((x) => x.lost ?? 0)),
        draws: sum(list.map((x) => x.draws ?? 0)),
        online: pair((x) => x.online),
        bots: { facile: pair((x) => x.bots?.facile), medio: pair((x) => x.bots?.medio), difficile: pair((x) => x.bots?.difficile) },
        last: Math.max(0, ...list.map((x) => x.last ?? 0)),
      }
      return [g, st]
    }),
  ) as Record<GameId, GameStats>
  return {
    games,
    streak: s.streak,
    totalScope: sum(all.map((x) => x.totalScope ?? 0)),
    totalSettebelli: sum(all.map((x) => x.totalSettebelli ?? 0)),
    bestCapture: Math.max(...all.map((x) => x.bestCapture ?? 0)),
    unlocked: Object.assign({}, ...all.map((x) => x.unlocked ?? {})),
    tournamentsWon: sum(all.map((x) => x.tournamentsWon ?? 0)),
  }
}
const sum = (a: number[]) => a.reduce((t, v) => t + v, 0)

const empty = (): GameStats => ({ played: 0, won: 0, streak: 0, bestStreak: 0 })

export const useStats = create<StatsState>()(
  persist(
    (set, get) => ({
      games: Object.fromEntries(GAME_IDS.map((g) => [g, empty()])) as Record<GameId, GameStats>,
      streak: 0,
      totalScope: 0,
      totalSettebelli: 0,
      bestCapture: 0,
      unlocked: {},
      remote: {},
      history: [],
      tournamentsWon: 0,
      recordTournament(won) {
        if (!won) return []
        const s = get()
        const first = !totalsOf(s).unlocked.torneo
        set({ tournamentsWon: (s.tournamentsWon ?? 0) + 1, unlocked: first ? { ...s.unlocked, torneo: Date.now() } : s.unlocked })
        return first ? ACHIEVEMENTS.filter((a) => a.id === 'torneo') : []
      },
      record(m) {
        const s = get()
        const g = { ...(s.games[m.game] ?? empty()) }
        const win = m.outcome === 'win'
        g.played++
        if (win) g.won++
        if (m.outcome === 'lose') g.lost = (g.lost ?? 0) + 1
        if (m.outcome === 'draw') g.draws = (g.draws ?? 0) + 1
        const bump = (p?: [number, number]): [number, number] => [(p?.[0] ?? 0) + 1, (p?.[1] ?? 0) + (win ? 1 : 0)]
        if (m.online) g.online = bump(g.online)
        if (m.vsBotLevel) g.bots = { ...g.bots, [m.vsBotLevel]: bump(g.bots?.[m.vsBotLevel]) }
        g.last = Date.now()
        g.streak = win ? g.streak + 1 : 0
        g.bestStreak = Math.max(g.bestStreak, g.streak)
        const streak = win ? s.streak + 1 : 0
        const totalScope = s.totalScope + (m.scope ?? 0)
        const totalSettebelli = s.totalSettebelli + (m.settebello ? 1 : 0)
        const bestCapture = Math.max(s.bestCapture, m.bestCapture ?? 0)

        const earned: string[] = []
        const everywhere = totalsOf(s).unlocked
        const check = (id: string, cond: boolean | undefined) => cond && !everywhere[id] && earned.push(id)
        check('first-win', win)
        check('cappotto', win && m.game === 'briscola' && m.opponentPoints === 0)
        check('centoventi', m.game === 'briscola' && (m.briscolaPoints ?? 0) >= 90)
        check('scopa-1', (m.scope ?? 0) >= 1)
        check('scopa-3', (m.scope ?? 0) >= 3)
        check('settebello', totalsOf(s).totalSettebelli + (m.settebello ? 1 : 0) >= 10)
        check('presa-3', (m.bestCapture ?? 0) >= 3)
        check('dama-5', (m.kingsMade ?? 0) >= 5)
        check('streak-5', streak >= 5)
        check('streak-10', streak >= 10)
        check('prof', win && m.vsBotLevel === 'difficile')
        check('online', win && m.online)
        check('reale', m.reale)
        check('napoli', (m.bestRound ?? 0) >= 9)
        check('forza4-lampo', win && m.game === 'forza4' && (m.discsUsed ?? 99) <= 6)
        check('occhio-falco', (m.caught ?? 0) >= 3)
        check('faccia-bronzo', (m.bluffs ?? 0) >= 3)

        const now = Date.now()
        const entry: HistoryEntry = { g: m.game, o: m.outcome, t: now, ...(m.online ? { online: true } : {}), ...(m.vsBotLevel ? { bot: m.vsBotLevel } : {}), ...(m.myScore !== undefined ? { me: m.myScore, opp: m.oppScore } : {}) }
        set({
          history: [entry, ...(s.history ?? [])].slice(0, 60),
          games: { ...s.games, [m.game]: g },
          streak,
          totalScope,
          totalSettebelli,
          bestCapture,
          unlocked: { ...s.unlocked, ...Object.fromEntries(earned.map((id) => [id, now])) },
        })
        return ACHIEVEMENTS.filter((a) => earned.includes(a.id))
      },
    }),
    { name: 'bisca-negletti:stats', partialize: ({ record: _r, recordTournament: _t, ...rest }) => rest },
  ),
)

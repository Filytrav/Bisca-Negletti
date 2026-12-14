import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GameId } from './engine'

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
]

export interface GameStats {
  played: number
  won: number
  streak: number
  bestStreak: number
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
  bestCapture?: number
}

interface StatsState {
  games: Record<GameId, GameStats>
  streak: number
  totalScope: number
  totalSettebelli: number
  bestCapture: number
  unlocked: Record<string, number>
  record: (m: MatchSummary) => Achievement[]
}

const empty = (): GameStats => ({ played: 0, won: 0, streak: 0, bestStreak: 0 })

export const useStats = create<StatsState>()(
  persist(
    (set, get) => ({
      games: { briscola: empty(), scopa: empty(), dama: empty() },
      streak: 0,
      totalScope: 0,
      totalSettebelli: 0,
      bestCapture: 0,
      unlocked: {},
      record(m) {
        const s = get()
        const g = { ...s.games[m.game] }
        const win = m.outcome === 'win'
        g.played++
        if (win) g.won++
        g.streak = win ? g.streak + 1 : 0
        g.bestStreak = Math.max(g.bestStreak, g.streak)
        const streak = win ? s.streak + 1 : 0
        const totalScope = s.totalScope + (m.scope ?? 0)
        const totalSettebelli = s.totalSettebelli + (m.settebello ? 1 : 0)
        const bestCapture = Math.max(s.bestCapture, m.bestCapture ?? 0)

        const earned: string[] = []
        const check = (id: string, cond: boolean | undefined) => cond && !s.unlocked[id] && earned.push(id)
        check('first-win', win)
        check('cappotto', win && m.game === 'briscola' && m.opponentPoints === 0)
        check('centoventi', m.game === 'briscola' && (m.briscolaPoints ?? 0) >= 90)
        check('scopa-1', (m.scope ?? 0) >= 1)
        check('scopa-3', (m.scope ?? 0) >= 3)
        check('settebello', totalSettebelli >= 10)
        check('presa-3', (m.bestCapture ?? 0) >= 3)
        check('dama-5', (m.kingsMade ?? 0) >= 5)
        check('streak-5', streak >= 5)
        check('streak-10', streak >= 10)
        check('prof', win && m.vsBotLevel === 'difficile')
        check('online', win && m.online)

        const now = Date.now()
        set({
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
    { name: 'bisca-negletti:stats', partialize: ({ record: _r, ...rest }) => rest },
  ),
)

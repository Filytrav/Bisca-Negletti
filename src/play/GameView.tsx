import { lazy, Suspense } from 'react'
import type { GameResult } from '../core/engine'
import type { MatchConfig } from './useMatch'

export interface GameViewProps {
  cfg: MatchConfig
  remoteMoves?: string[]
  onRematch?: () => void
  /** variazione ELO a fine partita online */
  elo?: { delta: number; elo: number } | null
  onOver?: (result: GameResult, viewerTeam: number) => void
  /** posti dei giocatori disconnessi */
  offline?: number[]
}

const VIEWS = {
  briscola: lazy(() => import('./BriscolaView')),
  scopa: lazy(() => import('./ScopaView')),
  dama: lazy(() => import('./DamaView')),
}

export function GameView(props: GameViewProps) {
  const View = VIEWS[props.cfg.game]
  return (
    <Suspense fallback={null}>
      <View {...props} />
    </Suspense>
  )
}

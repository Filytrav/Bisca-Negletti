import { Suspense, useEffect, useRef, useState } from 'react'
import { lazyWithReload as lazy } from '../core/lazy'
import type { GameResult } from '../core/engine'
import type { SeriesInfo } from './common'
import type { MatchConfig } from './useMatch'
import { useInGameScale } from '../ui/uiScale'
import { AnimatePresence } from 'motion/react'
import { VsIntro } from './VsIntro'

export interface GameViewProps {
  cfg: MatchConfig
  remoteMoves?: string[]
  onRematch?: () => void
  /** variazione ELO a fine partita online */
  elo?: { delta: number; elo: number } | null
  onOver?: (result: GameResult, viewerTeam: number) => void
  /** posti dei giocatori disconnessi */
  offline?: number[]
  /** serie al meglio di N, gestita da GameView */
  series?: SeriesInfo | null
  /** testo del pulsante a fine partita al posto di "Rivincita" (es. nel torneo) */
  nextLabel?: string
}

const LOADERS = {
  briscola: () => import('./BriscolaView'),
  scopa: () => import('./ScopaView'),
  tressette: () => import('./TressetteView'),
  settemezzo: () => import('./SetteMezzoView'),
  dama: () => import('./DamaView'),
  forza4: () => import('./Forza4View'),
  dadi: () => import('./DadiView'),
  bugie: () => import('./BugieView'),
}
const VIEWS = Object.fromEntries(Object.entries(LOADERS).map(([k, l]) => [k, lazy(l)])) as Record<keyof typeof LOADERS, ReturnType<typeof lazy>>

export function GameView(props: GameViewProps) {
  useInGameScale()
  const View = VIEWS[props.cfg.game]
  // presentazione della sfida all'inizio (non nel torneo, che ha la sua)
  const [vs, setVs] = useState(props.nextLabel === undefined)
  useEffect(() => {
    LOADERS[props.cfg.game]().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const bestOf = Number(props.cfg.opts?.bestOf ?? 1)
  const target = Math.ceil(bestOf / 2)
  const [wins, setWins] = useState([0, 0])
  const [game, setGame] = useState(1)
  const counted = useRef<number | null>(null)
  const done = Math.max(...wins) >= target

  // nuova partita: se la serie era finita se ne inizia un'altra
  const prevSeed = useRef(props.cfg.seed)
  useEffect(() => {
    if (prevSeed.current === props.cfg.seed) return
    prevSeed.current = props.cfg.seed
    if (done) {
      setWins([0, 0])
      setGame(1)
    } else setGame((g) => g + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.cfg.seed])

  const onOver = (result: GameResult, viewerTeam: number) => {
    props.onOver?.(result, viewerTeam)
    if (bestOf <= 1 || counted.current === props.cfg.seed) return
    counted.current = props.cfg.seed
    if (result.winners.length === 1) setWins((w) => w.map((v, i) => (i === result.winners[0] ? v + 1 : v)))
  }

  if (vs) return <AnimatePresence><VsIntro cfg={props.cfg} onDone={() => setVs(false)} /></AnimatePresence>
  return (
    <Suspense fallback={<div className="relative z-10 flex min-h-dvh items-center justify-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-neon-blue/30 border-t-neon-pink" /></div>}>
      <View {...props} onOver={onOver} series={bestOf > 1 ? { wins, target, game } : null} />
    </Suspense>
  )
}

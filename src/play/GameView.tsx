import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { loadSaved, saveSeries } from '../core/savedGame'
import { lazyWithReload as lazy } from '../core/lazy'
import type { GameResult } from '../core/engine'
import { TableSpotlight, type SeriesInfo } from './common'
import type { MatchConfig } from './useMatch'
import { useInGameScale } from '../ui/uiScale'
import { AnimatePresence } from 'motion/react'
import { VsIntro } from './VsIntro'
import { ClutchLayer } from './Clutch'
import { CoinToss } from './CoinToss'
import { SCENE_OF, setMusicScene } from '../core/music'

export interface GameViewProps {
  cfg: MatchConfig
  remoteMoves?: string[]
  /** online: ora del server di ogni mossa e dell'inizio (orologio della Dama) */
  remoteTimes?: (number | undefined)[]
  startedAt?: number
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
  rubamazzo: () => import('./RubamazzoView'),
  chiamata: () => import('./ChiamataView'),
  navale: () => import('./NavaleView'),
  memory: () => import('./MemoryView'),
  dadi: () => import('./DadiView'),
  bugie: () => import('./BugieView'),
}
const VIEWS = Object.fromEntries(Object.entries(LOADERS).map(([k, l]) => [k, lazy(l)])) as Record<keyof typeof LOADERS, ReturnType<typeof lazy>>

export function GameView(props: GameViewProps) {
  useInGameScale()
  const View = VIEWS[props.cfg.game]
  // presentazione della sfida all'inizio (non nel torneo, che ha la sua)
  const resuming = !!props.cfg.resume || props.cfg.mode === 'replay'
  const [vs, setVs] = useState(props.nextLabel === undefined && !resuming)
  // lancio della moneta per decidere chi inizia: solo partite a due, non nel torneo, solo la prima partita
  const canToss = props.nextLabel === undefined && props.cfg.seats.length === 2 && props.cfg.game !== 'settemezzo' && !resuming && !props.cfg.opts?.daily
  const [tossing, setTossing] = useState(canToss)
  const [toss, setToss] = useState<{ seed: number; first: number } | null>(null)
  const viewCfg = useMemo(
    () => (toss && toss.seed === props.cfg.seed ? { ...props.cfg, opts: { ...props.cfg.opts, first: toss.first } } : props.cfg),
    [props.cfg, toss],
  )
  // musica del gioco (nel torneo quella del torneo), poi si torna a quella del menu
  useEffect(() => {
    const tour = props.nextLabel !== undefined
    setMusicScene(tour ? 'torneo' : SCENE_OF[props.cfg.game])
    return () => {
      if (!tour) setMusicScene('menu')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.cfg.game])
  useEffect(() => {
    LOADERS[props.cfg.game]().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const bestOf = Number(props.cfg.opts?.bestOf ?? 1)
  const target = Math.ceil(bestOf / 2)
  const saved = resuming ? loadSaved() : null
  const [wins, setWins] = useState(saved?.series?.wins ?? [0, 0])
  const [game, setGame] = useState(saved?.series?.game ?? 1)
  // la serie si salva insieme alla partita
  useEffect(() => {
    if (props.cfg.saveable && bestOf > 1) saveSeries(props.cfg.seed, { wins, game })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wins, game])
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
  if (tossing)
    return (
      <CoinToss
        cfg={props.cfg}
        onDone={(first) => {
          setToss({ seed: props.cfg.seed, first })
          setTossing(false)
        }}
      />
    )
  return (
    <Suspense fallback={<div className="relative z-10 flex min-h-dvh items-center justify-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-neon-blue/30 border-t-neon-pink" /></div>}>
      <View {...props} cfg={viewCfg} onOver={onOver} series={bestOf > 1 ? { wins, target, game } : null} />
      <TableSpotlight />
      <ClutchLayer />
    </Suspense>
  )
}

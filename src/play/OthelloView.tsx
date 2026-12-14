import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { count, movesFor, SIZE, type OthelloState } from '../games/othello/engine'
import { cheer, EndModal, PlayerTag, ScoreChip, Stamp, teamNames, TopBar } from './common'
import type { GameViewProps } from './GameView'
import { useMatch } from './useMatch'

const base = import.meta.env.BASE_URL
const IMG = [`${base}pieces/pedina-ciano.webp`, `${base}pieces/pedina-magenta.webp`]
const COLOR = ['#3ff0ff', '#ff2bd6']

/** pedina a due facce: ciano davanti, magenta dietro; girarla = ruotarla di 180° */
function Disc({ v, delay, fresh }: { v: number; delay: number; fresh: boolean }) {
  return (
    <motion.div
      className="absolute inset-[8%]"
      style={{ transformStyle: 'preserve-3d' }}
      initial={fresh ? { scale: 0, rotateY: v === 2 ? 180 : 0 } : false}
      animate={{ scale: 1, rotateY: v === 2 ? 180 : 0, y: 0 }}
      transition={{ rotateY: { delay, duration: 0.45, ease: 'easeInOut' }, scale: { type: 'spring', stiffness: 400, damping: 18 } }}
    >
      {[0, 1].map((side) => (
        <img
          key={side}
          src={IMG[side]}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full rounded-full object-contain [backface-visibility:hidden]"
          style={{ transform: side ? 'rotateY(180deg)' : undefined, filter: `drop-shadow(0 2px 3px rgb(0 0 0 / .6)) drop-shadow(0 0 5px ${COLOR[side]}88)` }}
        />
      ))}
    </motion.div>
  )
}

export default function OthelloView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<OthelloState, number>(cfg, remoteMoves)
  const s = m.state
  const viewer = cfg.mode === 'local' ? 0 : (cfg.mySeat ?? 0)
  const canPlay = m.canAct
  const legal = useMemo(() => (canPlay ? movesFor(s.board, s.turn) : []), [canPlay, s])
  const f = speedFactor()
  const [scores, setScores] = useState(count(s.board))
  const [toast, setToast] = useState<string | null>(null)

  // dopo ogni mossa: suono a cascata per le pedine che si girano, poi il conteggio aggiornato
  useEffect(() => {
    if (!s.last) {
      setScores(count(s.board))
      return
    }
    const t: number[] = []
    sfx('move')
    s.last.flipped.forEach((_, i) => t.push(window.setTimeout(() => sfx('card'), (120 + i * 70) * f)))
    t.push(window.setTimeout(() => setScores(count(s.board)), (200 + s.last.flipped.length * 70) * f))
    if (s.last.flipped.length >= 5) {
      t.push(window.setTimeout(() => {
        burst(0.5, 0.45, 30)
        cheer(cfg.seats[s.last!.by])
        vibrate(30)
      }, 450 * f))
    }
    if (s.passed !== null) {
      const who = cfg.seats[s.passed].name
      t.push(window.setTimeout(() => setToast(`${who} non può muovere: passa`), 600 * f))
      t.push(window.setTimeout(() => setToast(null), 2400 * f))
    }
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])

  const [stamp, setStamp] = useState<string | null>(null)
  useEffect(() => {
    if (!m.over) return setStamp(null)
    const r = m.result!
    const t = setTimeout(() => {
      setStamp(r.winners.length ? (r.winners[0] === viewer ? 'HAI VINTO!' : 'FINE!') : 'PARI!')
      sfx('capture')
    }, 700 * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.over])

  const names = teamNames(cfg.seats, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names.map((nm, i) => `${nm} (${i === 0 ? 'Ciano' : 'Magenta'})`),
      details: <p className="text-center text-muted">Pedine sulla scacchiera a fine partita</p>,
      summary: { game: 'othello' as const, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const top = viewer === 0 ? 1 : 0
  const bottom = 1 - top
  const flipDelay = new Map(s.last?.flipped.map((c, i) => [c, (0.12 + i * 0.07) * f]) ?? [])

  const row = (p: number) => (
    <div className="flex w-full max-w-[min(94vw,calc(100dvh-14rem))] items-center gap-3">
      <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over} align="left" offline={offline?.includes(p)} />
      <img src={IMG[p]} alt="" className="h-6 w-6" style={{ filter: `drop-shadow(0 0 6px ${COLOR[p]})` }} />
      <motion.span key={scores[p]} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="font-display text-2xl" style={{ color: COLOR[p] }}>
        {scores[p]}
      </motion.span>
      {canPlay && m.current === p && <span className="ml-auto font-display text-sm text-neon-cyan glow-blue">Tocca a te</span>}
    </div>
  )

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="othello">
        <ScoreChip label="Ciano" value={scores[0]} />
        <ScoreChip label="Magenta" value={scores[1]} color="pink" />
      </TopBar>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-3">
        {row(top)}
        <div className="othello-board relative aspect-square w-[min(94vw,calc(100dvh-14rem))] max-w-[900px] rounded-2xl p-[1.5%]">
          <div className="grid h-full w-full grid-cols-8 gap-[1px] overflow-hidden rounded-xl">
            {s.board.map((v, i) => {
              const can = legal.includes(i)
              const isLast = s.last?.cell === i
              return (
                <button
                  key={i}
                  aria-label={`Casella ${Math.floor(i / SIZE) + 1}-${(i % SIZE) + 1}`}
                  disabled={!can}
                  onClick={() => m.submit(i)}
                  className={clsx('othello-cell relative', can && 'cursor-pointer')}
                >
                  {can && <motion.span className="absolute inset-[34%] rounded-full" style={{ background: COLOR[m.current], opacity: 0.35 }} animate={{ scale: [0.8, 1.1, 0.8] }} transition={{ repeat: Infinity, duration: 1.4 }} />}
                  {v > 0 && <Disc key={`${cfg.seed}-${i}`} v={v} delay={flipDelay.get(i) ?? 0} fresh={isLast} />}
                  {isLast && <motion.span className="pointer-events-none absolute inset-0 rounded-sm border-2 border-neon-gold" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.4 }} />}
                </button>
              )
            })}
          </div>
          <AnimatePresence>
            {toast && (
              <motion.div className="absolute inset-x-0 top-1/2 z-20 mx-auto w-fit -translate-y-1/2 rounded-2xl border border-neon-pink bg-night-950/90 px-4 py-2 font-display text-sm text-neon-pink" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                {toast}
              </motion.div>
            )}
          </AnimatePresence>
          <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />
        </div>
        {row(bottom)}
      </div>
      <EndModal open={m.over} delay={1600} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { COLS, dropRow, ROWS, type Forza4State } from '../games/forza4/engine'
import { cheer, EndModal, PlayerTag, ScoreChip, Stamp, teamNames, TopBar } from './common'
import type { GameViewProps } from './GameView'
import { useMatch } from './useMatch'

const IMG = [`${import.meta.env.BASE_URL}pieces/pedina-ciano.webp`, `${import.meta.env.BASE_URL}pieces/pedina-magenta.webp`]
const COLOR = ['#3ff0ff', '#ff2bd6']
const W = 100 / COLS
const H = 100 / ROWS

export default function Forza4View({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<Forza4State, number>(cfg, remoteMoves)
  const s = m.state
  // a Forza 4 tutto è pubblico: nel passa-telefono si gioca a turno senza coprire nulla
  const viewer = cfg.mode === 'local' ? 0 : (cfg.mySeat ?? 0)
  const canPlay = m.canAct
  const legal = useMemo(() => (canPlay ? m.engine.legalMoves(s) : []), [canPlay, m.engine, s])
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => setHover(null), [s.moveCount])
  const f = speedFactor()

  // effetti: suono all'atterraggio, quaterna, patta
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'blue' } | null>(null)
  useEffect(() => {
    if (!s.last) return
    const t: number[] = []
    t.push(window.setTimeout(() => sfx('move'), 280 * f))
    if (s.line) {
      const winner = s.winner!
      t.push(window.setTimeout(() => {
        sfx('capture')
        setStamp({ text: 'FORZA 4!', color: 'gold' })
        burst(0.5, 0.45, 70)
        vibrate([40, 40, 80])
        cheer(cfg.seats[winner])
        cheer(cfg.seats[1 - winner], 'bad')
      }, 500 * f))
    } else if (s.over) {
      t.push(window.setTimeout(() => setStamp({ text: 'PATTA', color: 'blue' }), 500 * f))
    }
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])
  useEffect(() => setStamp(null), [cfg.seed])

  const names = teamNames(cfg.seats, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names.map((nm, i) => `${nm} (${i === 0 ? 'Ciano' : 'Magenta'})`),
      details: <p className="text-center text-muted">{m.result.winners.length ? `Quaterna in ${s.moveCount} mosse · punti = gettoni avanzati` : 'Griglia piena, nessuna quaterna'}</p>,
      summary: { game: 'forza4' as const, flags: s.winner === viewer && s.line && [6, 8].includes(Math.abs(s.line[1] - s.line[0])) ? ['diagonale'] : [], discsUsed: s.board.filter((x) => x === viewer + 1).length, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const play = (c: number) => {
    if (!legal.includes(c)) return
    m.submit(c)
  }
  const discs = s.board.flatMap((v, i) => (v ? [{ i, v, r: Math.floor(i / COLS), c: i % COLS }] : []))
  const left = [0, 1].map((p) => 21 - discs.filter((d) => d.v === p + 1).length)
  const top = viewer === 0 ? 1 : 0
  const bottom = 1 - top
  const ghost = hover !== null && legal.includes(hover) ? { c: hover, r: dropRow(s.board, hover) } : null

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="forza4">
        <ScoreChip label="Ciano" value={left[0]} />
        <ScoreChip label="Magenta" value={left[1]} color="pink" />
      </TopBar>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-3">
        <SeatRow seat={cfg.seats[top]} active={m.current === top && !m.over} color={top} offline={offline?.includes(top)} hint={canPlay && m.current === top ? 'Tocca una colonna' : undefined} />

        <div className="relative w-[min(94vw,calc((100dvh-15rem)*7/6))] max-w-[900px]">
          {/* freccia sulla colonna scelta */}
          <div className="relative mb-1 h-8">
            {canPlay && (
              <motion.div
                className="absolute top-0 flex justify-center"
                style={{ width: `${W}%` }}
                animate={{ left: `${(ghost?.c ?? 3) * W}%`, opacity: ghost ? 1 : 0.35 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              >
                <motion.img src={IMG[m.current]} alt="" className="h-8 w-8 object-contain" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.9 }} />
              </motion.div>
            )}
          </div>

          <div className="relative aspect-[7/6] w-full">
            {/* fondo della griglia */}
            <div className="f4-back absolute inset-0 rounded-2xl" />
            {/* gettoni */}
            <div className="absolute inset-[2%] overflow-hidden">
              <AnimatePresence>
                {discs.map((d) => {
                  const fresh = s.last && s.last.col === d.c && s.last.row === d.r
                  const win = s.line?.includes(d.i)
                  return (
                    <motion.div
                      key={`${cfg.seed}-${d.i}`}
                      className="absolute"
                      style={{ left: `${d.c * W}%`, top: `${d.r * H}%`, width: `${W}%`, height: `${H}%` }}
                      initial={fresh ? { y: `${-(d.r + 1) * 100}%` } : false}
                      animate={{ y: 0 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 15, mass: 0.8, duration: 0.5 * f }}
                      exit={{ y: '700%', opacity: 0, transition: { duration: 0.5, delay: (ROWS - d.r) * 0.03 } }}
                    >
                      <img src={IMG[d.v - 1]} alt="" draggable={false} className="absolute inset-[5%] h-[90%] w-[90%] object-contain drop-shadow-[0_2px_2px_rgb(0_0_0/0.6)]" />
                      {win && (
                        <motion.span
                          className="absolute inset-[2%] rounded-full border-4 border-neon-gold"
                          style={{ boxShadow: '0 0 18px #ffd166, inset 0 0 12px #ffd166' }}
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: [1, 1.12, 1], opacity: 1 }}
                          transition={{ delay: 0.45 * f, scale: { repeat: Infinity, duration: 1 } }}
                        />
                      )}
                    </motion.div>
                  )
                })}
              </AnimatePresence>
              {/* la quaterna: una scia neon dorata che attraversa i quattro gettoni */}
              {s.line && (
                <svg viewBox="0 0 700 600" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible">
                  {(() => {
                    const a = s.line[0]
                    const b = s.line[s.line.length - 1]
                    const p = (i: number) => [((i % COLS) + 0.5) * 100, (Math.floor(i / COLS) + 0.5) * 100]
                    const [x1, y1] = p(a)
                    const [x2, y2] = p(b)
                    return (
                      <>
                        <motion.line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffd166" strokeWidth="26" strokeLinecap="round" opacity={0.35} style={{ filter: 'blur(6px)' }} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5 * f, duration: 0.45 }} />
                        <motion.line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff6d5" strokeWidth="9" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5 * f, duration: 0.45 }} style={{ filter: 'drop-shadow(0 0 8px #ffd166)' }} />
                      </>
                    )
                  })()}
                </svg>
              )}
              {ghost && ghost.r >= 0 && (
                <div className="pointer-events-none absolute opacity-30" style={{ left: `${ghost.c * W}%`, top: `${ghost.r * H}%`, width: `${W}%`, height: `${H}%` }}>
                  <img src={IMG[m.current]} alt="" className="absolute inset-[5%] h-[90%] w-[90%] object-contain" />
                </div>
              )}
            </div>
            {/* cornice con i buchi, sopra i gettoni */}
            <svg viewBox="0 0 700 600" className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none">
              <defs>
                <mask id="f4holes">
                  <rect width="700" height="600" fill="#fff" />
                  {Array.from({ length: COLS * ROWS }, (_, i) => (
                    <circle key={i} cx={14 + ((i % COLS) + 0.5) * (672 / COLS)} cy={12 + (Math.floor(i / COLS) + 0.5) * (576 / ROWS)} r="38" fill="#000" />
                  ))}
                </mask>
                <linearGradient id="f4grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" className="f4-g1" />
                  <stop offset="1" className="f4-g2" />
                </linearGradient>
              </defs>
              <rect width="700" height="600" rx="28" fill="url(#f4grad)" mask="url(#f4holes)" />
              {Array.from({ length: COLS * ROWS }, (_, i) => (
                <circle key={i} cx={14 + ((i % COLS) + 0.5) * (672 / COLS)} cy={12 + (Math.floor(i / COLS) + 0.5) * (576 / ROWS)} r="39" fill="none" className="f4-ring" strokeWidth="3" />
              ))}
            </svg>
            <div className="f4-frame pointer-events-none absolute -inset-1 rounded-[1.2rem]" />
            {/* colonne cliccabili */}
            <div className="absolute inset-0 flex">
              {Array.from({ length: COLS }, (_, c) => (
                <button
                  key={c}
                  aria-label={`Colonna ${c + 1}`}
                  disabled={!legal.includes(c)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(c)}
                  onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
                  onClick={() => play(c)}
                  className={clsx('h-full flex-1 transition', canPlay && legal.includes(c) && 'hover:bg-white/5')}
                />
              ))}
            </div>
            <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'gold'} />
          </div>
        </div>

        <SeatRow seat={cfg.seats[bottom]} active={m.current === bottom && !m.over} color={bottom} offline={offline?.includes(bottom)} hint={canPlay && m.current === bottom ? 'Tocca una colonna' : undefined} />
      </div>

      <EndModal open={m.over} delay={1900} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

function SeatRow({ seat, active, color, hint, offline }: { seat: GameViewProps['cfg']['seats'][number]; active: boolean; color: number; hint?: string; offline?: boolean }) {
  return (
    <div className="flex w-full max-w-[900px] items-center gap-3">
      <PlayerTag seat={seat} active={active} align="left" offline={offline} />
      <img src={IMG[color]} alt="" className="h-6 w-6 object-contain" style={{ filter: `drop-shadow(0 0 6px ${COLOR[color]})` }} />
      {hint && <span className="ml-auto font-display text-sm text-neon-cyan glow-blue">{hint}</span>}
    </div>
  )
}

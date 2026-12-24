import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { hasPower } from '../core/picks'
import { speedFactor } from '../core/settings'
import { ArrowUpFromLine, Bomb, BrickWall, Lock, Sparkles } from 'lucide-react'
import { CENTER, centerClosed, COLS, dropRow, f4Cost, F4_MAX_ENERGY, JOLLY, ROWS, WALL, type Forza4Move, type Forza4Power, type Forza4State } from '../games/forza4/engine'
import { PowerBar, type PowerDef } from './PowerBar'
import { cheer, EndModal, PlayerTag, ScoreChip, Stamp, teamNames, TopBar } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import { useMatch } from './useMatch'

const IMG = [`${import.meta.env.BASE_URL}pieces/pedina-ciano.webp`, `${import.meta.env.BASE_URL}pieces/pedina-magenta.webp`]
const COLOR = ['#3ff0ff', '#ff2bd6']
const W = 100 / COLS
const H = 100 / ROWS

export default function Forza4View({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<Forza4State, Forza4Move>(cfg, remoteMoves)
  const s = m.state
  // a Forza 4 tutto è pubblico: nel passa-telefono si gioca a turno senza coprire nulla
  const viewer = cfg.mode === 'local' ? 0 : (cfg.mySeat ?? 0)
  const canPlay = m.canAct
  const closed = centerClosed(m.state)
  const place = closed ? 'Non al centro' : 'Tocca una colonna'
  const legal = useMemo(() => (canPlay ? m.engine.legalMoves(s).filter((x): x is number => typeof x === 'number') : []), [canPlay, m.engine, s])
  // poteri
  const [power, setPower] = useState<Forza4Power | null>(null)
  useEffect(() => setPower(null), [s.moveCount, canPlay])
  const me = m.current
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => setHover(null), [s.moveCount])
  const f = speedFactor()

  // effetti: suono all'atterraggio, quaterna, patta
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'blue' } | null>(null)
  useEffect(() => {
    if (!s.last) return
    const t: number[] = []
    if (s.last.power === 'bomb') {
      sfx('boom')
      vibrate([50, 30, 70])
      setStamp({ text: 'BOMBA!', color: 'gold' })
      t.push(window.setTimeout(() => setStamp(null), 1100 * f))
    } else if (s.last.power) {
      sfx(s.last.power === 'jolly' ? 'power' : s.last.power === 'wall' ? 'wall' : 'whoosh')
      setStamp({ text: s.last.power === 'jolly' ? 'JOLLY!' : s.last.power === 'wall' ? 'MURO!' : 'DAL BASSO!', color: 'gold' })
      t.push(window.setTimeout(() => setStamp(null), 1100 * f))
    } else sfx('drop')
    if (s.line) {
      const winner = s.winner!
      t.push(window.setTimeout(() => {
        sfx(winner === viewer || cfg.mode === 'local' ? 'sette' : 'bust')
        clutch('QUATERNA!', winner === viewer ? 'gold' : 'pink')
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
  const blockedKey = s.blocked ? `${s.blocked.col}-${s.blocked.for}` : ''
  useEffect(() => {
    if (!s.blocked) return
    sfx('wall')
    setStamp({ text: 'COLONNA BLOCCATA', color: 'blue' })
    const t = setTimeout(() => setStamp(null), 1100 * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blockedKey])

  const names = teamNames(cfg.seats, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names.map((nm, i) => `${nm} (${i === 0 ? 'Ciano' : 'Magenta'})`),
      details: <p className="text-center text-muted">{m.result.winners.length ? `Quaterna in ${s.moveCount} mosse · punti = gettoni avanzati` : 'Griglia piena, nessuna quaterna'}</p>,
      summary: { game: 'forza4' as const, powers: !!s.powers, powersUsed: s.used?.[viewer] ?? 0, flags: s.powers ? (s.winner === viewer && s.last?.power ? ['potere-finale'] : []) : s.winner === viewer && s.line && [6, 8].includes(Math.abs(s.line[1] - s.line[0])) ? ['diagonale'] : [], discsUsed: s.board.filter((x) => x === viewer + 1).length, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const play = (c: number) => {
    if (power === 'block') {
      if (!s.board[c]) m.submit({ t: 'block', col: c })
      return setPower(null)
    }
    if (!legal.includes(c)) return
    m.submit(power === 'jolly' || power === 'wall' || power === 'under' ? { t: power, col: c } : c)
    setPower(null)
  }
  const ALL: PowerDef<Forza4Power>[] = [
    { id: 'block', name: 'Blocco', text: 'chiudi una colonna', icon: <Lock size={18} />, cost: f4Cost(s).block, off: !!s.blocked },
    { id: 'bomb', name: 'Bomba', text: 'via un gettone suo', icon: <Bomb size={18} />, cost: f4Cost(s).bomb },
    { id: 'jolly', name: 'Jolly', text: 'vale per tutti e due', icon: <Sparkles size={18} />, cost: f4Cost(s).jolly },
    { id: 'wall', name: 'Muro', text: 'non vale per nessuno', icon: <BrickWall size={18} />, cost: f4Cost(s).wall },
    { id: 'under', name: 'Dal basso', text: 'la colonna sale', icon: <ArrowUpFromLine size={18} />, cost: f4Cost(s).under },
  ]
  // la barra resta la mia anche nel turno dell'avversario
  const bar = cfg.mode === 'local' ? me : viewer
  const POWERS = ALL.filter((p) => hasPower('forza4', s, bar, p.id))
  const under = s.last?.power === 'under'
  const discs = s.board.flatMap((v, i) => (v ? [{ i, v, r: Math.floor(i / COLS), c: i % COLS }] : []))
  const left = [0, 1].map((p) => 21 - discs.filter((d) => d.v === p + 1).length)
  const top = viewer === 0 ? 1 : 0
  const bottom = 1 - top
  const ghost = hover !== null && legal.includes(hover) ? { c: hover, r: power === 'under' ? ROWS - 1 : dropRow(s.board, hover) } : null

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="forza4">
        <ScoreChip label="Ciano" value={left[0]} />
        <ScoreChip label="Magenta" value={left[1]} color="pink" />
      </TopBar>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-3">
        <SeatRow seat={cfg.seats[top]} active={m.current === top && !m.over} color={top} offline={offline?.includes(top)} hint={canPlay && m.current === top ? place : undefined} />

        <div className={clsx('relative max-w-[900px]', s.powers ? 'w-[min(94vw,calc((100dvh-22rem)*7/6))]' : 'w-[min(94vw,calc((100dvh-15rem)*7/6))]')}>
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
                  const fresh = s.last && !under && !s.last.power?.startsWith('bomb') && s.last.col === d.c && s.last.row === d.r
                  // dal basso: sale tutta la colonna, compreso il gettone nuovo
                  const fell = s.last?.fell?.includes(d.i) || (under && s.last!.col === d.c && s.last!.row === d.r)
                  const win = s.line?.includes(d.i)
                  const winAt = s.line ? [...s.line].sort((a, b) => a - b).indexOf(d.i) : -1
                  return (
                    <motion.div
                      key={`${cfg.seed}-${d.i}-${fell ? s.moveCount : 0}`}
                      className="absolute"
                      style={{ left: `${d.c * W}%`, top: `${d.r * H}%`, width: `${W}%`, height: `${H}%` }}
                      initial={fresh ? { y: `${-(d.r + 1) * 100}%` } : fell ? { y: under ? '100%' : '-100%' } : false}
                      animate={fresh ? { y: [`${-(d.r + 1) * 100}%`, '0%', '-16%', '0%', '-5%', '0%'], } : { y: 0 }}
                      transition={fresh ? { duration: (0.32 + d.r * 0.05) * 1.9 * f, times: [0, 0.52, 0.68, 0.82, 0.91, 1], ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeIn'] } : { type: 'spring', stiffness: 260, damping: 15, mass: 0.8, duration: 0.5 * f }}
                      exit={{ y: '700%', opacity: 0, transition: { duration: 0.5, delay: (ROWS - d.r) * 0.03 } }}
                    >
                      {d.v === JOLLY ? <JollyDisc /> : d.v === WALL ? <WallDisc /> : <img src={IMG[d.v - 1]} alt="" draggable={false} className="absolute inset-[5%] h-[90%] w-[90%] object-contain drop-shadow-[0_2px_2px_rgb(0_0_0/0.6)]" />}
                      {power === 'bomb' && d.v === 2 - me && canPlay && (
                        <button aria-label="Fai saltare questo gettone" onClick={() => { m.submit({ t: 'bomb', cell: d.i }); setPower(null) }} className="absolute inset-[4%] z-20 animate-pulse rounded-full border-4 border-neon-gold bg-neon-gold/20" />
                      )}
                      {win && (
                        <motion.span
                          className="absolute inset-[2%] rounded-full border-4 border-neon-gold"
                          style={{ boxShadow: '0 0 18px #ffd166, inset 0 0 12px #ffd166' }}
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: [1, 1.12, 1], opacity: 1 }}
                          // la quaterna si accende un gettone alla volta, in fila
                          transition={{ delay: (0.45 + Math.max(0, winAt) * 0.2) * f, scale: { repeat: Infinity, duration: 1, delay: (0.45 + Math.max(0, winAt) * 0.2) * f } }}
                        />
                      )}
                    </motion.div>
                  )
                })}
              </AnimatePresence>
              {s.last?.bombed !== undefined && (
                <motion.div key={`b${s.moveCount}`} className="pointer-events-none absolute z-10 flex items-center justify-center" style={{ left: `${s.last.col * W}%`, top: `${s.last.row * H}%`, width: `${W}%`, height: `${H}%` }}>
                  <motion.span className="absolute h-[220%] w-[220%] rounded-full" style={{ background: 'radial-gradient(circle, #fff6c2, #ffd166 25%, #ff9a3b 45%, #ff3b3b 62%, transparent 72%)' }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.2, 1.5], opacity: [0, 1, 0] }} transition={{ duration: 0.7 }} />
                </motion.div>
              )}
              {s.blocked && (
                <div className="pointer-events-none absolute top-0 z-10 flex h-full items-start justify-center pt-1" style={{ left: `${s.blocked.col * W}%`, width: `${W}%`, background: 'repeating-linear-gradient(45deg, rgb(255 59 59 / 0.18) 0 10px, transparent 10px 20px)' }}>
                  <span className="rounded-full bg-red-500/90 p-1 text-white shadow-[0_0_10px_#ff3b3b]">
                    <Lock size={14} />
                  </span>
                </div>
              )}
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
                        <motion.line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffd166" strokeWidth="26" strokeLinecap="round" opacity={0.35} style={{ filter: 'blur(6px)' }} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5 * f, duration: 0.75 * f, ease: "linear" }} />
                        <motion.line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff6d5" strokeWidth="9" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5 * f, duration: 0.75 * f, ease: "linear" }} style={{ filter: 'drop-shadow(0 0 8px #ffd166)' }} />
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
            {/* primo gettone: la colonna centrale è chiusa */}
            {closed && canPlay && (
              <div className="pointer-events-none absolute inset-y-0 z-10 flex items-center justify-center rounded-xl bg-night-950/70" style={{ left: `${CENTER * W}%`, width: `${W}%` }}>
                <Lock size={20} className="text-neon-gold" />
              </div>
            )}
            {/* colonne cliccabili */}
            <div className="absolute inset-0 flex">
              {Array.from({ length: COLS }, (_, c) => (
                <button
                  key={c}
                  aria-label={`Colonna ${c + 1}`}
                  disabled={power === 'bomb' || (power === 'block' ? !!s.board[c] : !legal.includes(c))}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(c)}
                  onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
                  onClick={() => play(c)}
                  className={clsx('h-full flex-1 transition', power === 'bomb' && 'pointer-events-none', canPlay && legal.includes(c) && 'hover:bg-white/5', power === 'block' && !s.board[c] && 'hover:bg-red-500/15', (power === 'jolly' || power === 'wall' || power === 'under') && legal.includes(c) && 'hover:bg-neon-gold/15')}
                />
              ))}
            </div>
            <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'gold'} />
          </div>
        </div>

        {s.powers && (
          <PowerBar
            powers={POWERS}
            energy={s.energy?.[bar] ?? 0}
            max={F4_MAX_ENERGY}
            active={power}
            disabled={!canPlay}
            onPick={(p) => setPower(power === p ? null : p)}
            enemyEnergy={cfg.mode === 'local' ? undefined : (s.energy?.[1 - viewer] ?? 0)}
            className="max-w-[560px]"
          />
        )}
        <SeatRow seat={cfg.seats[bottom]} active={m.current === bottom && !m.over} color={bottom} offline={offline?.includes(bottom)} hint={canPlay && m.current === bottom ? (power === 'bomb' ? 'Tocca un gettone avversario' : power === 'block' ? 'Quale colonna blocchi?' : power === 'jolly' ? 'Dove cade il jolly?' : power === 'wall' ? 'Dove metti il muro?' : power === 'under' ? 'Quale colonna sale?' : place) : undefined} />
      </div>

      <EndModal open={m.over} delay={1900} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

/** gettone jolly: metà ciano e metà magenta, con la stella */
function JollyDisc() {
  return (
    <div className="absolute inset-[7%] flex items-center justify-center rounded-full border-2 border-neon-gold" style={{ background: 'conic-gradient(#3ff0ff 0 50%, #ff2bd6 50% 100%)', boxShadow: '0 0 12px #ffd166, inset 0 0 10px rgb(0 0 0 / 0.5)' }}>
      <Sparkles className="h-1/2 w-1/2 text-white drop-shadow-[0_0_6px_#ffd166]" />
    </div>
  )
}

/** gettone muro: grigio, non vale per nessuno */
function WallDisc() {
  return (
    <div className="absolute inset-[7%] flex items-center justify-center rounded-full border-2 border-slate-300" style={{ background: 'radial-gradient(circle at 35% 30%, #9aa3b8, #4a5268 70%)', boxShadow: 'inset 0 0 10px rgb(0 0 0 / 0.5)' }}>
      <BrickWall className="h-1/2 w-1/2 text-white" />
    </div>
  )
}

function SeatRow({ seat, active, color, hint, offline }: { seat: GameViewProps['cfg']['seats'][number]; active: boolean; color: number; hint?: string; offline?: boolean }) {
  return (
    <div className="flex w-full max-w-[900px] items-center gap-3">
      <PlayerTag seat={seat} active={active} align="left" offline={offline} />
      <img src={IMG[color]} alt="" className="h-6 w-6 object-contain" style={{ filter: `drop-shadow(0 0 6px ${COLOR[color]})` }} />
      {hint && <span className="ml-auto min-w-0 text-balance text-right font-display text-sm leading-tight max-[359px]:text-xs text-neon-cyan glow-blue">{hint}</span>}
    </div>
  )
}

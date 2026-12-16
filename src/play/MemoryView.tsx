import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import type { MemoryState } from '../games/memory/engine'
import { CardView } from '../ui/CardView'
import { SEAT_COLORS } from '../ui/Dice'
import { cheer, EndModal, PlayerTag, Stamp, TopBar, TurnBanner } from './common'
import type { GameViewProps } from './GameView'
import { useMatch } from './useMatch'

/** colonne della griglia: più larga sul PC, più stretta sul telefono */
function columns(total: number, wide: boolean) {
  if (total <= 16) return 4
  if (total <= 24) return wide ? 6 : 4
  return 6
}

export default function MemoryView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<MemoryState, number>(cfg, remoteMoves)
  const s = m.state
  // a Memory tutto è pubblico: nel passa-telefono si gioca a turno senza coprire nulla
  const viewer = cfg.mode === 'local' ? m.current : (cfg.mySeat ?? 0)
  const f = speedFactor()
  const total = s.cards.length

  // misura dello spazio per far stare tutte le carte senza scorrere
  const boxRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 360, h: 500 })
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const cols = columns(total, box.w > 640)
  const rows = Math.ceil(total / cols)
  const gap = box.w > 640 ? 10 : 6
  const cardW = Math.max(36, Math.floor(Math.min((box.w - gap * (cols - 1)) / cols, ((box.h - gap * (rows - 1)) / rows) / 1.6)))

  // coppia sbagliata: resta scoperta un attimo prima di ricoprirsi
  const [peek, setPeek] = useState<number[]>([])
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'pink' | 'blue' } | null>(null)
  // coppie di fila nello stesso turno (per la medaglia Filotto)
  const run = useRef(0)
  const bestRun = useRef(0)
  useEffect(() => {
    run.current = 0
    bestRun.current = 0
    setPeek([])
    setStamp(null)
  }, [cfg.seed])
  useEffect(() => {
    const L = s.last
    if (!L || s.open !== null) {
      if (s.open !== null) sfx('flip')
      return
    }
    const t: number[] = []
    sfx('flip')
    if (L.match) {
      t.push(window.setTimeout(() => {
        sfx('match')
        vibrate(30)
        cheer(cfg.seats[L.by])
        if (L.by === viewer) {
          run.current++
          bestRun.current = Math.max(bestRun.current, run.current)
        }
        if (run.current >= 3 && L.by === viewer) setStamp({ text: `${run.current} DI FILA!`, color: 'gold' })
        else setStamp({ text: 'COPPIA!', color: 'gold' })
      }, 250 * f))
    } else {
      if (L.by === viewer) run.current = 0
      setPeek([L.a, L.b])
      t.push(window.setTimeout(() => setPeek([]), 1350 * f))
    }
    t.push(window.setTimeout(() => setStamp(null), 1000 * f))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])

  const pairs = total / 2
  const names = cfg.seats.map((x, i) => (i === viewer && cfg.mode !== 'local' ? 'Tu' : x.name))
  const endInfo = useMemo(() => {
    if (!m.result) return null
    const mine = s.scores[viewer]
    const flags = () => [...(bestRun.current >= 3 ? ['tre-di-fila'] : []), ...(bestRun.current >= 4 ? ['filotto'] : []), ...(mine * 3 >= pairs * 2 ? ['elefante'] : [])]
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">Coppie trovate su {pairs}</p>,
      live: () => ({ flags: flags() }),
      summary: { game: 'memory' as const, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) {
      onOver?.(m.result, viewer)
      if (m.result.winners.includes(viewer)) burst(0.5, 0.4, 60)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const canPlay = m.canAct && peek.length === 0
  const flip = (i: number) => {
    if (!canPlay || s.taken[i] !== null || i === s.open) return
    m.submit(i)
  }

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="memory">
        <span className="rounded-full border border-neon-blue/50 px-3 py-1 text-xs text-muted">
          Coppie rimaste <b className="tabular text-text">{pairs - s.scores.reduce((a, b) => a + b, 0)}</b>
        </span>
      </TopBar>

      {/* giocatori con le coppie prese */}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-3 pt-2">
        {cfg.seats.map((seat, p) => (
          <div key={p} className="flex items-center gap-2">
            <PlayerTag seat={seat} active={m.current === p && !m.over} align="left" offline={offline?.includes(p)} />
            <motion.span key={s.scores[p]} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="tabular rounded-full px-2 py-0.5 font-display text-lg" style={{ color: SEAT_COLORS[p % SEAT_COLORS.length], border: `1px solid ${SEAT_COLORS[p % SEAT_COLORS.length]}88` }}>
              {s.scores[p]}
            </motion.span>
          </div>
        ))}
      </div>

      <div className="relative mx-auto min-h-0 w-full max-w-[1100px] flex-1">
        {/* lo spazio si misura su un riquadro fisso, così la griglia non lo allarga */}
        <div ref={boxRef} className="absolute inset-3" />
        <div className="absolute inset-0 flex items-center justify-center">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${cols}, ${cardW}px)`, gap }}>
          {s.cards.map((card, i) => {
            const owner = s.taken[i]
            const up = owner !== null || i === s.open || peek.includes(i)
            const fresh = s.last?.match && (s.last.a === i || s.last.b === i)
            const color = owner !== null ? SEAT_COLORS[owner % SEAT_COLORS.length] : null
            return (
              <motion.button
                key={`${cfg.seed}-${i}`}
                onClick={() => flip(i)}
                disabled={!canPlay || owner !== null || i === s.open}
                aria-label={up ? `Carta ${i + 1} scoperta` : `Carta ${i + 1}`}
                className={clsx('relative rounded-[10%/6.25%]', canPlay && owner === null && i !== s.open && 'cursor-pointer')}
                initial={{ opacity: 0, y: -30, rotate: -8 }}
                animate={{
                  opacity: owner !== null ? 0.5 : 1,
                  y: 0,
                  rotate: 0,
                  scale: fresh ? [1, 1.15, 0.92] : owner !== null ? 0.92 : 1,
                }}
                transition={{ delay: s.moveCount === 0 ? i * 0.025 : 0, duration: fresh ? 0.6 : 0.3 }}
                whileHover={canPlay && owner === null && i !== s.open ? { y: -4 } : undefined}
                whileTap={canPlay && owner === null ? { scale: 0.94 } : undefined}
              >
                <CardView card={card} faceUp={up} width={cardW} />
                {color && <span className="pointer-events-none absolute inset-0 rounded-[10%/6.25%]" style={{ boxShadow: `0 0 0 2px ${color}, 0 0 12px ${color}` }} />}
                {peek.includes(i) && <motion.span className="pointer-events-none absolute inset-0 rounded-[10%/6.25%] border-2 border-neon-pink" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.6], x: [0, -4, 4, -2, 0] }} transition={{ delay: 0.45 * f, duration: 0.4 }} />}
              </motion.button>
            )
          })}
        </div>
        </div>
        <Stamp text={stamp?.text ?? ''} show={!!stamp} color={stamp?.color ?? 'gold'} />
      </div>

      <div className="flex min-h-12 items-center justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <TurnBanner show={m.canAct && !m.over} />
        {!m.canAct && !m.over && <p className="text-sm text-muted">Tocca a {cfg.seats[m.current].name}…</p>}
      </div>

      <EndModal open={m.over} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} delay={900} />
    </div>
  )
}

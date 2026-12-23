import clsx from 'clsx'
import { motion } from 'motion/react'
import { Eye, Layers, Lock, RotateCw, Shuffle } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { hasPower, powerLeft } from '../core/picks'
import { speedFactor } from '../core/settings'
import { covered, isLocked, MEMORY_COST, MEMORY_MAX_ENERGY, type MemoryMove, type MemoryState } from '../games/memory/engine'
import { CardView } from '../ui/CardView'
import { SEAT_COLORS } from '../ui/Dice'
import { cheer, EndModal, PlayerTag, Stamp, TopBar, TurnBanner, isMe } from './common'
import type { GameViewProps } from './GameView'
import { PowerBar } from './PowerBar'
import { useFacts, useMatch } from './useMatch'

/** colonne della griglia: più larga sul PC, più stretta sul telefono */
function columns(total: number, wide: boolean) {
  if (total <= 16) return 4
  if (total <= 24) return wide ? 6 : 4
  return 6
}

export default function MemoryView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<MemoryState, MemoryMove>(cfg, remoteMoves)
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
  const gap = box.w > 640 ? 10 : 6
  const fit = (c: number) => {
    const rows = Math.ceil(total / c)
    return Math.floor(Math.min((box.w - gap * (c - 1)) / c, ((box.h - gap * (rows - 1)) / rows) / 1.6))
  }
  const usual = columns(total, box.w > 640)
  // telefoni bassi (coi poteri c'è meno spazio): se le carte non ci stanno si usano più colonne
  const cols = fit(usual) >= 40 ? usual : [usual, 4, 6, 8, 9].filter((c) => total % c === 0).reduce((a, c) => (fit(c) > fit(a) ? c : a))
  const cardW = Math.max(30, fit(cols))

  // coppia sbagliata: resta scoperta un attimo prima di ricoprirsi
  const [peek, setPeek] = useState<number[]>([])
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'pink' | 'blue' } | null>(null)
  // coppie di fila nello stesso turno (per la medaglia Filotto)
  const run = useRef(0)
  useEffect(() => {
    run.current = 0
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
        }
        if (run.current >= 3 && L.by === viewer) setStamp({ text: `${run.current} DI FILA!`, color: 'gold' })
        else setStamp({ text: 'COPPIA!', color: 'gold' })
      }, 250 * f))
      // Terza carta: quella di troppo resta un attimo, poi si ricopre
      if (L.c !== undefined) {
        setPeek([L.c])
        t.push(window.setTimeout(() => setPeek([]), 1100 * f))
      }
    } else {
      if (L.by === viewer) run.current = 0
      setPeek([L.a, L.b, ...(L.c !== undefined ? [L.c] : [])])
      t.push(window.setTimeout(() => setPeek([]), 1350 * f))
    }
    t.push(window.setTimeout(() => setStamp(null), 1000 * f))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])

  // poteri
  const [pick, setPick] = useState<{ t: 'peek' } | { t: 'lock' } | { t: 'swap'; a: number | null } | null>(null)
  /** Lampo: la carta la vede solo chi l'ha guardata, gli altri vedono quale */
  const [spy, setSpy] = useState<{ i: number; mine: boolean } | null>(null)
  /** Mescola: chi l'ha fatto vede quali carte ha scambiato */
  const [moved, setMoved] = useState<number[]>([])
  useEffect(() => {
    const lp = s.lastPower
    if (!lp) return
    const mine = isMe(lp.by, viewer) || cfg.mode === 'local'
    sfx(lp.t === 'peek' ? 'reveal' : lp.t === 'swap' ? 'whoosh' : 'unlock')
    setStamp(lp.t === 'peek' && mine ? null : { text: { peek: 'LAMPO!', swap: 'MESCOLA!', bis: 'BIS PRONTO!', lock: 'LUCCHETTO!', third: 'TERZA CARTA!' }[lp.t], color: 'gold' })
    if (lp.t === 'peek') setSpy({ i: lp.cells[0], mine })
    if (lp.t === 'swap' && mine) setMoved(lp.cells)
    const t = [window.setTimeout(() => setStamp(null), 1000 * f), window.setTimeout(() => (setSpy(null), setMoved([])), 1700 * f)]
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.lastPower?.n])

  const pairs = total / 2
  const names = cfg.seats.map((x, i) => (isMe(i, viewer) && cfg.mode !== 'local' ? 'Tu' : x.name))
  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    const mine = s.scores[viewer]
    const flags = (best = facts().bestRun) => [...(best >= 3 ? ['tre-di-fila'] : []), ...(best >= 4 ? ['filotto'] : []), ...(mine * 3 >= pairs * 2 ? ['elefante'] : []), ...(s.powers && m.result!.winners.includes(viewer) && s.lastPower?.by === viewer && s.moveCount - s.lastPower.at <= 2 ? ['potere-finale'] : [])]
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">Coppie trovate su {pairs}</p>,
      live: () => ({ flags: flags() }),
      summary: { game: 'memory' as const, powers: !!s.powers, powersUsed: s.used?.[viewer] ?? 0, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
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

  const canPlay = m.canAct && peek.length === 0 && !spy
  useEffect(() => setPick(null), [m.canAct, s.lastPower?.n])
  const flip = (i: number) => {
    if (!canPlay || !covered(s, i)) return
    if (pick?.t === 'peek' || pick?.t === 'lock') return void m.submit({ t: pick.t, i })
    if (pick?.t === 'swap') {
      if (pick.a === null) return setPick({ t: 'swap', a: i })
      if (pick.a === i) return setPick({ t: 'swap', a: null })
      return void m.submit({ t: 'swap', a: pick.a, b: i })
    }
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
            {s.powers && <span className="font-tech text-[10px] text-neon-gold">⚡{s.energy![p]}</span>}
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
            const up = owner !== null || i === s.open || i === s.open2 || peek.includes(i) || (!!spy?.mine && spy.i === i)
            const fresh = s.last?.match && (s.last.a === i || s.last.b === i)
            const color = owner !== null ? SEAT_COLORS[owner % SEAT_COLORS.length] : null
            return (
              <motion.button
                key={`${cfg.seed}-${i}`}
                onClick={() => flip(i)}
                disabled={!canPlay || !covered(s, i)}
                aria-label={up ? `Carta ${i + 1} scoperta` : `Carta ${i + 1}`}
                className={clsx('relative rounded-[10%/6.25%]', canPlay && covered(s, i) && 'cursor-pointer')}
                initial={{ opacity: 0, y: -30, rotate: -8 }}
                animate={{
                  opacity: owner !== null ? 0.5 : 1,
                  y: 0,
                  rotate: 0,
                  scale: fresh ? [1, 1.15, 0.92] : owner !== null ? 0.92 : 1,
                }}
                transition={{ delay: s.moveCount === 0 ? i * 0.025 : 0, duration: fresh ? 0.6 : 0.3 }}
                whileHover={canPlay && covered(s, i) ? { y: -4 } : undefined}
                whileTap={canPlay && owner === null ? { scale: 0.94 } : undefined}
              >
                <CardView card={card} faceUp={up} width={cardW} alive />
                {s.lock?.i === i && owner === null && (
                  <span className={clsx('pointer-events-none absolute inset-0 flex items-center justify-center rounded-[10%/6.25%]', isLocked(s, i) ? 'bg-night-950/60' : '')} style={{ boxShadow: '0 0 0 2px #ffd166' }}>
                    <span className="rounded-full bg-neon-gold p-1 text-night-950 shadow-[0_0_10px_#ffd166]"><Lock size={Math.max(12, Math.round(cardW * 0.28))} /></span>
                  </span>
                )}
                {color && <span className="pointer-events-none absolute inset-0 rounded-[10%/6.25%]" style={{ boxShadow: `0 0 0 2px ${color}, 0 0 12px ${color}` }} />}
                {(spy?.i === i || moved.includes(i) || (pick?.t === 'swap' && pick.a === i)) && <span className="pointer-events-none absolute inset-0 rounded-[10%/6.25%]" style={{ boxShadow: '0 0 0 3px #ffd166, 0 0 16px #ffd166' }} />}
                {peek.includes(i) && <motion.span className="pointer-events-none absolute inset-0 rounded-[10%/6.25%] border-2 border-neon-pink" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.6], x: [0, -4, 4, -2, 0] }} transition={{ delay: 0.45 * f, duration: 0.4 }} />}
              </motion.button>
            )
          })}
        </div>
        </div>
        <Stamp text={stamp?.text ?? ''} show={!!stamp} color={stamp?.color ?? 'gold'} />
      </div>

      {s.powers && (
        <div className="flex justify-center px-3 pt-1">
          <PowerBar
            powers={[
              { id: 'peek' as const, name: 'Lampo', text: 'guardi una carta', icon: <Eye size={18} />, cost: MEMORY_COST.peek },
              { id: 'bis' as const, name: 'Bis', text: s.bis && m.current === viewer ? 'pronto!' : 'se sbagli rigiochi', icon: <RotateCw size={18} />, cost: MEMORY_COST.bis, off: !!s.bis },
              { id: 'swap' as const, name: 'Mescola', text: 'scambi due carte', icon: <Shuffle size={18} />, cost: MEMORY_COST.swap, off: s.open !== null || s.taken.filter((t) => t === null).length < 2 },
              { id: 'lock' as const, name: 'Lucchetto', text: 'blocchi una carta', icon: <Lock size={18} />, cost: MEMORY_COST.lock, off: !!s.lock },
              { id: 'third' as const, name: 'Terza carta', text: s.third && m.current === viewer ? 'pronta!' : 'se sbagli ne giri 3', icon: <Layers size={18} />, cost: MEMORY_COST.third, off: !!s.third },
            ].filter((p) => hasPower('memory', s, viewer, p.id)).map((p) => ({ ...p, left: powerLeft('memory', s, viewer, p.id) }))}
            energy={s.energy![viewer]}
            max={MEMORY_MAX_ENERGY}
            active={pick?.t ?? null}
            disabled={!canPlay}
            onPick={(t) => {
              if (t === 'bis' || t === 'third') return void m.submit({ t })
              setPick(pick?.t === t ? null : t === 'swap' ? { t, a: null } : { t })
            }}
            className="max-w-[520px]"
          />
        </div>
      )}

      <div className="flex min-h-12 items-center justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <TurnBanner show={m.canAct && !m.over} />
        {pick && <p className="text-sm text-neon-gold">{pick.t === 'peek' ? 'Tocca la carta da guardare' : pick.t === 'lock' ? 'Tocca la carta da bloccare' : pick.a === null ? 'Tocca la prima carta da scambiare' : 'Tocca la seconda carta'}</p>}
        {!pick && m.canAct && typeof s.open2 === 'number' && <p className="text-sm text-neon-gold">Gira la terza carta!</p>}
        {!m.canAct && !m.over && <p className="text-sm text-muted">Tocca a {cfg.seats[m.current].name}…</p>}
      </div>

      <EndModal open={m.over} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} delay={900} />
    </div>
  )
}

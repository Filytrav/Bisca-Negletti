import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { RotateCw, Shuffle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { createRng } from '../core/rng'
import { speedFactor } from '../core/settings'
import { FLEET, N, randomFleet, SHIP_NAMES, type NavaleMove, type NavaleState, type Shot } from '../games/navale/engine'
import { Button } from '../ui/Button'
import { cheer, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TopBar, useHandoff } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import { useMatch } from './useMatch'

const pct = (i: number) => ({ left: `${(i % N) * 10}%`, top: `${Math.floor(i / N) * 10}%`, width: '10%', height: '10%' })

/** immagini delle navi (public/art/ships/ship-5.webp …): se mancano si disegnano col codice */
const shipImg = (size: number) => `${import.meta.env.BASE_URL}art/ships/ship-${size}.webp`
const shipOk: Record<number, boolean | undefined> = {}
function useShipImage(size: number) {
  const [ok, setOk] = useState(shipOk[size])
  useEffect(() => {
    if (shipOk[size] !== undefined) return
    const img = new Image()
    img.onload = () => setOk((shipOk[size] = true))
    img.onerror = () => setOk((shipOk[size] = false))
    img.src = shipImg(size)
  }, [size])
  return ok
}

/** una nave sopra le caselle che occupa */
function Ship({ cells, sunk, color, ghost, selected }: { cells: number[]; sunk?: boolean; color: string; ghost?: 'ok' | 'bad'; selected?: boolean }) {
  const sorted = cells.slice().sort((a, b) => a - b)
  const horiz = sorted.length > 1 && sorted[1] - sorted[0] === 1
  const a = sorted[0]
  const img = useShipImage(sorted.length)
  const len = sorted.length
  return (
    <motion.div
      className="pointer-events-none absolute p-[1.2%]"
      style={{ left: `${(a % N) * 10}%`, top: `${Math.floor(a / N) * 10}%`, width: `${horiz ? len * 10 : 10}%`, height: `${horiz ? 10 : len * 10}%` }}
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: selected ? 1.06 : 1, opacity: ghost ? 0.75 : 1 }}
    >
      {(ghost || selected) && <div className={clsx('absolute inset-0 rounded-lg border-2', ghost === 'bad' ? 'border-red-500 bg-red-500/25' : 'border-neon-gold bg-neon-gold/15')} />}
      {img ? (
        // disegno orizzontale: per le navi verticali lo giro di 90°
        <div className="relative h-full w-full">
          <div className="absolute inset-[4%] rounded-full" style={{ background: sunk ? 'rgb(90 20 10 / 0.55)' : 'rgb(10 30 60 / 0.55)', boxShadow: sunk ? '0 0 0 1.5px #ff5d3b, 0 0 14px #ff5d3b88' : `0 0 0 1.5px ${color}, 0 0 14px ${color}88` }} />
          <img
            src={shipImg(len)}
            alt=""
            draggable={false}
            className="absolute left-1/2 top-1/2 max-w-none object-contain"
            style={{
              width: horiz ? '100%' : `${len * 100}%`,
              height: horiz ? '100%' : `${100 / len}%`,
              transform: `translate(-50%, -50%) ${horiz ? '' : 'rotate(90deg)'}`,
              filter: sunk ? 'grayscale(.6) sepia(.6) hue-rotate(-30deg) saturate(2.2) brightness(.75) drop-shadow(0 0 8px #ff5d3b)' : `brightness(1.35) contrast(1.15) drop-shadow(0 0 1px #fff) drop-shadow(0 0 6px ${color})`,
            }}
          />
        </div>
      ) : (
        <div
          className="h-full w-full rounded-full border-2"
          style={{
            borderColor: sunk ? '#ff5d3b' : color,
            background: sunk ? 'linear-gradient(135deg, #3a1610, #1a0b08)' : `linear-gradient(${horiz ? '180deg' : '90deg'}, #2a3360, #141a3c)`,
            boxShadow: sunk ? '0 0 12px #ff5d3b' : `0 0 8px ${color}88, inset 0 0 8px ${color}55`,
          }}
        />
      )}
    </motion.div>
  )
}

/** un colpo sulla griglia: spruzzo blu se acqua, fuoco se colpito */
/** scintille e detriti attorno al punto colpito (posizioni fisse per indice, niente casualità a ogni render) */
const SPARKS = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.3
  const d = 70 + ((i * 37) % 60)
  return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 0.5 + ((i * 13) % 10) / 12, c: ['#fff6c2', '#ffd166', '#ff9a3b', '#ff5d3b'][i % 4] }
})
const DROPS = Array.from({ length: 8 }, (_, i) => ({ x: (i - 3.5) * 16 + ((i * 7) % 5), h: 50 + ((i * 29) % 45), s: 0.6 + ((i * 11) % 6) / 10 }))

function Mark({ shot, fresh, small }: { shot: Shot; fresh: boolean; small?: boolean }) {
  const sunk = shot.sunk !== null
  const k = small ? 0.45 : sunk ? 1.5 : 1
  const D = 0.42 // il missile arriva
  return (
    <div className="pointer-events-none absolute flex items-center justify-center overflow-visible" style={pct(shot.cell)}>
      {fresh && (
        // il missile scende dall'alto con la scia
        <motion.span className="absolute h-[70%] w-[18%] rounded-full bg-gradient-to-b from-transparent via-white to-neon-gold" style={{ boxShadow: '0 0 8px #ffd166' }} initial={{ y: small ? -60 : -220, opacity: 1 }} animate={{ y: 0, opacity: [1, 1, 0] }} transition={{ duration: 0.45, ease: 'easeIn' }} />
      )}
      {shot.hit ? (
        <>
          {fresh && (
            <>
              {/* lampo */}
              <motion.span className="absolute rounded-full bg-white" style={{ width: `${220 * k}%`, height: `${220 * k}%` }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1, 1.2], opacity: [0, 0.9, 0] }} transition={{ delay: D, duration: 0.25 }} />
              {/* palla di fuoco */}
              <motion.span className="absolute rounded-full" style={{ width: `${200 * k}%`, height: `${200 * k}%`, background: 'radial-gradient(circle, #fff6c2, #ffd166 25%, #ff9a3b 45%, #ff3b3b 62%, transparent 72%)' }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.15, 1.5], opacity: [0, 1, 0] }} transition={{ delay: D, duration: sunk ? 0.9 : 0.65, ease: 'easeOut' }} />
              {/* onda d'urto */}
              <motion.span className="absolute rounded-full border-[3px] border-[#ffd166]" style={{ width: `${160 * k}%`, height: `${160 * k}%` }} initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: sunk ? 3.2 : 2.2, opacity: [0, 1, 0] }} transition={{ delay: D + 0.05, duration: 0.6, ease: 'easeOut' }} />
              {/* scintille e detriti */}
              {!small &&
                SPARKS.slice(0, sunk ? 16 : 10).map((p, i) => (
                  <motion.span key={i} className="absolute rounded-full" style={{ width: 6 * p.s * k, height: 6 * p.s * k, background: p.c, boxShadow: `0 0 6px ${p.c}` }} initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: p.x * k * 0.5, y: [0, p.y * k * 0.5, p.y * k * 0.5 + 30], opacity: [0, 1, 0] }} transition={{ delay: D, duration: 0.8 + p.s * 0.3, ease: 'easeOut' }} />
                ))}
              {/* fumo che sale */}
              {!small &&
                [0, 1, 2].map((i) => (
                  <motion.span key={`f${i}`} className="absolute rounded-full bg-[#2a2d3a]" style={{ width: `${70 * k}%`, height: `${70 * k}%`, filter: 'blur(3px)' }} initial={{ y: 0, x: 0, scale: 0.3, opacity: 0 }} animate={{ y: -50 - i * 18, x: (i - 1) * 10, scale: 1.6, opacity: [0, 0.7, 0] }} transition={{ delay: D + 0.25 + i * 0.12, duration: 1.3, ease: 'easeOut' }} />
                ))}
            </>
          )}
          {/* brace che resta accesa */}
          <motion.span className="h-[60%] w-[60%] rounded-full" style={{ background: 'radial-gradient(circle, #ffd166, #ff5d3b 60%, #8a1a10)', boxShadow: '0 0 10px #ff5d3b' }} initial={fresh ? { scale: 0 } : false} animate={{ scale: [1, 1.12, 1] }} transition={{ delay: fresh ? D + 0.2 : 0, scale: { repeat: Infinity, duration: 0.9 } }} />
        </>
      ) : (
        <>
          {fresh && (
            <>
              {/* colonna d'acqua */}
              <motion.span className="absolute bottom-1/2 w-[46%] origin-bottom rounded-t-full" style={{ background: 'linear-gradient(to top, #3ff0ffcc, #bff9ffaa, transparent)', height: small ? '120%' : '260%' }} initial={{ scaleY: 0, opacity: 0 }} animate={{ scaleY: [0, 1, 0.2], opacity: [0, 1, 0] }} transition={{ delay: D, duration: 0.7, ease: 'easeOut' }} />
              {/* gocce */}
              {!small &&
                DROPS.map((p, i) => (
                  <motion.span key={i} className="absolute rounded-full bg-[#bff9ff]" style={{ width: 5 * p.s, height: 7 * p.s, boxShadow: '0 0 4px #3ff0ff' }} initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: p.x, y: [0, -p.h, 10], opacity: [0, 1, 0] }} transition={{ delay: D + 0.05, duration: 0.85, ease: 'easeOut', times: [0, 0.45, 1] }} />
                ))}
              {/* cerchi nell'acqua */}
              {[0, 1, 2].map((j) => <motion.span key={`r${j}`} className="absolute inset-[10%] rounded-full border-2 border-neon-cyan" initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: 1.6 + j * 0.4, opacity: [0, 1, 0] }} transition={{ delay: D + j * 0.15, duration: 0.8 }} />)}
            </>
          )}
          <motion.span className="h-[26%] w-[26%] rounded-full bg-neon-cyan/70" initial={fresh ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ delay: fresh ? D + 0.1 : 0 }} />
        </>
      )}
    </div>
  )
}

export default function NavaleView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<NavaleState, NavaleMove>(cfg, remoteMoves)
  const s = m.state
  const f = speedFactor()
  const local = cfg.mode === 'local'

  // passa il telefono: il cambio di giocatore arriva dopo aver visto l'esito del proprio colpo
  const [shownTurn, setShownTurn] = useState(s.turn)
  useEffect(() => {
    if (!local) return setShownTurn(s.turn)
    const t = setTimeout(() => setShownTurn(s.turn), (s.phase === 'battle' && s.last ? 1700 : 0) * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.turn, s.phase])
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = local ? (m.isHumanHere(shownTurn) ? shownTurn : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, local && m.isHumanHere(shownTurn) && !m.over ? shownTurn : null)
  const enemy = 1 - viewer
  const myTurn = m.canAct && m.current === viewer && shownTurn === m.current && !handoff.needCover

  // schieramento: flotta proposta, si può rimescolare
  const [draft, setDraft] = useState(() => randomFleet(createRng((cfg.seed ^ (viewer * 7919)) >>> 0)))
  const placing = s.phase === 'place' && myTurn && !s.ships[viewer]
  const [sel, setSel] = useState<number | null>(null)
  const [drag, setDrag] = useState<{ k: number; off: number; start: number; moved: boolean; preview: number[] | null } | null>(null)
  const [shake, setShake] = useState(0)
  const editRef = useRef<HTMLDivElement>(null)
  const isHoriz = (cells: number[]) => cells.length > 1 && Math.abs(cells[1] - cells[0]) === 1
  const shipAt = (cells: number[], anchor: number, horiz: boolean) => {
    const r = Math.floor(anchor / N)
    const c = anchor % N
    const len = cells.length
    if (r < 0 || c < 0 || (horiz ? c + len > N : r + len > N) || r >= N) return null
    return Array.from({ length: len }, (_, i) => (horiz ? anchor + i : anchor + i * N))
  }
  const fits = (k: number, cells: number[] | null) => !!cells && !draft.some((o, j) => j !== k && o.some((x) => cells.includes(x)))
  const cellFrom = (e: React.PointerEvent) => {
    const r = editRef.current!.getBoundingClientRect()
    const cx = Math.floor(((e.clientX - r.left) / r.width) * N)
    const cy = Math.floor(((e.clientY - r.top) / r.height) * N)
    return { cx, cy, ok: cx >= 0 && cy >= 0 && cx < N && cy < N }
  }
  const setShip = (k: number, cells: number[]) => setDraft((d) => d.map((o, j) => (j === k ? cells : o)))
  const rotate = (k: number) => {
    const cells = draft[k].slice().sort((a, b) => a - b)
    const horiz = !isHoriz(cells)
    // prova a ruotare sul posto, se non ci sta sposta un po' indietro
    for (let back = 0; back < cells.length; back++) {
      const a = horiz ? cells[0] - back : cells[0] - back * N
      if (a < 0 || (horiz && Math.floor(a / N) !== Math.floor(cells[0] / N))) break
      const cand = shipAt(cells, a, horiz)
      if (fits(k, cand)) { setShip(k, cand!); sfx('card'); return }
    }
    setShake((x) => x + 1)
    vibrate(30)
  }
  const onDown = (e: React.PointerEvent) => {
    const { cx, cy, ok } = cellFrom(e)
    if (!ok) return
    const cell = cy * N + cx
    const k = draft.findIndex((o) => o.includes(cell))
    if (k < 0) {
      // tocco su acqua con una nave selezionata: la sposto lì
      if (sel !== null) {
        const cells = draft[sel].slice().sort((a, b) => a - b)
        const cand = shipAt(cells, cell, isHoriz(cells))
        if (fits(sel, cand)) { setShip(sel, cand!); sfx('card') } else { setShake((x) => x + 1); vibrate(30) }
      }
      return
    }
    const sorted = draft[k].slice().sort((a, b) => a - b)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    setDrag({ k, off: sorted.indexOf(cell), start: cell, moved: false, preview: null })
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return
    const { cx, cy } = cellFrom(e)
    const cell = Math.max(0, Math.min(N - 1, cy)) * N + Math.max(0, Math.min(N - 1, cx))
    if (cell === drag.start && !drag.moved) return
    const sorted = draft[drag.k].slice().sort((a, b) => a - b)
    const horiz = isHoriz(sorted)
    const r = Math.floor(cell / N) - (horiz ? 0 : drag.off)
    const c = (cell % N) - (horiz ? drag.off : 0)
    const rr = Math.max(0, Math.min(N - (horiz ? 1 : sorted.length), r))
    const cc = Math.max(0, Math.min(N - (horiz ? sorted.length : 1), c))
    setDrag({ ...drag, moved: true, preview: shipAt(sorted, rr * N + cc, horiz) })
  }
  const onUp = () => {
    if (!drag) return
    if (!drag.moved) {
      // tocco: la prima volta seleziona, la seconda ruota
      if (sel === drag.k) rotate(drag.k)
      else setSel(drag.k)
    } else if (drag.preview && fits(drag.k, drag.preview)) {
      setShip(drag.k, drag.preview)
      setSel(drag.k)
      sfx('card')
    } else {
      setShake((x) => x + 1)
      vibrate(30)
    }
    setDrag(null)
  }

  // effetti del colpo appena sparato
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'pink' | 'blue' } | null>(null)
  const [boom, setBoom] = useState(0)
  const shotsKey = s.shots[0].length + s.shots[1].length
  useEffect(() => {
    if (!s.last) return
    const { shot, by } = s.last
    const t: number[] = []
    sfx('missile')
    t.push(window.setTimeout(() => {
      if (shot.hit) {
        sfx(shot.sunk !== null ? 'sink' : 'boom')
        vibrate(shot.sunk !== null ? [60, 40, 90] : 40)
        if (shot.sunk !== null) {
          setBoom((b) => b + 1)
          if (s.winner !== null) clutch('FLOTTA AFFONDATA!', by === viewer ? 'gold' : 'pink')
          const size = s.ships[1 - by]![shot.sunk].length
          setStamp({ text: `${SHIP_NAMES[size].toUpperCase()} AFFONDATA!`, color: 'pink' })
          cheer(cfg.seats[by])
          cheer(cfg.seats[1 - by], 'bad')
          if (by === viewer) burst(0.5, 0.45, 50)
        } else setStamp({ text: 'COLPITO!', color: 'gold' })
      } else {
        sfx('splash')
        setStamp({ text: 'ACQUA', color: 'blue' })
      }
    }, 420 * f))
    t.push(window.setTimeout(() => setStamp(null), 1500 * f))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shotsKey])

  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: [0, 1].map((p) => (p === viewer && !local ? 'Tu' : cfg.seats[p].name)),
      details: <p className="text-center text-muted">Punti = pezzi di nave nemica colpiti (su {FLEET.reduce((a, b) => a + b, 0)})</p>,
      summary: { game: 'navale' as const, flags: [...(s.shots[1 - viewer].every((x) => x.sunk === null) ? ['flotta-intatta'] : []), ...(s.shots[viewer].length <= 45 ? ['cecchino'] : [])], vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const myShips = s.ships[viewer] ?? (s.phase === 'place' ? draft : null)
  const enemyShips = s.ships[enemy]
  const myShots = s.shots[viewer]
  const theirShots = s.shots[enemy]
  const sunkOfEnemy = new Set(myShots.filter((x) => x.sunk !== null).map((x) => x.sunk!))
  const sunkOfMine = new Set(theirShots.filter((x) => x.sunk !== null).map((x) => x.sunk!))
  const freshCell = s.last ? `${s.last.by}-${s.last.shot.cell}` : ''
  const shotSet = new Set(myShots.map((x) => x.cell))
  const fleetLeft = (ships: number[][] | null, sunk: Set<number>) => (ships ? ships.length - sunk.size : FLEET.length)

  const grid = (big: boolean, children: React.ReactNode, clickable?: (i: number) => boolean) => (
    <div className={clsx('navale-sea relative aspect-square rounded-2xl', big ? 'w-[min(92vw,calc(100dvh-20rem))] max-w-[680px]' : 'w-[min(44vw,calc(100dvh-30rem))] max-w-[300px] min-w-[150px]')}>
      <div className="absolute inset-[2%]">
        <div className="navale-grid absolute inset-0" />
        {clickable &&
          Array.from({ length: N * N }, (_, i) => (
            <button key={i} aria-label={`Spara in ${String.fromCharCode(65 + Math.floor(i / N))}${(i % N) + 1}`} disabled={!clickable(i)} onClick={() => m.submit({ t: 'shot', cell: i })} className="absolute hover:bg-neon-pink/25 disabled:hover:bg-transparent" style={pct(i)} />
          ))}
        {children}
      </div>
    </div>
  )

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="navale">
        <ScoreChip label="Le tue navi" value={fleetLeft(s.ships[viewer], sunkOfMine)} />
        <ScoreChip label="Nemiche" value={fleetLeft(enemyShips, sunkOfEnemy)} color="pink" />
      </TopBar>

      {s.phase === 'place' ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-3">
          <p className="font-display text-xl neon-text">{placing ? 'Schiera la tua flotta' : `${cfg.seats[m.current].name} schiera la flotta…`}</p>
          {placing && (
            <>
              <motion.div key={shake} animate={shake ? { x: [0, -8, 8, -5, 5, 0] } : {}} transition={{ duration: 0.35 }}>
                {grid(
                  true,
                  <>
                    {draft.map((cells, k) => (drag?.k === k && drag.preview ? null : <Ship key={k} cells={cells} color="#3ff0ff" selected={sel === k} />))}
                    {drag?.preview && <Ship key={`g${drag.k}`} cells={drag.preview} color="#3ff0ff" ghost={fits(drag.k, drag.preview) ? 'ok' : 'bad'} />}
                    <div ref={editRef} className="absolute inset-0 touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setDrag(null)} />
                  </>,
                )}
              </motion.div>
              <p className="max-w-sm text-center text-xs text-muted">Trascina le navi dove vuoi · tocca una nave per selezionarla, toccala di nuovo per ruotarla</p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="ghost" icon={<Shuffle size={16} />} onClick={() => { setSel(null); setDraft(randomFleet(createRng(Math.floor(Math.random() * 1e9)))) }}>Rimescola</Button>
                {sel !== null && <Button variant="ghost" icon={<RotateCw size={16} />} onClick={() => rotate(sel)}>Ruota</Button>}
                <Button onClick={() => m.submit({ t: 'place', ships: draft })}>Pronto!</Button>
              </div>
            </>
          )}
        </div>
      ) : (
        <motion.div key={`boom${boom}`} animate={boom ? { x: [0, -10, 9, -7, 5, -2, 0], y: [0, 4, -4, 3, -1, 0] } : {}} transition={{ duration: 0.5 }} className="flex flex-1 flex-col items-center justify-center gap-3 p-3 lg:flex-row lg:gap-10">
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-3">
              <PlayerTag seat={cfg.seats[enemy]} active={m.current === enemy && !m.over} align="left" offline={offline?.includes(enemy)} />
              <span className="font-tech text-[10px] uppercase tracking-widest text-neon-pink">acque nemiche</span>
            </div>
            {grid(
              true,
              <>
                {enemyShips?.map((cells, k) => (sunkOfEnemy.has(k) || m.over ? <Ship key={k} cells={cells} sunk={sunkOfEnemy.has(k)} color="#ff2bd6" /> : null))}
                {myShots.map((x) => <Mark key={x.cell} shot={x} fresh={freshCell === `${viewer}-${x.cell}`} />)}
              </>,
              (i) => myTurn && !shotSet.has(i),
            )}
          </div>
          <div className="flex items-center gap-4 lg:flex-col">
            {grid(
              false,
              <>
                {myShips?.map((cells, k) => <Ship key={k} cells={cells} sunk={sunkOfMine.has(k)} color="#3ff0ff" />)}
                {theirShots.map((x) => <Mark key={x.cell} shot={x} small fresh={freshCell === `${enemy}-${x.cell}`} />)}
              </>,
            )}
            <div className="flex flex-col gap-2">
              <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" />
              <span className="font-tech text-[10px] uppercase tracking-widest text-neon-cyan">la tua flotta</span>
              {myTurn && <motion.span className="font-display text-sm text-neon-cyan glow-blue" animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.2 }}>Fuoco! Scegli dove sparare</motion.span>}
            </div>
          </div>
        </motion.div>
      )}

      <div className="pointer-events-none fixed inset-0 z-30">
        <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color === 'blue' ? 'blue' : stamp?.color === 'pink' ? 'pink' : 'gold'} at="top" />
      </div>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[shownTurn].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={1800} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

import clsx from 'clsx'
import { AnimatePresence, motion, useAnimationControls } from 'motion/react'
import { Bomb, Move, Radar, RotateCw, Shield, Shuffle, Waves } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { createRng } from '../core/rng'
import { speedFactor } from '../core/settings'
import { berths, untouched, crossCells, FLEET, MAX_ENERGY, N, navaleCost, randomFleet, scanCells, SHIP_NAMES, type NavaleMove, type NavalePower, type NavaleState, type Shot } from '../games/navale/engine'
import { Button } from '../ui/Button'
import { HOT, useHotSeats } from './hot'
import { cheer, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TopBar, useHandoff, isMe } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import { useFacts, useMatch } from './useMatch'
import { PowerBar, type PowerDef } from './PowerBar'
import { hasPower, powerLeft } from '../core/picks'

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
/** la nave a fondo non si vede più: restano le croci */
const WRECK = { scale: 0.8, opacity: 0, rotate: 0, y: 3 }
/** l'affondamento: sussulto del colpo, si inclina da una parte, dall'altra, e va giù */
const SINK_H = { scale: [1, 1.05, 1, 0.92, 0.8], opacity: [1, 1, 1, 0.9, 0], rotate: [0, 3, -13, 11, 4], y: [0, -3, 0, 2, 3] }
const SINK_V = { scale: [1, 1.05, 1, 0.92, 0.8], opacity: [1, 1, 1, 0.9, 0], rotate: [0, -3, 11, -8, -3], y: [0, -3, 0, 2, 3] }
/** secondi (a velocità normale) che dura l'affondamento, dopo il colpo */
const SINK = 2.3
/** bolle: posizione lungo la nave, misura, ritardo (fisse, niente casualità a ogni disegno) */
const BUBBLES = Array.from({ length: 14 }, (_, i) => ({ at: 6 + ((i * 41) % 88), size: 5 + ((i * 7) % 4) * 2.5, wait: 0.35 + i * 0.13, up: 22 + ((i * 13) % 18) }))

/** schiuma e bolle attorno alla nave che va giù */
function SinkWater({ horiz, len, delay }: { horiz: boolean; len: number; delay: number }) {
  const f = speedFactor()
  return (
    <>
      {[0, 1, 2].map((i) => (
        <motion.span key={`w${i}`} className="absolute inset-0 rounded-full border-2 border-[#bff9ff] blur-[1px]" initial={{ scale: 0.8, opacity: 0 }} animate={{ scaleX: horiz ? 1.18 : 1.9, scaleY: horiz ? 1.9 : 1.18, opacity: [0, 0.75, 0] }} transition={{ delay: (delay + 0.5 + i * 0.5) * f, duration: 1.1 * f, ease: 'easeOut' }} />
      ))}
      {BUBBLES.slice(0, 4 + len * 2).map((b, i) => (
        <motion.span
          key={`b${i}`}
          className="absolute z-10 rounded-full border border-white/90 bg-[#bff9ff]/40"
          style={{ width: b.size, height: b.size, ...(horiz ? { left: `${b.at}%`, top: `${35 + (i % 3) * 15}%` } : { top: `${b.at}%`, left: `${30 + (i % 3) * 18}%` }) }}
          initial={{ y: 0, scale: 0.3, opacity: 0 }}
          animate={{ y: -b.up, x: [0, 3, -3, 2], scale: [0.3, 1, 1.25], opacity: [0, 1, 0] }}
          transition={{ delay: (delay + b.wait) * f, duration: 0.9 * f, ease: 'easeOut', repeat: 1 }}
        />
      ))}
    </>
  )
}

function Ship({ cells, sunk, sinkDelay, color, ghost, selected }: { cells: number[]; sunk?: boolean; /** appena affondata: secondi da aspettare perché il colpo arrivi (assente = era già a fondo) */ sinkDelay?: number; color: string; ghost?: 'ok' | 'bad'; selected?: boolean }) {
  const sorted = cells.slice().sort((a, b) => a - b)
  const horiz = sorted.length > 1 && sorted[1] - sorted[0] === 1
  const a = sorted[0]
  const img = useShipImage(sorted.length)
  const len = sorted.length
  const f = speedFactor()
  /** sta andando a fondo: me lo ricordo, così la mossa dopo non taglia l'affondamento a metà */
  const sinkAt = useRef<number | undefined>(undefined)
  if (!sunk) sinkAt.current = undefined
  else if (sinkDelay !== undefined) sinkAt.current = sinkDelay
  const wait = sinkAt.current ?? 0
  const going = !!sunk && sinkAt.current !== undefined
  const lit = `brightness(1.35) contrast(1.15) drop-shadow(0 0 1px #fff) drop-shadow(0 0 6px ${color})`
  const place = { width: horiz ? '100%' : `${len * 100}%`, height: horiz ? '100%' : `${100 / len}%`, transform: `translate(-50%, -50%) ${horiz ? '' : 'rotate(90deg)'}` }
  return (
    <motion.div
      className="pointer-events-none absolute p-[1.2%]"
      style={{ left: `${(a % N) * 10}%`, top: `${Math.floor(a / N) * 10}%`, width: `${horiz ? len * 10 : 10}%`, height: `${horiz ? 10 : len * 10}%` }}
      initial={{ scale: sunk ? 1 : 0.6, opacity: 0 }}
      animate={sunk ? { opacity: 1 } : { scale: selected ? 1.06 : 1, opacity: ghost ? 0.75 : 1 }}
      transition={sunk ? { duration: 0, delay: wait * f } : undefined}
    >
      {/* (C) appena affondata: schiuma e bolle mentre va giù */}
      {going && <SinkWater horiz={horiz} len={len} delay={wait} />}
      {(ghost || selected) && <div className={clsx('absolute inset-0 rounded-lg border-2', ghost === 'bad' ? 'border-red-500 bg-red-500/25' : 'border-neon-gold bg-neon-gold/15')} />}
      {img ? (
        // disegno orizzontale: per le navi verticali lo giro di 90°
        <motion.div
          className="relative h-full w-full"
          // con initial={false} una sequenza salta subito alla fine: per l'affondamento serve la partenza
          initial={going ? { scale: 1, opacity: 1, rotate: 0, y: 0 } : false}
          animate={sunk ? (going ? (horiz ? SINK_H : SINK_V) : WRECK) : { scale: 1, opacity: 1, rotate: 0, y: 0 }}
          transition={going ? { duration: SINK * f, delay: wait * f, ease: 'easeInOut', times: [0, 0.06, 0.32, 0.68, 1] } : { duration: 0 }}
        >
          <div className="absolute inset-[4%] rounded-full" style={{ background: sunk ? 'rgb(24 14 16 / 0.7)' : 'rgb(10 30 60 / 0.55)', boxShadow: sunk ? '0 0 0 1.5px rgb(255 93 59 / 0.55)' : `0 0 0 1.5px ${color}, 0 0 14px ${color}88` }} />
          <img src={shipImg(len)} alt="" draggable={false} className="absolute left-1/2 top-1/2 max-w-none object-contain" style={{ ...place, filter: sunk ? 'grayscale(1) brightness(.6) contrast(1.1)' : lit }} />
          {/* la nave ancora accesa, che si spegne mentre scende */}
          {going && <motion.img src={shipImg(len)} alt="" draggable={false} className="absolute left-1/2 top-1/2 max-w-none object-contain" style={{ ...place, filter: `brightness(1.9) contrast(1.1) drop-shadow(0 0 2px #fff) drop-shadow(0 0 6px ${color})` }} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: (wait + SINK * 0.45) * f, duration: SINK * 0.45 * f, ease: 'easeIn' }} />}
        </motion.div>
      ) : (
        <div
          className="h-full w-full rounded-full border-2"
          style={{
            borderColor: sunk ? '#ff5d3b' : color,
            background: sunk ? 'linear-gradient(135deg, #3a1610, #1a0b08)' : `linear-gradient(${horiz ? '180deg' : '90deg'}, #2a3360, #141a3c)`,
            boxShadow: sunk ? 'none' : `0 0 8px ${color}88, inset 0 0 8px ${color}55`,
          }}
        />
      )}
    </motion.div>
  )
}

/** scintille attorno al punto colpito (posizioni fisse per indice, niente casualità a ogni render) */
const SPARKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + (i % 3) * 0.3
  const d = 70 + ((i * 37) % 60)
  return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 0.5 + ((i * 13) % 10) / 12, c: ['#fff6c2', '#ffd166', '#ff9a3b', '#ff5d3b'][i % 4] }
})
const DROPS = Array.from({ length: 8 }, (_, i) => ({ x: (i - 3.5) * 16 + ((i * 7) % 5), h: 50 + ((i * 29) % 45), s: 0.6 + ((i * 11) % 6) / 10 }))

/** secondi (a velocità normale) prima che il colpo tocchi la casella: il siluro ci arriva correndo sulla linea */
const MISSILE = 0.42
const torpedoAt = (steps: number) => 0.15 + steps * 0.08
/** quante caselle fa il siluro prima di arrivare a cell */
const stepsTo = (cell: number, col: boolean) => (col ? Math.floor(cell / N) : cell % N)

/** Fiamma disegnata, tutta dentro la sua casella. Ogni casella parte in un punto diverso, così non ballano insieme. */
function Flame({ cell }: { cell: number }) {
  const at = { animationDelay: `-${(cell * 37) % 90}0ms` }
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full overflow-visible" aria-hidden>
      <ellipse cx="20" cy="35" rx="13" ry="3" fill="#ff5a2b" opacity="0.35" />
      <path className="nav-flame" style={at} fill="#ff5a2b" d="M20 3C23 11 32 15 32 25C32 32 27 36 20 36C13 36 8 32 8 25C8 19 12 17 13 11C16 13 17 15 17 17C20 13 20 8 20 3Z" />
      <path className="nav-flame nav-flame-in" style={at} fill="#ffc64d" d="M20 16C22 21 27 23 27 28.5C27 33 24 35.5 20 35.5C16 35.5 13 33 13 28.5C13 25 17 22 20 16Z" />
      <path fill="#fff3c4" d="M20 25C21 28 23.5 29 23.5 31.5C23.5 34 22 35.2 20 35.2C18 35.2 16.5 34 16.5 31.5C16.5 29 19 28 20 25Z" />
    </svg>
  )
}

/**
 * Un colpo sulla griglia. Acqua: spruzzo e puntino. Colpita: scoppio, poi una fiamma finché la nave resta a galla.
 * Quando la nave affonda (wreck) le fiamme si spengono e restano le croci: a colpo d'occhio si vede cosa brucia ancora.
 */
function Mark({ shot, fresh, small, at = MISSILE, by = 'missile', wreck, wreckAt }: { shot: Shot; fresh: boolean; small?: boolean; /** secondi prima dell'impatto */ at?: number; /** come arriva: col missile, di rimbalzo (bracci della bomba) o col siluro */ by?: 'missile' | 'blast' | 'torpedo'; /** la nave su questa casella è affondata */ wreck?: boolean; /** … proprio adesso, tra questi secondi */ wreckAt?: number }) {
  // come per la nave: l'istante dell'affondamento resta anche dopo la mossa seguente
  const wreckRef = useRef(wreckAt)
  if (wreckAt !== undefined) wreckRef.current = wreckAt
  const down = wreck ? wreckRef.current : undefined
  const sunk = shot.sunk !== null
  const k = small ? 0.45 : sunk ? 1.4 : 1
  const f = speedFactor()
  const D = at * f
  return (
    <div className="pointer-events-none absolute flex items-center justify-center overflow-visible" style={pct(shot.cell)}>
      {fresh && by === 'missile' && (
        // (A) il missile parte dal lato di chi spara e arriva ad arco, girandosi verso il bersaglio
        <motion.span
          className="absolute z-10 h-[70%] w-[18%] rounded-full bg-gradient-to-b from-transparent via-white to-neon-gold"
          style={{ boxShadow: '0 0 10px #ffd166, 0 0 20px #ff9a3b' }}
          initial={small ? { x: 40, y: -70, rotate: 150, opacity: 1 } : { x: -90, y: 240, rotate: 30, opacity: 1 }}
          animate={small ? { x: [40, 20, 0], y: [-70, -60, 0], rotate: [150, 170, 180], opacity: [1, 1, 0] } : { x: [-90, -45, 0], y: [240, -60, 0], rotate: [30, 90, 180], opacity: [1, 1, 0] }}
          transition={{ duration: D + 0.03, ease: 'easeIn', times: [0, 0.55, 1] }}
        />
      )}
      {shot.hit ? (
        <>
          {fresh && (
            <>
              {/* palla di fuoco */}
              <motion.span className="absolute z-10 rounded-full" style={{ width: `${190 * k}%`, height: `${190 * k}%`, background: 'radial-gradient(circle, #fffbe6 12%, #ffd166 30%, #ff9a3b 48%, #ff3b3b 62%, transparent 72%)' }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1, 1.25], opacity: [0, 1, 0] }} transition={{ delay: D, duration: sunk ? 0.7 : 0.5, ease: 'easeOut' }} />
              {/* onda d'urto */}
              <motion.span className="absolute z-10 rounded-full border-2 border-[#ffd166]" style={{ width: `${150 * k}%`, height: `${150 * k}%` }} initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: sunk ? 2.6 : 1.7, opacity: [0, 0.9, 0] }} transition={{ delay: D + 0.05, duration: 0.55, ease: 'easeOut' }} />
              {/* scintille */}
              {!small &&
                SPARKS.slice(0, sunk ? 12 : 7).map((p, i) => (
                  <motion.span key={i} className="absolute z-10 rounded-full" style={{ width: 6 * p.s * k, height: 6 * p.s * k, background: p.c }} initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: p.x * k * 0.5, y: [0, p.y * k * 0.5, p.y * k * 0.5 + 24], opacity: [0, 1, 0] }} transition={{ delay: D, duration: 0.7 + p.s * 0.2, ease: 'easeOut' }} />
                ))}
            </>
          )}
          {/* (B) fiamma accesa finché la nave è a galla; se affonda adesso si spegne dopo lo scoppio */}
          {(!wreck || down !== undefined) && (
            <motion.span
              className={small ? 'h-full w-full' : 'h-[88%] w-[88%]'}
              initial={fresh ? { scale: 0, opacity: 0 } : false}
              animate={wreck ? { scale: 0.3, opacity: 0 } : { scale: 1, opacity: 1 }}
              transition={wreck ? { delay: ((down ?? 0) + SINK * 0.35) * f, duration: 0.6 * f } : { delay: fresh ? D + 0.12 : 0, type: 'spring', stiffness: 320, damping: 16 }}
            >
              <Flame cell={shot.cell} />
            </motion.span>
          )}
          {wreck && (
            <motion.svg viewBox="0 0 20 20" className="absolute h-[52%] w-[52%]" initial={down !== undefined ? { scale: 0, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }} transition={{ delay: ((down ?? 0) + SINK * 0.8) * f, duration: 0.25 }} aria-hidden>
              <path d="M4 4L16 16M16 4L4 16" stroke="#1a0b08" strokeWidth="6" strokeLinecap="round" />
              <path d="M4 4L16 16M16 4L4 16" stroke="#ff7a5c" strokeWidth="3" strokeLinecap="round" />
            </motion.svg>
          )}
        </>
      ) : (
        <>
          {fresh && (
            <>
              {/* colonna d'acqua (il siluro lascia solo i cerchi) */}
              {by !== 'torpedo' && <motion.span className="absolute bottom-1/2 w-[46%] origin-bottom rounded-t-full" style={{ background: 'linear-gradient(to top, #3ff0ffcc, #bff9ffaa, transparent)', height: small ? '120%' : by === 'blast' ? '150%' : '240%' }} initial={{ scaleY: 0, opacity: 0 }} animate={{ scaleY: [0, 1, 0.2], opacity: [0, 1, 0] }} transition={{ delay: D, duration: 0.7, ease: 'easeOut' }} />}
              {/* gocce */}
              {!small && by === 'missile' &&
                DROPS.map((p, i) => (
                  <motion.span key={i} className="absolute rounded-full bg-[#bff9ff]" style={{ width: 5 * p.s, height: 7 * p.s, boxShadow: '0 0 4px #3ff0ff' }} initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: p.x, y: [0, -p.h, 10], opacity: [0, 1, 0] }} transition={{ delay: D + 0.05, duration: 0.85, ease: 'easeOut', times: [0, 0.45, 1] }} />
                ))}
              {/* cerchi nell'acqua */}
              {(by === 'torpedo' ? [0] : [0, 1, 2]).map((j) => <motion.span key={`r${j}`} className="absolute inset-[10%] rounded-full border-2 border-neon-cyan" initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: 1.6 + j * 0.4, opacity: [0, 1, 0] }} transition={{ delay: D + j * 0.15, duration: 0.8 }} />)}
            </>
          )}
          <motion.span className="h-[26%] w-[26%] rounded-full bg-neon-cyan/70" initial={fresh ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ delay: fresh ? D + 0.1 : 0 }} />
        </>
      )}
    </div>
  )
}

/** il siluro che corre sulla riga (da sinistra) o sulla colonna (dall'alto) con la scia, fino all'ultima casella toccata */
function Torpedo({ to, col }: { to: number; col: boolean }) {
  const f = speedFactor()
  const line = col ? to % N : Math.floor(to / N)
  const end = `${stepsTo(to, col) * 10}%`
  return (
    <motion.div
      className="pointer-events-none absolute z-10 flex items-center justify-center"
      style={{ width: '10%', height: '10%', ...(col ? { left: `${line * 10}%` } : { top: `${line * 10}%` }) }}
      initial={col ? { top: '-12%', opacity: 1 } : { left: '-12%', opacity: 1 }}
      animate={{ ...(col ? { top: end } : { left: end }), opacity: [1, 1, 0] }}
      transition={{ duration: torpedoAt(stepsTo(to, col)) * f, ease: 'linear', opacity: { duration: torpedoAt(stepsTo(to, col)) * f + 0.1, times: [0, 0.95, 1] } }}
    >
      <span className="absolute h-[30%] w-[260%] rounded-full" style={{ background: 'linear-gradient(to right, transparent, rgb(191 249 255 / 0.75))', transform: col ? 'rotate(90deg) translateX(-50%)' : 'translateX(-50%)' }} />
      <span className="absolute h-[34%] w-[80%] rounded-full bg-gradient-to-r from-[#8aa0c8] to-white shadow-[0_0_10px_#3ff0ff]" style={{ transform: col ? 'rotate(90deg)' : undefined }} />
    </motion.div>
  )
}

/**
 * Radar. Appena usato: il fascio gira sul 3×3 e il numero resta grande finché non spari.
 * Poi si fa da parte: quattro angolini e un numerino tra le caselle, che scala quando colpisci lì dentro.
 */
function RadarMark({ cell, count, left, live, bright }: { cell: number; count: number; /** pezzi di nave ancora da trovare */ left: number; live: boolean; /** sto per usare un altro radar: si rivedono bene quelli vecchi */ bright: boolean }) {
  const f = speedFactor()
  const r = Math.max(0, Math.floor(cell / N) - 1)
  const c = Math.max(0, (cell % N) - 1)
  const w = Math.min(N - 1, (cell % N) + 1) - c + 1
  const h = Math.min(N - 1, Math.floor(cell / N) + 1) - r + 1
  return (
    <motion.div className="pointer-events-none absolute z-[5]" style={{ left: `${c * 10}%`, top: `${r * 10}%`, width: `${w * 10}%`, height: `${h * 10}%` }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.4 }}>
      {(['left-0 top-0 border-l-2 border-t-2 rounded-tl-md', 'right-0 top-0 border-r-2 border-t-2 rounded-tr-md', 'left-0 bottom-0 border-l-2 border-b-2 rounded-bl-md', 'right-0 bottom-0 border-r-2 border-b-2 rounded-br-md'] as const).map((k) => (
        <span key={k} className={clsx('absolute h-[14%] w-[14%] border-neon-cyan transition-opacity duration-500', k, live || bright ? 'opacity-90' : 'opacity-40')} />
      ))}
      <AnimatePresence initial={live}>
        {live ? (
          <motion.div key="live" className="absolute inset-0 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 overflow-hidden rounded-md bg-[#04222e]/55">
              <span className="nav-sweep absolute left-1/2 top-1/2 aspect-square w-[150%]" />
              {[36, 72].map((d) => <span key={d} className="absolute left-1/2 top-1/2 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border border-neon-cyan/35" style={{ width: `${d}%` }} />)}
            </div>
            <motion.span
              className="relative font-display text-4xl text-white sm:text-5xl"
              style={{ textShadow: '0 0 4px #04222e, 0 0 14px #3ff0ff' }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.35, 1], opacity: 1 }}
              transition={{ delay: 0.9 * f, duration: 0.4 }}
            >
              {count}
            </motion.span>
          </motion.div>
        ) : (
          <motion.span
            key="memo"
            className={clsx('absolute flex h-5 min-w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border px-1 font-display text-xs lg:h-7 lg:min-w-7 lg:text-base leading-none', left ? 'border-neon-cyan bg-[#04222e] text-neon-cyan' : 'border-white/30 bg-[#04222e] text-white/70')}
            // sull'incrocio tra le caselle, così non copre dove si tocca
            style={{ left: `${(100 / w) * Math.max(1, (cell % N) - c)}%`, top: `${(100 / h) * Math.max(1, Math.floor(cell / N) - r)}%` }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {left}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

const boxOf = (cells: number[]) => {
  const sorted = cells.slice().sort((a, b) => a - b)
  const horiz = sorted.length > 1 && sorted[1] - sorted[0] === 1
  const a = sorted[0]
  return { left: `${(a % N) * 10}%`, top: `${Math.floor(a / N) * 10}%`, width: `${horiz ? sorted.length * 10 : 10}%`, height: `${horiz ? 10 : sorted.length * 10}%` }
}

function ShieldBubble({ cells }: { cells: number[] }) {
  return (
    <motion.div className="pointer-events-none absolute rounded-full border-2 border-neon-cyan bg-neon-cyan/15" style={{ ...boxOf(cells), boxShadow: '0 0 14px #3ff0ff, inset 0 0 14px #3ff0ff88' }} initial={{ scale: 1.5, opacity: 0 }} animate={{ scale: [1, 1.04, 1], opacity: 1 }} transition={{ scale: { repeat: Infinity, duration: 1.6 } }} />
  )
}

const powersFor = (s: { oldCosts?: boolean; costsV2?: boolean; fired?: [boolean, boolean] }, me: number): PowerDef<NavalePower>[] => [
  { id: 'radar', name: 'Radar', text: 'spia un 3×3', icon: <Radar size={18} />, cost: navaleCost(s).radar },
  { id: 'shield', name: 'Scudo', text: 'para un colpo', icon: <Shield size={18} />, cost: navaleCost(s).shield },
  { id: 'bomb', name: 'Bomba', text: '5 caselle a croce', icon: <Bomb size={18} />, cost: navaleCost(s).bomb },
  { id: 'torpedo', name: 'Siluro', text: s.fired ? (s.fired[me] ? 'già lanciato' : 'uno a partita') : 'riga o colonna', icon: <Waves size={18} />, cost: navaleCost(s).torpedo, off: s.fired?.[me] },
  { id: 'move', name: 'Manovra', text: 'sposti una nave', icon: <Move size={18} />, cost: navaleCost(s).move },
]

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
      if (fits(k, cand)) { setShip(k, cand!); sfx('shipPlace'); return }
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
        if (fits(sel, cand)) { setShip(sel, cand!); sfx('shipPlace') } else { setShake((x) => x + 1); vibrate(30) }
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
      sfx('shipPlace')
    } else {
      setShake((x) => x + 1)
      vibrate(30)
    }
    setDrag(null)
  }

  // come arriva l'ultimo colpo: il missile cade, la bomba si allarga dal centro, il siluro corre sulla linea
  const lastMove = m.history.at(-1)?.move
  const torpedoCol = lastMove?.t === 'torpedo' && 'col' in lastMove
  const bombAt = lastMove?.t === 'bomb' ? lastMove.cell : null
  const impactOf = (cell: number) => (s.last?.power === 'torpedo' ? torpedoAt(stepsTo(cell, torpedoCol)) : s.last?.power === 'bomb' && cell !== bombAt ? MISSILE + 0.12 : MISSILE)
  /** navi affondate dall'ultima mossa, con i secondi che mancano all'impatto */
  const sinking = (by: number, ship: number) => {
    const x = s.last?.by === by ? (s.last.shots ?? [s.last.shot]).find((k) => k.sunk === ship) : undefined
    return x && impactOf(x.cell)
  }
  /** i colpi del giocatore by sulla griglia dell'altro */
  const marks = (by: number, small?: boolean) => {
    const target = s.ships[1 - by]
    const sunkCells = new Map(s.shots[by].filter((x) => x.sunk !== null).flatMap((x) => (target?.[x.sunk!] ?? []).map((c) => [c, x.sunk!] as const)))
    const now = new Set(s.last?.by === by ? (s.last.shots ?? [s.last.shot]).map((x) => x.cell) : [])
    return s.shots[by].map((x) => {
      const ship = sunkCells.get(x.cell)
      const fresh = now.has(x.cell)
      return <Mark key={x.cell} shot={x} small={small} fresh={fresh} at={impactOf(x.cell)} by={s.last?.power === 'torpedo' ? 'torpedo' : s.last?.power === 'bomb' && x.cell !== bombAt ? 'blast' : 'missile'} wreck={ship !== undefined} wreckAt={ship === undefined ? undefined : sinking(by, ship)} />
    })
  }
  const torpedoRun = (by: number) => {
    const end = s.last?.by === by && s.last.power === 'torpedo' ? s.last.shots?.at(-1) : undefined
    return end && <Torpedo key={`t${s.shots[by].length}`} to={end.cell} col={torpedoCol} />
  }

  // effetti del colpo appena sparato
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'pink' | 'blue' } | null>(null)
  // la griglia trema quando una nave affonda (senza rimontarla: farebbe ripartire scoppio e fiamme)
  const quake = useAnimationControls()
  const shotsKey = s.shots[0].length + s.shots[1].length
  useEffect(() => {
    if (!s.last) return
    const { shot, by } = s.last
    const hitMs = impactOf(shot.cell) * 1000 * f
    const t: number[] = []
    if (s.last.blocked) {
      sfx('wall')
      setStamp({ text: 'SCUDO!', color: 'blue' })
      t.push(window.setTimeout(() => setStamp(null), 1300 * f))
      if (!s.last.shots?.length) return () => t.forEach(clearTimeout)
    }
    sfx(s.last.power === 'torpedo' ? 'torpedo' : 'missile')
    t.push(window.setTimeout(() => {
      if (shot.hit) {
        sfx(shot.sunk !== null ? 'sink' : 'boom')
        vibrate(shot.sunk !== null ? [60, 40, 90] : 40)
        if (shot.sunk !== null) {
          void quake.start({ x: [0, -10, 9, -7, 5, -2, 0], y: [0, 4, -4, 3, -1, 0] }, { duration: 0.5 })
          if (s.winner !== null) clutch('FLOTTA AFFONDATA!', by === viewer ? 'gold' : 'pink')
          const size = s.ships[1 - by]![shot.sunk].length
          setStamp({ text: `${SHIP_NAMES[size].toUpperCase()} AFFONDAT${size > 3 ? 'A' : 'O'}!`, color: 'pink' })
          cheer(cfg.seats[by])
          cheer(cfg.seats[1 - by], 'bad')
          if (by === viewer) burst(0.5, 0.45, 50)
        } else setStamp({ text: 'COLPITO!', color: 'gold' })
      } else {
        sfx('splash')
        setStamp({ text: 'ACQUA', color: 'blue' })
      }
    }, hitMs))
    t.push(window.setTimeout(() => setStamp(null), hitMs + 1080 * f))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shotsKey])

  // poteri che non sparano (radar, scudo): timbro e suono
  const usedKey = (s.used?.[0] ?? 0) + (s.used?.[1] ?? 0)
  const scansKey = (s.scans?.[0].length ?? 0) + (s.scans?.[1].length ?? 0)
  const shieldKey = `${s.shield?.[0]}-${s.shield?.[1]}`
  const prevScans = useRef(scansKey)
  const moveKey = s.lastMoveBy?.n ?? 0
  const prevMove = useRef(moveKey)
  const prevShield = useRef(shieldKey)
  useEffect(() => {
    if (scansKey > prevScans.current) {
      sfx('sonar')
      setStamp({ text: 'RADAR', color: 'blue' })
      setTimeout(() => setStamp(null), 1100 * f)
    } else if (shieldKey !== prevShield.current && (s.shield?.[0] !== null || s.shield?.[1] !== null) && !s.last?.blocked) {
      sfx('power')
      setStamp({ text: 'SCUDO ATTIVO', color: 'blue' })
      setTimeout(() => setStamp(null), 1100 * f)
    }
    if (moveKey > prevMove.current) {
      sfx('whoosh')
      setStamp({ text: 'MANOVRA!', color: 'blue' })
      setTimeout(() => setStamp(null), 1100 * f)
    }
    prevMove.current = moveKey
    prevScans.current = scansKey
    prevShield.current = shieldKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usedKey])

  // cinque colpi a segno di fila: in fiamme finché non si sbaglia
  useHotSeats(m.over ? [] : [0, 1].filter((k) => s.shots[k].length >= HOT.navale() && s.shots[k].slice(-HOT.navale()).every((x) => x.hit)), 1100 * f)

  // potere scelto e in attesa del bersaglio
  const [power, setPower] = useState<NavalePower | null>(null)
  /** siluro: lungo la riga (da sinistra) o lungo la colonna (dall'alto) */
  const [torpedoDir, setTorpedoDir] = useState<'row' | 'col'>('row')
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    if (!myTurn) setPower(null)
  }, [myTurn])
  // manovra: la griglia grande mostra la mia flotta, scelgo la nave e poi il posto
  const [mv, setMv] = useState<{ ship: number; cells: number[] | null } | null>(null)
  useEffect(() => setMv(null), [power, myTurn])
  const spots = mv ? berths(s, viewer, mv.ship) : []
  const pickMove = (cell: number) => {
    const ship = s.ships[viewer]!.findIndex((sh) => sh.includes(cell))
    if (ship >= 0 && ship !== mv?.ship) {
      if (!untouched(s, viewer, ship)) return vibrate(30)
      sfx('shipPlace')
      return setMv({ ship, cells: null })
    }
    if (!mv) return
    // toccando di nuovo lo stesso posto la nave gira
    const here = spots.filter((c) => c.includes(cell))
    if (!here.length) return vibrate(30)
    const same = mv.cells?.includes(cell) ? isHoriz(mv.cells) : null
    const dir = same === null ? isHoriz(mv.cells ?? s.ships[viewer]![mv.ship]) : !same
    sfx('shipPlace')
    setMv({ ...mv, cells: here.filter((c) => isHoriz(c) === dir).sort((a, b) => a.indexOf(cell) - b.indexOf(cell))[0] ?? (same === null ? here[0] : mv.cells) })
  }
  const moving = power === 'move' && myTurn
  const energy = s.energy?.[viewer] ?? 0
  const fire = (cell: number) => {
    if (moving) return pickMove(cell)
    if (power === 'bomb') m.submit({ t: 'bomb', cell })
    else if (power === 'radar') m.submit({ t: 'radar', cell })
    else if (power === 'torpedo') m.submit(torpedoDir === 'col' ? { t: 'torpedo', col: cell % N } : { t: 'torpedo', row: Math.floor(cell / N) })
    else m.submit({ t: 'shot', cell })
    setPower(null)
  }
  /** caselle evidenziate dal potere sotto il dito */
  const preview = hover === null || !power ? [] : power === 'bomb' ? crossCells(hover) : power === 'radar' ? scanCells(hover) : power === 'torpedo' ? Array.from({ length: N }, (_, k) => (torpedoDir === 'col' ? k * N + (hover % N) : Math.floor(hover / N) * N + k)) : []


  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: [0, 1].map((p) => (isMe(p, viewer) && !local ? 'Tu' : cfg.seats[p].name)),
      details: <p className="text-center text-muted">Punti = pezzi di nave nemica colpiti (su {FLEET.reduce((a, b) => a + b, 0)})</p>,
      summary: { game: 'navale' as const, powers: !!s.powers, powersUsed: s.used?.[viewer] ?? 0, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
      live: () => ({ flags: [...(s.powers && s.winner === viewer && s.last?.power && s.last.by === viewer ? ['potere-finale'] : []), ...(s.shots[1 - viewer].every((x) => x.sunk === null) ? ['flotta-intatta'] : []), ...(s.shots[viewer].length <= 45 ? ['cecchino'] : []), ...(facts().bombSunk ? ['affonda-bomba'] : [])] }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const myShips = s.ships[viewer] ?? (s.phase === 'place' ? draft : null)
  const enemyShips = s.ships[enemy]
  /** chi guarda non vede dove sono le navi ancora a galla */
  const hideMine = !!cfg.spectator && !m.over
  const myShots = s.shots[viewer]
  const theirShots = s.shots[enemy]
  const sunkOfEnemy = new Set(myShots.filter((x) => x.sunk !== null).map((x) => x.sunk!))
  const sunkOfMine = new Set(theirShots.filter((x) => x.sunk !== null).map((x) => x.sunk!))
  const shotSet = new Set(myShots.map((x) => x.cell))
  const fleetLeft = (ships: number[][] | null, sunk: Set<number>) => (ships ? ships.length - sunk.size : FLEET.length)

  const grid = (big: boolean, children: React.ReactNode, clickable?: (i: number) => boolean) => (
    <div className={clsx('navale-sea relative aspect-square rounded-2xl', big ? (s.powers && s.phase === 'battle' ? 'w-[min(92vw,calc(100dvh-26rem))] max-w-[640px] lg:w-[min(52vw,calc(100dvh-17rem))] lg:max-w-none' : s.phase === 'battle' ? 'w-[min(92vw,calc(100dvh-20rem))] max-w-[680px] lg:w-[min(52vw,calc(100dvh-10rem))] lg:max-w-none' : 'w-[min(92vw,calc(100dvh-20rem))] max-w-[680px]') : 'w-[min(44vw,calc(100dvh-30rem))] max-w-[300px] min-w-[150px] lg:w-[min(27vw,calc(100dvh-18rem))] lg:max-w-none')}>
      <div className="absolute inset-[2%]">
        <div className="navale-grid absolute inset-0" />
        {clickable &&
          Array.from({ length: N * N }, (_, i) => (
            <button
              key={i}
              aria-label={`${moving ? 'Casella' : 'Spara in'} ${String.fromCharCode(65 + Math.floor(i / N))}${(i % N) + 1}`}
              disabled={!clickable(i)}
              onClick={() => fire(i)}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover((h) => (h === i ? null : h))}
              className="absolute hover:bg-neon-pink/25 disabled:hover:bg-transparent"
              style={pct(i)}
            />
          ))}
        {children}
      </div>
    </div>
  )

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="navale">
        <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Le tue navi'} value={fleetLeft(s.ships[viewer], sunkOfMine)} />
        <ScoreChip label={cfg.spectator ? cfg.seats[enemy].name : 'Nemiche'} value={fleetLeft(enemyShips, sunkOfEnemy)} color="pink" />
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
        <motion.div animate={quake} className="flex flex-1 flex-col items-center justify-center gap-3 p-3 lg:flex-row lg:gap-10">
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-3">
              <PlayerTag seat={cfg.seats[enemy]} active={m.current === enemy && !m.over} align="left" offline={offline?.includes(enemy)} />
              <span className="font-tech text-[11px] uppercase tracking-widest text-neon-pink">{moving ? <span className="text-neon-cyan">la tua flotta</span> : cfg.spectator ? 'la sua flotta' : 'acque nemiche'}</span>
            </div>
            {grid(
              true,
              moving ? (
                <>
                  {myShips?.map((cells, k) => (mv?.ship === k && mv.cells ? null : <Ship key={`m${k}`} cells={cells} sunk={sunkOfMine.has(k)} color="#3ff0ff" selected={mv?.ship === k || (!mv && untouched(s, viewer, k))} />))}
                  {mv?.cells && <Ship key={`g${mv.cells.join()}`} cells={mv.cells} color="#3ff0ff" ghost="ok" />}
                  {marks(enemy)}
                </>
              ) : <>
                {enemyShips?.map((cells, k) => (sunkOfEnemy.has(k) || m.over ? <Ship key={k} cells={cells} sunk={sunkOfEnemy.has(k)} sinkDelay={sinking(viewer, k)} color="#ff2bd6" /> : null))}
                {marks(viewer)}
                {torpedoRun(viewer)}
                {/* radar: sparisce da solo quando lì dentro non c'è più niente da scoprire */}
                <AnimatePresence>
                  {!hideMine &&
                    s.scans?.[viewer].map((sc, k, all) => {
                      const area = scanCells(sc.cell)
                      const after = sc.after ?? 0
                      const left = Math.max(0, sc.count - myShots.slice(after).filter((x) => x.hit && area.includes(x.cell)).length)
                      const live = !m.over && k === all.length - 1 && sc.after === myShots.length
                      if (!live && ((sc.count > 0 && !left) || area.every((c) => shotSet.has(c)) || m.over)) return null
                      return <RadarMark key={k} cell={sc.cell} count={sc.count} left={left} live={live} bright={power === 'radar'} />
                    })}
                </AnimatePresence>
                {preview.map((c) => <div key={`p${c}`} className="pointer-events-none absolute rounded-sm bg-neon-gold/35 ring-1 ring-neon-gold" style={pct(c)} />)}
              </>,
              (i) => myTurn && (moving || power === 'torpedo' ? true : !shotSet.has(i)),
            )}
            {s.powers && (
              <PowerBar
                powers={powersFor(s, viewer).filter((p) => hasPower('navale', s, viewer, p.id)).map((p) => ({ ...p, left: powerLeft('navale', s, viewer, p.id) })).map((p) => (p.id === 'shield' && s.shield?.[viewer] != null ? { ...p, text: 'attivo', off: true } : p))}
                energy={energy}
                max={MAX_ENERGY}
                active={power}
                disabled={!myTurn}
                onPick={(p) => setPower(power === p ? null : p)}
                enemyEnergy={s.energy?.[enemy] ?? 0}
                className="max-w-[640px]"
              />
            )}
          </div>
          <div className="flex items-center gap-4 lg:flex-col">
            {grid(
              false,
              <>
                {myShips?.map((cells, k) => (hideMine && !sunkOfMine.has(k) ? null : <Ship key={k} cells={cells} sunk={sunkOfMine.has(k)} sinkDelay={sinking(enemy, k)} color="#3ff0ff" selected={power === 'shield' && !sunkOfMine.has(k)} />))}
                {/* scudo attivo: bolla sulla nave */}
                {!hideMine && s.shield?.[viewer] != null && myShips?.[s.shield[viewer]!] && <ShieldBubble cells={myShips[s.shield[viewer]!]} />}
                {power === 'shield' &&
                  myShips?.map((cells, k) =>
                    sunkOfMine.has(k) ? null : (
                      <button key={`s${k}`} aria-label={`Scudo su ${SHIP_NAMES[cells.length]}`} onClick={() => { m.submit({ t: 'shield', ship: k }); setPower(null) }} className="absolute z-10 rounded-lg" style={boxOf(cells)} />
                    ),
                  )}
                {marks(enemy, true)}
                {torpedoRun(enemy)}
                {/* (D) l'avversario sta mirando: radar che gira sulla tua flotta */}
                {s.phase === 'battle' && !m.over && m.current === enemy && (
                  <motion.div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <motion.div className="absolute left-1/2 top-1/2 h-[150%] w-[150%] -translate-x-1/2 -translate-y-1/2" style={{ background: 'conic-gradient(from 0deg, transparent 0deg, rgb(255 43 214 / 0.22) 40deg, transparent 60deg)' }} animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2.4, ease: 'linear' }} />
                  </motion.div>
                )}
              </>,
            )}
            <div className="flex flex-col gap-2">
              <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" />
              <span className="font-tech text-[11px] uppercase tracking-widest text-neon-cyan">{cfg.spectator ? 'la sua flotta' : 'la tua flotta'}</span>
              {myTurn && (
                <motion.span className="font-display text-sm text-neon-cyan glow-blue" animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.2 }}>
                  {moving ? (!mv ? 'Tocca la nave da spostare (mai colpita)' : !mv.cells ? 'Tocca dove metterla' : 'Tocca ancora per girarla, poi conferma') : power === 'shield' ? 'Tocca una tua nave da proteggere' : power === 'torpedo' ? (torpedoDir === 'col' ? 'Scegli la colonna del siluro' : 'Scegli la riga del siluro') : power === 'bomb' ? 'Dove sganci la bomba?' : power === 'radar' ? 'Dove guardi col radar?' : 'Fuoco! Scegli dove sparare'}
                </motion.span>
              )}
              {moving && mv?.cells && (
                <Button size="sm" onClick={() => { m.submit({ t: 'move', ship: mv.ship, cells: mv.cells! }); setPower(null) }}>Sposta qui</Button>
              )}
              {myTurn && power === 'torpedo' && (
                <div className="flex gap-2" role="group" aria-label="Direzione del siluro">
                  {([['row', '↔ Riga, da sinistra'], ['col', '↕ Colonna, dall’alto']] as const).map(([d, label]) => (
                    <button key={d} onClick={() => setTorpedoDir(d)} aria-pressed={torpedoDir === d} className={clsx('min-h-10 rounded-xl border px-3 text-xs font-semibold transition', torpedoDir === d ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan' : 'border-white/15 text-muted')}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}

      <div className="pointer-events-none fixed inset-0 z-30">
        <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color === 'blue' ? 'blue' : stamp?.color === 'pink' ? 'pink' : 'gold'} at="top" />
      </div>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[shownTurn].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={2700} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

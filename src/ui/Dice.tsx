import clsx from 'clsx'
import { motion } from 'motion/react'
import { useId } from 'react'
import { useSettings } from '../core/settings'
import { useUiScale } from './uiScale'

/** colori dei posti (bicchieri, puntate) */
export const SEAT_COLORS = ['#3ff0ff', '#ff2bd6', '#ffd166', '#9b30ff', '#4dff88', '#ff8a3d']

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
}

/** di sera dadi neon e bicchieri luminosi; al bar dadi d'avorio e bicchieri di cuoio */
export const useBarLook = () => useSettings((s) => s.theme) === 'bar'

export function Die({ v, size: baseSize = 44, color = '#3ff0ff', hit, dim, className }: { v: number; size?: number; color?: string; hit?: boolean; dim?: boolean; className?: string }) {
  const bar = useBarLook()
  const size = Math.round(baseSize * useUiScale())
  const gid = useId().replace(/:/g, '')
  const stroke = hit ? '#ffd166' : bar ? '#7a5236' : color
  const pip = bar ? (hit ? '#b5651d' : '#2b1f19') : hit ? '#ffd166' : color
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={clsx('shrink-0', dim && 'opacity-35', className)}
      style={{ filter: bar ? `drop-shadow(0 3px 3px rgb(0 0 0 / .5))${hit ? ' drop-shadow(0 0 8px #f2c85b)' : ''}` : `drop-shadow(0 0 ${hit ? 10 : 4}px ${stroke})` }}
    >
      <defs>
        <radialGradient id={`iv${gid}`} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#e6d6bd" />
        </radialGradient>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="20" fill={bar ? `url(#iv${gid})` : '#0d1030'} stroke={stroke} strokeWidth={bar ? 3 : 5} />
      {!bar && <rect x="12" y="12" width="76" height="76" rx="14" fill="none" stroke={color} strokeOpacity="0.25" strokeWidth="2" />}
      {v === 1 ? (
        <circle cx="50" cy="50" r="13" fill={hit ? (bar ? '#b5651d' : '#ffd166') : bar ? '#a3262e' : '#ff2bd6'} />
      ) : (
        PIPS[v]?.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8.5" fill={pip} />)
      )}
    </svg>
  )
}

/** bicchiere dei dadi: coperto (col numero di dadi) o alzato */
export function Cup({ color, lifted, n, size: baseSize = 64, shaking }: { color: string; lifted?: boolean; n?: number; size?: number; shaking?: boolean }) {
  const bar = useBarLook()
  const size = Math.round(baseSize * useUiScale())
  const gid = useId().replace(/:/g, '')
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <motion.svg
        viewBox="0 0 100 100"
        className="absolute inset-0 overflow-visible"
        animate={
          shaking
            ? { rotate: [0, -14, 12, -10, 8, 0], y: [0, -6, 0, -4, 0, 0], x: 0, opacity: 1, scale: 1 }
            : { x: lifted ? size * 0.45 : 0, y: lifted ? size * 0.08 : 0, rotate: lifted ? 75 : 0, opacity: lifted ? 0.45 : 1, scale: lifted ? 0.7 : 1 }
        }
        transition={shaking ? { duration: 0.8 } : { type: 'spring', stiffness: 200, damping: 16 }}
      >
        <defs>
          <linearGradient id={`le${gid}`} x1="0" x2="1">
            <stop offset="0" stopColor="#3b2216" />
            <stop offset=".45" stopColor="#7a4a2c" />
            <stop offset="1" stopColor="#2e1a10" />
          </linearGradient>
        </defs>
        <path d="M18 12 H82 L72 92 H28 Z" fill={bar ? `url(#le${gid})` : '#141a44'} stroke={color} strokeWidth={bar ? 3 : 5} strokeLinejoin="round" style={{ filter: bar ? 'drop-shadow(0 4px 4px rgb(0 0 0 / .6))' : `drop-shadow(0 0 6px ${color})` }} />
        <path d="M24 30 H76" stroke={color} strokeOpacity={bar ? 0.8 : 0.5} strokeWidth="3" strokeDasharray={bar ? '4 4' : undefined} />
        <path d="M27 70 H73" stroke={color} strokeOpacity={bar ? 0.8 : 0.35} strokeWidth="3" strokeDasharray={bar ? '4 4' : undefined} />
        {!lifted && n !== undefined && (
          <text x="50" y="58" textAnchor="middle" fontSize="24" fontFamily="Russo One, sans-serif" fill={bar ? '#f3e9dc' : color}>
            {n}
          </text>
        )}
      </motion.svg>
    </div>
  )
}

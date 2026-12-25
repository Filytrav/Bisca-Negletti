import { ORO } from '../core/tinta'
import clsx from 'clsx'
import { motion } from 'motion/react'
import { XMAS_ART, XMAS_CHALLENGES } from '../core/natale'

/** posto delle 12 palline sull'immagine dell'albero (in % di larghezza e altezza) */
const SPOTS: [number, number][] = [
  [50, 27], [39, 36], [61, 36],
  [50, 46], [35, 51], [65, 51], [24, 57.5], [76, 57.5],
  [50, 67], [33, 71], [67, 71], [50, 57.5],
]
const COLORS = ['#d2452f', '#f0deb4', ORO, '#6fb35a', '#e0862a', '#8fb7bd']

/**
 * Albero dei Negletti: ogni sfida vinta appende una pallina; con tutte e 12 si accende la stella.
 * Con onPick le palline (e i ganci vuoti) si toccano per vedere la sfida.
 */
export function Albero({ done, width, onPick, picked }: { done: (id: string) => boolean; width: number; onPick?: (id: string) => void; picked?: string | null }) {
  const full = XMAS_CHALLENGES.every((c) => done(c.id))
  const ball = width * 0.085
  const img = { width: '100%', height: '100%' }
  return (
    <div className="relative shrink-0" style={{ width, aspectRatio: '620 / 931' }}>
      <img src={XMAS_ART.tree} alt="" draggable={false} className="absolute inset-0" style={{ ...img, clipPath: 'inset(16.3% 0 0 0)' }} />
      <div className={clsx('absolute inset-0', full && 'xmas-star-on')}>
        <img src={XMAS_ART.tree} alt="" draggable={false} style={{ ...img, clipPath: 'inset(0 0 83.7% 0)', ...(full ? {} : { filter: 'grayscale(1)', opacity: 0.28 }) }} />
      </div>
      {XMAS_CHALLENGES.map((c, i) => {
        const ok = done(c.id)
        const inner = ok ? (
          <motion.span className="xmas-ball block rounded-full" style={{ width: ball, height: ball, ['--c' as string]: COLORS[i % COLORS.length] }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 12, delay: 0.15 + i * 0.05 }} />
        ) : (
          <span className="block rounded-full border border-dashed border-white/40 bg-fondo-950/60" style={{ width: ball * 0.8, height: ball * 0.8 }} />
        )
        const style = { left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%` }
        return onPick ? (
          <button key={c.id} type="button" onClick={() => onPick(c.id)} aria-label={`${c.title}${ok ? ', fatta' : ''}`} className={clsx('absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full p-1.5', picked === c.id && 'ring-2 ring-white')} style={style}>
            {inner}
          </button>
        ) : (
          <span key={c.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={style}>
            {inner}
          </span>
        )
      })}
    </div>
  )
}

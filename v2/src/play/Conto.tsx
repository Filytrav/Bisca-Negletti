import { motion } from 'motion/react'
import { useEffect } from 'react'
import type { Chi } from '../core/dialoghi'
import { MOODS } from '../core/moods'
import { useSettings } from '../core/settings'
import { suono } from '../tre/momenti/suoni'

const NOMI: Record<Chi, string> = { facile: 'Lag', medio: 'Ping', difficile: 'Prof', prudente: MOODS.prudente.short, spericolato: MOODS.spericolato.short, bugiardo: MOODS.bugiardo.short }

/** stanghette fatte a mano: ogni cinque una sbarra. Oltre dieci si passa al numero, se no non ci stanno */
function Tacche({ n, nuova, colore }: { n: number; nuova?: boolean; colore: string }) {
  const lite = useSettings((s) => s.lite)
  if (n > 10) return <b className={nuova && !lite ? 'gesso-scrive text-3xl leading-none' : 'text-3xl leading-none'} style={{ color: colore, animationDelay: '1.1s' }}>{n}</b>
  if (!n) return <span className="opacity-60">niente</span>
  return (
    <svg viewBox={`0 0 ${n > 5 ? 132 : 66} 34`} className="h-8 overflow-visible" style={{ width: n > 5 ? 116 : 58 }} role="img" aria-label={`${n}`}>
      {Array.from({ length: n }, (_, i) => {
        const x = Math.floor(i / 5) * 68, r = i % 5, storto = ((i * 37) % 5) - 2
        const d = r < 4 ? `M${x + 8 + r * 13 + storto * 0.5} 3 L${x + 6 + r * 13 - storto * 0.6} 31` : `M${x - 1} 26 L${x + 57} 7`
        const ultima = nuova && i === n - 1 && !lite
        return <motion.path key={i} d={d} fill="none" stroke={colore} strokeWidth={3.6} strokeLinecap="round" initial={ultima ? { pathLength: 0, opacity: 0 } : false} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: 1.1, duration: 0.28, opacity: { delay: 1.1, duration: 0.01 } }} />
      })}
    </svg>
  )
}
/** Il conto in sospeso col personaggio, segnato col gesso su una lavagnetta. `nuova` = chi ha appena preso una tacca. */
export function Conto({ chi, n, nuova, className }: { chi: Chi; n: [number, number]; nuova?: 'tu' | 'lui'; className?: string }) {
  useEffect(() => {
    if (!nuova || useSettings.getState().lite) return
    const t = setTimeout(() => suono('gessetto'), 1100)
    return () => clearTimeout(t)
  }, [nuova])
  return (
    <div className={`lavagna-legno lavagnetta ${className ?? ''}`} data-conto={`${n[0]}-${n[1]}`}>
      <div className="lavagna">
        <p className="lavagnetta-titolo">Conto in sospeso</p>
        <div className="lavagnetta-righe">
          <span>Tu</span><Tacche n={n[0]} nuova={nuova === 'tu'} colore="#bfe6cc" />
          <span>{NOMI[chi]}</span><Tacche n={n[1]} nuova={nuova === 'lui'} colore="#ffc1a6" />
        </div>
      </div>
    </div>
  )
}

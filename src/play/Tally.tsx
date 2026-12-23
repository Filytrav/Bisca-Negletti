import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { CardId } from '../core/cards'
import { countNote, sfx } from '../core/fx'
import { speedFactor, useSettings } from '../core/settings'
import { CardView } from '../ui/CardView'

export interface TallySide {
  name: string
  tone: 'blue' | 'pink'
  /** carte che valgono punti */
  cards: { card: CardId; v: number }[]
  /** punti che non vengono dalle carte (ultima presa, poteri) */
  extra?: { label: string; v: number }[]
}

/** passi della conta: k va da 0 a n, uno ogni ms; poi onDone (una volta sola) */
export function useSteps(n: number, ms: number, onDone?: () => void, wait = 900) {
  const lite = useSettings((x) => x.lite)
  const [k, setK] = useState(lite ? n : 0)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const f = speedFactor()
    if (k < n) {
      const t = setTimeout(() => setK((x) => x + 1), (k ? ms : 350) * f)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => done.current?.(), lite ? 0 : wait * f)
    return () => clearTimeout(t)
  }, [k, n, ms, wait, lite])
  return k
}

/** posto della carta i di n in una fila larga quanto lo spazio: si accavallano solo se serve */
export const fanLeft = (i: number, n: number, w: number) => `min(${Math.round(i * w * 0.62)}px, calc((100% - ${w}px) * ${n > 1 ? i / (n - 1) : 0}))`

/**
 * Conta dei punti: le carte prese che valgono si contano una per una e il totale sale.
 * Le due squadre contano insieme, dalla carta più piccola alla più grossa.
 */
export function PointTally({ sides, fmt = String, onDone }: { sides: TallySide[]; fmt?: (v: number) => string; onDone?: () => void }) {
  const rows = sides.map((x) => [...x.cards.slice().sort((a, b) => a.v - b.v), ...(x.extra ?? [])] as { card?: CardId; label?: string; v: number }[])
  const n = Math.max(1, ...rows.map((r) => r.length))
  const k = useSteps(n, Math.max(130, Math.min(330, 3600 / n)), onDone)
  useEffect(() => {
    if (k) countNote(k / n)
    if (k === n) sfx('chips')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  const totals = rows.map((r) => r.slice(0, k).reduce((t, x) => t + x.v, 0))
  const best = Math.max(...totals)
  // telefoni bassi: carte più piccole, così il tasto Avanti resta in vista
  const W = window.innerHeight < 700 ? 28 : 40
  return (
    <div className="grid gap-3 [@media(max-height:700px)]:gap-2">
      {sides.map((x, t) => {
        const seen = rows[t].slice(0, k)
        const last = k <= rows[t].length ? seen.at(-1) : undefined
        const cards = seen.filter((c) => c.card)
        const total = rows[t].filter((c) => c.card).length
        const wins = k === n && totals[t] === best && totals.filter((v) => v === best).length === 1
        return (
          <div key={t} className={clsx('rounded-2xl border px-3 py-2 [@media(max-height:700px)]:py-1 transition-shadow duration-300', x.tone === 'blue' ? 'border-neon-cyan/50 bg-neon-blue/10' : 'border-neon-pink/50 bg-neon-pink/10', wins && 'shadow-[0_0_22px_rgb(255_209_102/0.45)]')}>
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-left text-sm font-semibold">{x.name}</span>
              <span className="flex items-center gap-2 font-display">
                <AnimatePresence mode="popLayout" initial={false}>
                  {last && (
                    <motion.span key={k} className="whitespace-nowrap text-sm text-neon-gold" initial={{ y: 12, opacity: 0, scale: 0.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ duration: 0.16 }}>
                      {last.label ? `${last.label} ` : ''}{last.v < 0 ? '−' : '+'}{fmt(Math.abs(last.v))}
                    </motion.span>
                  )}
                </AnimatePresence>
                <motion.span key={`t${totals[t]}`} className={clsx('tabular min-w-[2ch] whitespace-nowrap text-right', fmt === String ? 'text-3xl' : 'text-xl', x.tone === 'blue' ? 'text-neon-cyan' : 'text-neon-pink')} initial={{ scale: 1 + Math.min(0.5, 0.15 + (last?.v ?? 0) * 0.03) }} animate={{ scale: 1 }} transition={{ duration: 0.18 }}>
                  {fmt(totals[t])}
                </motion.span>
              </span>
            </div>
            <div className="relative mt-1.5" style={{ height: W * 1.6 + 4 }}>
              {cards.map((c, i) => (
                <motion.div key={c.card} className="absolute top-1" style={{ left: fanLeft(i, total, W), zIndex: i }} initial={{ y: -26, scale: 1.35, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 22 }}>
                  <CardView card={c.card} width={W} highlight={i === cards.length - 1 && k < n ? 'gold' : null} />
                </motion.div>
              ))}
              {!cards.length && k === n && <p className="pt-5 text-center text-xs text-muted">Nessuna carta di valore</p>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

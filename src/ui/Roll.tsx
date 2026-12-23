import clsx from 'clsx'
import { motion } from 'motion/react'
import { useSettings } from '../core/settings'

/** Numero a rulli, come un contachilometri: quando cambia, ogni cifra gira fino a quella nuova. */
export function Roll({ value, className }: { value: number; className?: string }) {
  const lite = useSettings((x) => x.lite)
  if (lite || !Number.isInteger(value) || value < 0) return <span className={className}>{value}</span>
  const digits = String(value).split('')
  return (
    <span className={clsx('inline-flex', className)}>
      <span className="sr-only">{value}</span>
      {digits.map((d, i) => (
        // la chiave conta da destra: le unità restano unità anche se si aggiunge una cifra
        <span key={digits.length - i} aria-hidden className="inline-block h-[1em] overflow-hidden leading-none">
          <motion.span className="flex flex-col items-center" initial={false} animate={{ y: `${-Number(d)}em` }} transition={{ type: 'spring', stiffness: 130, damping: 17, delay: (digits.length - 1 - i) * 0.08 }}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => (
              <span key={k} className="block h-[1em]">{k}</span>
            ))}
          </motion.span>
        </span>
      ))}
    </span>
  )
}

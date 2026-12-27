import clsx from 'clsx'
import { motion } from 'motion/react'
import type { TrophyColor } from '../core/stats'
import { EmblemPicker } from '../ui/Emblem'
import { TROPHY_COLORS, TrophyCup } from '../ui/TrophyCup'

export interface Prize {
  color: TrophyColor
  emblem: string
  emblemBg: string
}
export const DEFAULT_PRIZE: Prize = { color: 'oro', emblem: 'logo', emblemBg: '#4b3022' }

const COLORS = Object.keys(TROPHY_COLORS) as TrophyColor[]

/** Coppa personalizzata: colore, e sul medaglione un simbolo, una sigla, una foto propria (o la copertina di un gioco). */
export function PrizeEditor({ value, onChange, kind = 'coppa', children }: { value: Prize; onChange: (p: Prize) => void; kind?: 'coppa' | 'evento'; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <motion.div key={`${value.color}${value.emblem.slice(0, 40)}${value.emblemBg}`} className="mx-auto sm:mx-0" initial={{ scale: 0.85, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
        <TrophyCup color={value.color} emblem={value.emblem} emblemBg={value.emblemBg} size={120} kind={kind} />
      </motion.div>
      <div className="min-w-0 flex-1 space-y-4">
        <div>
          <p className="mb-2 text-xs text-muted">Colore della coppa</p>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button key={c} type="button" onClick={() => onChange({ ...value, color: c })} aria-pressed={value.color === c} aria-label={TROPHY_COLORS[c].name} className={clsx('h-9 w-9 rounded-full border-2 transition', value.color === c ? 'scale-110 border-white' : 'border-transparent')} style={{ background: `linear-gradient(135deg, ${TROPHY_COLORS[c].c.join(',')})` }} />
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs text-muted">Medaglione</p>
          <EmblemPicker value={value.emblem} bg={value.emblemBg} onChange={(emblem, emblemBg) => onChange({ ...value, emblem, emblemBg })} />
        </div>
        {children}
      </div>
    </div>
  )
}

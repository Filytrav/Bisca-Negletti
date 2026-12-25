import clsx from 'clsx'
import { motion } from 'motion/react'
import { Zap } from 'lucide-react'

export interface PowerDef<P extends string> {
  id: P
  name: string
  text: string
  icon: React.ReactNode
  cost: number
  /** non usabile ora (es. scudo già attivo) */
  off?: boolean
  /** usi rimasti in questa partita (assente = senza limite) */
  left?: number
}

/** Barra dell'energia e pulsanti dei poteri (Sala dei poteri), uguale in tutti i giochi. */
export function PowerBar<P extends string>({ powers, energy, max, active, disabled, onPick, enemyEnergy, className }: { powers: PowerDef<P>[]; energy: number; max: number; active: P | null; disabled: boolean; onPick: (p: P) => void; enemyEnergy?: number; className?: string }) {
  return (
    <div className={clsx('flex w-full flex-col gap-1.5', className)}>
      <div className="flex items-center gap-2">
        <Zap size={16} className="text-oro" />
        <div className="flex gap-1">
          {Array.from({ length: max }, (_, i) => (
            <motion.span key={i} className={clsx('h-3 w-5 rounded-sm border', i < energy ? 'border-oro bg-oro shadow-[0_0_8px_var(--oro)]' : 'border-white/20 bg-white/5')} animate={i === energy - 1 ? { scale: [1.4, 1] } : {}} />
          ))}
        </div>
        {enemyEnergy !== undefined && <span className="ml-auto font-cifre text-xs text-muted">avversario ⚡{enemyEnergy}</span>}
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${powers.length}, minmax(0, 1fr))` }}>
        {powers.map((p) => {
          const ok = !disabled && energy >= p.cost && !p.off && p.left !== 0
          return (
            <motion.button
              key={p.id}
              disabled={!ok && active !== p.id}
              onClick={() => onPick(p.id)}
              whileTap={{ scale: 0.92 }}
              className={clsx('relative flex flex-col items-center rounded-xl border px-1 py-1.5 text-center transition disabled:border-white/10', active === p.id ? 'border-oro bg-oro/20 text-oro shadow-[0_0_14px_color-mix(in srgb, var(--oro) 53%, transparent)]' : 'border-filo/40 bg-fondo-900/70 text-mio')}
            >
              <span className={clsx(!ok && active !== p.id && 'opacity-45')}>{p.icon}</span>
              <span className={clsx('text-xs font-semibold leading-tight', !ok && active !== p.id && 'text-muted')}>{p.name}</span>
              <span className="text-xs leading-tight text-muted">{p.left === 0 ? 'finito' : p.text}</span>
              <span className={clsx('font-cifre text-xs', !ok && active !== p.id ? 'text-oro/60' : 'text-oro')}>⚡{p.cost}</span>
              {!!p.left && <span title={`Te ne restano ${p.left} in questa partita`} className="absolute right-1 top-1 rounded-full bg-oro/20 px-1.5 text-xs font-semibold text-oro">×{p.left}</span>}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

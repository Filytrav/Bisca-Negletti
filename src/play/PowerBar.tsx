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
        <Zap size={16} className="text-neon-gold" />
        <div className="flex gap-1">
          {Array.from({ length: max }, (_, i) => (
            <motion.span key={i} className={clsx('h-3 w-5 rounded-sm border', i < energy ? 'border-neon-gold bg-neon-gold shadow-[0_0_8px_#ffd166]' : 'border-white/20 bg-white/5')} animate={i === energy - 1 ? { scale: [1.4, 1] } : {}} />
          ))}
        </div>
        {enemyEnergy !== undefined && <span className="ml-auto font-tech text-[11px] text-muted">avversario ⚡{enemyEnergy}</span>}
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
              className={clsx('relative flex flex-col items-center rounded-xl border px-1 py-1.5 text-center transition disabled:border-white/10', active === p.id ? 'border-neon-gold bg-neon-gold/20 text-neon-gold shadow-[0_0_14px_#ffd16688]' : 'border-neon-blue/40 bg-night-900/70 text-neon-cyan')}
            >
              <span className={clsx(!ok && active !== p.id && 'opacity-45')}>{p.icon}</span>
              <span className={clsx('text-xs font-semibold leading-tight', !ok && active !== p.id && 'text-muted')}>{p.name}</span>
              <span className="text-[11px] leading-tight text-muted">{p.left === 0 ? 'finito' : p.text}</span>
              <span className={clsx('font-tech text-[11px]', !ok && active !== p.id ? 'text-neon-gold/60' : 'text-neon-gold')}>⚡{p.cost}</span>
              {!!p.left && <span title={`Te ne restano ${p.left} in questa partita`} className="absolute right-1 top-1 rounded-full bg-neon-gold/20 px-1.5 text-[10px] font-semibold text-neon-gold">×{p.left}</span>}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

import clsx from 'clsx'
import { motion } from 'motion/react'
import { Zap } from 'lucide-react'
import { basso, useVista } from '../tre/scena'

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

/**
 * Barra dell'energia e pulsanti dei poteri (Sala dei poteri), uguale in tutti i giochi.
 * Col telefono di traverso sotto al tavolo non c'è posto: diventa una colonnina di tasti stretti in un angolo.
 */
export function PowerBar<P extends string>({ powers, energy, max, active, disabled, onPick, enemyEnergy, className, angolo: voluto = 'destra' }: { powers: PowerDef<P>[]; energy: number; max: number; active: P | null; disabled: boolean; onPick: (p: P) => void; enemyEnergy?: number; className?: string; /** col telefono di traverso: destra = una colonna a destra, mano = due colonne basse di fianco alle carte, centro = in basso in mezzo */ angolo?: 'destra' | 'mano' | 'centro' }) {
  const corto = useVista((v) => basso(v.w, v.h))
  // sui telefoni piccoli di traverso la barra larga finirebbe sulle carte: restano disegno e costo (cosa fanno è scritto a inizio partita)
  const stretto = useVista((v) => basso(v.w, v.h) && v.w < 760)
  const angolo = stretto && voluto === 'mano' ? 'destra' : voluto
  return (
    <div className={corto ? clsx('fixed bottom-2 z-30 flex flex-col gap-1.5', angolo === 'centro' ? (stretto ? 'left-[9.4rem]' : 'left-[43%] w-[16.5rem] -translate-x-1/2') : angolo === 'mano' ? 'right-2 w-[16.5rem]' : stretto ? 'right-2' : 'right-2 w-[9.5rem]') : clsx('flex w-full flex-col gap-1.5', className)}>
      <div className="flex items-center gap-2">
        <Zap size={16} className="text-oro" />
        <div className="flex gap-1">
          {Array.from({ length: max }, (_, i) => (
            <motion.span key={i} className={clsx('h-3 rounded-sm border', corto && (stretto || angolo === 'destra') ? 'w-3' : 'w-5', i < energy ? 'border-oro bg-oro shadow-[0_6px_16px_rgb(0_0_0/0.45)]' : 'border-white/20 bg-white/5')} animate={i === energy - 1 ? { scale: [1.4, 1] } : {}} />
          ))}
        </div>
        {enemyEnergy !== undefined && !(corto && (stretto || angolo === 'destra')) && <span className="ml-auto font-cifre text-xs text-muted">avversario ⚡{enemyEnergy}</span>}
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${stretto || !corto ? powers.length : angolo === 'destra' ? 1 : 2}, minmax(0, 1fr))` }}>
        {powers.map((p) => {
          const ok = !disabled && energy >= p.cost && !p.off && p.left !== 0
          const costo = <span className={clsx('font-cifre text-xs', !ok && active !== p.id ? 'text-oro/60' : 'text-oro')}>⚡{p.cost}</span>
          return (
            <motion.button
              key={p.id}
              disabled={!ok && active !== p.id}
              onClick={() => onPick(p.id)}
              aria-label={`${p.name}: ${p.text}, costa ${p.cost}`}
              whileTap={{ scale: 0.92 }}
              className={clsx('relative flex items-center rounded-xl border transition disabled:border-white/10', stretto ? 'min-h-8 w-[3.1rem] justify-center' : corto ? 'min-h-8 gap-1 px-2 text-left' : 'flex-col px-1 py-1.5 text-center', active === p.id ? 'border-oro bg-[color-mix(in_srgb,var(--oro)_22%,var(--legno-notte))] text-oro shadow-[0_6px_16px_rgb(0_0_0/0.45)]' : 'border-filo/40 bg-fondo-900/95 text-mio')}
            >
              <span className="flex items-center gap-1.5">
                {(!corto || stretto || angolo === 'destra') && <span className={clsx(corto && 'shrink-0 [&>svg]:size-4', !ok && active !== p.id && 'opacity-45')}>{p.icon}</span>}
                {(!corto || stretto) && costo}
              </span>
              {!stretto && <span className={clsx('text-xs font-semibold leading-tight', corto && 'min-w-0 flex-1 truncate', !ok && active !== p.id && 'text-muted')}>{p.name}</span>}
              {!corto && <span className="text-xs leading-tight text-muted">{p.left === 0 ? 'finito' : p.text}</span>}
              {corto && !stretto && costo}
              {!!p.left && <span title={`Te ne restano ${p.left} in questa partita`} className={clsx(stretto ? 'absolute -right-1 -top-2 !bg-fondo-950 ring-1 ring-oro/50' : corto ? '' : 'absolute right-1 top-1', 'rounded-full bg-oro/20 text-xs font-semibold text-oro', corto ? 'px-1' : 'px-1.5')}>×{p.left}</span>}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

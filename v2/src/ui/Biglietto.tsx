import clsx from 'clsx'
import { X } from 'lucide-react'

/** Foglietto di carta appuntato al muro: l'avviso di chi tiene il bar e il cartello del bar chiuso. */
export function Biglietto({ children, onChiudi, className }: { children: React.ReactNode; onChiudi?: () => void; className?: string }) {
  return (
    <div className={clsx('biglietto', className)}>
      <i className="biglietto-chiodo" aria-hidden />
      <div className={clsx('biglietto-carta', onChiudi && 'pr-9!')}>{children}</div>
      {onChiudi && <button onClick={onChiudi} aria-label="Chiudi l’avviso" className="absolute right-0 top-0 flex h-11 w-10 items-center justify-center opacity-70"><X size={17} /></button>}
    </div>
  )
}

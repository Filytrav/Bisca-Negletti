import clsx from 'clsx'
import { useEffect, useRef } from 'react'

/** Le schede in cima alle pagine, uguali dappertutto: quella scelta è tutta oro e resta sempre in vista. */
export function Schede<T extends string>({ voci, scelta, onScelta, nome, piccole, file, className }: { voci: readonly (readonly [T, string])[]; scelta: T; onScelta: (v: T) => void; /** come si legge ad alta voce */ nome?: string; piccole?: boolean; /** più di quattro voci: sul telefono file da tre, così nessuna resta tagliata */ file?: boolean; className?: string }) {
  const fila = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const s = fila.current, e = s?.querySelector<HTMLElement>('[aria-selected=true]')
    if (s && e) s.scrollTo({ left: e.offsetLeft - s.offsetLeft - s.clientWidth / 2 + e.clientWidth / 2 })
  }, [scelta])
  return (
    <div ref={fila} role="tablist" aria-label={nome} className={clsx('-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1', file && 'max-sm:mx-0 max-sm:grid max-sm:grid-cols-3 max-sm:px-0 max-sm:[&>button]:px-1 max-[360px]:[&>button]:text-xs max-sm:[&>button:last-child:nth-child(3n+1)]:col-span-3', className)}>
      {voci.map(([id, label]) => (
        <button
          key={id}
          role="tab"
          aria-selected={scelta === id}
          onClick={() => onScelta(id)}
          className={clsx('scheda shrink-0 whitespace-nowrap rounded-full font-semibold transition', piccole ? 'min-h-9 px-3 text-xs' : 'min-h-11 px-4 text-sm', scelta === id ? 'tasto' : 'border border-filo/40 bg-fondo-900/60 text-muted hover:text-text')}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

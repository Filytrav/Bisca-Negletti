import clsx from 'clsx'
import { cella, COLONNE, righe } from '../core/fogli'
import type { Mazzo } from '../core/mazzi'

/** Una carta ritagliata dal foglio del suo mazzo: la stessa immagine che si vede sul tavolo. Riempie chi la contiene. */
export function CartaDalFoglio({ mazzo, faccia, className }: { mazzo: Mazzo; /** "C1" (italiane), "K-h" o "jolly" (francesi) */ faccia: string; className?: string }) {
  const { fr, i } = cella(faccia)
  const r = righe(fr)
  return (
    <span
      aria-hidden
      className={clsx('block h-full w-full rounded-[10%/6.25%] bg-fondo-950', className)}
      style={{
        backgroundImage: `url(${import.meta.env.BASE_URL}${fr ? mazzo.fogli.fr : mazzo.fogli.it})`,
        backgroundSize: `${COLONNE * 100}% ${r * 100}%`,
        backgroundPosition: `${((i % COLONNE) / (COLONNE - 1)) * 100}% ${(Math.floor(i / COLONNE) / (r - 1)) * 100}%`,
      }}
    />
  )
}

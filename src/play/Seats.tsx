import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Children, useLayoutEffect, useRef, useState } from 'react'

/**
 * Impaginazione comune dei giochi di carte: il tavolo è una griglia 3×3, così niente si sovrappone.
 *
 *   [mazzo/info]  [giocatori in alto]  [prese avversari]
 *   [sinistra]    [centro: carte]      [destra]
 *   [mazzo]       [io: nome e turno]   [le mie prese]
 *
 * Gli avversari stanno nelle celle (in alto, a sinistra, a destra), le carte giocate al centro con una
 * misura calcolata sullo spazio che resta davvero, mazzo e mazzetti negli angoli.
 */

export type Place = 'top' | 'topLeft' | 'topRight' | 'left' | 'right'

/** Dove siede p visto da chi guarda (si gioca in senso antiorario: il prossimo è alla tua destra). */
export function placeOf(p: number, viewer: number, n: number): Place | 'bottom' {
  const r = (p - viewer + n) % n
  if (r === 0) return 'bottom'
  const L: Record<number, Place[]> = {
    2: ['top'],
    3: ['topRight', 'topLeft'],
    4: ['right', 'top', 'left'],
    5: ['right', 'topRight', 'topLeft', 'left'],
    6: ['right', 'topRight', 'top', 'topLeft', 'left'],
  }
  return (L[n] ?? L[6])[r - 1] ?? 'top'
}

/** Dove va la carta giocata da quel posto, in larghezze (x) e altezze (y) di carta dal centro. */
export const TRICK_OFFSET: Record<Place | 'bottom', [number, number]> = {
  bottom: [0, 0.46],
  top: [0, -0.46],
  left: [-1.02, 0],
  right: [1.02, 0],
  topLeft: [-0.56, -0.5],
  topRight: [0.56, -0.5],
}

/** Tavolo largo e basso (PC): la croce diventa quasi una fila, così le carte non rimpiccioliscono per l'altezza. */
const FLAT_OFFSET: Record<Place | 'bottom', [number, number]> = {
  left: [-1.7, 0],
  topLeft: [-1.15, -0.12],
  top: [-0.56, -0.1],
  bottom: [0.56, 0.1],
  topRight: [1.15, -0.12],
  right: [1.7, 0],
}
const isFlat = (box: Box, n: number) => n === 4 && box.w > box.h * 2.2

/** In due le carte giocate stanno affiancate (un po' sfalsate), non una sopra l'altra: in larghezza c'è
 * più spazio che in altezza, quindi possono essere grandi. */
export function trickOffset(place: Place | 'bottom', n: number, box?: Box): [number, number] {
  if (box && isFlat(box, n)) return FLAT_OFFSET[place]
  if (n === 2) return place === 'bottom' ? [0.56, 0.12] : [-0.56, -0.12]
  return TRICK_OFFSET[place]
}

/** larghezza delle carte della presa perché la croce stia nella cella del centro */
export function trickWidth(box: Box, maxW: number, n: number) {
  if (box.w < 60 || box.h < 60) return maxW
  if (isFlat(box, n)) return Math.round(Math.max(36, Math.min(maxW, box.w / 4.6, box.h / (1.3 * 1.6))))
  const spanX = n === 2 ? 2.2 : n === 3 ? 2.3 : 3.15 // da sinistra a destra, in carte
  const spanY = n === 2 ? 1.3 : 2.05 // altezze di carta dall'alto al basso
  return Math.round(Math.max(36, Math.min(maxW, box.w / spanX, box.h / (spanY * 1.6))))
}

/** larghezza delle carte in tavola (Scopa, Rubamazzo) perché tutte stiano nella cella */
export function fitWidth(box: Box, k: number, maxW: number, gap = 8) {
  if (box.w < 60 || box.h < 60 || k === 0) return maxW
  let best = 0
  for (let cols = 1; cols <= k; cols++) {
    const rows = Math.ceil(k / cols)
    const w = Math.min((box.w - gap * (cols - 1)) / cols, (box.h - gap * (rows - 1)) / rows / 1.6)
    best = Math.max(best, w)
  }
  return Math.round(Math.max(34, Math.min(maxW, best)))
}

export interface Box {
  w: number
  h: number
}

/** misura di un elemento, aggiornata quando cambia (rotazione del tablet, finestra) */
export function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [box, setBox] = useState<Box>({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const set = () => setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight }))
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, box] as const
}

/** colore del tavolo per ogni seme: più caldi di quelli delle carte, se no sul blu oro e rosa si spengono */
export const TABLE_TINT: Record<string, string> = { C: '#ff1f5f', D: '#ff8a00', S: '#3ff0ff', B: '#9b30ff' }

export function SeatGrid({
  n,
  viewer,
  seat,
  center,
  tl,
  tr,
  bl,
  br,
  me,
  className,
  children,
  tint,
}: {
  /** colore del seme di briscola: si allarga sul tavolo dal punto from (in %) */
  tint?: { color: string; from: string } | null
  n: number
  viewer: number
  /** blocco di un avversario (nome + carte coperte), messo nella sua cella */
  seat: (p: number, place: Place) => React.ReactNode
  /** il centro del tavolo: riceve la misura della cella */
  center: (box: Box) => React.ReactNode
  tl?: React.ReactNode
  tr?: React.ReactNode
  bl?: React.ReactNode
  br?: React.ReactNode
  /** chi guarda: nome e turno, in basso al centro */
  me?: React.ReactNode
  className?: string
  /** sovrapposizioni (mescolata, timbri, riepiloghi) */
  children?: React.ReactNode
}) {
  const [centerRef, box] = useBox<HTMLDivElement>()
  const others = Array.from({ length: n - 1 }, (_, k) => (viewer + 1 + k) % n)
  const at = (pl: Place[]) => others.filter((p) => pl.includes(placeOf(p, viewer, n) as Place)).sort((a, b) => ORDER[placeOf(a, viewer, n) as Place] - ORDER[placeOf(b, viewer, n) as Place])
  const side = (pl: Place) => at([pl]).map((p) => <div key={p} className={clsx('flex min-w-0 flex-col items-center gap-1 [@media(min-aspect-ratio:1/1)]:gap-2', pl === 'right' ? '[@media(min-aspect-ratio:1/1)]:flex-row-reverse' : '[@media(min-aspect-ratio:1/1)]:flex-row')}>{seat(p, pl)}</div>)
  // senza niente negli angoli in alto i giocatori ai lati usano anche la prima riga: sui telefoni bassi finivano tagliati
  const sideRow = tl || tr ? undefined : '1 / 3'
  return (
    // il tavolo ha la sua misura dal layout a colonna; la griglia lo riempie in posizione assoluta, così
    // la riga centrale ha sempre un'altezza vera (Safari su iPad la calcolava a zero e le carte giocate
    // venivano minuscole)
    <div className={clsx('neon-table felt relative m-2 min-h-0 flex-1 overflow-hidden rounded-[2rem] sm:m-4', className)}>
      <AnimatePresence>
        {tint && (
          <motion.div key={tint.color} className="pointer-events-none absolute inset-0" style={{ '--tint': tint.color } as React.CSSProperties} aria-hidden exit={{ opacity: 0 }}>
            <motion.div className="table-tint absolute inset-0" initial={{ clipPath: `circle(0% at ${tint.from})` }} animate={{ clipPath: `circle(150% at ${tint.from})` }} transition={{ duration: 1.1, ease: 'easeOut' }} />
            <motion.div className="table-tint absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} transition={{ delay: 0.3, duration: 1.6 }} />
          </motion.div>
        )}
      </AnimatePresence>
    <div
      className="absolute inset-0 grid p-2 sm:p-3"
      style={{ gridTemplateColumns: 'minmax(0,auto) minmax(0,1fr) minmax(0,auto)', gridTemplateRows: 'auto minmax(0,1fr) auto', gridTemplateAreas: '"tl top tr" "left center right" "bl me br"' }}
    >
      <div className="relative z-[2] flex items-start justify-start" style={{ gridArea: 'tl' }}>{tl}</div>
      <div className="relative z-[2] flex min-w-0 items-start justify-around gap-2" style={{ gridArea: 'top' }}>
        {at(['topLeft', 'top', 'topRight']).map((p) => (
          // in orizzontale nome e carte stanno affiancati: la fila in alto è più bassa e resta più spazio al centro
          <div key={p} className="flex min-w-0 flex-col items-center gap-1 [@media(min-aspect-ratio:1/1)]:flex-row [@media(min-aspect-ratio:1/1)]:gap-3">{seat(p, placeOf(p, viewer, n) as Place)}</div>
        ))}
      </div>
      <div className="relative z-[2] flex items-start justify-end" style={{ gridArea: 'tr' }}>{tr}</div>
      <div className="relative z-[2] flex flex-col items-center justify-center gap-3" style={{ gridArea: 'left', ...(sideRow && { gridRow: sideRow }) }}>{side('left')}</div>
      <div ref={centerRef} className="relative min-h-0 min-w-0" style={{ gridArea: 'center' }}>
        {center(box)}
      </div>
      <div className="relative z-[2] flex flex-col items-center justify-center gap-3" style={{ gridArea: 'right', ...(sideRow && { gridRow: sideRow }) }}>{side('right')}</div>
      <div className="relative z-[2] flex items-end justify-start" style={{ gridArea: 'bl' }}>{bl}</div>
      <div className="relative z-[2] flex min-w-0 items-end justify-center" style={{ gridArea: 'me' }}>{me}</div>
      <div className="relative z-[2] flex items-end justify-end" style={{ gridArea: 'br' }}>{br}</div>
    </div>
      {children}
    </div>
  )
}

const ORDER: Record<Place, number> = { left: 0, topLeft: 1, top: 2, topRight: 3, right: 4 }

/**
 * Le carte coperte di un avversario a ventaglio stretto: si sovrappongono quanto serve per stare in maxW,
 * così 10 carte di Tressette non diventano una colonna lunga mezzo schermo.
 */
export function MiniFan({ cardW, maxW, children, className }: { cardW: number; maxW: number; children: React.ReactNode; className?: string }) {
  const items = Children.toArray(children)
  const k = items.length
  const step = k > 1 ? Math.min(cardW * 0.55, (maxW - cardW) / (k - 1)) : 0
  return (
    <div className={clsx('relative flex', className)} style={{ width: k ? cardW + step * (k - 1) : 0, height: cardW * 1.6 }}>
      {items.map((c, i) => (
        <div key={i} className="absolute top-0" style={{ left: i * step, zIndex: i }}>
          {c}
        </div>
      ))}
    </div>
  )
}

/** Mazzetto delle prese: pila coperta con il numero di carte (e, sopra, le ultime prese che volano dentro). */
export function PileSlot({ w, count, tone, children, badge, label }: { w: number; count: number; tone: 'blue' | 'pink'; children?: React.ReactNode; badge?: React.ReactNode; label?: string }) {
  return (
    <div className="relative flex flex-col items-center" style={{ width: w + 6 }}>
      <div className="relative" style={{ width: w, height: w * 1.6 }}>
        {children}
        {count > 0 && <span className={clsx('absolute -left-2 -top-2 z-10 rounded-full px-1.5 font-tech text-[10px] text-white', tone === 'blue' ? 'bg-neon-blue' : 'bg-neon-pink')}>{count}</span>}
        {badge}
      </div>
      {/* sui tavoli bassi la scritta sta di fianco: sotto finirebbe dietro ai giocatori */}
      {label && <span className="mt-0.5 [@media(min-aspect-ratio:1/1)]:absolute [@media(min-aspect-ratio:1/1)]:bottom-1 [@media(min-aspect-ratio:1/1)]:right-full [@media(min-aspect-ratio:1/1)]:mr-1.5 max-w-[5rem] truncate rounded bg-night-950/75 px-1 font-tech text-[10px] uppercase tracking-wider text-text/75">{label}</span>}
    </div>
  )
}

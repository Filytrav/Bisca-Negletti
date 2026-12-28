import { AnimatePresence, motion } from 'motion/react'
import { SUIT_NAMES, type Suit } from '../core/cards'
import { daFoglio, useMazzo } from '../core/mazzi'
import { CartaDalFoglio } from '../ui/CartaDalFoglio'
import { SUIT_COLOR } from '../ui/CardView'

const MAZZI = `${import.meta.env.BASE_URL}decks/`

/**
 * Briscola scoperta: il seme esce dalla carta di briscola, si mostra grande al centro e ci torna.
 * Il tavolo sotto non si tocca: chi ne ha scelto uno decorato lo vede com'è.
 */
export function TrumpReveal({ show, suit }: { show: boolean; suit: Suit }) {
  const c = SUIT_COLOR[suit]
  const mazzo = useMazzo()
  const entra = { initial: { scale: 0.7, rotate: -14 }, animate: { scale: 1.12, rotate: 0 }, transition: { type: 'spring', stiffness: 160, damping: 11, delay: 0.1 } } as const
  const corner = { left: '14%', top: '88%', scale: 0.2, opacity: 0 }
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="pointer-events-none absolute z-20 h-0 w-0" initial={corner} animate={{ left: '50%', top: '46%', scale: 1, opacity: 1 }} exit={{ ...corner, transition: { duration: 0.45, ease: 'easeIn' } }} transition={{ type: 'spring', stiffness: 170, damping: 17 }}>
          <div className="absolute flex w-60 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3">
            <div className="relative flex h-44 w-44 items-center justify-center rounded-full bg-fondo-950/85 medaglione" style={{ ['--sc' as string]: c }}>
              <motion.span className="absolute inset-0 rounded-full" style={{ border: `2px solid ${c}` }} animate={{ scale: [1, 1.7], opacity: [0.9, 0] }} transition={{ duration: 0.9, repeat: Infinity }} />
              {/* lo stesso disegno dell'asso, non un simbolo a parte */}
              <span className="absolute inset-0 overflow-hidden rounded-full">
                {daFoglio(mazzo) ? (
                  // la carta è alta 1,6 volte: si vede il centro, dove sta il disegno
                  <motion.span className="absolute inset-x-0 -top-[30%] block aspect-[5/8]" {...entra}><CartaDalFoglio mazzo={mazzo} faccia={`${suit}1`} /></motion.span>
                ) : (
                  <motion.img src={`${MAZZI}negletti/art/${suit}1.webp`} alt="" className="h-full w-full object-cover" {...entra} />
                )}
              </span>
            </div>
            <p className="cartello rounded-xl px-5 py-1.5 font-display text-xl text-white" style={{ ['--sc' as string]: c }}>
              Briscola: <span style={{ color: c }}>{SUIT_NAMES[suit]}</span>
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

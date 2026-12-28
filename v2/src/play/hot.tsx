import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { sfx } from '../core/fx'

/**
 * Prese (o colpi) di fila che servono per andare in fiamme. In due tre prese di fila capitano in ogni partita:
 * i numeri vengono da prove coi bot, così succede in metà delle partite o meno.
 */
export const HOT = { briscola: (n: number) => (n === 2 ? 5 : 3), chiamata: () => 3, tressette: (n: number) => (n === 2 ? 6 : 5), scopa: (n: number) => (n === 2 ? 6 : 3), navale: () => 5 }
/** chi è in fiamme adesso (posti): uno solo nei giochi di prese, anche tutti e due in Navale */
export const useHot = create<{ seats: number[] }>(() => ({ seats: [] }))
function setHot(seats: number[]) {
  const now = useHot.getState().seats
  if (seats.some((x) => !now.includes(x))) sfx('flame')
  if (seats.join() !== now.join()) useHot.setState({ seats })
}

/**
 * Conta le prese di fila. key cambia a ogni presa, who è chi l'ha fatta (null = serie interrotta).
 * Chi ne fa abbastanza di seguito (need) va in fiamme finché un altro non prende.
 */
export function useHotStreak(key: number, who: number | null | undefined, need: number, over: boolean) {
  const run = useRef<{ who: number | null; n: number }>({ who: null, n: 0 })
  const seen = useRef(0)
  useEffect(() => {
    if (key < seen.current || !key) run.current = { who: null, n: 0 }
    if (key && key !== seen.current) {
      const w = who ?? null
      run.current = w !== null && run.current.who === w ? { who: w, n: run.current.n + 1 } : { who: w, n: w === null ? 0 : 1 }
    }
    seen.current = key
    setHot(!over && run.current.who !== null && run.current.n >= need ? [run.current.who] : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, over])
  useEffect(() => () => setHot([]), [])
}

/** Navale: i posti già in fiamme li calcola il tavolo (i colpi a segno di fila) */
export function useHotSeats(seats: number[], wait: number) {
  const key = seats.join()
  useEffect(() => {
    // si accende (o si spegne) quando il colpo arriva, non quando parte
    const t = setTimeout(() => setHot(key ? key.split(',').map(Number) : []), wait)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  useEffect(() => () => setHot([]), [])
}

/** fiamme dietro l'avatar, più la scritta quando si accendono */
export function HotFlames({ seat, cornice }: { seat: number; /** con la cornice l'avatar è più largo: il fuoco le deve uscire tutto intorno */ cornice?: boolean }) {
  const on = useHot((x) => x.seats.includes(seat))
  const L = cornice ? (window.innerWidth < 700 ? 116 : 138) : 92
  return (
    <AnimatePresence>
      {on && (
        <motion.span key="f" className="pointer-events-none absolute left-1/2 top-1/2 block h-0 w-0" aria-hidden initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.25, 1], opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }} transition={{ duration: 0.45 }}>
          <svg viewBox="0 0 200 210" className="absolute" style={{ width: L, height: L * 1.05, left: -L / 2, top: -L * 0.65, overflow: 'visible' }}>
            <path className="nav-flame" fill="#ff5a2b" d={FIRE} />
            <g transform="translate(14 29) scale(.86)"><path className="nav-flame nav-flame-in" fill="#ffc64d" d={FIRE} /></g>
          </svg>
        </motion.span>
      )}
    </AnimatePresence>
  )
}
const FIRE = 'M100 5C108 45 175 70 175 130C175 180 140 205 100 205C60 205 25 180 25 130C25 95 50 85 52 50C68 60 75 75 76 88C95 65 98 38 100 5Z'

export function HotLabel({ seat }: { seat: number }) {
  // chi sta in basso ha la scritta sopra le fiamme, così non finisce sotto le carte in mano
  const [up, setUp] = useState(false)
  const place = useCallback((e: HTMLElement | null) => {
    if (e) setUp(e.parentElement!.getBoundingClientRect().top > window.innerHeight * 0.6)
  }, [])
  const on = useHot((x) => x.seats.includes(seat))
  return on ? (
    <span ref={place} className={`pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 ${up ? 'bottom-full mb-6' : 'top-full mt-2'}`}>
    <motion.span className="whitespace-nowrap rounded-lg bg-fondo-950/85 px-2 py-0.5 font-display text-base text-[#ffb347]" style={{ textShadow: '0 0 4px #000, 0 0 12px #ff5a2b' }} aria-hidden initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.4, 1.2, 1.2], opacity: [0, 1, 1, 0], y: [0, 0, 0, -8] }} transition={{ duration: 1.8, times: [0, 0.15, 0.75, 1] }}>
      In fiamme!
    </motion.span>
    </span>
  ) : null
}

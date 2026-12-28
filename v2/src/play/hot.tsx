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
          {FU() === 0 && (
            <svg viewBox="0 0 200 210" className="absolute" style={{ width: L, height: L * 1.05, left: -L / 2, top: -L * 0.62, overflow: 'visible' }}>
              {FUOCO.map(([c, k], i) => (
                <g key={i} transform={`translate(${100 - 100 * k} ${200 - 200 * k - (i ? 6 : 0)}) scale(${k})`}>
                  <path className={i % 2 ? 'nav-flame nav-flame-in' : 'nav-flame'} fill={c} stroke={i ? undefined : '#1c0a04'} strokeWidth={9} strokeLinejoin="round" style={{ paintOrder: 'stroke' }} d={LINGUE} />
                </g>
              ))}
            </svg>
          )}
          {FU() === 1 && (
            <>
              <span className="absolute rounded-full" style={{ width: L * 1.05, height: L * 1.05, left: -L * 0.525, top: -L * 0.525, background: 'radial-gradient(circle, #ffb04a 30%, #f0641e88 46%, transparent 66%)' }} />
              {[-34, -18, -4, 12, 26, 38, -26, 4].map((x, i) => (
                <motion.i key={i} className="absolute block rounded-full" style={{ left: x * L / 100, top: 0, width: 3 + (i % 3), height: 3 + (i % 3), background: '#ffdc8a', boxShadow: '0 0 6px 2px #ff7a1e' }} animate={{ y: [-10, -L * (0.55 + (i % 3) * 0.12)], opacity: [0, 1, 0], x: [0, i % 2 ? 7 : -7] }} transition={{ duration: 1.3 + (i % 4) * 0.25, repeat: Infinity, delay: i * 0.23, ease: 'easeOut' }} />
              ))}
            </>
          )}
        </motion.span>
      )}
    </AnimatePresence>
  )
}
const FU = () => ((window as unknown as { __fuoco?: number }).__fuoco ?? 0)
/** la fiammella accanto al nome */
export function Fiammella({ seat }: { seat: number }) {
  const on = useHot((x) => x.seats.includes(seat))
  return on && FU() === 2 ? (
    <svg viewBox="0 0 200 210" className="ml-1 inline-block h-[1.35em] w-[1.3em] shrink-0 align-[-.2em]" style={{ overflow: 'visible' }} aria-label="in fiamme">
      <path className="nav-flame" fill="#f0561c" stroke="#1c0a04" strokeWidth={16} style={{ paintOrder: 'stroke' }} d={FIRE} />
      <g transform="translate(24 50) scale(.76)"><path className="nav-flame nav-flame-in" fill="#ffc64d" d={FIRE} /></g>
    </svg>
  ) : null
}
/** i tre strati del fuoco disegnato: colore e grandezza */
export const FUOCO: [string, number][] = [['#d63a12', 1], ['#f5741a', 0.86], ['#ffb93d', 0.72]]
export const LINGUE = 'M100 200C48 200 18 168 18 124C18 104 26 90 24 66C38 74 46 84 48 96C56 74 50 50 64 26C74 40 82 52 84 68C92 48 92 22 108 4C112 28 126 42 128 68C134 58 136 48 136 36C152 54 152 76 154 94C160 88 164 80 166 70C178 88 182 106 182 124C182 168 152 200 100 200Z'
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

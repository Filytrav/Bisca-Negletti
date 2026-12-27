import clsx from 'clsx'
import { useState } from 'react'
import { useSettings } from '../core/settings'

/**
 * Mano viva: le carte ondeggiano piano, ognuna col suo tempo; quella sotto il dito (o il mouse) si alza
 * e le vicine si scostano per farle posto. Il tocco per giocare resta quello di sempre.
 */
export function useLiveHand(count: number) {
  const lite = useSettings((s) => s.lite)
  const [over, setOver] = useState(-1)
  const find = (e: React.PointerEvent) => {
    if (lite) return
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-hand]')
    setOver(el ? Number(el.dataset.hand) : -1)
  }
  const out = () => setOver(-1)
  return {
    hand: { onPointerMove: find, onPointerDown: find, onPointerLeave: out, onPointerCancel: out, onPointerUp: (e: React.PointerEvent) => e.pointerType !== 'mouse' && out() },
    /** spostamento della carta i: le più vicine si spostano di più */
    slot: (i: number, w: number) => {
      const o = over < count ? over : -1
      const d = i - o
      const x = o < 0 || d === 0 ? 0 : Math.sign(d) * w * (0.2 / Math.abs(d) ** 0.7)
      return { 'data-hand': i, className: clsx(!lite && 'live-slot'), style: { transform: `translateX(${x.toFixed(1)}px)` } }
    },
    sway: (i: number) => ({ className: clsx(!lite && 'live-sway'), style: { animationDelay: `${-i * 0.83}s`, animationDuration: `${3.4 + (i % 3) * 0.5}s` } }),
  }
}

/** avvolge una carta della mano (dentro DealIn): si scosta e ondeggia */
export function LiveCard({ live, i, w, children }: { live: ReturnType<typeof useLiveHand>; i: number; w: number; children: React.ReactNode }) {
  return (
    <div {...live.slot(i, w)}>
      <div {...live.sway(i)}>{children}</div>
    </div>
  )
}

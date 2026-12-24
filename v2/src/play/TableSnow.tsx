import { useEffect, useState } from 'react'
import { giftOpened } from '../core/natale'
import { useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'

const N = 22

/** Neve sul tavolo (regalo di Natale): fiocchi leggeri sopra il tavolo, che non fermano i tocchi. */
export function TableSnow() {
  const on = useSettings((s) => s.snow && !s.lite)
  const own = giftOpened(totalsOf(useStats()))
  return on && own ? <Snow /> : null
}

function Snow() {
  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number; radius: string } | null>(null)
  useEffect(() => {
    let last = ''
    const tick = () => {
      const el = document.querySelector('.neon-table:not(.table-swatch)') as HTMLElement | null
      const r = el?.getBoundingClientRect()
      const key = r && r.width > 0 ? [r.left, r.top, r.width, r.height].map(Math.round).join() : ''
      if (key === last) return
      last = key
      setBox(key && r && el ? { left: r.left, top: r.top, width: r.width, height: r.height, radius: getComputedStyle(el).borderRadius } : null)
    }
    tick()
    const t = setInterval(tick, 400)
    return () => clearInterval(t)
  }, [])
  const [flakes] = useState(() => Array.from({ length: N }, () => ({ x: Math.random() * 100, size: 2 + Math.random() * 4, dur: 7 + Math.random() * 8, delay: -Math.random() * 15, sway: (Math.random() - 0.5) * 60, o: 0.35 + Math.random() * 0.45 })))
  if (!box) return null
  return (
    <div aria-hidden data-snow className="pointer-events-none fixed z-[12] overflow-hidden" style={{ left: box.left, top: box.top, width: box.width, height: box.height, borderRadius: box.radius }}>
      {flakes.map((f, i) => (
        <span key={i} className="snow-flake" style={{ left: `${f.x}%`, width: f.size, height: f.size, opacity: f.o, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, ['--sway' as string]: `${f.sway}px`, ['--fall' as string]: `${box.height + 24}px` }} />
      ))}
    </div>
  )
}

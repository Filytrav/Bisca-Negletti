import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { countNote } from '../core/fx'
import { speedFactor, useSettings } from '../core/settings'

/**
 * Punti in volo: dal centro del tavolo partono scintille che arrivano al mazzetto di chi prende.
 * Il "+N" sale di un pezzo a ogni arrivo, con una nota sempre più alta.
 */
export function FlyPoints({ points, tone, sparks }: { points: number; tone: 'blue' | 'pink'; /** quante scintille (se no, una ogni 2 punti) */ sparks?: number }) {
  const lite = useSettings((s) => s.lite)
  const here = useRef<HTMLSpanElement>(null)
  const [path, setPath] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  /** vicino al bordo il numero si sposta dentro il tavolo, se no resta tagliato */
  const [nudge, setNudge] = useState(0)
  const [got, setGot] = useState(0)
  // poche scintille: una ogni 2 punti, da 2 a 10
  const n = Math.max(2, Math.min(10, sparks ?? Math.ceil(points / 2)))
  const f = speedFactor()
  const fly = 0.55 * f
  const step = 0.075 * f
  useLayoutEffect(() => {
    const c = document.querySelector('[data-trick-center]')?.getBoundingClientRect()
    const p = here.current?.parentElement?.getBoundingClientRect()
    const felt = here.current?.closest('.felt')?.getBoundingClientRect()
    if (p && felt) {
      const x = p.left + p.width / 2
      setNudge(Math.max(felt.left + 30, Math.min(felt.right - 30, x)) - x)
    }
    if (c && p) setPath({ x0: c.left + c.width / 2, y0: c.top + c.height / 2, x1: p.left + p.width / 2, y1: p.top + p.height / 2 })
  }, [])
  useEffect(() => {
    const ts = Array.from({ length: n }, (_, i) =>
      setTimeout(() => {
        setGot(i + 1)
        countNote((i + 1) / 10)
      }, (lite ? 0 : (0.12 * f + i * step + fly) * 1000)),
    )
    return () => ts.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const color = tone === 'blue' ? '#3ff0ff' : '#ff2bd6'
  const shown = got >= n ? points : Math.round((points * got) / n)
  return (
    <>
      <span ref={here} className="pointer-events-none absolute left-1/2 z-20 -translate-x-1/2" style={{ top: tone === 'blue' ? -30 : 'calc(100% + 2px)', marginLeft: nudge }}>
        {got > 0 && (
          <motion.span key={got} className="block whitespace-nowrap font-display text-xl font-bold" style={{ color, textShadow: `0 0 10px ${color}, 0 2px 3px #000` }} initial={{ scale: 1.5 }} animate={{ scale: 1 }} transition={{ duration: 0.16 * f }}>
            +{shown}
          </motion.span>
        )}
      </span>
      {!lite && path && createPortal(<div aria-hidden className="pointer-events-none fixed inset-0 z-[46]">{Array.from({ length: n }, (_, i) => <Spark key={i} i={i} path={path} color={i % 3 ? color : '#ffd166'} fly={fly} delay={0.12 * f + i * step} />)}</div>, document.body)}
    </>
  )
}

function Spark({ i, path, color, fly, delay }: { i: number; path: { x0: number; y0: number; x1: number; y1: number }; color: string; fly: number; delay: number }) {
  const { x0, y0, x1, y1 } = path
  // ogni scintilla parte da un punto diverso delle carte e fa un arco diverso
  const a = i * 2.4
  const sx = x0 + Math.cos(a) * 34
  const sy = y0 + Math.sin(a) * 40
  const len = Math.hypot(x1 - sx, y1 - sy) || 1
  const bend = (i % 2 ? 1 : -1) * (0.16 + (i % 3) * 0.07)
  const mx = (sx + x1) / 2 - (y1 - sy) * bend
  const my = (sy + y1) / 2 + (x1 - sx) * bend
  const K = 8
  const at = (t: number, p0: number, pm: number, p1: number) => (1 - t) ** 2 * p0 + 2 * t * (1 - t) * pm + t * t * p1
  const ts = Array.from({ length: K + 1 }, (_, k) => (k / K) ** 1.5)
  const dot = (size: number, lag: number, o: number) => (
    <motion.span
      key={lag}
      className="absolute left-0 top-0 rounded-full"
      style={{ width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, background: lag ? color : '#fff', boxShadow: `0 0 ${size}px ${size / 3}px ${color}` }}
      initial={{ x: sx, y: sy, opacity: 0, scale: 0.4 }}
      animate={{ x: ts.map((t) => at(t, sx, mx, x1)), y: ts.map((t) => at(t, sy, my, y1)), opacity: [0, ...Array(K - 1).fill(o), 0], scale: [0.4, ...Array(K - 1).fill(1), 0.6] }}
      transition={{ duration: fly * Math.min(1.1, 0.9 + len / 4000), delay: delay + lag, ease: 'linear' }}
    />
  )
  return <>{[dot(5, 0.075, 0.35), dot(7, 0.045, 0.55), dot(10, 0, 1)]}</>
}

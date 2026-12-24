import clsx from 'clsx'
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

/** Scritte HTML agganciate a un punto della scena: seguono la camera e non escono mai dallo schermo. */
interface Agg {
  el: HTMLElement
  at: THREE.Vector3
  dentro: boolean
  w: number
  h: number
}
const tutte = new Set<Agg>()
const v = new THREE.Vector3()
const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((es) => {
  for (const e of es) for (const a of tutte) if (a.el === e.target) ((a.w = a.el.offsetWidth), (a.h = a.el.offsetHeight))
})

export function aggiornaAncore(cam: THREE.Camera, w: number, h: number) {
  for (const a of tutte) {
    v.copy(a.at).project(cam)
    let x = ((v.x + 1) / 2) * w
    let y = ((1 - v.y) / 2) * h
    if (a.dentro) {
      x = Math.max(a.w / 2 + 4, Math.min(w - a.w / 2 - 4, x))
      y = Math.max(a.h / 2 + 52, Math.min(h - a.h / 2 - 4, y))
    }
    a.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`
    a.el.style.visibility = v.z < 1 ? 'visible' : 'hidden'
  }
}

export function Ancora({ at, children, className, dentro = true, style }: { at: readonly [number, number, number]; children: React.ReactNode; className?: string; /** resta sempre dentro lo schermo */ dentro?: boolean; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  const agg = useRef<Agg | null>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const a: Agg = { el, at: new THREE.Vector3(...at), dentro, w: el.offsetWidth, h: el.offsetHeight }
    agg.current = a
    tutte.add(a)
    ro?.observe(el)
    return () => {
      tutte.delete(a)
      ro?.unobserve(el)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dentro])
  useLayoutEffect(() => {
    agg.current?.at.set(...at)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at[0], at[1], at[2]])
  return (
    <div ref={ref} className={clsx('absolute left-0 top-0 z-10 w-max will-change-transform', className)} style={{ visibility: 'hidden', ...style }}>
      {children}
    </div>
  )
}

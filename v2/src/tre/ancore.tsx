import clsx from 'clsx'
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

/** Scritte HTML agganciate a un punto della scena: seguono la camera e non escono mai dallo schermo. */
interface Agg {
  el: HTMLElement
  at: THREE.Vector3
  dentro: boolean
  /** da che parte del punto sta la scritta: 0 al centro, -1 tutta sopra, 1 tutta sotto */
  verso: number
  w: number
  h: number
  /** targhette dei giocatori: se si toccano si spostano di lato */
  larga: boolean
  dietro: boolean
  x: number
  y: number
}
const tutte = new Set<Agg>()
const v = new THREE.Vector3()
const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((es) => {
  for (const e of es) for (const a of tutte) if (a.el === e.target) ((a.w = a.el.offsetWidth), (a.h = a.el.offsetHeight))
})

export function aggiornaAncore(cam: THREE.Camera, w: number, h: number) {
  targhe.length = 0
  for (const a of tutte) {
    v.copy(a.at).project(cam)
    let x = ((v.x + 1) / 2) * w
    let y = ((1 - v.y) / 2) * h + a.verso * (a.larga ? Math.min(a.h / 2, 17) : a.h / 2)
    if (a.dentro) {
      x = Math.max(a.w / 2 + 4, Math.min(w - a.w / 2 - 4, x))
      y = Math.max(a.h / 2 + 52, Math.min(h - a.h / 2 - 4, y))
    }
    a.dietro = v.z >= 1
    a.x = x
    a.y = y
    if (a.larga) targhe.push(a)
    else metti(a)
  }
  scosta(targhe, w)
  targhe.forEach(metti)
}

const targhe: Agg[] = []
/** due targhette una sull'altra non si leggono: si allargano quanto basta, restando nello schermo */
function scosta(t: Agg[], w: number) {
  t.sort((a, b) => a.x - b.x)
  for (let giro = 0; giro < 3; giro++)
    for (let i = 0; i < t.length; i++)
      for (let j = i + 1; j < t.length; j++) {
        const a = t[i], b = t[j]
        const manca = (a.w + b.w) / 2 + 4 - (b.x - a.x)
        if (manca <= 0 || Math.abs(a.y - b.y) > (a.h + b.h) / 2) continue
        a.x = Math.max(a.w / 2 + 4, a.x - manca / 2)
        b.x = Math.min(w - b.w / 2 - 4, Math.max(b.x + manca / 2, a.x + (a.w + b.w) / 2 + 4))
        a.x = Math.min(a.x, b.x - (a.w + b.w) / 2 - 4)
      }
  // in sei stanno strette: si riparte dal bordo sinistro e si mettono in fila
  for (let i = 1; i < t.length; i++) {
    const a = t[i - 1], b = t[i]
    if (Math.abs(a.y - b.y) > (a.h + b.h) / 2) continue
    b.x = Math.max(b.x, Math.max(a.w / 2 + 3, a.x) + (a.w + b.w) / 2 + 1)
    a.x = Math.max(a.w / 2 + 3, a.x)
  }
}

function metti(a: Agg) {
  a.el.style.transform = `translate3d(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px,0) translate(-50%,-50%)`
  a.el.style.visibility = a.dietro ? 'hidden' : 'visible'
}

const VERSI = { su: -1, centro: 0, giu: 1 }
export function Ancora({ at, children, className, dentro = true, verso = 'centro', style }: { at: readonly [number, number, number]; children: React.ReactNode; className?: string; /** resta sempre dentro lo schermo */ dentro?: boolean; /** su = la scritta sta tutta sopra al punto, giu = tutta sotto: così cresce lontano da quello che indica */ verso?: 'su' | 'giu' | 'centro'; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  const agg = useRef<Agg | null>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const a: Agg = { el, at: new THREE.Vector3(...at), dentro, verso: VERSI[verso], w: el.offsetWidth, h: el.offsetHeight, larga: !!el.querySelector('.targa'), dietro: false, x: 0, y: 0 }
    agg.current = a
    tutte.add(a)
    ro?.observe(el)
    return () => {
      tutte.delete(a)
      ro?.unobserve(el)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dentro, verso])
  useLayoutEffect(() => {
    agg.current?.at.set(...at)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at[0], at[1], at[2]])
  return (
    <div ref={ref} className={clsx('ancora absolute left-0 top-0 z-10 w-max will-change-transform', className)} style={{ visibility: 'hidden', ...style }}>
      <div className="ancora-in">{children}</div>
    </div>
  )
}

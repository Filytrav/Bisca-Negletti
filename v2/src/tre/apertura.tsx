import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { create } from 'zustand'
import { sfx, thump } from '../core/fx'
import { conMomenti } from '../play/pausa'
import { shake } from '../play/shake'
import { suono } from './momenti/suoni'
import { InScena } from './scena'

/** Si accendono le luci: la prima volta che si apre il gioco, il bar si accende un interruttore alla volta. */
const GIA = 'bisca-v2:luci'
const prima = () => {
  try {
    const h = location.hash.replace(/^#/, '')
    return !sessionStorage.getItem(GIA) && (h === '' || h === '/') && conMomenti()
  } catch {
    return false
  }
}
export const useApertura = create<{ in: boolean; /** il cartello all'ingresso è andato via: si può accendere */ via: boolean }>(() => ({ in: prima(), via: false }))

/** bancone, insegna, lampada sul tavolo: centro nella sala e larghezza della luce, in metri */
const LUCI: { at: THREE.Vector3; rx: number; ry: number }[] = [
  { at: new THREE.Vector3(0, 0.8, -14), rx: 13, ry: 3.6 },
  { at: new THREE.Vector3(0, 7, -16.5), rx: 11, ry: 5 },
  { at: new THREE.Vector3(0, 0.9, 0), rx: 7.5, ry: 4.6 },
]
const PASSO = 620

export function Apertura() {
  const dentro = useApertura((s) => s.in)
  return dentro ? <Buio /> : null
}
function Buio() {
  const [k, setK] = useState(0)
  const via = useApertura((s) => s.via)
  const ell = useRef<(SVGEllipseElement | null)[]>([])
  const chiudi = () => useApertura.setState({ in: false })
  useEffect(() => {
    try {
      sessionStorage.setItem(GIA, '1')
    } catch {
      /* niente */
    }
    document.documentElement.classList.add('ribalta')
    return () => document.documentElement.classList.remove('ribalta')
  }, [])
  // si parte quando il cartello all'ingresso è sparito: prima è solo buio
  useEffect(() => {
    if (!via) return
    const da = 260
    const t = [0, 1, 2, 3].map((i) => setTimeout(() => {
      setK(i + 1)
      suono('leva')
      thump(0.4)
      if (i < 3) sfx('stamp', 0.25)
      else {
        shake(0.25)
        suono('campanello')
      }
    }, da + i * PASSO))
    t.push(setTimeout(chiudi, da + 3 * PASSO + 750))
    return () => t.forEach(clearTimeout)
  }, [via])
  return (
    <div className={`apertura${k > 3 ? ' is-accesa' : ''}`} onClick={chiudi} role="presentation">
      <InScena><Proietta ell={ell} /></InScena>
      <svg className="h-full w-full" aria-hidden>
        <defs>
          <radialGradient id="luce-bar"><stop offset=".3" stopColor="#000" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <mask id="luci-bar">
            <rect width="100%" height="100%" fill="#fff" />
            {LUCI.map((_, i) => <ellipse key={i} ref={(o) => void (ell.current[i] = o)} fill="url(#luce-bar)" className={k > i ? 'luce-on' : 'opacity-0'} />)}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="#060302" mask="url(#luci-bar)" />
      </svg>
    </div>
  )
}
const a = new THREE.Vector3(), b = new THREE.Vector3()
/** le macchie di luce stanno sopra alle cose vere, da qualunque punto le si guardi */
function Proietta({ ell }: { ell: React.RefObject<(SVGEllipseElement | null)[]> }) {
  useFrame(({ camera, size }) => {
    LUCI.forEach((l, i) => {
      const e = ell.current[i]
      if (!e) return
      a.copy(l.at).project(camera)
      b.set(l.at.x + l.rx, l.at.y, l.at.z).project(camera)
      const rx = (Math.abs(b.x - a.x) * size.width) / 2
      b.set(l.at.x, l.at.y + l.ry, l.at.z).project(camera)
      const ry = (Math.abs(b.y - a.y) * size.height) / 2
      e.setAttribute('cx', `${((a.x + 1) / 2) * size.width}`)
      e.setAttribute('cy', `${((1 - a.y) / 2) * size.height}`)
      e.setAttribute('rx', `${rx}`)
      e.setAttribute('ry', `${ry}`)
    })
  })
  return null
}

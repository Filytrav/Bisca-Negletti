import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { speedFactor } from '../core/settings'
import { pittura } from './risorse'
import { useQualita, type V3 } from './scena'

/** Gettoni della bisca: pile che crescono, puntate e voli da un giocatore all'altro. */
const R = 0.27
const H = 0.085
export const COLORI_FICHE: Record<number, string> = { 1: '#e9e6f5', 5: '#e0325c', 10: '#2f7dff', 25: '#18a86b', 50: '#8d46ff', 100: '#1d1b2c', 500: '#ffb52e' }
const TAGLI = [500, 100, 50, 25, 10, 5, 1]
let faccia: THREE.Texture | null = null
const texFaccia = () =>
  (faccia ??= pittura(128, 128, (g) => {
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 128, 128)
    g.translate(64, 64)
    g.fillStyle = '#9a9a9a'
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4)
      g.fillRect(-7, -64, 14, 17)
    }
    g.strokeStyle = '#777'
    g.lineWidth = 3
    g.beginPath()
    g.arc(0, 0, 40, 0, 7)
    g.stroke()
    g.fillStyle = '#6b6b6b'
    g.font = '700 46px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('N', 0, 3)
  }))
let fianco: THREE.Texture | null = null
const texFianco = () => {
  if (fianco) return fianco
  fianco = pittura(256, 16, (g) => {
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 256, 16)
    g.fillStyle = '#8c8c8c'
    for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 12, 16)
    g.fillStyle = 'rgba(0,0,0,.35)'
    g.fillRect(0, 0, 256, 1.5)
    g.fillRect(0, 14.5, 256, 1.5)
  })
  return fianco
}
const GEO = new THREE.CylinderGeometry(R, R, H, 28)

/** quali gettoni servono per una cifra (dal più grande), al massimo `max` */
export function taglia(v: number, max = 14) {
  const out: number[] = []
  for (const t of TAGLI)
    while (v >= t && out.length < max) {
      out.push(t)
      v -= t
    }
  return out
}

export function Fiche({ v, ...p }: { v: number } & Omit<React.ComponentProps<'mesh'>, 'args'>) {
  const q = useQualita()
  const c = COLORI_FICHE[v] ?? '#ffb52e'
  return (
    <mesh geometry={GEO} castShadow={q === 'alta'} {...p}>
      <meshStandardMaterial attach="material-0" color={c} map={texFianco()} emissive={c} emissiveIntensity={0.16} roughness={0.45} />
      <meshStandardMaterial attach="material-1" color={c} map={texFaccia()} emissive={c} emissiveIntensity={0.16} roughness={0.45} />
      <meshStandardMaterial attach="material-2" color={c} roughness={0.5} />
    </mesh>
  )
}

/** pila di gettoni per una cifra: colonne da 5, ordinate */
export function PilaFiches({ at, v, max = 15, s = 1 }: { at: V3; v: number; max?: number; s?: number }) {
  const l = useMemo(() => taglia(v, max), [v, max])
  return (
    <group position={at} scale={s}>
      {l.map((x, i) => {
        const col = Math.floor(i / 5)
        const n = Math.ceil(l.length / 5)
        return <FicheCade key={i} v={x} at={[(col - (n - 1) / 2) * (R * 2.12) + Math.sin(i * 9) * 0.015, H / 2 + (i % 5) * H, Math.cos(i * 7) * 0.015]} i={i} />
      })}
    </group>
  )
}
function FicheCade({ v, at, i }: { v: number; at: V3; i: number }) {
  const m = useRef<THREE.Group>(null)
  const t = useRef(0)
  useFrame((_, dt) => {
    if (!m.current || t.current >= 1) return
    t.current = Math.min(1, t.current + dt / 0.28 / speedFactor())
    const k = Math.max(0, t.current)
    m.current.position.y = at[1] + (1 - k) * (1 - k) * (1 + i * 0.12)
  })
  return (
    <group ref={m} position={[at[0], at[1] + 1, at[2]]} rotation-y={i * 1.7}>
      <Fiche v={v} />
    </group>
  )
}

/** gettoni che volano da un punto all'altro: cambia `id` per farli ripartire */
export function VoloFiches({ voli }: { voli: { id: string; da: V3; a: V3; n: number; v?: number }[] }) {
  return voli.map((x) => <UnVolo key={x.id} {...x} />)
}
function UnVolo({ da, a, n, v = 10 }: { da: V3; a: V3; n: number; v?: number }) {
  const g = useRef<THREE.Group>(null)
  const t = useRef(0)
  const [fine, setFine] = useState(false)
  const k = Math.max(1, Math.min(9, n))
  useLayoutEffect(() => void (t.current = 0), [])
  useFrame((_, dt) => {
    if (!g.current || fine) return
    t.current += dt / speedFactor()
    let vivi = 0
    g.current.children.forEach((o, i) => {
      const e = Math.max(0, Math.min(1, (t.current - 0.25 - i * 0.07) / 0.75))
      o.visible = e > 0 && e < 1
      if (e < 1) vivi++
      const m = e * e * (3 - 2 * e)
      o.position.set(da[0] + (a[0] - da[0]) * m + Math.sin(i * 5) * 0.2, da[1] + (a[1] - da[1]) * m + Math.sin(Math.PI * m) * 2 + 0.1, da[2] + (a[2] - da[2]) * m + Math.cos(i * 5) * 0.2)
      o.rotation.set(e * 9 + i, i, e * 7)
    })
    if (!vivi) setFine(true)
  })
  if (fine) return null
  return (
    <group ref={g}>
      {Array.from({ length: k }, (_, i) => (
        <group key={i} visible={false}>
          <Fiche v={v} />
        </group>
      ))}
    </group>
  )
}

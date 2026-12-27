import { ORO } from '../core/tinta'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { create } from 'zustand'
import { useSettings } from '../core/settings'
import { texAlone } from './risorse'
import type { V3 } from './scena'

/** Scintille: un solo mazzetto di punti riusato da tutti i giochi. Niente coriandoli nelle prese. */
const MAX = 260
interface Sc {
  p: THREE.Vector3
  v: THREE.Vector3
  t: number
  vita: number
  c: THREE.Color
  s: number
}
const vive: Sc[] = []
export function scintille(at: V3, colore: string, n = 14, forza = 1) {
  if (useSettings.getState().lite) n = Math.min(n, 4)
  const c = new THREE.Color(colore).multiplyScalar(1.6)
  for (let i = 0; i < n; i++) {
    if (vive.length >= MAX) vive.shift()
    const a = Math.random() * Math.PI * 2
    const r = (0.5 + Math.random()) * 2.4 * forza
    vive.push({ p: new THREE.Vector3(...at), v: new THREE.Vector3(Math.cos(a) * r, (1.4 + Math.random() * 3.2) * forza, Math.sin(a) * r), t: 0, vita: 0.45 + Math.random() * 0.55, c, s: (0.12 + Math.random() * 0.16) * Math.min(1.3, 0.7 + forza * 0.3) })
  }
}

/** onde di luce sul tavolo (carta che batte, nave colpita...) */
interface Onda {
  id: number
  at: V3
  c: string
  r: number
}
const useOnde = create<{ l: Onda[] }>(() => ({ l: [] }))
let nOnda = 0
export function onda(at: V3, c = ORO, r = 2) {
  if (useSettings.getState().lite) return
  const id = ++nOnda
  useOnde.setState((s) => ({ l: [...s.l.slice(-7), { id, at, c, r }] }))
  setTimeout(() => useOnde.setState((s) => ({ l: s.l.filter((x) => x.id !== id) })), 700)
}
function UnaOnda({ o }: { o: Onda }) {
  const m = useRef<THREE.Mesh>(null)
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current = Math.min(1, t.current + dt / 0.6)
    const k = 1 - (1 - t.current) ** 3
    m.current?.scale.setScalar(0.3 + k * o.r)
    if (m.current) (m.current.material as THREE.MeshBasicMaterial).opacity = (1 - t.current) * 0.8
  })
  return (
    <mesh ref={m} position={[o.at[0], o.at[1] + 0.03, o.at[2]]} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[0.86, 1, 48]} />
      <meshBasicMaterial color={o.c} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

export function Scintille() {
  const m = useRef<THREE.InstancedMesh>(null)
  const o = useMemo(() => new THREE.Object3D(), [])
  const c = useMemo(() => new THREE.Color(), [])
  const onde = useOnde((s) => s.l)
  useFrame(({ camera }, dt) => {
    const im = m.current
    if (!im) return
    dt = Math.min(dt, 0.05)
    for (let i = vive.length - 1; i >= 0; i--) {
      const s = vive[i]
      s.t += dt
      if (s.t > s.vita) {
        vive.splice(i, 1)
        continue
      }
      s.v.y -= 9 * dt
      s.p.addScaledVector(s.v, dt)
    }
    im.count = vive.length
    if (!vive.length) return
    vive.forEach((s, i) => {
      const k = 1 - s.t / s.vita
      o.position.copy(s.p)
      o.quaternion.copy(camera.quaternion)
      o.scale.setScalar(s.s * (0.4 + k))
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
      im.setColorAt(i, c.copy(s.c).multiplyScalar(k))
    })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={m} args={[undefined, undefined, MAX]} frustumCulled={false} renderOrder={20}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={texAlone()} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      {onde.map((x) => <UnaOnda key={x.id} o={x} />)}
    </>
  )
}

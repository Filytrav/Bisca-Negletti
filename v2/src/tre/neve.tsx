import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { giftOpened } from '../core/natale'
import { useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { usePittura } from './risorse'
import { useQualita } from './scena'

/** Neve sul tavolo (regalo di Natale): fiocchi che scendono piano, si posano sul panno e si sciolgono. Non fermano i tocchi. */
export function Neve({ w, d }: { w: number; d: number }) {
  const accesa = useSettings((s) => s.snow && !s.lite)
  const mia = giftOpened(totalsOf(useStats()))
  // sui tavoli stretti dei telefoni meno fiocchi: le carte si devono leggere
  const n = Math.round((useQualita() === 'alta' ? 150 : 85) * (w < d ? 0.55 : 1))
  return accesa && mia && !matchMedia('(prefers-reduced-motion: reduce)').matches ? <Fiocchi key={n} w={w} d={d} n={n} /> : null
}

/** da dove cadono (in fondo più in basso, se no passano davanti alla faccia di chi siede lì) e quanto restano sul panno prima di sciogliersi (secondi) */
const cielo = (z: number) => 1.3 + (z + 0.5) * 4
const POSATI = 3.2
const bianco = new THREE.Color('#f4f8ff')

function Fiocchi({ w, d, n }: { w: number; d: number; n: number }) {
  const m = useRef<THREE.InstancedMesh>(null)
  const o = useMemo(() => new THREE.Object3D(), [])
  // pieno in mezzo e morbido solo sul bordo: con un alone sfumato sul panno verde quasi non si vedeva
  const fiocco = usePittura(64, 64, (g) => {
    const c = g.createRadialGradient(32, 32, 0, 32, 32, 31)
    c.addColorStop(0, '#fff')
    c.addColorStop(0.45, 'rgba(255,255,255,.95)')
    c.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = c
    g.fillRect(0, 0, 64, 64)
  }, [])
  const l = useMemo(() => Array.from({ length: n }, () => {
    const v = 0.55 + Math.random() * 0.5, z = Math.random() - 0.5
    return { x: Math.random() - 0.5, z, v, s: (0.11 + Math.random() * 0.13) * (w < d ? 0.75 : 1), f: Math.random() * 9, onda: 0.15 + Math.random() * 0.3, t: Math.random() * (cielo(z) / v + POSATI) }
  }), [n, w, d])
  useFrame(({ camera }, dt) => {
    const im = m.current
    if (!im) return
    l.forEach((k, i) => {
      k.t += Math.min(dt, 0.1)
      if (k.t > cielo(k.z) / k.v + POSATI) Object.assign(k, { t: 0, x: Math.random() - 0.5, z: Math.random() - 0.5 })
      const su = cielo(k.z), giu = Math.min(k.t, su / k.v), fermo = Math.max(0, k.t - su / k.v)
      const nasce = Math.min(1, k.t / 0.6), scioglie = 1 - fermo / POSATI
      o.position.set(k.x * (w - 0.8) + Math.sin(giu * 1.1 + k.f) * k.onda, 0.03 + su - giu * k.v, k.z * (d - 0.8) + Math.cos(giu * 0.8 + k.f) * k.onda * 0.5)
      // sul panno si stende, in aria guarda la camera
      if (fermo) o.rotation.set(-Math.PI / 2, 0, 0)
      else o.quaternion.copy(camera.quaternion)
      o.scale.setScalar(k.s * nasce * Math.sqrt(scioglie))
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={m} args={[undefined, undefined, n]} frustumCulled={false} renderOrder={6} raycast={() => null}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={fiocco} color={bianco} transparent depthWrite={false} toneMapped={false} fog={false} />
    </instancedMesh>
  )
}

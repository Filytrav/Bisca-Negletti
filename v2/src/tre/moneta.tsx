import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { speedFactor } from '../core/settings'
import { onda, scintille } from './effetti'
import { useTex } from './risorse'

/** La moneta sul tavolo: vola, gira, rimbalza e poi si alza per farsi leggere. Testa = i due gamer, croce = il logo. */
export function Moneta({ lancia, faccia }: { lancia: boolean; faccia: 'testa' | 'croce' }) {
  const g = useRef<THREE.Group>(null)
  const m = useRef<THREE.Group>(null)
  const testa = useTex('art/gettone.webp')
  const croce = useTex('brand/negletti-512.png')
  const t = useRef(0)
  const colpi = useRef(0)
  useFrame(({ clock, camera }, dt) => {
    const o = g.current, k = m.current
    if (!o || !k) return
    // verso chi guarda
    const su = Math.atan2(camera.position.z, camera.position.y)
    const giro = faccia === 'croce' ? Math.PI : 0
    if (!lancia) {
      const e = clock.elapsedTime
      o.position.set(0, 1.7 + Math.sin(e * 2) * 0.08, 0)
      k.rotation.set(su + Math.sin(e * 1.4) * 0.12, 0, Math.sin(e) * 0.1)
      return
    }
    t.current += dt / speedFactor()
    const u = t.current / 1.3
    if (u < 1) {
      o.position.y = 0.3 + 5.2 * 4 * u * (1 - u) + 1.4 * (1 - u)
      k.rotation.set(su * (1 - u) + u * (Math.PI * 12 + giro), 0, Math.sin(u * 9) * 0.12)
      return
    }
    const v = (t.current - 1.3) / 0.45
    if (v < 1) {
      if (colpi.current === 0) {
        colpi.current = 1
        onda([0, 0.04, 0], '#ffd166', 3.2)
        scintille([0, 0.3, 0], '#ffd166', 20, 1)
      }
      o.position.y = 0.14 + Math.abs(Math.sin(v * Math.PI * 2)) * 0.45 * (1 - v)
      k.rotation.set(giro + Math.sin(v * 16) * 0.14 * (1 - v), 0, Math.cos(v * 13) * 0.1 * (1 - v))
      return
    }
    const w = Math.min(1, (t.current - 1.75) / 0.4)
    const e = 1 - (1 - w) ** 3
    o.position.y = 0.14 + e * 1.7
    k.rotation.set(giro + su * e, 0, 0)
  })
  const R = 1.25
  return (
    <group ref={g}>
      <group ref={m}>
        <mesh castShadow><cylinderGeometry args={[R, R, 0.2, 56]} /><meshStandardMaterial color="#d9a441" metalness={0.75} roughness={0.28} emissive="#6b430c" emissiveIntensity={0.5} /></mesh>
        <mesh rotation-x={Math.PI / 2}><torusGeometry args={[R, 0.13, 10, 60]} /><meshStandardMaterial color="#ffd98a" metalness={0.7} roughness={0.25} emissive="#7a5010" emissiveIntensity={0.5} /></mesh>
        <mesh position-y={0.112} rotation-x={-Math.PI / 2}><circleGeometry args={[R - 0.06, 48]} />{testa ? <meshBasicMaterial key="t" map={testa} transparent toneMapped={false} /> : <meshBasicMaterial color="#e6b450" />}</mesh>
        <mesh position-y={-0.112} rotation-x={Math.PI / 2}><circleGeometry args={[R - 0.06, 48]} />{croce ? <meshBasicMaterial key="t" map={croce} toneMapped={false} /> : <meshBasicMaterial color="#2a1f55" />}</mesh>
      </group>
    </group>
  )
}

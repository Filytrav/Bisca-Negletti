import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { speedFactor, useSettings } from '../core/settings'
import { pittura, texAlone } from './risorse'
import { useQualita, type V3 } from './scena'

/** Dadi e bicchieri in 3D: il dado rotola e si ferma sulla faccia giusta. */
const PUNTI: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[27, 27], [73, 73]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[27, 27], [73, 27], [27, 73], [73, 73]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}
/** facce del cubo nell'ordine di three (+x -x +y -y +z -z): le opposte fanno 7 */
const FACCE = [3, 4, 1, 6, 2, 5]
const GEO = new RoundedBoxGeometry(0.62, 0.62, 0.62, 4, 0.1)
const cache = new Map<string, THREE.Texture>()
function faccia(v: number, bar: boolean) {
  const k = `${v}${bar}`
  let t = cache.get(k)
  if (!t) {
    t = pittura(128, 128, (g) => {
      const f = g.createRadialGradient(48, 40, 4, 64, 64, 96)
      f.addColorStop(0, bar ? '#fffaf0' : '#ffffff')
      f.addColorStop(1, bar ? '#dcc8a6' : '#cfd3ee')
      g.fillStyle = f
      g.fillRect(0, 0, 128, 128)
      for (const [x, y] of PUNTI[v]) {
        g.fillStyle = v === 1 ? '#e0249f' : '#1b1640'
        g.beginPath()
        g.arc(x * 1.28, y * 1.28, v === 1 ? 19 : 12.5, 0, 7)
        g.fill()
        g.fillStyle = 'rgba(255,255,255,.28)'
        g.beginPath()
        g.arc(x * 1.28 - 3, y * 1.28 + 4, v === 1 ? 9 : 5, 0, 7)
        g.fill()
      }
    })
    cache.set(k, t)
  }
  return t
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)
const giro = (a: THREE.Vector3, r: number) => new THREE.Quaternion().setFromAxisAngle(a, r)
const SU: Record<number, THREE.Quaternion> = { 1: giro(X, 0), 6: giro(X, Math.PI), 2: giro(X, -Math.PI / 2), 5: giro(X, Math.PI / 2), 3: giro(Z, Math.PI / 2), 4: giro(Z, -Math.PI / 2) }

export function Dado({ at, v, s = 1, tiro, da, ritardo = 0, luce, spento, colore, seme = 0 }: { at: V3; v: number; s?: number; /** cambia a ogni lancio */ tiro?: string | number; da?: V3; ritardo?: number; luce?: string | null; spento?: boolean; /** tinta del giocatore */ colore?: string; seme?: number }) {
  const bar = useSettings((x) => x.theme) === 'bar'
  const q = useQualita()
  const g = useRef<THREE.Group>(null)
  const al = useRef<THREE.Mesh>(null)
  const t = useRef(1)
  const mats = useMemo(() => FACCE.map((f) => new THREE.MeshStandardMaterial({ map: faccia(f, bar), roughness: 0.32, metalness: 0.05 })), [bar])
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats])
  useEffect(() => {
    for (const m of mats) {
      m.color.set(spento ? '#5a5870' : colore ? new THREE.Color('#ffffff').lerp(new THREE.Color(colore), 0.16) : '#ffffff')
      m.emissive.set(luce ?? '#000000')
      m.emissiveIntensity = luce ? 0.3 : 0
    }
  }, [mats, luce, spento, colore])
  const fine = useMemo(() => giro(Y, ((seme * 37) % 50) / 50 - 0.5).multiply(SU[v] ?? SU[1]), [v, seme])
  useEffect(() => {
    if (tiro !== undefined && !useSettings.getState().lite) t.current = -ritardo / 700
  }, [tiro, ritardo])
  const tmp = useMemo(() => new THREE.Quaternion(), [])
  useFrame((st, dt) => {
    const o = g.current
    if (!o) return
    if (t.current < 1) {
      t.current = Math.min(1, t.current + dt / (0.75 * speedFactor()))
      const k = Math.max(0, t.current)
      const e = 1 - (1 - k) ** 3
      const p0 = da ?? ([at[0], 1.8, at[2]] as V3)
      // due rimbalzi prima di fermarsi
      const salto = k < 0.45 ? 1 - (k / 0.45) ** 2 : k < 0.75 ? Math.sin(((k - 0.45) / 0.3) * Math.PI) * 0.28 : Math.sin(((k - 0.75) / 0.25) * Math.PI) * 0.08
      o.position.set(p0[0] + (at[0] - p0[0]) * e, at[1] + 0.31 * s + Math.max(0, p0[1]) * salto, p0[2] + (at[2] - p0[2]) * e)
      const giri = (1 - e) * (9 + (seme % 4))
      o.quaternion.copy(fine).premultiply(tmp.setFromAxisAngle(X, giri)).premultiply(tmp.setFromAxisAngle(Z, -giri * 0.7))
      o.visible = t.current > 0
    } else {
      o.visible = true
      o.position.set(at[0], at[1] + 0.31 * s, at[2])
      o.quaternion.slerp(fine, Math.min(1, dt * 14))
    }
    if (al.current) (al.current.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(st.clock.elapsedTime * 5) * 0.15
  })
  return (
    <>
      <group ref={g} scale={s}>
        <mesh geometry={GEO} material={mats} castShadow={q === 'alta'} />
      </group>
      {luce && (
        <mesh ref={al} rotation-x={-Math.PI / 2} position={[at[0], at[1] + 0.02, at[2]]}>
          <planeGeometry args={[1.5 * s, 1.5 * s]} />
          <meshBasicMaterial map={texAlone()} color={luce} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      )}
    </>
  )
}

const PROFILO = [[0, 1.02], [0.44, 1.02], [0.5, 0.98], [0.62, 0.1], [0.69, 0.06], [0.69, 0], [0.6, 0], [0.42, 0.92], [0, 0.94]].map(([x, y]) => new THREE.Vector2(x, y))
const BICCHIERE = new THREE.LatheGeometry(PROFILO, 32)
const ANELLO = new THREE.TorusGeometry(0.585, 0.03, 8, 40)

/** bicchiere capovolto sopra i dadi: si scuote, sbatte e si alza */
export function Bicchiere({ at, colore, s = 1, alzato, scuote }: { at: V3; colore: string; s?: number; alzato?: boolean; scuote?: boolean }) {
  const bar = useSettings((x) => x.theme) === 'bar'
  const q = useQualita()
  const g = useRef<THREE.Group>(null)
  useFrame((st, dt) => {
    const o = g.current
    if (!o) return
    const k = 1 - Math.exp(-dt * 11)
    const t = st.clock.elapsedTime
    const y = alzato ? 1.5 : scuote ? 0.75 + Math.abs(Math.sin(t * 17)) * 0.3 : 0
    o.position.y += (at[1] + y - o.position.y) * k
    o.position.x += (at[0] + (scuote ? Math.sin(t * 31) * 0.16 : 0) - o.position.x) * (scuote ? 0.6 : k)
    o.position.z += (at[2] - (alzato ? 0.75 : 0) - o.position.z) * k
    o.rotation.z += ((scuote ? Math.sin(t * 27) * 0.35 : 0) - o.rotation.z) * k
    o.rotation.x += ((alzato ? -0.75 : 0) - o.rotation.x) * k
  })
  return (
    <group ref={g} position={at} scale={s}>
      <mesh geometry={BICCHIERE} castShadow={q === 'alta'}>
        <meshStandardMaterial color={bar ? '#7a4526' : new THREE.Color(colore).lerp(new THREE.Color('#1b1236'), 0.55)} roughness={0.38} metalness={0.15} side={THREE.DoubleSide} emissive={colore} emissiveIntensity={bar ? 0.04 : 0.12} />
      </mesh>
      {[0.24, 0.72].map((y) => (
        <mesh key={y} geometry={ANELLO} position-y={y} rotation-x={Math.PI / 2} scale={y > 0.5 ? 0.94 : 1.04}>
          <meshBasicMaterial color={colore} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

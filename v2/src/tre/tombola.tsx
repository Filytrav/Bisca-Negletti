import { useFrame } from '@react-three/fiber'
import { useTinte } from './bisca'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { speedFactor } from '../core/settings'
import type { Cartella } from '../games/tombola/engine'
import { onda, scintille } from './effetti'
import { usePittura } from './risorse'
import type { V3 } from './scena'

/** Pezzi della Tombola: cartelle con i segnalini, tabellone, gabbia delle palline, pallina estratta. */
const FONT = '"Russo One", "Chakra Petch", sans-serif'

/** misure del disegno della cartella */
const CW = 930, CH = 330, C0 = 24, CX = 98, CY = 94
export function CartellaTre({ at, w, s, card, drawn, last, win, attesa }: { at: V3; w: number; s: number; card: Cartella; drawn: Set<number>; last?: number; win: boolean; attesa: number }) {
  const tex = usePittura(CW, CH, (g) => {
    g.fillStyle = '#f7ecd3'
    g.fillRect(0, 0, CW, CH)
    g.strokeStyle = '#b8862f'
    g.lineWidth = 10
    g.strokeRect(9, 9, CW - 18, CH - 18)
    card.forEach((x, i) => {
      const cx = C0 + (i % 9) * CX, cy = C0 + Math.floor(i / 9) * CY
      g.fillStyle = x ? '#ffffff' : '#a81410'
      g.beginPath()
      g.roundRect(cx + 3, cy + 3, CX - 6, CY - 6, 10)
      g.fill()
      if (!x) {
        g.fillStyle = 'rgba(255,255,255,.14)'
        g.beginPath()
        g.arc(cx + CX / 2, cy + CY / 2, 22, 0, 7)
        g.fill()
        return
      }
      g.fillStyle = '#26160c'
      g.font = `62px ${FONT}`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(String(x), cx + CX / 2, cy + CY / 2 + 4)
    })
  }, [card])
  const h = (w * CH) / CW
  const u = w / CW
  const g = useRef<THREE.Group>(null)
  const t = useRef(-attesa / 1000)
  useFrame((_, dt) => {
    const o = g.current
    if (!o) return
    t.current += dt / speedFactor()
    const k = Math.min(1, Math.max(0, t.current / 0.5))
    const e = 1 - (1 - k) ** 3
    o.position.set(at[0], (1 - e) * 3, at[2] - (1 - e) * 6)
    o.rotation.y = (1 - e) * 0.9
  })
  return (
    <group ref={g} scale={s}>
      <mesh position-y={0.06} castShadow receiveShadow>
        <boxGeometry args={[w, 0.12, h]} />
        <meshStandardMaterial color={win ? '#ffd166' : '#b8862f'} emissive={win ? '#ffb020' : '#000'} emissiveIntensity={win ? 0.6 : 0} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.125} receiveShadow>
        <planeGeometry args={[w - 0.06, h - 0.06]} />
        <meshStandardMaterial map={tex} color="#a9a19a" roughness={0.8} />
      </mesh>
      {card.map((x, i) => x && drawn.has(x) ? (
        <Segno key={x} at={[(C0 + ((i % 9) + 0.5) * CX - CW / 2) * u, 0.13, (C0 + (Math.floor(i / 9) + 0.5) * CY - CH / 2) * u]} r={CY * u * 0.42} fresco={x === last} />
      ) : null)}
    </group>
  )
}

/** segnalino di vetro rosso: il numero sotto si legge ancora */
function Segno({ at, r, fresco }: { at: V3; r: number; fresco: boolean }) {
  const g = useRef<THREE.Group>(null)
  const t = useRef(fresco ? -0.55 : 9)
  const fatto = useRef(!fresco)
  useFrame((_, dt) => {
    const o = g.current
    if (!o) return
    t.current += dt / speedFactor()
    const k = Math.min(1, Math.max(0, t.current / 0.32))
    o.visible = t.current > 0
    const y = (1 - k * k) * 2.4 + (t.current < 0.6 ? Math.abs(Math.sin(Math.max(0, t.current - 0.32) * 12)) * 0.12 * Math.max(0, 1 - (t.current - 0.32) * 4) : 0)
    o.position.set(at[0], at[1] + y, at[2])
    if (!fatto.current && k >= 1) {
      fatto.current = true
      const w = o.getWorldPosition(new THREE.Vector3())
      scintille([w.x, w.y + 0.1, w.z], '#ffd166', 12, 0.7)
      onda([w.x, w.y + 0.03, w.z], '#ff5d5d', r * 2.2)
    }
  })
  return (
    <group ref={g} position={at}>
      <mesh rotation-x={Math.PI / 2} position-y={0.04}>
        <torusGeometry args={[r, r * 0.15, 8, 28]} />
        <meshStandardMaterial color="#e0342f" roughness={0.25} emissive="#7a0f0c" emissiveIntensity={0.5} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
        <circleGeometry args={[r, 24]} />
        <meshBasicMaterial color="#ffb52e" transparent opacity={0.38} depthWrite={false} />
      </mesh>
    </group>
  )
}

export function TabelloneTre({ at, w, drawn }: { at: V3; w: number; drawn: number[] }) {
  const W = 800, H = 720
  const last = drawn[drawn.length - 1]
  const bar = !!useTinte().ottone
  const tex = usePittura(W, H, (g) => {
    const usciti = new Set(drawn)
    g.fillStyle = bar ? '#24140a' : '#171136'
    g.fillRect(0, 0, W, H)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `36px ${FONT}`
    for (let i = 0; i < 90; i++) {
      const x = (i % 10) * 80, y = Math.floor(i / 10) * 80
      const si = usciti.has(i + 1)
      g.fillStyle = i + 1 === last ? '#ffd166' : si ? '#d8342f' : bar ? '#4a2f1c' : '#2b2260'
      g.beginPath()
      g.roundRect(x + 5, y + 5, 70, 70, 12)
      g.fill()
      g.fillStyle = i + 1 === last ? '#1a0b08' : si ? '#fff' : bar ? '#d9b98c' : '#8d84cf'
      g.fillText(String(i + 1), x + 40, y + 43)
    }
  }, [drawn.length, bar])
  const h = w * 0.9
  return (
    <group position={at}>
      <mesh position-y={0.07} castShadow><boxGeometry args={[w + 0.24, 0.14, h + 0.24]} /><meshStandardMaterial color={bar ? '#6b3f20' : '#3a2a86'} roughness={0.4} metalness={0.3} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.146}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} toneMapped={false} color={bar ? '#fff0dc' : '#d8d4ff'} /></mesh>
    </group>
  )
}

/** la gabbia che gira con le palline dentro */
export function Gabbia({ at, s, gira, restano, trema }: { /** sta per scoppiare */ trema?: boolean; at: V3; s: number; gira: boolean; restano: number }) {
  const g = useRef<THREE.Group>(null)
  const im = useRef<THREE.InstancedMesh>(null)
  const n = Math.min(26, Math.ceil(restano / 3))
  const o = useMemo(() => new THREE.Object3D(), [])
  const v = useRef(0)
  const a = useRef(0)
  const tutta = useRef<THREE.Group>(null)
  const tensione = useRef(0)
  useFrame((_, dt) => {
    v.current += ((gira ? 2.6 : 0) - v.current) * Math.min(1, dt * 3)
    a.current += v.current * dt
    if (g.current) g.current.rotation.x = a.current
    if (tutta.current) {
      const k = (tensione.current = trema ? Math.min(1, tensione.current + dt / 1.4) : 0)
      tutta.current.position.set(at[0] + Math.sin(a.current * 9 + k * 90) * 0.1 * k, at[1], at[2] + Math.cos(k * 70) * 0.06 * k)
      tutta.current.scale.setScalar(s * (1 + k * k * 0.14))
    }
    const m = im.current
    if (!m) return
    for (let i = 0; i < n; i++) {
      // si ammucchiano in basso e vengono trascinate un po' dal giro
      const q = i * 2.399
      const r = 0.2 + ((i * 37) % 50) / 100
      const su = Math.max(0, Math.sin(a.current * 1.3 + i * 1.7)) * 0.5 * Math.min(1, v.current / 2)
      o.position.set(Math.cos(q) * r, -0.62 + ((i * 13) % 30) / 90 + r * r * 0.4 + su, Math.sin(q) * r * 0.8 + Math.sin(a.current + i) * 0.08)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.count = n
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group ref={tutta} position={at} scale={s}>
      {[-1.12, 1.12].map((x) => (
        <group key={x} position-x={x}>
          <mesh position-y={0.62} castShadow><boxGeometry args={[0.1, 1.3, 0.16]} /><meshStandardMaterial color="#c79a3b" metalness={0.7} roughness={0.3} /></mesh>
          <mesh position-y={0.06}><boxGeometry args={[0.2, 0.12, 1.3]} /><meshStandardMaterial color="#c79a3b" metalness={0.7} roughness={0.3} /></mesh>
        </group>
      ))}
      <group position-y={1.2}>
        <instancedMesh ref={im} args={[undefined, undefined, 26]} castShadow><sphereGeometry args={[0.17, 14, 10]} /><meshStandardMaterial color="#f3dfb4" roughness={0.45} /></instancedMesh>
        <group ref={g}>
          <mesh rotation-z={Math.PI / 2}><sphereGeometry args={[0.98, 14, 9]} /><meshStandardMaterial color="#ffd98a" wireframe metalness={0.6} roughness={0.3} emissive="#a06a10" emissiveIntensity={0.5} /></mesh>
          <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.05, 0.05, 2.5, 8]} /><meshStandardMaterial color="#c79a3b" metalness={0.7} roughness={0.3} /></mesh>
          <mesh position={[1.4, 0.18, 0]}><boxGeometry args={[0.08, 0.42, 0.08]} /><meshStandardMaterial color="#c79a3b" metalness={0.7} roughness={0.3} /></mesh>
          <mesh position={[1.5, 0.38, 0]}><sphereGeometry args={[0.12, 12, 8]} /><meshStandardMaterial color="#b0301f" roughness={0.4} /></mesh>
        </group>
      </group>
    </group>
  )
}

/** la pallina estratta: esce dalla gabbia, rimbalza e mostra il numero */
export function Pallina({ n, da, a, r }: { n: number; da: V3; a: V3; r: number }) {
  const tex = usePittura(1024, 512, (g) => {
    g.fillStyle = '#f6e3b8'
    g.fillRect(0, 0, 1024, 512)
    for (const x of [256, 768]) {
      g.beginPath()
      g.arc(x, 256, 118, 0, 7)
      g.fillStyle = '#fffaf0'
      g.fill()
      g.lineWidth = 12
      g.strokeStyle = '#c9302c'
      g.stroke()
      g.fillStyle = '#26160c'
      g.font = `140px ${FONT}`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(String(n), x, 264)
      if ([6, 9, 60, 90, 66, 68, 86, 89, 61, 16, 19, 69].includes(n)) g.fillRect(x - 55, 330, 110, 10)
    }
  }, [n])
  const g = useRef<THREE.Mesh>(null)
  const t = useRef(0)
  const tocco = useRef(false)
  useFrame(({ camera }, dt) => {
    const o = g.current
    if (!o) return
    t.current += dt / speedFactor()
    const k = Math.min(1, t.current / 0.75)
    const e = 1 - (1 - k) ** 2
    const salto = k < 0.55 ? Math.sin((0.35 + (k / 0.55) * 0.65) * Math.PI) * 1.7 : Math.abs(Math.sin(((k - 0.55) / 0.45) * Math.PI)) * 0.55
    const sc = r * (0.35 + e * 0.65)
    o.scale.setScalar(sc)
    o.position.set(da[0] + (a[0] - da[0]) * e, sc + salto, da[2] + (a[2] - da[2]) * e)
    // il numero guarda sempre chi gioca
    const d = Math.atan2(camera.position.y - sc, camera.position.z - a[2])
    o.rotation.set(-d - (1 - e) * 7, 0, (1 - e) * 5)
    if (!tocco.current && k > 0.55) {
      tocco.current = true
      onda([o.position.x, 0.04, o.position.z], '#ffd166', r * 1.7)
    }
  })
  return (
    <mesh ref={g} castShadow>
      <sphereGeometry args={[1, 40, 28]} />
      <meshStandardMaterial map={tex} roughness={0.32} metalness={0.05} />
    </mesh>
  )
}

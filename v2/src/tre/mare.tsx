import { EFFETTI } from '../tema'
import { ORO } from '../core/tinta'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { speedFactor } from '../core/settings'
import { N, type Shot } from '../games/navale/engine'
import { useTappeto } from './bisca'
import { onda, scintille } from './effetti'
import { texAlone } from './risorse'
import type { V3 } from './scena'
import { Legno } from './legno'

/** Battaglia navale: vasche d'acqua, navi, missili, fiamme. Ogni casella misura 1, la vasca è centrata sull'origine. */
export const ACQUA = 0.2
export const caselle = (i: number): V3 => [(i % N) - (N - 1) / 2, ACQUA, Math.floor(i / N) - (N - 1) / 2]
export interface Vasca { at: V3; s: number }
/** dalla casella al punto del mondo */
export const mondo = (v: Vasca, i: number, su = 0): V3 => {
  const [x, y, z] = caselle(i)
  return [v.at[0] + x * v.s, v.at[1] + (y + su) * v.s, v.at[2] + z * v.s]
}

const VERT = 'varying vec2 v; void main(){ v = uv * 10.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const FRAG = `
varying vec2 v; uniform float t; uniform vec3 fondo; uniform vec3 luce; uniform float accesa;
float onda(vec2 p){
  float a = sin(p.x * 1.7 + t * .8 + sin(p.y * 1.3 - t * .5) * 1.4);
  float b = sin(p.y * 2.1 - t * .7 + sin(p.x * 1.1 + t * .6) * 1.6);
  float c = sin((p.x + p.y) * 1.4 + t * .45 + a * .7);
  return pow(1.0 - abs((a + b + c) / 3.0), 7.0);
}
void main(){
  vec2 g = abs(fract(v + .5) - .5);
  float riga = 1.0 - smoothstep(.012, .034, min(g.x, g.y));
  float w = onda(v * .85) * .5 + onda(v * 1.7 + 7.0) * .26;
  float bordo = smoothstep(0.0, 2.2, min(min(v.x, v.y), min(10.0 - v.x, 10.0 - v.y)));
  vec3 c = mix(fondo * 1.7, fondo, bordo) + luce * w * .42 + luce * riga * (.42 + .3 * accesa);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`

/** una vasca: cornice di legno e acqua che si muove. Scivola da sola quando cambia posto. */
export function Mare({ vasca, colore, fondo, attiva, onCasella, onPassa, onGiu, onMuovi, onSu, children }: {
  vasca: Vasca
  colore: string
  fondo: string
  attiva: boolean
  onCasella?: (i: number) => void
  onPassa?: (i: number | null) => void
  onGiu?: (i: number, e: ThreeEvent<PointerEvent>) => void
  onMuovi?: (c: number, r: number) => void
  onSu?: () => void
  children?: React.ReactNode
}) {
  const g = useRef<THREE.Group>(null)
  const tp = useTappeto()
  const u = useMemo(() => ({ t: { value: 0 }, fondo: { value: new THREE.Color(fondo) }, luce: { value: new THREE.Color(colore) }, accesa: { value: 0 } }), [fondo, colore])
  const primo = useRef(true)
  useFrame(({ clock }, dt) => {
    u.t.value = clock.elapsedTime
    u.accesa.value += ((attiva ? 0.7 + Math.sin(clock.elapsedTime * 4) * 0.3 : 0) - u.accesa.value) * Math.min(1, dt * 6)
    const o = g.current
    if (!o) return
    const k = primo.current ? 1 : 1 - Math.exp(-dt * 7)
    primo.current = false
    o.position.x += (vasca.at[0] - o.position.x) * k
    o.position.y += (vasca.at[1] - o.position.y) * k
    o.position.z += (vasca.at[2] - o.position.z) * k
    o.scale.setScalar(Math.max(0.001, o.scale.x + (vasca.s - o.scale.x) * k))
  })
  const punto = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const o = g.current!
    const y = o.position.y + ACQUA * o.scale.x
    const k = (y - e.ray.origin.y) / e.ray.direction.y
    const x = (e.ray.origin.x + e.ray.direction.x * k - o.position.x) / o.scale.x
    const z = (e.ray.origin.z + e.ray.direction.z * k - o.position.z) / o.scale.x
    return [Math.floor(x + N / 2), Math.floor(z + N / 2)] as const
  }
  const casella = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const [c, r] = punto(e)
    return Math.max(0, Math.min(N - 1, r)) * N + Math.max(0, Math.min(N - 1, c))
  }
  return (
    <group ref={g}>
      {/* cornice */}
      {[[0, 5.28, 11, 0.5], [0, -5.28, 11, 0.5], [5.28, 0, 0.5, 10.1], [-5.28, 0, 0.5, 10.1]].map(([x, z, w, d], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={0.18} castShadow receiveShadow>
            <boxGeometry args={[w, 0.42, d]} />
            <Legno color={tp.bordo} asse={x ? 'z' : 'x'} luce={1.1} />
          </mesh>
          <mesh position={[x ? -Math.sign(x) * 0.22 : 0, 0.4, z ? -Math.sign(z) * 0.22 : 0]}>
            <boxGeometry args={[x ? 0.05 : 10.1, 0.05, x ? 10.1 : 0.05]} />
            <meshBasicMaterial color={colore} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={ACQUA}
        onClick={onCasella && ((e) => { e.stopPropagation(); onCasella(casella(e)) })}
        onPointerMove={(onPassa || onMuovi) && ((e) => { onPassa?.(casella(e)); if (onMuovi) onMuovi(...punto(e)) })}
        onPointerOut={onPassa && (() => onPassa(null))}
        onPointerDown={onGiu && ((e) => { e.stopPropagation(); (e.target as unknown as Element).setPointerCapture?.(e.pointerId); onGiu(casella(e), e) })}
        onPointerUp={onSu}
        onPointerCancel={onSu}
      >
        <planeGeometry args={[N, N]} />
        <shaderMaterial key={fondo + colore} uniforms={u} vertexShader={VERT} fragmentShader={FRAG} />
      </mesh>
      {children}
    </group>
  )
}

/* ---------------- navi ---------------- */
const scafi = new Map<number, THREE.BufferGeometry>()
function scafo(len: number, largo: number, alto: number) {
  const k = len * 1000 + largo * 100 + alto
  let g = scafi.get(k)
  if (g) return g
  const L = len / 2 - 0.1, w = largo / 2
  const f = new THREE.Shape()
  f.moveTo(-L + 0.12, -w * 0.82)
  f.quadraticCurveTo(-L - 0.02, 0, -L + 0.12, w * 0.82)
  f.lineTo(-L * 0.4, w)
  f.lineTo(L * 0.45, w)
  f.quadraticCurveTo(L * 0.86, w * 0.7, L, 0)
  f.quadraticCurveTo(L * 0.86, -w * 0.7, L * 0.45, -w)
  f.lineTo(-L * 0.4, -w)
  f.closePath()
  g = new THREE.ExtrudeGeometry(f, { depth: alto, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 10 })
  g.rotateX(-Math.PI / 2)
  scafi.set(k, g)
  return g
}
const CORPO = new THREE.MeshStandardMaterial({ color: '#8f9a9c', roughness: 0.45, metalness: 0.45 })
const PONTE = new THREE.MeshStandardMaterial({ color: '#c3cdf2', roughness: 0.5, metalness: 0.25 })
const SCURO = new THREE.MeshStandardMaterial({ color: '#3f3a36', roughness: 0.5, metalness: 0.5 })
const SPENTO = new THREE.MeshStandardMaterial({ color: '#3a342e', roughness: 0.9 })

function Torretta({ x, verso = 1, m }: { x: number; verso?: number; m: THREE.Material }) {
  return (
    <group position={[x, 0.3, 0]} rotation-y={verso > 0 ? 0 : Math.PI}>
      <mesh material={m} castShadow position-y={0.07}><cylinderGeometry args={[0.14, 0.17, 0.14, 12]} /></mesh>
      {[-0.05, 0.05].map((z) => <mesh key={z} material={m} position={[0.24, 0.1, z]} rotation-z={Math.PI / 2 + 0.12}><cylinderGeometry args={[0.022, 0.026, 0.32, 6]} /></mesh>)}
    </group>
  )
}
/** modello di una nave lunga len caselle, prua verso +x */
export function Modello({ len, colore, spenta }: { len: number; colore: string; spenta?: boolean }) {
  const a = spenta ? SPENTO : CORPO, b = spenta ? SPENTO : PONTE, c = spenta ? SPENTO : SCURO
  const L = len / 2
  return (
    <group>
      <mesh geometry={scafo(len, 0.6, 0.2)} material={a} castShadow />
      {!spenta && <mesh geometry={scafo(len, 0.64, 0.02)} position-y={0.08}><meshBasicMaterial color={colore} toneMapped={false} /></mesh>}
      {len === 5 ? (
        <>
          <mesh material={c} position={[-0.1, 0.28, 0]}><boxGeometry args={[4.1, 0.08, 0.64]} /></mesh>
          {[-1.6, -0.9, -0.2, 0.5, 1.2].map((x) => <mesh key={x} position={[x, 0.325, 0.08]}><boxGeometry args={[0.34, 0.012, 0.045]} /><meshBasicMaterial color={spenta ? '#544a40' : '#fff'} /></mesh>)}
          <mesh material={b} castShadow position={[0.35, 0.5, -0.2]}><boxGeometry args={[0.7, 0.38, 0.2]} /></mesh>
          <mesh material={c} position={[0.3, 0.8, -0.2]}><cylinderGeometry args={[0.02, 0.03, 0.34, 6]} /></mesh>
          {[-1.3, -0.65].map((x) => <mesh key={x} material={b} position={[x, 0.36, -0.12]} rotation-y={0.4}><coneGeometry args={[0.14, 0.06, 3]} /></mesh>)}
        </>
      ) : (
        <>
          <mesh material={b} castShadow position={[-0.08, 0.36, 0]}><boxGeometry args={[len * 0.26, 0.24, 0.36]} /></mesh>
          {len > 2 && <mesh material={b} castShadow position={[0.05, 0.56, 0]}><boxGeometry args={[len * 0.12, 0.2, 0.26]} /></mesh>}
          {!spenta && <mesh position={[len > 2 ? 0.05 + len * 0.061 : -0.07 + len * 0.13, len > 2 ? 0.58 : 0.4, 0]}><boxGeometry args={[0.02, 0.06, 0.22]} /><meshBasicMaterial color="#ffe6a3" toneMapped={false} /></mesh>}
          <mesh material={c} position={[-len * 0.14, 0.62, 0]}><cylinderGeometry args={[0.08, 0.1, 0.36, 10]} /></mesh>
          <Torretta x={L * 0.5} m={c} />
          {len > 2 && <Torretta x={-L * 0.62} verso={-1} m={c} />}
          {len > 3 && <Torretta x={L * 0.3 + 0.02} m={c} />}
        </>
      )}
    </group>
  )
}

/** secondi (a velocità normale) che dura l'affondamento, dopo il colpo */
export const AFFONDA = 2.3
export function Nave({ cells, sunk, fra, colore, stato, scelta }: { cells: number[]; sunk?: boolean; /** appena affondata: secondi che mancano al colpo (assente = era già a fondo) */ fra?: number; colore: string; stato?: 'ok' | 'bad'; scelta?: boolean }) {
  const ord = cells.slice().sort((a, b) => a - b)
  const piana = ord.length > 1 && ord[1] - ord[0] === 1
  const len = ord.length
  const p = caselle(ord[0]), q = caselle(ord[len - 1])
  const g = useRef<THREE.Group>(null)
  const giu = useRef<number | undefined>(undefined)
  const t = useRef(0)
  if (!sunk) { giu.current = undefined; t.current = 0 } else if (fra !== undefined && giu.current === undefined) giu.current = fra
  const seme = ord[0]
  useFrame(({ clock }, dt) => {
    const o = g.current
    if (!o) return
    const e = clock.elapsedTime
    if (sunk) {
      if (giu.current === undefined) return void (o.visible = false)
      const prima = t.current
      t.current += dt / speedFactor()
      const k = (t.current - giu.current) / AFFONDA
      if (Math.floor(prima * 7) !== Math.floor(t.current * 7) && k > 0 && k < 0.95) {
        const w = o.localToWorld(new THREE.Vector3((Math.random() - 0.5) * len * 0.8, 0, 0))
        onda([w.x, w.y + 0.1, w.z], '#e6efe6', 0.8)
      }
      o.visible = k < 1
      const c = Math.max(0, k)
      o.rotation.z = Math.sin(Math.min(1, c * 1.4) * Math.PI * 0.5) * 0.42
      o.rotation.x = Math.sin(c * 9) * 0.22 * (1 - c)
      o.position.y = -c * c * (1 + len * 0.22)
      return
    }
    o.visible = true
    o.position.y = Math.sin(e * 1.4 + seme) * 0.025 + (scelta ? 0.16 + Math.sin(e * 5) * 0.04 : 0)
    o.rotation.z = Math.sin(e * 1.1 + seme * 2) * 0.018
    o.rotation.x = Math.sin(e * 1.3 + seme) * 0.045
  })
  return (
    <group position={[(p[0] + q[0]) / 2, ACQUA, (p[2] + q[2]) / 2]} rotation-y={piana ? 0 : -Math.PI / 2}>
      <group ref={g}><Modello len={len} colore={stato === 'bad' ? '#ff3b3b' : scelta ? ORO : colore} /></group>
      {(stato || scelta) && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
          <planeGeometry args={[len - 0.06, 0.94]} />
          <meshBasicMaterial color={stato === 'bad' ? '#ff3b3b' : ORO} transparent opacity={0.34} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

/* ---------------- colpi ---------------- */
function Fiamma({ seme }: { seme: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const o = g.current
    if (!o) return
    const e = clock.elapsedTime * 9 + seme * 1.7
    o.scale.set(1 + Math.sin(e) * 0.1, 1 + Math.sin(e * 1.3) * 0.2, 1 + Math.cos(e) * 0.1)
    o.rotation.y = e * 0.2
  })
  return (
    <group>
      <group ref={g}>
        {([['#ff5a2b', 0.27, 0.78, 0], ['#ffb03a', 0.18, 0.56, 0.02], ['#fff3c4', 0.09, 0.32, 0.03]] as const).map(([c, r, h, y], i) => (
          <mesh key={i} position-y={h / 2 + y} renderOrder={i}>
            <coneGeometry args={[r, h, 7]} />
            <meshBasicMaterial color={c} transparent opacity={i ? 0.95 : 0.78} toneMapped={false} depthWrite={i > 1} />
          </mesh>
        ))}
      </group>
      <sprite scale={[1.5, 1.5, 1]} position-y={0.3}><spriteMaterial map={texAlone()} color="#ff6a2b" transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} /></sprite>
    </group>
  )
}

/** Un colpo: missile, scoppio o colonna d'acqua, poi fiamma, croce o boa. */
export function Colpo({ shot, fresco, at, modo, relitto, relittoFra, verso }: { shot: Shot; fresco: boolean; /** secondi prima dell'impatto */ at: number; modo: 'missile' | 'blast' | 'torpedo'; relitto: boolean; relittoFra?: number; /** da che parte arriva: 1 da me, -1 da lontano */ verso: 1 | -1 }) {
  const g = useRef<THREE.Group>(null)
  const missile = useRef<THREE.Group>(null)
  const palla = useRef<THREE.Mesh>(null)
  const colonna = useRef<THREE.Mesh>(null)
  const segno = useRef<THREE.Group>(null)
  const croce = useRef<THREE.Group>(null)
  const st = useRef({ t: fresco ? 0 : 99, boom: !fresco })
  const giu = useRef<number | undefined>(undefined)
  if (relitto && relittoFra !== undefined && giu.current === undefined) giu.current = relittoFra
  const tGiu = useRef(0)
  const grande = shot.sunk !== null
  useFrame((_, dt) => {
    const s = st.current
    const d = dt / speedFactor()
    s.t += d
    const k = s.t / at
    if (missile.current) {
      missile.current.visible = modo === 'missile' && k < 1
      const e = Math.min(1, k)
      const pos = (u: number): V3 => [(1 - u) * -2.5 * verso, Math.sin(Math.PI * (0.35 + u * 0.65)) * 4.4 * (1 - u * 0.02), (1 - u) * 8 * verso]
      const a = pos(e), b = pos(Math.min(1.02, e + 0.03))
      missile.current.position.set(...a)
      missile.current.lookAt(missile.current.parent!.localToWorld(new THREE.Vector3(...b)))
    }
    if (!s.boom && k >= 1) {
      s.boom = true
      const w = g.current!.getWorldPosition(new THREE.Vector3())
      const sc = g.current!.getWorldScale(new THREE.Vector3()).x
      if (shot.hit) {
        scintille([w.x, w.y + 0.3, w.z], ORO, grande ? 34 : 18, grande ? 1.5 : 1)
        scintille([w.x, w.y + 0.3, w.z], '#ff5d3b', 10, 0.8)
        onda([w.x, w.y + 0.08, w.z], '#ffb347', (grande ? 3.4 : 2) * sc)
      } else {
        scintille([w.x, w.y + 0.2, w.z], '#e6efe6', 12, 0.8)
        onda([w.x, w.y + 0.06, w.z], '#cfe8e0', 1.5 * sc)
        window.setTimeout(() => onda([w.x, w.y + 0.06, w.z], '#cfe8e0', 2.1 * sc), 160)
      }
    }
    const q = s.t - at
    if (palla.current) {
      const e = q / (grande ? 0.65 : 0.45)
      palla.current.visible = shot.hit && e > 0 && e < 1
      palla.current.scale.setScalar(0.2 + Math.sqrt(Math.max(0, e)) * (grande ? 1.5 : 0.85))
      ;(palla.current.material as THREE.MeshBasicMaterial).opacity = 1 - Math.max(0, e) ** 2
    }
    if (colonna.current) {
      const e = q / 0.75
      colonna.current.visible = !shot.hit && modo !== 'torpedo' && e > 0 && e < 1
      const h = Math.sin(Math.min(1, Math.max(0, e)) * Math.PI) * (modo === 'blast' ? 1.1 : 1.8) + 0.01
      colonna.current.scale.set(1 - e * 0.4, h, 1 - e * 0.4)
      colonna.current.position.y = h / 2
    }
    if (giu.current !== undefined) tGiu.current += d
    const spegni = relitto ? (giu.current === undefined ? 1 : Math.min(1, Math.max(0, (tGiu.current - giu.current - AFFONDA * 0.35) / 0.6))) : 0
    if (segno.current) {
      const e = Math.min(1, Math.max(0, (q - 0.05) / 0.25)) * (1 - spegni)
      segno.current.visible = e > 0.01
      segno.current.scale.setScalar(e)
    }
    if (croce.current) {
      const e = giu.current === undefined ? 1 : Math.min(1, Math.max(0, (tGiu.current - giu.current - AFFONDA * 0.8) / 0.25))
      croce.current.visible = relitto && e > 0.01
      croce.current.scale.setScalar(Math.max(0.01, e))
    }
  })
  return (
    <group ref={g} position={caselle(shot.cell)}>
      {fresco && (
        <group ref={missile}>
          <mesh rotation-x={Math.PI / 2}><capsuleGeometry args={[0.1, 0.42, 4, 10]} /><meshStandardMaterial color="#fff" emissive={ORO} emissiveIntensity={0.7} /></mesh>
          <sprite position-z={-0.42} scale={[1.1, 1.1, 1]}><spriteMaterial map={texAlone()} color="#ff9a3b" transparent blending={THREE.AdditiveBlending} depthWrite={false} /></sprite>
        </group>
      )}
      <mesh ref={palla} visible={false} position-y={0.25}><sphereGeometry args={[1, 18, 12]} /><meshBasicMaterial color="#ffc64d" transparent toneMapped={false} depthWrite={false} /></mesh>
      <mesh ref={colonna} visible={false}><cylinderGeometry args={[0.13, 0.26, 1, 12, 1, true]} /><meshBasicMaterial color="#d6fbff" transparent opacity={0.75} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <group ref={segno} visible={false} position-y={shot.hit ? 0.24 : 0}>
        {shot.hit ? <Fiamma seme={shot.cell} /> : (
          <>
            <mesh position-y={0.04}><sphereGeometry args={[0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#e8fdff" /></mesh>
            <mesh rotation-x={-Math.PI / 2} position-y={0.02}><ringGeometry args={[0.2, 0.27, 24]} /><meshBasicMaterial color="#ffe2a8" transparent opacity={0.7} depthWrite={false} /></mesh>
          </>
        )}
      </group>
      <group ref={croce} visible={false} position-y={0.05}>
        {[Math.PI / 4, -Math.PI / 4].map((r) => <mesh key={r} rotation-y={r}><boxGeometry args={[0.72, 0.07, 0.14]} /><meshBasicMaterial color="#ff6a4d" toneMapped={false} /></mesh>)}
      </group>
    </group>
  )
}

/** il siluro che corre sulla riga o sulla colonna fino all'ultima casella toccata */
export function Siluro({ to, col, dura }: { to: number; col: boolean; dura: number }) {
  const g = useRef<THREE.Group>(null)
  const t = useRef(0)
  const fine = caselle(to)
  useFrame((_, dt) => {
    t.current += dt / speedFactor()
    const o = g.current
    if (!o) return
    const k = t.current / dura
    o.visible = k < 1
    const da = -N / 2 - 1
    o.position.set(col ? fine[0] : da + (fine[0] - da) * k, ACQUA + 0.06, col ? da + (fine[2] - da) * k : fine[2])
  })
  return (
    <group ref={g} rotation-y={col ? -Math.PI / 2 : 0}>
      <mesh rotation-z={Math.PI / 2}><capsuleGeometry args={[0.13, 0.6, 4, 12]} /><meshStandardMaterial color="#dfe9ff" metalness={0.6} roughness={0.25} emissive="#ffc765" emissiveIntensity={0.3} /></mesh>
      <mesh position={[-1.5, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2.4, 0.34]} /><meshBasicMaterial color="#d6fbff" transparent opacity={0.45} depthWrite={false} /></mesh>
    </group>
  )
}

/** velo colorato su una casella */
export function Velo({ i, c = ORO, o = 0.4 }: { i: number; c?: string; o?: number }) {
  const p = caselle(i)
  return <mesh position={[p[0], p[1] + 0.014, p[2]]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.95, 0.95]} /><meshBasicMaterial color={c} transparent opacity={o} depthWrite={false} toneMapped={false} /></mesh>
}

/** fascio del radar che gira: sul 3×3 appena spiato o su tutta la vasca quando qualcuno mira */
export function Fascio({ at, r, c }: { at: V3; r: number; c: string }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (g.current) g.current.rotation.y = -clock.elapsedTime * 2.6 })
  return (
    <group position={[at[0], at[1] + 0.02, at[2]]}>
      <group ref={g}>
        {[0, 1, 2, 3, 4].map((k) => <mesh key={k} rotation-x={-Math.PI / 2}><circleGeometry args={[r, 8, k * 0.16, 0.17]} /><meshBasicMaterial color={c} transparent opacity={0.09 + k * 0.07} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
      </group>
      {[1, 0.55].map((k) => <mesh key={k} rotation-x={-Math.PI / 2}><ringGeometry args={[r * k - 0.035, r * k, 40]} /><meshBasicMaterial color={c} transparent opacity={0.45} depthWrite={false} /></mesh>)}
    </group>
  )
}

/** quattro angolini attorno a un rettangolo di caselle */
export function Angoli({ da, a, c = EFFETTI.mio, o = 0.8 }: { da: number; a: number; c?: string; o?: number }) {
  const p = caselle(da), q = caselle(a)
  return ([[p[0] - 0.46, p[2] - 0.46, 1, 1], [q[0] + 0.46, p[2] - 0.46, -1, 1], [p[0] - 0.46, q[2] + 0.46, 1, -1], [q[0] + 0.46, q[2] + 0.46, -1, -1]] as const).map(([x, z, sx, sz], i) => (
    <group key={i} position={[x, ACQUA + 0.03, z]}>
      <mesh position-x={sx * 0.2}><boxGeometry args={[0.46, 0.03, 0.06]} /><meshBasicMaterial color={c} transparent opacity={o} toneMapped={false} /></mesh>
      <mesh position-z={sz * 0.2}><boxGeometry args={[0.06, 0.03, 0.46]} /><meshBasicMaterial color={c} transparent opacity={o} toneMapped={false} /></mesh>
    </group>
  ))
}

/** bolla dello scudo attorno a una nave */
export function Bolla({ cells }: { cells: number[] }) {
  const m = useRef<THREE.Mesh>(null)
  const ord = cells.slice().sort((a, b) => a - b)
  const p = caselle(ord[0]), q = caselle(ord[ord.length - 1])
  const piana = ord.length > 1 && ord[1] - ord[0] === 1
  const L = ord.length / 2 + 0.12
  useFrame(({ clock }) => { m.current?.scale.set((piana ? L : 0.62) * (1 + Math.sin(clock.elapsedTime * 4) * 0.03), 0.75, piana ? 0.62 : L) })
  return <mesh ref={m} position={[(p[0] + q[0]) / 2, ACQUA + 0.1, (p[2] + q[2]) / 2]}><sphereGeometry args={[1, 24, 14]} /><meshStandardMaterial color="#ffe9c0" emissive="#ffc765" emissiveIntensity={0.7} transparent opacity={0.28} depthWrite={false} /></mesh>
}

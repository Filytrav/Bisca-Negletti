import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { create } from 'zustand'
import { useSettings, type Theme } from '../core/settings'
import { isXmas } from '../core/natale'
import { Barista } from './bancone'
import { PAVIMENTO, fedele, formaTonda, texAlone, usePittura, useTex, type Fedele } from './risorse'
import type { Qualita } from './scena'

/** Colori della sala per ogni tema: cambiano luci, neon e pareti, non gli oggetti dei giocatori. */
export interface Tinte {
  buio: string
  lampada: string
  a: string
  b: string
  c: string
  muro: string
  legno: string
  /** luce calda: lampada sul panno e bordo del banco */
  caldo: string
  forza: number
  /** luce d'ambiente, cuscini degli sgabelli, sedie dei giocatori, cornici delle copertine */
  aria: string
  cuscini: [string, string]
  sedia: string
  cornice: string
  /** insegna di un colore solo (ottone acceso) invece dei neon rosa e blu */
  ottone?: string
}
const NEON = { aria: '#b9b4ff', cuscini: ['#4d1d3f', '#1c2a5e'] as [string, string], sedia: '#33264f', cornice: '#1d1638' }
const TINTE: Record<Theme, Tinte> = {
  soft: { buio: '#0a0b1c', lampada: '#ffd9a8', a: '#ff4fc0', b: '#4fd6ff', c: '#a45bff', muro: '#3a2f5c', legno: '#5a3426', caldo: '#ffb45c', forza: 1, ...NEON },
  neon: { buio: '#07061a', lampada: '#ffc7ee', a: '#ff2bd6', b: '#3ff0ff', c: '#9b30ff', muro: '#332a68', legno: '#38224a', caldo: '#ff9ad8', forza: 1.35, ...NEON },
  bar: { buio: '#120b08', lampada: '#ffc37a', a: '#ff7a3c', b: '#ffcf6a', c: '#e0566b', muro: '#5a3a2a', legno: '#5a3520', caldo: '#ffb45c', forza: 1.05, aria: '#ffd9b0', cuscini: ['#6b1f1c', '#23452f'], sedia: '#4a2a1a', cornice: '#3a2114', ottone: '#ffb04a' },
  light: { buio: '#39406c', lampada: '#fff4e2', a: '#ff5fc4', b: '#5ab8ff', c: '#a678ff', muro: '#8f8bc0', legno: '#8d6248', caldo: '#ffd9a0', forza: 1.5, ...NEON },
}
export const useTinte = () => TINTE[useSettings((s) => s.theme)] ?? TINTE.soft

/** quanto è accesa la sala: in partita la luce si stringe sul tavolo */
export const useSala = create<{ modo: 'menu' | 'giochi' | 'tavolo' | 'pagina'; mare: boolean; /** si lancia la moneta: il tavolo c'è già, la partita no */ moneta?: boolean }>(() => ({ modo: 'menu', mare: false }))

export { PAVIMENTO }
const MURO_Z = -17

export function Bisca({ q }: { q: Qualita }) {
  const t = useTinte()
  const modo = useSala((s) => s.modo)
  const lampada = useRef<THREE.SpotLight>(null)
  const sala = useRef<THREE.AmbientLight>(null)
  useFrame(({ camera, scene }, dt) => {
    const k = 1 - Math.exp(-dt * 3)
    // la nebbia parte dopo il tavolo, anche quando la camera sta lontana (telefoni in verticale)
    const f = scene.fog as THREE.Fog | null
    if (f) { f.near = Math.max(16, camera.position.length() * 1.05); f.far = f.near + 36 }
    const l = lampada.current
    if (l) l.intensity += ((modo === 'pagina' ? 90 : modo === 'giochi' ? 120 : 300) * t.forza - l.intensity) * k
    if (sala.current) sala.current.intensity += ((modo === 'pagina' ? 0.35 : modo === 'tavolo' ? 0.55 : 0.8) * t.forza - sala.current.intensity) * k
  })
  return (
    <>
      <color attach="background" args={[t.buio]} />
      <fog attach="fog" args={[t.buio, 16, 52]} />
      <ambientLight ref={sala} color={t.aria} intensity={0.8} />
      <hemisphereLight args={[t.ottone ? '#ffe9cf' : '#cfd4ff', t.legno, 0.7]} />
      <spotLight ref={lampada} position={[0, 11.5, 1.5]} angle={0.85} penumbra={0.75} decay={1.6} color={t.lampada} intensity={420} castShadow={q === 'alta'} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={5} />
      <pointLight position={[-10, 4, -7]} color={t.a} intensity={62 * t.forza} distance={26} decay={1.7} />
      <pointLight position={[10, 4, -7]} color={t.b} intensity={62 * t.forza} distance={26} decay={1.7} />
      <Stanza t={t} q={q} />
      <Insegna t={t} />
      <Neon t={t} />
      <Bancone t={t} q={q} />
      <Banco t={t} />
      <Barista />
      <Lampadario t={t} />
      {isXmas() && <Lucine q={q} />}
    </>
  )
}

function Stanza({ t, q }: { t: Tinte; q: Qualita }) {
  const assi = usePittura(1024, 1024, (g) => {
    g.fillStyle = '#8a8a8a'
    g.fillRect(0, 0, 1024, 1024)
    for (let r = 0; r < 8; r++)
      for (let c = -1; c < 3; c++) {
        const l = 95 + ((r * 37 + c * 71) % 60)
        const x = c * 512 + (r % 2) * 210
        g.fillStyle = `rgb(${l},${l},${l})`
        g.fillRect(x + 2, r * 128 + 2, 508, 124)
        g.strokeStyle = 'rgba(0,0,0,.14)'
        for (let k = 0; k < 7; k++) {
          g.beginPath()
          const y = r * 128 + 12 + k * 17
          g.moveTo(x + 4, y)
          g.bezierCurveTo(x + 160, y + ((k * 13) % 15) - 7, x + 330, y - ((k * 7) % 13) + 6, x + 508, y)
          g.stroke()
        }
        g.fillStyle = 'rgba(0,0,0,.75)'
        g.fillRect(x, r * 128, 2, 128)
        g.fillRect(x, r * 128, 512, 2)
      }
  }, [])
  const mattoni = usePittura(1024, 512, (g) => {
    g.fillStyle = '#2a2a2a'
    g.fillRect(0, 0, 1024, 512)
    for (let r = 0; r < 16; r++)
      for (let c = -1; c < 13; c++) {
        const l = 120 + ((r * 53 + c * 97) % 70)
        g.fillStyle = `rgb(${l},${l},${l})`
        g.beginPath()
        g.roundRect(c * 85.3 + (r % 2) * 42 + 2, r * 32 + 2, 81, 28, 4)
        g.fill()
        g.fillStyle = 'rgba(255,255,255,.12)'
        g.fillRect(c * 85.3 + (r % 2) * 42 + 5, r * 32 + 4, 74, 3)
      }
  }, [])
  assi.wrapS = assi.wrapT = mattoni.wrapS = mattoni.wrapT = THREE.RepeatWrapping
  assi.repeat.set(7, 7)
  mattoni.repeat.set(4, 2)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, PAVIMENTO, 0]} receiveShadow={q === 'alta'}>
        <planeGeometry args={[80, 60]} />
        <meshStandardMaterial map={assi} color={t.legno} roughness={0.42} metalness={0.25} />
      </mesh>
      <mesh position={[0, 6, MURO_Z]}>
        <planeGeometry args={[64, 20]} />
        <meshStandardMaterial map={mattoni} bumpMap={mattoni} bumpScale={2} color={t.muro} roughness={0.85} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 24, 6, -2]} rotation-y={-s * Math.PI / 2}>
          <planeGeometry args={[40, 20]} />
          <meshStandardMaterial map={mattoni} color={t.muro} roughness={0.9} />
        </mesh>
      ))}
      {/* battiscopa di legno con filo al neon */}
      <mesh position={[0, -1.2, MURO_Z + 0.15]}>
        <boxGeometry args={[64, 4.4, 0.3]} />
        <meshStandardMaterial map={assi} color={t.legno} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.08, MURO_Z + 0.35]}>
        <boxGeometry args={[64, 0.09, 0.09]} />
        <meshBasicMaterial color={t.a} toneMapped={false} />
      </mesh>
      <Pozza x={0} z={MURO_Z + 3} c={t.a} s={26} o={0.35} />
      <Pozza x={-11} z={-6} c={t.a} s={13} o={0.35} />
      <Pozza x={11} z={-6} c={t.b} s={13} o={0.35} />
    </group>
  )
}
/** riflesso di un neon sul pavimento */
function Pozza({ x, z, c, s, o }: { x: number; z: number; c: string; s: number; o: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, PAVIMENTO + 0.02, z]}>
      <planeGeometry args={[s, s * 0.7]} />
      <meshBasicMaterial map={texAlone()} color={c} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  )
}

/** insegna: il nostro logo acceso sul muro, con lo sfarfallio dei neon veri */
function Insegna({ t }: { t: Tinte }) {
  const logo = useTex('v2/insegna.webp')
  const m = useRef<THREE.MeshBasicMaterial>(null)
  const al = useRef<THREE.MeshBasicMaterial>(null)
  const posto = useRef<THREE.Group>(null)
  useFrame(({ clock, size }, dt) => {
    // da PC, nel menu, si sposta un po' a sinistra: se no la fascia degli eventi la copre
    const x = useSala.getState().modo === 'menu' && size.width > size.height ? -2.2 : 0
    if (posto.current) posto.current.position.x += (x - posto.current.position.x) * (1 - Math.exp(-dt * 4))
    const s = clock.elapsedTime
    const buco = s % 11 < 0.09 || (s % 11 > 0.2 && s % 11 < 0.26)
    const v = buco ? 0.35 : 1 + Math.sin(s * 2.1) * 0.05
    m.current?.color.setScalar(v * 1.35)
    if (al.current) al.current.opacity = 0.42 * v
  })
  // tema bar: stesso disegno, ma tubi d'ottone acceso invece dei neon rosa e blu
  const ottone = t.ottone
  const tubi = useMemo(() => (sh: THREE.WebGLProgramParametersWithUniforms) => {
    if (!ottone) return
    sh.uniforms.ottone = { value: new THREE.Color(ottone) }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 ottone;')
      .replace('#include <map_fragment>', 'vec3 tinta = diffuseColor.rgb;\n#include <map_fragment>\nvec3 d = diffuseColor.rgb / max(tinta, vec3(0.001));\ndiffuseColor.rgb = tinta * max(d.r, max(d.g, d.b)) * ottone;')
  }, [ottone])
  return (
    <group ref={posto} position={[0, 7, MURO_Z + 0.5]}>
      <mesh position-z={-0.2}>
        <planeGeometry args={[22, 15]} />
        <meshBasicMaterial ref={al} map={texAlone()} color={t.c} transparent opacity={0.42} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
      {logo && (
        <mesh>
          <planeGeometry args={[8.6, 8.6]} />
          <meshBasicMaterial key={ottone ?? 'neon'} ref={m} map={logo} onBeforeCompile={tubi} customProgramCacheKey={() => `insegna-${ottone ?? ''}`} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
        </mesh>
      )}
    </group>
  )
}

/* ---- neon: semi delle carte fatti di tubi ---- */
const linea = (pts: [number, number][], chiuso = true) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), chiuso, 'catmullrom', 0.35)
const SEMI: { k: string; c: [number, number][][]; aperti?: boolean }[] = [
  { k: 'coppa', c: [[[-1, 1.2], [1, 1.2], [0.75, 0.1], [0.12, -0.35], [0.12, -0.95], [0.6, -1.2], [-0.6, -1.2], [-0.12, -0.95], [-0.12, -0.35], [-0.75, 0.1]]] },
  { k: 'denaro', c: [Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * 6.283) * 1.15, Math.sin((i / 16) * 6.283) * 1.15] as [number, number]), Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 6.283) * 0.55, Math.sin((i / 12) * 6.283) * 0.55] as [number, number])] },
  { k: 'spada', c: [[[0, 1.5], [0.2, 1.1], [0.2, -0.5], [0.75, -0.55], [0.75, -0.75], [0.14, -0.75], [0.14, -1.3], [-0.14, -1.3], [-0.14, -0.75], [-0.75, -0.75], [-0.75, -0.55], [-0.2, -0.5], [-0.2, 1.1]]] },
  { k: 'bastone', c: [[[-0.3, 1.35], [0.25, 1.4], [0.42, 0.9], [0.3, 0.2], [0.62, 0.35], [0.3, 0], [0.22, -1.3], [-0.22, -1.3], [-0.3, -0.2], [-0.6, -0.05], [-0.32, -0.45], [-0.4, 0.8]]] },
]
function Neon({ t }: { t: Tinte }) {
  const geo = useMemo(() => SEMI.map((s) => s.c.map((c) => new THREE.TubeGeometry(linea(c), 90, 0.075, 6, true))), [])
  const posti: [number, number, number, string][] = [[-13.6, 7.4, 0, t.a], [-8.6, 8.4, 0.12, t.c], [8.6, 8.4, -0.1, t.b], [13.6, 7.4, 0, t.a]]
  return (
    <>
      {posti.map(([x, y, r, c], i) => (
        <group key={i} position={[x, y, MURO_Z + 0.4]} rotation-z={r} scale={1.15}>
          {geo[i].map((g, k) => (
            <mesh key={k} geometry={g}>
              <meshBasicMaterial color={c} toneMapped={false} fog={false} />
            </mesh>
          ))}
          <mesh position-z={-0.25}>
            <planeGeometry args={[6.5, 6.5]} />
            <meshBasicMaterial map={texAlone()} color={c} transparent opacity={0.32} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/** bancone con le bottiglie, dietro a tutto */
function Bancone({ t, q }: { t: Tinte; q: Qualita }) {
  const corpo = useRef<THREE.InstancedMesh>(null)
  const collo = useRef<THREE.InstancedMesh>(null)
  const N = q === 'alta' ? 46 : 26
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const col = new THREE.Color()
    const C = [t.a, t.b, t.c, '#ffd166', '#4dff88', '#ff8a3d']
    for (let i = 0; i < N; i++) {
      const lato = i % 2 ? 1 : -1
      const k = i >> 1
      const h = 0.75 + ((i * 37) % 10) / 14
      const x = lato * (6.6 + (k % 12) * 0.85)
      const y = 1.9 + Math.floor(k / 12) * 1.75
      o.position.set(x, y + h / 2, MURO_Z + 0.9)
      o.scale.set(1, h, 1)
      o.updateMatrix()
      corpo.current?.setMatrixAt(i, o.matrix)
      o.position.y = y + h + 0.17
      o.scale.set(1, 1, 1)
      o.updateMatrix()
      collo.current?.setMatrixAt(i, o.matrix)
      col.set(C[(i * 5) % C.length]).multiplyScalar(0.8)
      corpo.current?.setColorAt(i, col)
      collo.current?.setColorAt(i, col)
    }
    for (const m of [corpo.current, collo.current]) if (m) ((m.instanceMatrix.needsUpdate = true), m.instanceColor && (m.instanceColor.needsUpdate = true))
  }, [N, t])
  return (
    <group>
      {[-1, 1].flatMap((s) =>
        [1.8, 3.55].map((y) => (
          <group key={s + y} position={[s * 11.3, y, MURO_Z + 0.8]}>
            <mesh>
              <boxGeometry args={[10.6, 0.14, 1]} />
              <meshStandardMaterial color={t.legno} roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.1, 0.45]}>
              <boxGeometry args={[10.6, 0.05, 0.05]} />
              <meshBasicMaterial color={s < 0 ? t.a : t.b} toneMapped={false} />
            </mesh>
          </group>
        )),
      )}
      <instancedMesh ref={corpo} args={[undefined, undefined, N]} frustumCulled={false}>
        <cylinderGeometry args={[0.22, 0.24, 1, 10]} />
        <meshStandardMaterial roughness={0.2} metalness={0.1} emissive="#ffffff" emissiveIntensity={0.12} />
      </instancedMesh>
      <instancedMesh ref={collo} args={[undefined, undefined, N]} frustumCulled={false}>
        <cylinderGeometry args={[0.08, 0.1, 0.36, 8]} />
        <meshStandardMaterial roughness={0.2} metalness={0.1} />
      </instancedMesh>
      {/* sgabelli e tavolini in penombra: danno profondità ai lati */}
      {[[-15, -9], [15, -9], [-18, -1], [18, -1]].map(([x, z], i) => (
        <group key={i} position={[x, PAVIMENTO, z]}>
          <mesh position-y={2.4}>
            <cylinderGeometry args={[1.9, 1.9, 0.18, 24]} />
            <meshStandardMaterial color={t.legno} roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position-y={2.28}>
            <torusGeometry args={[1.9, 0.05, 6, 32]} />
            <meshBasicMaterial color={i % 2 ? t.b : t.a} toneMapped={false} />
          </mesh>
          <mesh position-y={1.2}>
            <cylinderGeometry args={[0.16, 0.5, 2.4, 10]} />
            <meshStandardMaterial color="#26243c" metalness={0.7} roughness={0.35} />
          </mesh>
          {[-1, 1].map((s) => (
            <Sgabello key={s} p={[s * 2.7, 0, 0.6]} colore={t.cuscini[i % 2]} filo={i % 2 ? t.b : t.a} />
          ))}
        </group>
      ))}
    </group>
  )
}

/** sgabello da bar: cuscino bombato, filo acceso, gamba e base di metallo */
const CUSCINO = new THREE.LatheGeometry([[0, 0.42], [0.45, 0.4], [0.72, 0.3], [0.8, 0.14], [0.76, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 24)
const GAMBA = new THREE.LatheGeometry([[0.62, 0], [0.6, 0.08], [0.14, 0.2], [0.09, 0.5], [0.09, 1.7], [0.3, 1.78]].map(([x, y]) => new THREE.Vector2(x, y)), 18)
function Sgabello({ p, colore, filo }: { p: [number, number, number]; colore: string; filo: string }) {
  return (
    <group position={p}>
      <mesh geometry={GAMBA}>
        <meshStandardMaterial color="#8d8aa8" metalness={0.75} roughness={0.32} />
      </mesh>
      <mesh geometry={CUSCINO} position-y={1.78}>
        <meshStandardMaterial color={colore} roughness={0.5} />
      </mesh>
      <mesh position-y={1.84} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.8, 0.028, 6, 30]} />
        <meshBasicMaterial color={new THREE.Color(filo).multiplyScalar(0.5)} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** banco del bar davanti al muro: in partita è lo sfondo dietro agli avversari */
function Banco({ t }: { t: Tinte }) {
  const luci = useRef<THREE.InstancedMesh>(null)
  const N = 27
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const a = new THREE.Color(t.a), b = new THREE.Color(t.b), c = new THREE.Color()
    for (let i = 0; i < N; i++) {
      o.position.set(-19.5 + i * 1.5, 0, 0)
      o.updateMatrix()
      luci.current!.setMatrixAt(i, o.matrix)
      luci.current!.setColorAt(i, c.copy(a).lerp(b, i / (N - 1)).multiplyScalar(i % 3 ? 0.14 : 0.5))
    }
    luci.current!.instanceMatrix.needsUpdate = true
    luci.current!.instanceColor!.needsUpdate = true
  }, [t])
  return (
    <group position={[0, PAVIMENTO, MURO_Z + 4]}>
      <mesh position-y={1.35}>
        <boxGeometry args={[41, 2.7, 1.5]} />
        <meshStandardMaterial color={t.muro} roughness={0.6} />
      </mesh>
      <mesh position-y={2.8}>
        <boxGeometry args={[42, 0.2, 2.1]} />
        <meshStandardMaterial color={t.legno} roughness={0.3} metalness={0.2} />
      </mesh>
      <mesh position={[0, 2.62, 1.02]}>
        <boxGeometry args={[42, 0.07, 0.07]} />
        <meshBasicMaterial color={t.caldo} toneMapped={false} />
      </mesh>
      <instancedMesh ref={luci} args={[undefined, undefined, N]} position={[0, 1.35, 0.78]} frustumCulled={false}>
        <boxGeometry args={[0.07, 2, 0.05]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {[-10.5, -7.2, -3.9, 3.9, 7.2, 10.5].map((x, i) => (
        <Sgabello key={x} p={[x, 0, 2.2]} colore={t.cuscini[i % 2]} filo={x < 0 ? t.a : t.b} />
      ))}
    </group>
  )
}

/** paralume sopra il tavolo: si vede dal menu, in partita sta sopra l'inquadratura */
function Lampadario({ t }: { t: Tinte }) {
  const g = useRef<THREE.Group>(null)
  const modo = useSala((s) => s.modo)
  useFrame(({ clock }, dt) => {
    const o = g.current
    if (!o) return
    o.rotation.z = Math.sin(clock.elapsedTime * 0.7) * 0.025
    // dietro alle pagine e alla giostra si tira su: se no la lampadina finisce sotto ai titoli
    o.position.y += ((modo === 'menu' ? 16 : 30) - o.position.y) * (1 - Math.exp(-dt * 4))
    o.visible = modo !== 'tavolo' && o.position.y < 28
  })
  return (
    <group ref={g} position={[0, 16, -2]}>
      <mesh position-y={-3.6}>
        <cylinderGeometry args={[0.03, 0.03, 7, 5]} />
        <meshBasicMaterial color="#15131f" />
      </mesh>
      <mesh position-y={-7.5}>
        <cylinderGeometry args={[0.45, 2.3, 1.25, 36, 1, true]} />
        <meshStandardMaterial color="#8f1f3c" side={THREE.DoubleSide} roughness={0.4} emissive={t.lampada} emissiveIntensity={0.12} />
      </mesh>
      <mesh position-y={-8.1} rotation-x={Math.PI / 2}>
        <torusGeometry args={[2.3, 0.05, 6, 48]} />
        <meshBasicMaterial color="#ffd166" toneMapped={false} />
      </mesh>
      <mesh position-y={-7.75}>
        <sphereGeometry args={[0.5, 16, 12]} />
        <meshBasicMaterial color="#fff2d8" toneMapped={false} />
      </mesh>
      <mesh position-y={-11}>
        <coneGeometry args={[5.4, 6.4, 40, 1, true]} />
        <meshBasicMaterial color={t.lampada} transparent opacity={0.035} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** a Natale: file di lucine appese al muro */
function Lucine({ q }: { q: Qualita }) {
  const N = q === 'alta' ? 90 : 48
  const m = useRef<THREE.InstancedMesh>(null)
  const C = useMemo(() => ['#ff3b5c', '#ffd166', '#4dff88', '#3fb8ff', '#ff7ae0'].map((c) => new THREE.Color(c)), [])
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * 6
      o.position.set(-22 + (i / (N - 1)) * 44, 12.6 - Math.sin((u % 1) * Math.PI) * 1.4, MURO_Z + 0.7)
      o.updateMatrix()
      m.current!.setMatrixAt(i, o.matrix)
      m.current!.setColorAt(i, C[i % 5])
    }
    m.current!.instanceMatrix.needsUpdate = true
  }, [N, C])
  const c = useMemo(() => new THREE.Color(), [])
  const ult = useRef(-1)
  useFrame(({ clock }) => {
    const p = Math.floor(clock.elapsedTime * 1.6)
    if (p === ult.current || !m.current) return
    ult.current = p
    for (let i = 0; i < N; i++) m.current.setColorAt(i, c.copy(C[i % 5]).multiplyScalar((i + p) % 3 ? 1.3 : 0.25))
    m.current.instanceColor!.needsUpdate = true
  })
  return (
    <instancedMesh ref={m} args={[undefined, undefined, N]} frustumCulled={false}>
      <sphereGeometry args={[0.13, 8, 6]} />
      <meshBasicMaterial toneMapped={false} fog={false} />
    </instancedMesh>
  )
}

/* ---------------- Il tavolo ---------------- */
const TAPPETI: Record<string, { largo: string; alto?: string; bordo: string; filo: string; /** abbassa i tappeti troppo chiari sotto la lampada */ tinta?: string }> = {
  soft: { largo: 'neon-wide', alto: 'neon', bordo: '#2a1a44', filo: '#8f5bff' },
  neon: { largo: 'neon-wide', alto: 'neon', bordo: '#24104a', filo: '#ff2bd6' },
  bar: { largo: 'bar-wide', alto: 'bar', bordo: '#5a3018', filo: '#ffb347' },
  light: { largo: 'light-wide', alto: 'light', bordo: '#a5764e', filo: '#7b9bff', tinta: '#a9a3b8' },
  velluto: { largo: 'velluto', bordo: '#4a1420', filo: '#e0b03c' },
  pixel: { largo: 'pixel', bordo: '#101c30', filo: '#4dff88' },
  spazio: { largo: 'spazio', bordo: '#23273a', filo: '#7ff0ff' },
  salaoro: { largo: 'salaoro', bordo: '#3a2810', filo: '#ffd166' },
  baita: { largo: 'baita-wide', alto: 'baita', bordo: '#5c2c18', filo: '#ff5a4d' },
}
/** tavolo in uso: quello sbloccato e scelto, se no quello del tema */
export function useTappeto() {
  const theme = useSettings((s) => s.theme)
  const table = useSettings((s) => s.table)
  return TAPPETI[table ?? ''] ?? TAPPETI[theme] ?? TAPPETI.soft
}

export function Tavolo({ w, d, liscio }: { w: number; d: number; /** senza tappeto illustrato (giochi col loro piano) */ liscio?: string }) {
  const tp = useTappeto()
  const { caldo } = useTinte()
  const alto = d > w
  const img = alto && tp.alto ? tp.alto : tp.largo
  const tex = useTex(`art/tables/${img}.webp`)
  const gira = alto && !tp.alto
  const panno = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ map: tex, toneMapped: false })
    const f: Fedele = { ombra: { value: 0.3 }, forza: { value: tp.tinta ? 0.7 : 1.08 }, tinta: { value: 0.25 } }
    m.onBeforeCompile = (sh) => fedele(sh, f)
    m.customProgramCacheKey = () => 'panno-v3'
    return m
  }, [tex, tp.tinta])
  useLayoutEffect(() => () => panno.dispose(), [panno])
  const moquette = usePittura(w > d ? 1024 : 704, w > d ? 704 : 1024, (g, W, H) => {
    // riquadri e rombi, come le moquette dei casinò: resta in ombra, dà un pavimento alla scena
    g.clearRect(0, 0, W, H)
    g.fillStyle = '#6a6a6a'
    g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 90); g.fill()
    g.save(); g.clip()
    g.strokeStyle = 'rgba(255,255,255,.30)'; g.lineWidth = 3
    for (let i = -H; i < W + H; i += 74) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.moveTo(i, 0); g.lineTo(i - H, H); g.stroke() }
    g.fillStyle = 'rgba(255,255,255,.55)'
    for (let y = 37; y < H; y += 74) for (let x = 37; x < W; x += 74) { g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 9, y); g.lineTo(x, y + 9); g.lineTo(x - 9, y); g.fill() }
    g.restore()
    for (const [m, l, c] of [[20, 14, '#fff'], [48, 4, '#cfcfcf']] as const) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.roundRect(m, m, W - 2 * m, H - 2 * m, 90 - m / 2); g.stroke() }
  }, [w > d])
  const piano = useMemo(() => {
    const [a, b] = gira ? [d, w] : [w, d]
    const g = new THREE.ShapeGeometry(formaTonda(a, b, 0.7), 12)
    const p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.012 + (p.getX(i) / a + 0.5) * 0.976, 0.016 + (p.getY(i) / b + 0.5) * 0.968)
    return g
  }, [w, d, gira])
  const bordo = useMemo(() => {
    const s = formaTonda(w + 1, d + 1, 1.15)
    s.holes.push(formaTonda(w - 0.06, d - 0.06, 0.68) as unknown as THREE.Path)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 3, curveSegments: 14 })
    return g
  }, [w, d])
  const sotto = useMemo(() => new THREE.ExtrudeGeometry(formaTonda(w + 0.7, d + 0.7, 1), { depth: 0.7, bevelEnabled: false, curveSegments: 10 }), [w, d])
  const filo = useMemo(() => {
    const pts = formaTonda(w + 1.16, d + 1.16, 1.2).getSpacedPoints(90).map((p) => new THREE.Vector3(p.x, p.y, 0))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(0, -1), true), 180, 0.055, 6, true)
  }, [w, d])
  useLayoutEffect(() => () => [piano, bordo, sotto, filo].forEach((g) => g.dispose()), [piano, bordo, sotto, filo])
  return (
    <group rotation-x={-Math.PI / 2}>
      <mesh geometry={piano} rotation-z={gira ? Math.PI / 2 : 0} receiveShadow>
        {liscio || !tex ? <meshStandardMaterial color={liscio ?? '#141a3c'} roughness={0.95} /> : <primitive object={panno} attach="material" />}
      </mesh>
      {/* cerchio di luce calda della lampada: le carte si staccano dal panno */}
      {!liscio && !tp.tinta && (
        <mesh position-z={0.004}>
          <planeGeometry args={[w * 0.98, d * 0.98]} />
          <meshBasicMaterial map={texAlone()} color={caldo} transparent opacity={0.27} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      <mesh geometry={bordo} position-z={-0.38} castShadow receiveShadow>
        <meshStandardMaterial color={tp.bordo} roughness={0.38} metalness={0.18} />
      </mesh>
      <mesh geometry={sotto} position-z={-1.1}>
        <meshStandardMaterial color={tp.bordo} roughness={0.7} />
      </mesh>
      <mesh geometry={filo} position-z={-0.45}>
        <meshBasicMaterial color={tp.filo} toneMapped={false} />
      </mesh>
      <mesh position-z={-2.4} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[Math.min(w, d) * 0.16, Math.min(w, d) * 0.24, 2.6, 20]} />
        <meshStandardMaterial color={tp.bordo} roughness={0.6} />
      </mesh>
      {/* tappeto rotondeggiante sotto al tavolo */}
      <mesh position-z={PAVIMENTO + 0.03}>
        <planeGeometry args={[w * 1.75, d * 1.75]} />
        <meshStandardMaterial map={moquette} color={tp.bordo} emissiveMap={moquette} emissive={tp.filo} emissiveIntensity={0.07} transparent roughness={1} />
      </mesh>
      {/* bagliore del filo sul pavimento */}
      <mesh position-z={PAVIMENTO + 0.04}>
        <planeGeometry args={[w * 1.9, d * 1.9]} />
        <meshBasicMaterial map={texAlone()} color={tp.filo} transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  )
}

import { ORO } from '../core/tinta'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { create } from 'zustand'
import { useSettings } from '../core/settings'
import { SALA, TAVOLI, TAVOLO, type Sala } from '../tema'
import { isXmas } from '../core/natale'
import { Barista } from './bancone'
import { PAVIMENTO, fedele, formaTonda, texAlone, usePittura, useTex, type Fedele } from './risorse'
import type { Qualita } from './scena'

/** quanto è accesa la sala: in partita la luce si stringe sul tavolo */
export const useSala = create<{ modo: 'menu' | 'giochi' | 'tavolo' | 'pagina'; mare: boolean; /** si lancia la moneta: il tavolo c'è già, la partita no */ moneta?: boolean }>(() => ({ modo: 'menu', mare: false }))

export { PAVIMENTO }
const MURO_Z = -17

export function Bisca({ q }: { q: Qualita }) {
  const t = SALA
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
      <hemisphereLight args={['#ffe9cf', t.legno, 0.7]} />
      <spotLight ref={lampada} position={[0, 11.5, 1.5]} angle={0.85} penumbra={0.75} decay={1.6} color={t.lampada} intensity={420} castShadow={q === 'alta'} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={5} />
      <pointLight position={[-10, 4, -7]} color={t.a} intensity={62 * t.forza} distance={26} decay={1.7} />
      <pointLight position={[10, 4, -7]} color={t.b} intensity={62 * t.forza} distance={26} decay={1.7} />
      <Stanza t={t} q={q} />
      <Insegna t={t} />
      <Targhe t={t} />
      <Bancone t={t} q={q} />
      <Banco t={t} />
      <Barista />
      <Lampadario t={t} />
      {isXmas() && <Lucine q={q} />}
    </>
  )
}

function Stanza({ t, q }: { t: Sala; q: Qualita }) {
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
      {/* battiscopa di legno con la sua bacchetta d'ottone */}
      <mesh position={[0, -1.2, MURO_Z + 0.15]}>
        <boxGeometry args={[64, 4.4, 0.3]} />
        <meshStandardMaterial map={assi} color={t.legno} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.08, MURO_Z + 0.35]}>
        <boxGeometry args={[64, 0.12, 0.09]} />
        <Ottone t={t} scuro />
      </mesh>
      <Pozza x={0} z={MURO_Z + 3} c={t.a} s={26} o={0.35} />
      <Pozza x={-11} z={-6} c={t.a} s={13} o={0.35} />
      <Pozza x={11} z={-6} c={t.b} s={13} o={0.35} />
    </group>
  )
}
/** riflesso di una luce sul pavimento */
function Pozza({ x, z, c, s, o }: { x: number; z: number; c: string; s: number; o: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, PAVIMENTO + 0.02, z]}>
      <planeGeometry args={[s, s * 0.7]} />
      <meshBasicMaterial map={texAlone()} color={c} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  )
}

/** ottone del locale: metallo vero, che prende la luce delle lampade e non ne fa di sua */
const Ottone = ({ t, scuro }: { t: Sala; scuro?: boolean }) => <meshStandardMaterial color={t.ottone} roughness={0.36} metalness={0.42} emissive={t.ottone} emissiveIntensity={scuro ? 0.03 : 0.1} />

/** insegna: la tavola di legno col nostro logo in ottone, sotto la sua lampada */
function Insegna({ t }: { t: Sala }) {
  const logo = useTex('v2/insegna.webp')
  const m = useRef<THREE.MeshBasicMaterial>(null)
  const al = useRef<THREE.MeshBasicMaterial>(null)
  const posto = useRef<THREE.Group>(null)
  useFrame(({ clock, size }, dt) => {
    // da PC, nel menu, si sposta un po' a sinistra: se no la fascia degli eventi la copre
    // e si fa più piccola e più bassa: deve starci tutta
    // davanti alle copertine se ne va: spunterebbe a pezzi dietro. Lo stesso col telefono dritto, dietro ai tasti in alto
    const menu = useSala.getState().modo === 'menu', largo = menu && size.width > size.height
    const via = useSala.getState().modo === 'giochi' || (menu && size.width < size.height * 0.86)
    const g = posto.current, k = 1 - Math.exp(-dt * 4)
    if (g) {
      g.position.x += ((largo ? -2.2 : 0) - g.position.x) * k
      g.position.y += ((largo ? 5.75 : 6.6) - g.position.y) * k
      g.scale.setScalar(Math.max(0.001, g.scale.x + ((via ? 0 : largo ? 0.62 : 0.86) - g.scale.x) * k))
      g.visible = g.scale.x > 0.02
    }
    const v = 1 + Math.sin(clock.elapsedTime * 1.3) * 0.03
    m.current?.color.setScalar(v * 0.92)
    if (al.current) al.current.opacity = 0.3 * v
  })
  return (
    <group ref={posto} position={[0, 7, MURO_Z + 0.5]}>
      <mesh position={[0, 1.4, -0.3]}>
        <planeGeometry args={[19, 14]} />
        <meshBasicMaterial ref={al} map={texAlone()} color={t.lampada} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
      {/* l'ombra della tavola sui mattoni */}
      <mesh position={[0.35, -0.5, -0.2]}>
        <planeGeometry args={[11.4, 11.4]} />
        <meshBasicMaterial map={texAlone()} color="#000" transparent opacity={0.75} depthWrite={false} fog={false} />
      </mesh>
      {logo && (
        <mesh>
          <planeGeometry args={[7.8, 7.8]} />
          <meshBasicMaterial ref={m} map={logo} transparent toneMapped={false} fog={false} />
        </mesh>
      )}
      {/* la lampada da quadro: asta d'ottone e luce che scende sulla tavola */}
      <mesh position={[0, 4.35, 0.75]} rotation-z={Math.PI / 2}>
        <capsuleGeometry args={[0.17, 3.4, 6, 14]} />
        <Ottone t={t} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.1, 4.25, 0.35]} rotation-x={1.25}>
          <cylinderGeometry args={[0.05, 0.05, 0.9, 8]} />
          <Ottone t={t} scuro />
        </mesh>
      ))}
      <mesh position={[0, 4.2, 0.8]} rotation-z={Math.PI / 2}>
        <capsuleGeometry args={[0.07, 3.1, 4, 8]} />
        <meshBasicMaterial color="#fff0d0" toneMapped={false} fog={false} />
      </mesh>
      <mesh position={[0, 2.1, 0.1]}>
        <planeGeometry args={[7.6, 5]} />
        <meshBasicMaterial map={texAlone()} color={t.lampada} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
      </mesh>
    </group>
  )
}

/* ---- i quattro semi, targhe tonde di noce con il rilievo d'ottone ---- */
type P2 = [number, number]
const giro = (n: number, r: number): P2[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r])
const sagoma = (pts: P2[], dolce = 0.35) =>
  new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', dolce).getPoints(72).map((v) => new THREE.Vector2(v.x, v.y))
const SEMI: { sbalzo: P2[][]; foro?: P2[] }[] = [
  { sbalzo: [[[-0.95, 1.15], [0.95, 1.15], [0.72, 0.1], [0.14, -0.35], [0.12, -0.9], [0.62, -1.15], [-0.62, -1.15], [-0.12, -0.9], [-0.14, -0.35], [-0.72, 0.1]]] },
  { sbalzo: [giro(28, 1.12), giro(16, 0.5)], foro: giro(24, 0.78) },
  { sbalzo: [[[0, 1.3], [0.2, 0.95], [0.18, -0.5], [0.74, -0.52], [0.74, -0.74], [0.15, -0.76], [0.15, -1.22], [-0.15, -1.22], [-0.15, -0.76], [-0.74, -0.74], [-0.74, -0.52], [-0.18, -0.5], [-0.2, 0.95]]] },
  { sbalzo: [[[-0.3, 1.18], [0.25, 1.22], [0.42, 0.8], [0.3, 0.2], [0.64, 0.35], [0.32, -0.02], [0.24, -1.18], [-0.24, -1.18], [-0.3, -0.2], [-0.62, -0.05], [-0.34, -0.45], [-0.4, 0.7]]] },
]
function Targhe({ t }: { t: Sala }) {
  const geo = useMemo(
    () =>
      SEMI.map((s) => {
        const forme = s.sbalzo.map((c, k) => {
          const f = new THREE.Shape(sagoma(c))
          if (!k && s.foro) f.holes.push(new THREE.Path(sagoma(s.foro)))
          return f
        })
        return new THREE.ExtrudeGeometry(forme, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.06, bevelSegments: 3, curveSegments: 4 })
      }),
    [],
  )
  const venatura = usePittura(256, 256, (g) => {
    g.fillStyle = '#b08a68'
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = `rgba(60,28,10,${0.1 + ((i * 37) % 10) / 45})`
      g.lineWidth = 1 + ((i * 13) % 3)
      g.beginPath()
      g.moveTo(0, i * 5.6)
      g.bezierCurveTo(80, i * 5.6 + ((i * 29) % 14) - 7, 170, i * 5.6 - ((i * 17) % 12) + 6, 256, i * 5.6)
      g.stroke()
    }
  }, [])
  const posti: [number, number][] = [[-13.4, 7.2], [-8.4, 8.5], [8.4, 8.5], [13.4, 7.2]]
  return (
    <>
      {posti.map(([x, y], i) => (
        <group key={i} position={[x, y, MURO_Z + 0.35]}>
          <mesh position={[0.2, -0.3, -0.12]}>
            <planeGeometry args={[5.4, 5.4]} />
            <meshBasicMaterial map={texAlone()} color="#000" transparent opacity={0.6} depthWrite={false} />
          </mesh>
          <mesh rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[1.72, 1.78, 0.22, 44]} />
            <meshStandardMaterial map={venatura} color={t.cornice} roughness={0.55} />
          </mesh>
          <mesh position-z={0.12}>
            <circleGeometry args={[1.7, 44]} />
            <meshStandardMaterial map={venatura} color={t.legno} roughness={0.6} />
          </mesh>
          <mesh position-z={0.12}>
            <torusGeometry args={[1.72, 0.1, 10, 48]} />
            <Ottone t={t} />
          </mesh>
          <mesh geometry={geo[i]} position-z={0.16} scale={0.92}>
            <Ottone t={t} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/** tre forme di bottiglia, alte 1: vino, whisky, amaro */
const FORME = [
  [[0, 0], [0.2, 0], [0.215, 0.03], [0.215, 0.58], [0.19, 0.67], [0.085, 0.78], [0.07, 0.84], [0.07, 0.97], [0.085, 0.975], [0.085, 1]],
  [[0, 0], [0.25, 0], [0.265, 0.03], [0.265, 0.6], [0.24, 0.68], [0.1, 0.74], [0.085, 0.8], [0.085, 0.92], [0.1, 0.93], [0.1, 1]],
  [[0, 0], [0.18, 0], [0.24, 0.1], [0.25, 0.3], [0.2, 0.48], [0.1, 0.64], [0.075, 0.74], [0.075, 0.94], [0.1, 0.95], [0.1, 1]],
].map((f) => new THREE.LatheGeometry(f.map(([x, y]) => new THREE.Vector2(x, y)), 16))
const ETICHETTA = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true)
const TAPPO = new THREE.CylinderGeometry(1, 0.92, 1, 10)
/** vetro dipinto: scuro ai lati, un riflesso lungo a sinistra e la luce che passa in mezzo */
let vetro: THREE.Texture | null = null
const texVetro = () => {
  if (vetro) return vetro
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 4
  const g = c.getContext('2d')!
  // u = 0 e u = 1 guardano la stanza, u = 0.5 il muro
  const l = g.createLinearGradient(0, 0, 128, 0)
  for (const [u, v] of [[0, 0.82], [0.06, 0.7], [0.16, 0.42], [0.3, 0.3], [0.7, 0.3], [0.82, 0.46], [0.87, 0.6], [0.885, 1.5], [0.915, 1.5], [0.93, 0.85], [1, 0.82]]) l.addColorStop(u, `rgb(${[v, v, v].map((x) => Math.min(255, Math.round(x * 190))).join(' ')})`)
  g.fillStyle = l
  g.fillRect(0, 0, 128, 4)
  vetro = new THREE.CanvasTexture(c)
  vetro.colorSpace = THREE.SRGBColorSpace
  return vetro
}
const VETRI = ['#4f9a55', '#e2932f', '#a5382a', '#4c7a5c', '#f0bd5a', '#7d5a2c', '#d8cda6']
const CARTE_BOTTIGLIA = ['#efe1bf', '#d9b36a', '#f3ead2', '#b8452f']

/** bancone con le bottiglie, dietro a tutto */
function Bancone({ t, q }: { t: Sala; q: Qualita }) {
  const vetri = useRef<(THREE.InstancedMesh | null)[]>([])
  const carta = useRef<THREE.InstancedMesh>(null)
  const tappo = useRef<THREE.InstancedMesh>(null)
  const N = q === 'alta' ? 60 : 36
  const alto = q === 'alta' ? 14 : 9
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const col = new THREE.Color()
    const metti = (m: THREE.InstancedMesh | null, i: number, x: number, y: number, largo: number, h: number, c: string, forza = 1) => {
      if (!m) return
      o.position.set(x, y, MURO_Z + 0.9)
      o.scale.set(largo, h, largo)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, col.set(c).multiplyScalar(forza))
    }
    const quante = [0, 0, 0]
    for (let i = 0; i < N; i++) {
      const lato = i % 2 ? 1 : -1
      const k = i >> 1
      const caso = (i * 7919) % 97
      const f = caso % 3
      const h = [1.35, 1.12, 1.2][f] + (caso % 7) * 0.035
      const x = lato * (6.5 + (k % alto) * (10 / alto) + ((caso % 5) - 2) * 0.03)
      const y = 1.87 + Math.floor(k / alto) * 1.75
      // qualche posto vuoto: sono mensole vere, non un catalogo
      const vuoto = caso % 11 === 0 ? 0 : 1
      metti(vetri.current[f], quante[f]++, x, y, vuoto, h * vuoto, VETRI[caso % VETRI.length])
      const r = [0.219, 0.269, 0.252][f] * vuoto
      metti(carta.current, i, x, y + h * [0.32, 0.33, 0.22][f], r, h * [0.26, 0.24, 0.16][f] * vuoto, CARTE_BOTTIGLIA[(caso >> 2) % 4], 0.85)
      metti(tappo.current, i, x, y + h * 1.0, 0.095 * vuoto, 0.13 * vuoto, caso % 2 ? '#8a6334' : '#4a1d14')
    }
    vetri.current.forEach((m, f) => { if (m) m.count = quante[f] })
    for (const m of [...vetri.current, carta.current, tappo.current]) if (m) ((m.instanceMatrix.needsUpdate = true), m.instanceColor && (m.instanceColor.needsUpdate = true))
  }, [N, alto])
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
              <boxGeometry args={[10.6, 0.07, 0.07]} />
              <Ottone t={t} />
            </mesh>
            {/* la luce dietro alle bottiglie */}
            <mesh position={[0, 0.75, -0.55]}>
              <planeGeometry args={[13, 3]} />
              <meshBasicMaterial map={texAlone()} color={t.lampada} transparent opacity={0.34} blending={THREE.AdditiveBlending} depthWrite={false} />
            </mesh>
          </group>
        )),
      )}
      {FORME.map((g, f) => (
        <instancedMesh key={f} ref={(m) => void (vetri.current[f] = m)} args={[g, undefined, N]} frustumCulled={false}>
          <meshBasicMaterial map={texVetro()} />
        </instancedMesh>
      ))}
      <instancedMesh ref={carta} args={[ETICHETTA, undefined, N]} frustumCulled={false}>
        <meshBasicMaterial map={texVetro()} />
      </instancedMesh>
      <instancedMesh ref={tappo} args={[TAPPO, undefined, N]} frustumCulled={false}>
        <meshStandardMaterial roughness={0.8} />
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
            <Ottone t={t} scuro />
          </mesh>
          <mesh position-y={1.2}>
            <cylinderGeometry args={[0.16, 0.5, 2.4, 10]} />
            <meshStandardMaterial color="#2a211c" metalness={0.7} roughness={0.35} />
          </mesh>
          {[-1, 1].map((s) => (
            <Sgabello key={s} p={[s * 2.7, 0, 0.6]} colore={t.cuscini[i % 2]} t={t} />
          ))}
        </group>
      ))}
    </group>
  )
}

/** sgabello da bar: cuscino bombato, giro d'ottone, gamba e base di metallo */
const CUSCINO = new THREE.LatheGeometry([[0, 0.42], [0.45, 0.4], [0.72, 0.3], [0.8, 0.14], [0.76, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 24)
const GAMBA = new THREE.LatheGeometry([[0.62, 0], [0.6, 0.08], [0.14, 0.2], [0.09, 0.5], [0.09, 1.7], [0.3, 1.78]].map(([x, y]) => new THREE.Vector2(x, y)), 18)
function Sgabello({ p, colore, t }: { p: [number, number, number]; colore: string; t: Sala }) {
  return (
    <group position={p}>
      <mesh geometry={GAMBA}>
        <meshStandardMaterial color="#9c9186" metalness={0.75} roughness={0.32} />
      </mesh>
      <mesh geometry={CUSCINO} position-y={1.78}>
        <meshStandardMaterial color={colore} roughness={0.5} />
      </mesh>
      <mesh position-y={1.84} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.8, 0.04, 6, 30]} />
        <Ottone t={t} scuro />
      </mesh>
    </group>
  )
}

/** banco del bar davanti al muro: in partita è lo sfondo dietro agli avversari */
function Banco({ t }: { t: Sala }) {
  const specchi = useRef<THREE.InstancedMesh>(null)
  const N = 14
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    for (let i = 0; i < N; i++) {
      o.position.set(-19 + i * 2.92, 0, 0)
      o.updateMatrix()
      specchi.current!.setMatrixAt(i, o.matrix)
    }
    specchi.current!.instanceMatrix.needsUpdate = true
  }, [])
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
        <boxGeometry args={[42, 0.09, 0.07]} />
        <Ottone t={t} />
      </mesh>
      {/* gli specchi di legno del bancone e il poggiapiedi */}
      <instancedMesh ref={specchi} args={[undefined, undefined, N]} position={[0, 1.42, 0.78]} frustumCulled={false}>
        <boxGeometry args={[2.3, 1.7, 0.12]} />
        <meshStandardMaterial color={t.legno} roughness={0.5} />
      </instancedMesh>
      <mesh position={[0, 0.5, 1.25]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.09, 0.09, 41, 10]} />
        <Ottone t={t} />
      </mesh>
      {[-10.5, -7.2, -3.9, 3.9, 7.2, 10.5].map((x, i) => (
        <Sgabello key={x} p={[x, 0, 2.2]} colore={t.cuscini[i % 2]} t={t} />
      ))}
    </group>
  )
}

/** paralume sopra il tavolo: si vede dal menu, in partita sta sopra l'inquadratura */
function Lampadario({ t }: { t: Sala }) {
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
        <meshBasicMaterial color="#17110d" />
      </mesh>
      <mesh position-y={-7.5}>
        <cylinderGeometry args={[0.45, 2.3, 1.25, 36, 1, true]} />
        <meshStandardMaterial color="#1f5a41" side={THREE.DoubleSide} roughness={0.4} emissive={t.lampada} emissiveIntensity={0.12} />
      </mesh>
      <mesh position-y={-8.1} rotation-x={Math.PI / 2}>
        <torusGeometry args={[2.3, 0.05, 6, 48]} />
        <meshBasicMaterial color={ORO} toneMapped={false} />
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
  const C = useMemo(() => ['#e8452f', ORO, '#6fb35a', '#ffe6b0', '#e8853a'].map((c) => new THREE.Color(c)), [])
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
/** tavolo in uso: quello sbloccato e scelto, se no quello di tutti i giorni */
export function useTappeto() {
  const table = useSettings((s) => s.table)
  return TAVOLI[table ?? ''] ?? TAVOLO
}

export function Tavolo({ w, d, liscio }: { w: number; d: number; /** senza tappeto illustrato (giochi col loro piano) */ liscio?: string }) {
  const tp = useTappeto()
  const { caldo } = SALA
  const alto = d > w
  const img = alto && tp.alto ? tp.alto : tp.largo
  const tex = useTex(`art/tables/${img}.webp`)
  const gira = alto && !tp.alto
  const panno = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ map: tex, toneMapped: false })
    const f: Fedele = { ombra: { value: 0.3 }, forza: { value: 1.08 }, tinta: { value: 0.25 } }
    m.onBeforeCompile = (sh) => fedele(sh, f)
    m.customProgramCacheKey = () => 'panno-v3'
    return m
  }, [tex])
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
        {liscio || !tex ? <meshStandardMaterial color={liscio ?? '#17402f'} roughness={0.95} /> : <primitive object={panno} attach="material" />}
      </mesh>
      {/* cerchio di luce calda della lampada: le carte si staccano dal panno */}
      {!liscio && (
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
        <meshStandardMaterial color={tp.filo} roughness={0.32} metalness={0.35} emissive={tp.filo} emissiveIntensity={0.16} />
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

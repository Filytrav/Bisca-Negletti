import { SALA } from '../../tema'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Suit } from '../../core/cards'
import { sfx, thump } from '../../core/fx'
import { DUELLO_MS } from '../../play/pausa'
import { shake } from '../../play/shake'
import type { Seat } from '../../play/useMatch'
import { onda, scintille } from '../effetti'
import { Personaggio } from '../giocatori'
import { usePittura } from '../risorse'
import type { V3, Vista } from '../scena'
import { Boccale, Corda, Pioggia, Ramazza, SalaBassa } from './oggetti'
import { Bande, Camera, liscia, momento, Scritta, tra, useAlto, usePassi, useTempo } from './regia'
import { suono } from './suoni'

/* ================= Scopa: la scopa vera ================= */
/** quando le carte cominciano a muoversi e quanto dura la passata (ms) */
const SPAZZA = [560, 620]
/** la scopa parte alla sinistra delle carte e le porta fino al mazzetto: ogni carta si muove quando la scopa la tocca */
export const attesaScopa = (x: number, daX: number, aX: number) => SPAZZA[0] + SPAZZA[1] * Math.max(0, Math.min(1, (x - daX) / (aX - daX || 1))) * 0.62
export function spazza(da: V3, a: V3, k: number, fine?: () => void) {
  momento({ ms: 1750, nodo: <Spazza da={da} a={a} k={k} />, fine })
}
function Spazza({ da, a, k }: { da: V3; a: V3; k: number }) {
  const g = useRef<THREE.Group>(null), polvere = useRef(0)
  usePassi([240, 400, 540, 1180], (q) => {
    if (q < 3) {
      sfx('hop', 0.6)
      scintille([da[0], 0.08, da[2]], '#e6dcab', 5, 0.35)
    }
    if (q === 3) {
      sfx('whoosh')
      suono('scivola')
    }
    if (q === 4) shake(0.4)
  })
  const giro = Math.atan2(a[2] - da[2], a[0] - da[0])
  useTempo((t, dt) => {
    const o = g.current
    if (!o) return
    const entra = liscia(t / 0.24), corsa = liscia((t - SPAZZA[0] / 1000 + 0.05) / (SPAZZA[1] / 1000)), esce = liscia((t - 1.24) / 0.36)
    const colpetti = t > 0.24 && t < 0.54 ? Math.abs(Math.sin((t - 0.24) * 20)) * 0.26 : 0
    o.position.set(da[0] + (a[0] - da[0]) * corsa, (1 - entra) * 5 + colpetti + esce * 6, da[2] + (a[2] - da[2]) * corsa)
    o.rotation.set(0, -giro, 0)
    o.children[0].rotation.set(-0.2, 0, 0.32 - corsa * 0.6 + Math.sin(t * 15) * 0.08 * corsa * (1 - corsa) * 4)
    o.visible = esce < 1
    // la polvere che alza
    polvere.current += dt
    if (corsa > 0.03 && corsa < 0.97 && polvere.current > 0.05) {
      polvere.current = 0
      scintille([o.position.x + Math.cos(giro) * 0.4, 0.08, o.position.z + (Math.random() - 0.5) * 1.6 * k], '#e6d3a4', 2, 0.4)
    }
  })
  return <group ref={g} visible={false} scale={k}><group><Ramazza /></group></group>
}

/* ================= Briscola: il taglio, un colpo per seme ================= */
/** il seme di briscola colpisce la carta battuta. Dura circa 1,4 secondi */
export function taglia(seme: Suit, su: V3, briscola: V3, s: number) {
  momento({ ms: 1500, nodo: { S: <Spada at={su} s={s} />, B: <Bastone at={su} s={s} />, C: <Coppa at={su} da={briscola} s={s} />, D: <Moneta at={su} s={s} /> }[seme] })
}
const colpo = (at: V3, colore: string, forza: number) => {
  thump(0.5 + forza / 2)
  shake(forza)
  onda([at[0], 0.05, at[2]], colore, 1.6 + forza)
}
/** spade: la lama scende dritta, infilza la carta e resta lì a vibrare */
function Spada({ at, s }: { at: V3; s: number }) {
  const g = useRef<THREE.Group>(null), scia = useRef<THREE.Mesh>(null)
  const lama = useMemo(() => {
    const f = new THREE.Shape()
    f.moveTo(0, 0)
    f.lineTo(0.17, 0.42)
    f.lineTo(0.15, 2.5)
    f.lineTo(-0.15, 2.5)
    f.lineTo(-0.17, 0.42)
    f.closePath()
    return new THREE.ExtrudeGeometry(f, { depth: 0.035, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.035, bevelSegments: 1 }).translate(0, 0, -0.017)
  }, [])
  usePassi([90, 1130], (k) => {
    if (k === 2) return sfx('whoosh', 0.5)
    sfx('cupSlam')
    suono('schiocco')
    colpo(at, '#cfe3ea', 0.55)
    scintille([at[0], 0.2, at[2]], '#e9f6ff', 26, 1)
  })
  useTempo((t) => {
    if (!g.current) return
    const giu = Math.min(1, t / 0.09), via = liscia((t - 1.13) / 0.3)
    g.current.position.y = 0.03 + (1 - giu) * 5.5 + via * 6
    const v = t > 0.09 ? Math.exp(-(t - 0.09) * 5) * Math.sin((t - 0.09) * 46) * 0.13 : 0
    g.current.rotation.set(-0.42 + v * 0.5, 0.3, 0.2 + v)
    if (scia.current) (scia.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.max(0, 1 - t / 0.3)
  })
  return (
    <group position={[at[0], at[1], at[2]]} scale={s * 0.42}>
      <group ref={g} position-y={6}>
        <mesh geometry={lama} castShadow><meshStandardMaterial color="#dfe9f0" metalness={0.35} roughness={0.3} emissive="#7d93a3" emissiveIntensity={0.45} /></mesh>
        {/* sguscio al centro della lama */}
        <mesh position={[0, 1.5, 0]}><boxGeometry args={[0.05, 1.8, 0.14]} /><meshStandardMaterial color="#8d999f" metalness={0.7} roughness={0.4} /></mesh>
        <mesh position-y={2.58} castShadow><boxGeometry args={[1.15, 0.15, 0.2]} /><meshStandardMaterial color="#c08a28" metalness={0.65} roughness={0.32} /></mesh>
        {[-1, 1].map((l) => <mesh key={l} position={[l * 0.6, 2.58, 0]}><sphereGeometry args={[0.13, 14, 10]} /><meshStandardMaterial color="#c08a28" metalness={0.65} roughness={0.32} /></mesh>)}
        <mesh position-y={3}><cylinderGeometry args={[0.1, 0.12, 0.72, 12]} /><meshStandardMaterial color="#5a2a1c" roughness={0.75} /></mesh>
        {[2.8, 2.95, 3.1, 3.25].map((y) => <mesh key={y} position-y={y}><torusGeometry args={[0.115, 0.018, 6, 16]} /><meshStandardMaterial color="#c08a28" metalness={0.6} roughness={0.4} /></mesh>)}
        <mesh position-y={3.46}><sphereGeometry args={[0.17, 16, 12]} /><meshStandardMaterial color="#b0301f" metalness={0.3} roughness={0.35} /></mesh>
      </group>
      <mesh ref={scia} position-y={3.4}><cylinderGeometry args={[0.28, 0.05, 6, 12, 1, true]} /><meshBasicMaterial color="#dff1f6" transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    </group>
  )
}
/** bastoni: una randellata che lascia la crepa sul panno */
function Bastone({ at, s }: { at: V3; s: number }) {
  const g = useRef<THREE.Group>(null), crepa = useRef<THREE.Mesh>(null)
  const tela = usePittura(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256)
    c.lineCap = 'round'
    for (let r = 0; r < 9; r++) {
      let x = 128, y = 128, a = r * 0.698 + ((r * 7) % 5) * 0.09
      for (let k = 0; k < 6; k++) {
        const L = 11 + ((r * 13 + k * 5) % 8)
        const nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L
        c.strokeStyle = `rgba(20,8,2,${0.85 - k * 0.12})`
        c.lineWidth = 7 - k
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(nx, ny)
        c.stroke()
        x = nx
        y = ny
        a += (((r * 31 + k * 17) % 10) / 10 - 0.5) * 1.1
      }
    }
  }, [])
  const legno = useMemo(() => new THREE.LatheGeometry([[0, 0], [0.13, 0.02], [0.14, 0.9], [0.17, 1.7], [0.27, 2.5], [0.36, 3.1], [0.34, 3.4], [0.18, 3.56], [0, 3.6]].map(([x, y]) => new THREE.Vector2(x, y)), 14), [])
  usePassi([110], () => {
    sfx('cupSlam')
    suono('martello')
    colpo(at, '#e0b070', 0.95)
    scintille([at[0], 0.15, at[2]], '#d9b27a', 30, 1.15)
  })
  useTempo((t) => {
    if (g.current) {
      // cala, rimbalza appena e se ne va da dove è venuto
      const giu = Math.min(1, t / 0.11) ** 2, rim = t > 0.11 ? Math.abs(Math.sin(Math.min(1, (t - 0.11) / 0.3) * Math.PI)) * 0.16 : 0, via = liscia((t - 0.85) / 0.4)
      g.current.rotation.z = 1.72 - (1 - giu) * 1.75 - rim - via * 2
      g.current.visible = via < 1
    }
    if (crepa.current) (crepa.current.material as THREE.MeshBasicMaterial).opacity = t < 0.11 ? 0 : 0.85 * (1 - liscia((t - 1.05) / 0.4))
  })
  return (
    <group position={at} scale={s * 0.58}>
      <mesh ref={crepa} rotation-x={-Math.PI / 2} position-y={0.012}><planeGeometry args={[3.6, 3.6]} /><meshBasicMaterial map={tela} transparent opacity={0} depthWrite={false} /></mesh>
      {/* impugnato da destra: il perno è la mano */}
      <group ref={g} position={[2.9, 0.42, 0.25]}>
        <mesh geometry={legno} castShadow><meshStandardMaterial color="#76583a" roughness={0.85} /></mesh>
        {[[1.9, 0.2, 0.1], [2.5, -0.2, 0.18], [2.9, 0.1, 0.33], [3.05, 0.28, -0.16], [2.3, 0.06, -0.24]].map(([y, x, z], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#523a24" roughness={0.9} /></mesh>)}
        {[0.25, 0.5].map((y) => <mesh key={y} position-y={y}><cylinderGeometry args={[0.155, 0.15, 0.13, 14]} /><meshStandardMaterial color="#a5371f" roughness={0.7} /></mesh>)}
      </group>
    </group>
  )
}
/** coppe: la coppa si rovescia e l'onda di vino investe la carta */
function Coppa({ at, da, s }: { at: V3; da: V3; s: number }) {
  const g = useRef<THREE.Group>(null), macchia = useRef<THREE.Mesh>(null), getto = useRef<THREE.InstancedMesh>(null)
  const N = 110
  const verso = Math.atan2(at[2] - da[2], at[0] - da[0])
  const sagoma = useMemo(() => new THREE.LatheGeometry([[0, 0], [0.52, 0], [0.5, 0.08], [0.14, 0.16], [0.1, 0.55], [0.2, 0.72], [0.5, 0.95], [0.62, 1.35], [0.6, 1.75], [0.56, 1.75], [0.55, 1.35], [0.42, 1.02], [0, 0.86]].map(([x, y]) => new THREE.Vector2(x, y)), 30), [])
  const forma = useMemo(() => {
    // una pozza dal bordo irregolare, allungata nel verso del getto
    const f = new THREE.Shape()
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2, r = 1 + Math.sin(a * 5 + 1) * 0.09 + Math.sin(a * 9) * 0.05
      const x = Math.cos(a) * r * (Math.cos(a) > 0 ? 1.35 : 0.8), y = Math.sin(a) * r * 0.85
      if (i) f.lineTo(x, y)
      else f.moveTo(x, y)
    }
    return new THREE.ShapeGeometry(f)
  }, [])
  const o = useMemo(() => new THREE.Object3D(), [])
  const gocce = useMemo(() => Array.from({ length: N }, (_, i) => ({ via: 0.16 + (i / N) * 0.34, a: (((i * 37) % 100) / 100 - 0.5) * 1.1, v: 2.4 + ((i * 53) % 60) / 24, y: 0.7 + ((i * 29) % 40) / 26, r: 0.035 + ((i * 17) % 10) / 170 })), [])
  usePassi([170, 330], (k) => {
    if (k === 1) return sfx('splash')
    colpo(at, '#b8485a', 0.5)
    sfx('splash', 0.6)
  })
  useTempo((t) => {
    const cala = liscia(t / 0.16), versa = liscia((t - 0.12) / 0.16), via = liscia((t - 0.95) / 0.35)
    if (g.current) {
      g.current.position.set(0, 0.25 + (1 - cala) * 3 + via * 5, 0)
      g.current.rotation.z = -versa * 1.85 + via * 0.8
    }
    if (macchia.current) {
      macchia.current.scale.setScalar(0.1 + liscia((t - 0.24) / 0.4) * 1.05)
      ;(macchia.current.material as THREE.MeshBasicMaterial).opacity = t < 0.24 ? 0 : 0.62 * (1 - liscia((t - 1) / 0.45))
    }
    gocce.forEach((d, i) => {
      const q = t - d.via
      const y = 1.1 + d.y * q - 4.9 * q * q
      const giu = q > 0 && y < 0.03
      o.position.set(0.9 + Math.cos(d.a) * d.v * Math.min(q, 0.62), Math.max(0.03, y), Math.sin(d.a) * d.v * Math.min(q, 0.62))
      const k = q < 0 ? 0 : giu ? Math.max(0, 1 - (q - 0.5) * 2.2) : 1
      o.scale.set(d.r * k, d.r * k * (giu ? 0.3 : 1.3), d.r * k)
      o.updateMatrix()
      getto.current?.setMatrixAt(i, o.matrix)
    })
    if (getto.current) getto.current.instanceMatrix.needsUpdate = true
  })
  const d = 2.1 * s * 0.62
  return (
    <group position={[at[0] - Math.cos(verso) * d, 0, at[2] - Math.sin(verso) * d]} rotation-y={-verso} scale={s * 0.62}>
      <group ref={g} position-y={4}>
        <mesh geometry={sagoma} castShadow><meshStandardMaterial color="#c08a28" metalness={0.65} roughness={0.3} side={THREE.DoubleSide} /></mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} position={[Math.cos(i * 1.047) * 0.61, 1.36, Math.sin(i * 1.047) * 0.61]}><sphereGeometry args={[0.075, 10, 8]} /><meshStandardMaterial color={i % 2 ? '#a5271d' : '#2f6b4a'} roughness={0.25} /></mesh>)}
      </group>
      <mesh ref={macchia} geometry={forma} position={[2.2, 0.03, 0]} rotation-x={-Math.PI / 2}><meshBasicMaterial color="#6e1526" transparent opacity={0} depthWrite={false} /></mesh>
      <instancedMesh ref={getto} args={[undefined, undefined, N]} frustumCulled={false}><sphereGeometry args={[1, 9, 7]} /><meshStandardMaterial color="#6e1526" emissive="#4a0a16" emissiveIntensity={0.5} roughness={0.15} /></instancedMesh>
    </group>
  )
}
/** denari: una moneta grossa cade di taglio, gira sulla carta e si corica; le piccole saltano intorno */
function Moneta({ at, s }: { at: V3; s: number }) {
  const g = useRef<THREE.Group>(null)
  const faccia = usePittura(256, 256, (c) => {
    c.fillStyle = '#c08a28'
    c.fillRect(0, 0, 256, 256)
    c.strokeStyle = '#7a4f10'
    c.lineWidth = 9
    for (const r of [112, 92, 34]) {
      c.beginPath()
      c.arc(128, 128, r, 0, 7)
      c.stroke()
    }
    c.fillStyle = '#e9c05c'
    for (let i = 0; i < 16; i++) {
      c.save()
      c.translate(128, 128)
      c.rotate((i * Math.PI) / 8)
      c.beginPath()
      c.moveTo(-9, 40)
      c.lineTo(9, 40)
      c.lineTo(0, i % 2 ? 66 : 84)
      c.fill()
      c.restore()
    }
    c.beginPath()
    c.arc(128, 128, 26, 0, 7)
    c.fill()
  }, [])
  const p = usePassi([110, 900], (k) => {
    if (k === 2) return sfx('coin', 0.6)
    sfx('coinLand')
    sfx('chips')
    colpo(at, '#ffc765', 0.6)
    scintille([at[0], 0.2, at[2]], '#ffd98a', 22, 1)
  })
  useTempo((t) => {
    if (!g.current) return
    // di taglio, poi il giro si allarga e si abbassa fino a fermarsi sul panno
    const giu = Math.min(1, t / 0.11), k = Math.min(1, Math.max(0, (t - 0.11) / 0.8)), via = liscia((t - 1.18) / 0.3)
    const piega = (Math.PI / 2) * k ** 1.7
    g.current.position.y = 0.05 + (1 - giu) * 6 + Math.cos(piega) * 0.85 + via * 6
    g.current.rotation.set(0, t * (9 + k * 16), 0)
    g.current.children[0].rotation.x = piega
  })
  const oro = <meshStandardMaterial color="#b98225" metalness={0.6} roughness={0.32} />
  return (
    <>
      <group position={at} scale={s * 0.78}>
        <group ref={g} position-y={6}>
          <group>
            <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.85, 0.85, 0.13, 44]} />{oro}</mesh>
            {[1, -1].map((l) => <mesh key={l} position-z={l * 0.067} rotation-y={l > 0 ? 0 : Math.PI}><circleGeometry args={[0.82, 44]} /><meshStandardMaterial map={faccia} metalness={0.35} roughness={0.4} /></mesh>)}
          </group>
        </group>
      </group>
      {p >= 1 && <Pioggia n={26} da={[at[0], 0.2, at[2]]} colore="#c99a35" lato="#7a4f10" r={0.1 * s} su={4.6} largo={1.35} />}
    </>
  )
}

/* ================= Mezzogiorno di fuoco ================= */
export interface Duellante { seat: Seat; nome: string; punti: string }
const SGUARDO = (DUELLO_MS - 250) / 2
/** occhi negli occhi: prima chi aspetta, poi chi ha in mano l'ultima carta */
export function duello(chi: [Duellante, Duellante], inPalio: string, fine: () => void) {
  return momento({
    ms: DUELLO_MS, ribalta: true, fine, vista: occhiDi(0, 1, innerWidth / innerHeight < 0.86),
    nodo: <Duello chi={chi} />,
    sopra: <TestiDuello chi={chi} inPalio={inPalio} />,
  })
}
const DOVE = 7
const occhiDi = (i: number, k: number, alto: boolean): Vista => {
  const x = i ? DOVE : -DOVE, y = 2.42
  return { pos: [x + (i ? -0.35 : 0.35) * k, y + 0.05, (alto ? 6.6 : 3.9) * k], look: [x, y - (alto ? 0.05 : 0.02), 0], fov: 34 }
}
function Duello({ chi }: { chi: Duellante[] }) {
  const alto = useAlto(), { lampada } = SALA
  const p = usePassi([30, SGUARDO, SGUARDO * 2], (k) => {
    if (k > 2) return
    suono('campana')
    sfx('heart')
  })
  const i = p >= 2 ? 1 : 0
  const v = occhiDi(i, 0.84, alto)
  return (
    <>
      {/* stacco secco sul secondo, poi un filo di carrellata in avanti */}
      <Camera key={i} pos={p === 1 || p === 2 ? v.pos : occhiDi(i, 1, alto).pos} look={v.look} taglio={p === 2} segui={0.9} />
      <directionalLight position={[-4, 5, 7]} intensity={1.3} color={lampada} />
      {chi.map((c, k) => (
        <group key={k}>
          {/* il muro dietro, color tramonto */}
          <mesh position={[k ? DOVE : -DOVE, 2.6, -2.6]}><planeGeometry args={[13, 9]} /><meshBasicMaterial color="#7a3416" /></mesh>
          <mesh position={[(k ? DOVE : -DOVE) + (k ? 1.7 : -1.7), 2.9, -2.5]}><circleGeometry args={[1.5, 96]} /><meshBasicMaterial color="#e08a3a" /></mesh>
          <Personaggio inPiedi vicino seat={c.seat} posto={90 + k} at={[k ? DOVE : -DOVE, -0.42, 0]} yaw={0} s={1.35} prova={{ key: 1, cosa: 5 }} />
        </group>
      ))}
    </>
  )
}
function TestiDuello({ chi, inPalio }: { chi: Duellante[]; inPalio: string }) {
  const p = usePassi([SGUARDO])
  const c = chi[p]
  return (
    <>
      <Bande da={40} a={DUELLO_MS - 200} alte="25%" />
      <div key={p} className="absolute inset-x-0 bottom-0 flex h-[25%] flex-col items-center justify-center gap-0.5 px-4 text-center" style={{ animation: 'posa .25s ease-out .12s both' }}>
        <b className="font-display text-2xl text-[#ffe2b0] sm:text-4xl">{c.nome}</b>
        <span className="text-base text-white/80">{c.punti}</span>
      </div>
      <div className="absolute inset-x-0 top-0 flex h-[25%] flex-col items-center justify-center px-4 text-center" style={{ animation: 'posa .25s ease-out .25s both' }}>
        <b className="font-display text-xl text-[#ffc765] sm:text-3xl">L’ultima carta</b>
        <span className="text-base text-white/80">{inPalio}</span>
      </div>
    </>
  )
}

/* ================= Rubamazzo: il lazo ================= */
/** quando si stringe e quando il mazzo parte (ms) */
export const LAZO_TIRA = 1280
export function lazo(chi: V3, da: V3, a: V3, alto: number) {
  momento({ ms: 2150, nodo: <Lazo chi={chi} da={da} a={a} alto={alto} /> })
}
const CODA = 26, GIRO = 36
function Lazo({ chi, da, a, alto }: { /** la mano di chi lancia */ chi: V3; /** il mazzo rubato */ da: V3; /** il suo mazzetto */ a: V3; /** altezza della pila */ alto: number }) {
  usePassi([40, 380, 720, 1060, LAZO_TIRA, 1840], (k) => {
    if (k <= 3) suono('corda')
    if (k === 4) {
      suono('schiocco')
      shake(0.2)
    }
    if (k === 5) {
      sfx('steal')
      sfx('whoosh')
    }
    if (k === 6) {
      sfx('take')
      thump(0.8)
      shake(0.45)
      scintille([a[0], 0.2, a[2]], '#ffe2b0', 18, 0.9)
    }
  })
  const v = useMemo(() => ({ c: new THREE.Vector3(), nodo: new THREE.Vector3(), mano: new THREE.Vector3(), q: new THREE.Vector3(), e: new THREE.Euler() }), [])
  // il volo delle carte: 260 ms più 42 per unità di strada (vedi tre/carte)
  const volo = (260 + Math.min(340, Math.hypot(a[0] - da[0], a[2] - da[2]) * 42)) / 1000
  const segui = (p: THREE.Vector3[], t: number) => {
    const T = LAZO_TIRA / 1000
    const lancio = liscia((t - 0.72) / 0.34), stringe = liscia((t - 1.06) / 0.14), tira = liscia((t - T - 0.02) / volo)
    const giro = t * 12
    // prima gira sopra la mano, poi vola sul mazzo, ci cade attorno, si stringe e torna a casa tirando
    const sopra = v.q.set(chi[0] + (da[0] - chi[0]) * 0.25, chi[1] + 2.1, chi[2] + (da[2] - chi[2]) * 0.25)
    v.c.set(da[0] + (a[0] - da[0]) * tira, alto * 0.55 + 0.06 + Math.sin(tira * Math.PI) * 1.05, da[2] + (a[2] - da[2]) * tira)
    v.c.lerpVectors(sopra, v.c.clone(), lancio)
    v.c.y += Math.sin(lancio * Math.PI) * 1.4
    const r = (0.95 + Math.sin(giro * 0.5) * 0.07) * (1 - stringe * 0.24)
    const piega = (1 - lancio) * 0.42
    // il cappio, a partire dal nodo
    const nodo = Math.atan2(chi[2] - v.c.z, chi[0] - v.c.x) + (1 - lancio) * giro
    const ey = Math.cos(giro) * piega, ex = Math.sin(giro) * piega
    for (let i = 0; i < GIRO; i++) {
      const g = nodo + (i / (GIRO - 1)) * Math.PI * 2
      // attorno al mazzo il cappio prende la forma delle carte
      const q = stringe, cx = Math.cos(g), cz = Math.sin(g)
      const ret = 1 / Math.max(Math.abs(cx) / 0.74, Math.abs(cz) / 1.08)
      const rr = r * (1 - q) + (ret * 0.92 + 0.05) * q
      p[CODA + i].set(v.c.x + cx * rr, v.c.y + cx * rr * ey + cz * rr * ex, v.c.z + cz * rr)
    }
    v.nodo.copy(p[CODA])
    v.mano.set(chi[0], chi[1] + (1 - lancio) * 0.5, chi[2])
    // la coda: molle mentre gira, tesa quando tira
    const teso = Math.max(stringe, tira > 0 ? 1 : 0)
    for (let i = 0; i < CODA; i++) {
      const k = i / CODA
      p[i].lerpVectors(v.mano, v.nodo, k)
      const pancia = Math.sin(k * Math.PI)
      p[i].y += pancia * ((1 - lancio) * 0.5 - (1 - teso) * lancio * 0.7) + Math.sin(k * 14 - t * 16) * 0.05 * (1 - teso)
      p[i].x += pancia * Math.sin(giro) * 0.35 * (1 - lancio) + Math.sin(k * 9 - t * 13) * 0.08 * (1 - teso)
    }
    // finito il furto la corda scivola via verso la mano
    const via = tra(t, T + volo + 0.12, T + volo + 0.45)
    if (via > 0) p.forEach((q, i) => q.lerp(v.mano, liscia(via * 1.4 - (i / p.length) * 0.4)))
  }
  return <Corda n={CODA + GIRO} r={0.055} segui={segui} visibile={(t) => t < LAZO_TIRA / 1000 + volo + 0.46} />
}

/* ================= Pareggio: il brindisi ================= */
export function brindisi(chi: Seat[], fine: () => void) {
  const alto = innerWidth / innerHeight < 0.86
  return momento({
    ms: 4200, ribalta: true, fine,
    vista: { pos: [0, 2.5, alto ? 13.5 : 9.6], look: [0, alto ? 1.6 : 1.75, 0], fov: 34 },
    nodo: <Brindisi chi={chi.slice(0, 4)} />,
    sopra: <Scritta testo="CIN CIN!" sotto="Pari e patta: offre la casa" dopo={1250} dura={2800} />,
  })
}
function Brindisi({ chi }: { chi: Seat[] }) {
  const alto = useAlto(), { legno, sedia, lampada } = SALA
  const a = useRef<THREE.Group>(null), b = useRef<THREE.Group>(null)
  const URTO = 1.2
  const p = usePassi([350, URTO * 1000], (k) => {
    if (k === 1) return sfx('whoosh', 0.5)
    suono('vetro')
    sfx('coinLand')
    sfx('draw')
    thump(0.8)
    shake(0.45)
    scintille([0, 2.55, 3.1], '#fff3d6', 40, 1.15)
    scintille([0, 2.4, 3.1], '#ffc765', 18, 0.9)
  })
  useTempo((t) => {
    const su = liscia((t - 0.1) / 0.5), ind = Math.sin(tra(t, 0.75, 1.02) * Math.PI) * 0.45, va = liscia((t - 1.02) / 0.18)
    const rim = t > URTO ? Math.exp(-(t - URTO) * 4.5) * Math.cos((t - URTO) * 24) : 0
    for (const [o, l] of [[a.current, -1], [b.current, 1]] as const) {
      if (!o) continue
      o.position.set(l * (5.2 - su * 3.45 + ind - va * 0.72 + Math.abs(rim) * 0.1), 0.62 - (1 - su) * 2.4 + Math.sin(t * 2.2 + l) * 0.03, 3.1)
      o.rotation.z = -l * (va * 0.24 + rim * 0.07)
    }
  })
  const n = chi.length, passo = alto ? Math.min(2.3, 5.2 / n) : Math.min(2.9, 9 / n)
  const s = alto ? (n > 2 ? 1.05 : 1.3) : 1.35
  return (
    <>
      <SalaBassa />
      <directionalLight position={[0, 5, 9]} intensity={0.9} color={lampada} />
      {chi.map((c, i) => <Personaggio inPiedi key={i} seat={c} posto={90 + i} at={[(i - (n - 1) / 2) * passo, -0.35 + (n > 2 && i % 2 ? 0.25 : 0), n > 2 && i % 2 ? -0.8 : 0]} yaw={0} s={s} umore={p >= 2 ? 'felice' : undefined} />)}
      {/* il bancone davanti */}
      <mesh position={[0, -0.45, 1.6]} receiveShadow><boxGeometry args={[22, 0.3, 2]} /><meshStandardMaterial color={legno} roughness={0.5} /></mesh>
      <mesh position={[0, -2, 2.4]}><boxGeometry args={[22, 3, 0.3]} /><meshStandardMaterial color={sedia} roughness={0.6} /></mesh>
      <group ref={a} position={[-9, 0, 3.1]} scale={alto ? 0.85 : 1}><Boccale urto={URTO} /></group>
      <group ref={b} position={[9, 0, 3.1]} scale={alto ? 0.85 : 1}><group rotation-y={Math.PI}><Boccale urto={URTO} /></group></group>
    </>
  )
}

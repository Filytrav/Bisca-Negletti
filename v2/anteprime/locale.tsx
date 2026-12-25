import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { sfx, thump } from '../src/core/fx'
import { shake } from '../src/play/shake'
import { Tavolo, useSala } from '../src/tre/bisca'
import { Tutte as Carte, type CartaSpec } from '../src/tre/carte'
import { onda, scintille } from '../src/tre/effetti'
import { Personaggio, type Prova } from '../src/tre/giocatori'
import { DELUSO, PARLA, SOSPETTOSO } from '../src/tre/recita'
import { usePittura, useTex } from '../src/tre/risorse'
import { useVista, type V3 } from '../src/tre/scena'
import { Camera, Fumetto, Scritta } from './attrezzi'
import { DON, Due, FROTTOLA, occhi, useFaccia } from './giochi'
import { Boccale, GLITCH, liscia, PING, Sala, useAlto, usePassi, useTempo, ZIO } from './scene'
import { sottofondo, suono } from './suoni'

const GESSO = 'Gesso, cursive'

/* ---------- 23. ognuno col suo vizio ---------- */
export function Vizi() {
  const alto = useAlto()
  const [w, d] = alto ? [6.6, 9.4] : [12.4, 7.4]
  const dx = alto ? 2.05 : 3.9, s = alto ? 0.92 : 1.2, z = -d / 2 - 0.95
  const birra = useRef<THREE.Group>(null), ferri = useRef<(THREE.Mesh | null)[]>([]), sciarpa = useRef<THREE.Mesh>(null), tazza = useRef<THREE.Group>(null), fumo = useRef<(THREE.Mesh | null)[]>([])
  const p = usePassi([700, 2100, 3500, 4000, 5600], (k) => { if (k === 1 || k === 5) suono('vetro'); if (k === 2) sfx('cupSlam', 0.5); if (k === 4) sfx('hop', 0.6) })
  const tavolo = -d / 2 + 0.85, chi = p < 2 ? -1 : p < 3 ? 0 : 1
  const maglia = usePittura(192, 320, (c, W, H) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) { c.fillStyle = Math.floor(y / 4) % 2 ? '#d8c49a' : '#8e2418'; c.fillRect(x * 16, y * 20, 16, 20); c.strokeStyle = 'rgba(30,8,4,.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x * 16, y * 20); c.lineTo(x * 16 + 8, y * 20 + 14); c.lineTo(x * 16 + 16, y * 20); c.stroke() }
    c.strokeStyle = '#5b130b'; c.strokeRect(0, 0, W, H)
  }, [])
  useTempo((t) => {
    // Zio Lag beve, Nonna Ping sferruzza sempre, Prof. Glitch sorseggia il caffè
    const b = Math.sin(Math.min(1, Math.max(0, (t - 0.6) / 1.3)) * Math.PI)
    if (birra.current) { birra.current.position.set(-dx - 0.85 * s + b * 0.12 * s, b * 0.95 * s, tavolo - b * 0.6); birra.current.rotation.z = -b * 0.85 }
    ferri.current.forEach((o, i) => { if (o) o.rotation.z = (i ? -1 : 1) * (0.85 + Math.sin(t * 13 + i * Math.PI) * 0.22) })
    if (sciarpa.current) sciarpa.current.scale.y = 0.3 + Math.min(1, t / 5) * 0.9
    const c = Math.sin(Math.min(1, Math.max(0, (t - 3.9) / 1.5)) * Math.PI)
    if (tazza.current) { tazza.current.position.set(dx - 0.72 * s + c * 0.6 * s, 0.02 + c * 1.3 * s, tavolo - c * 0.6); tazza.current.rotation.z = -c * 0.5 }
    fumo.current.forEach((o, i) => { if (!o) return; const q = (t * 0.5 + i / 4) % 1; o.position.set(Math.sin(t * 2 + i * 2) * 0.08, 0.5 + q * 0.9, 0); o.scale.setScalar(0.1 + q * 0.16); (o.material as THREE.MeshBasicMaterial).opacity = 0.16 * (1 - q) })
  })
  return (
    <>
      <Tavolo w={w} d={d} />
      {/* uno alla volta da vicino, poi tutti e tre insieme */}
      {p < 5 && <Camera pos={alto ? [chi * dx, 3.4, z + 8.6] : [chi * 1.4, 3.6, z + 9.5]} look={[chi * (alto ? dx : 1.4), 1.25, z]} />}
      {[ZIO, PING, GLITCH].map((chi, i) => <Personaggio key={i} seat={chi} posto={i + 1} at={[(i - 1) * dx, -0.42, z]} yaw={0} s={s} umore={i === 0 && p === 2 ? 'felice' : undefined} />)}
      <group ref={birra} scale={0.62}><group scale={0.75}><Boccale /></group></group>
      <group position={[0, 0.55, tavolo - 0.2]} scale={1.05}>
        {[0, 1].map((i) => <mesh key={i} ref={(o) => void (ferri.current[i] = o)} position={[i ? 0.24 : -0.24, 0.3, 0.05]}><cylinderGeometry args={[0.03, 0.03, 1.5, 7]} /><meshStandardMaterial color="#d9a514" metalness={0.6} roughness={0.3} /></mesh>)}
        <mesh ref={sciarpa} position={[0, 0.05, 0.12]}><boxGeometry args={[0.6, 1, 0.08]} /><meshStandardMaterial map={maglia} roughness={1} /></mesh>
        <mesh position={[0.75, -0.32, 0.2]}><sphereGeometry args={[0.24, 18, 14]} /><meshStandardMaterial color="#8e2418" roughness={1} /></mesh>
      </group>
      <group ref={tazza}>
        <mesh position-y={0.2}><cylinderGeometry args={[0.24, 0.16, 0.36, 24, 1, true]} /><meshStandardMaterial color="#efe6d2" side={THREE.DoubleSide} roughness={0.3} /></mesh>
        <mesh position-y={0.33} rotation-x={-Math.PI / 2}><circleGeometry args={[0.22, 24]} /><meshStandardMaterial color="#2b1408" roughness={0.3} /></mesh>
        <mesh position-y={0.03}><cylinderGeometry args={[0.36, 0.28, 0.05, 26]} /><meshStandardMaterial color="#efe6d2" roughness={0.3} /></mesh>
        {[0, 1, 2, 3].map((i) => <mesh key={i} ref={(o) => void (fumo.current[i] = o)}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#fff" transparent depthWrite={false} /></mesh>)}
      </group>
    </>
  )
}

/* ---------- 24. si parlano tra loro ---------- */
const DIALOGO: [number, string][] = [[0, 'Nonna, ti è caduta una carta.'], [1, 'Dove, tesoro?'], [0, 'Niente, volevo vedere le tue.'], [1, 'Lag, tu arrivi tardi pure a guardare.']]
const TURNI = [500, 2300, 3700, 5600]
export function Chiacchiere() {
  const p = usePassi([...TURNI, 8000], (k) => k < 5 && sfx('hop', 0.35))
  const chi = p ? DIALOGO[Math.min(3, p - 1)][0] : -1
  const prove = useMemo<(Prova | null)[]>(() => [p === 1 || p === 3 ? { key: p, cosa: PARLA } : p === 4 ? { key: 9, cosa: DELUSO } : null, p === 2 || p === 4 ? { key: p, cosa: PARLA } : p === 3 ? { key: 8, cosa: SOSPETTOSO } : null], [p])
  return <Due prove={prove} guarda={chi < 0 ? [] : [1, -1]} umori={p >= 5 ? [undefined, 'felice'] : []} />
}
export function Battute() {
  const alto = useAlto(), x = alto ? 1.55 : 2.9
  const p = usePassi([...TURNI, 8000])
  if (!p || p > 4) return null
  const [chi, testo] = DIALOGO[p - 1]
  return <Fumetto at={occhi(chi ? x : -x, alto)} testo={testo} />
}

/* ---------- 25. il tic che tradisce ---------- */
export function Tic() {
  const alto = useAlto(), at = occhi(0, alto), b = useRef<THREE.Group>(null)
  const p = usePassi([600, 1500, 2450, 3900, 4600], (k) => { if (k === 1) sfx('card'); if (k === 3) suono('morso'); if (k === 4) sfx('flip'); if (k === 5) { sfx('take'); scintille([0, 0.4, 0.5], '#ffc765', 20, 0.9) } })
  const morsi = p >= 3 ? 1 : 0
  const forma = useMemo(() => [0, 1].map((m) => { const s = new THREE.Shape(); if (m) { s.absarc(0, 0, 0.4, 0.95, Math.PI * 2 + 0.05, false); s.absarc(0.44, 0.42, 0.33, -1.7, -3, true) } else s.absarc(0, 0, 0.4, 0, Math.PI * 2, false); return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 26 }) }), [])
  useTempo((t) => {
    const su = liscia((t - 1.6) / 0.6) * (1 - liscia((t - 2.9) / 0.5))
    if (b.current) { b.current.position.set(1.15 - su * 0.95, 0.16 + su * 1.55, at[2] + 2 - su * 1); b.current.rotation.x = -Math.PI / 2 * (1 - su) }
  })
  return (
    <>
      <Sala chi={PING} umore={p >= 5 ? 'triste' : undefined} />
      {(p === 1 || p === 2 || p === 3) && <Camera pos={[0, 3.2, at[2] + (alto ? 7.6 : 6)]} look={[0.1, 1.9, at[2]]} />}
      <Carte carte={[{ id: 'x', faccia: '4-d', su: p >= 4, p: p >= 1 ? [0, 0.02, 0.6] : [0, 0.6, -4], s: 1.7, luce: p >= 5 ? '#f07a55' : null }]} />
      <mesh position={[1.15, 0.05, at[2] + 2]}><cylinderGeometry args={[0.72, 0.52, 0.1, 34]} /><meshStandardMaterial color="#efe6d2" roughness={0.3} /></mesh>
      {[[-0.2, 0.2], [0.3, 0.25], [0.05, -0.3]].map(([x, z], i) => <mesh key={i} geometry={forma[0]} position={[1.15 + x, 0.1, at[2] + 2 + z]} rotation-x={-Math.PI / 2} scale={0.7}><meshStandardMaterial color="#b9793a" roughness={0.9} /></mesh>)}
      <group ref={b}><mesh geometry={forma[morsi]}><meshStandardMaterial color="#b9793a" roughness={0.9} /></mesh>{[[0.1, -0.12], [-0.17, 0.1], [-0.08, -0.22], [0.02, 0.05]].map(([x, y]) => <mesh key={x} position={[x, y, 0.16]}><sphereGeometry args={[0.045, 8, 6]} /><meshStandardMaterial color="#2b1408" /></mesh>)}</group>
    </>
  )
}
export function TicTesti() {
  const alto = useAlto(), at = occhi(0, alto)
  const p = usePassi([900, 2500, 3900, 4700])
  return <>{p === 1 && <Fumetto at={at} testo="Una Donna, tesoro." />}{p === 2 && <p className="consiglio pointer-events-none absolute left-1/2 z-20 w-max max-w-[86vw] -translate-x-1/2" style={{ bottom: 'calc(var(--sotto) + 8px)' }}>Mangia il biscotto? Forse sta bluffando.</p>}{p >= 4 && <Scritta testo="BECCATA!" />}</>
}

/* ---------- 26. il conto in sospeso ---------- */
export function Conto() {
  const alto = useAlto(), scritto = useRef(-1), g = useRef<THREE.Group>(null)
  const tela = usePittura(640, 480, () => {}, [])
  const at = occhi(0, alto)
  useTempo((t) => {
    const k = Math.min(1, Math.max(0, (t - 2.4) / 0.6)), n = Math.floor(k * 12)
    if (g.current) { g.current.position.y = 1 + (1 - liscia((t - 0.3) / 0.45)) * 5; g.current.rotation.z = -0.06 + Math.sin(t * 9) * 0.05 * Math.exp(-Math.max(0, t - 0.7) * 3) }
    if (n === scritto.current) return
    scritto.current = n
    const c = (tela.image as HTMLCanvasElement).getContext('2d')!
    c.fillStyle = '#23352b'; c.fillRect(0, 0, 640, 480)
    c.font = `92px ${GESSO}`; c.fillStyle = '#bfe6cc'; c.fillText('Tu', 46, 160); c.fillStyle = '#ffc1a6'; c.fillText('Lag', 46, 350)
    c.lineWidth = 11; c.lineCap = 'round'
    // le stanghette, ogni cinque una sbarra
    const tacche = (x: number, y: number, quante: number) => { for (let i = 0; i < Math.ceil(quante); i++) { const q = Math.min(1, quante - i), r = i % 5, gr = Math.floor(i / 5) * 190; c.beginPath(); if (r < 4) { c.moveTo(x + gr + r * 32, y - 80); c.lineTo(x + gr + r * 32 - 6, y - 80 + 84 * q) } else { c.moveTo(x + gr - 22, y - 8); c.lineTo(x + gr - 22 + 142 * q, y - 8 - 66 * q) } c.stroke() } }
    c.strokeStyle = '#bfe6cc'; tacche(230, 160, 7); c.strokeStyle = '#ffc1a6'; tacche(230, 350, 3 + k)
    tela.needsUpdate = true
  })
  const p = usePassi([700, 2400, 2700, 3000], (k) => { if (k === 1) sfx('stamp', 0.6); if (k >= 2 && k < 4) suono('gessetto'); if (k === 4) sfx('hop') })
  return (
    <>
      <Sala umore={p >= 4 ? 'felice' : undefined} mano={0} />
      <Camera pos={[0, 4.6, at[2] + (alto ? 15.5 : 11)]} look={[0, alto ? 1.7 : 1.5, at[2] + 1]} />
      <group ref={g} position={[0, 6, at[2] + 2.8]} rotation-x={-0.24} scale={0.84}>
        <mesh position-z={-0.05}><boxGeometry args={[3.5, 2.7, 0.1]} /><meshStandardMaterial color="#7c4a24" roughness={0.5} /></mesh>
        <mesh position-z={0.01}><planeGeometry args={[3.2, 2.4]} /><meshBasicMaterial map={tela} toneMapped={false} /></mesh>
      </group>
    </>
  )
}
export function ContoTesti() {
  const alto = useAlto(), at = occhi(0, alto)
  const p = usePassi([900, 2300, 3100, 5200])
  return p === 1 ? <Fumetto at={at} testo="Ancora tu. Siamo 7 a 3, me lo ricordo." /> : p === 3 ? <Fumetto at={at} testo="7 a 4! Segna, segna." /> : null
}

/* ---------- 27. il bancone è vivo ---------- */
export function Bancone() {
  const alto = useAlto(), g = useRef<THREE.Group>(null), Z = -11.5, fermo = useRef(false)
  const straccio = useRef<THREE.Mesh>(null)
  const p = usePassi([900, 2100, 2500], (k) => { if (k === 1) suono('scivola'); if (k === 2) { suono('vetro'); thump(0.4) } if (k === 3) sfx('chips') })
  useTempo((t) => {
    const k = Math.min(1, Math.max(0, (t - 0.9) / 1.2)), e = 1 - (1 - k) ** 2.4
    if (g.current) { g.current.position.set(-7 + e * (alto ? 7.9 : 9.2), 0.22, Z + 1.7); g.current.rotation.set(0, e * 5, k < 1 ? 0 : Math.sin(t * 16) * 0.12 * Math.exp(-(t - 2.1) * 5)) }
    if (k >= 1 && !fermo.current) { fermo.current = true; scintille([g.current!.position.x, 1.8, Z + 1.7], '#fff3d6', 16, 0.7) }
    if (straccio.current) straccio.current.position.set((alto ? -1.7 : -2.6) + Math.sin(t * 5) * 0.4, 0.28, Z + 1.6 + Math.cos(t * 5) * 0.18)
  })
  return (
    <>
      <Camera pos={[alto ? 0.4 : 1.2, alto ? 4.2 : 3.6, Z + (alto ? 15.5 : 9.6)]} look={[alto ? 0 : 0.3, 1.2, Z]} />
      <Personaggio seat={DON} posto={1} at={[0, -0.6, Z]} yaw={0} s={1.45} umore={p >= 2 ? 'felice' : undefined} />
      <mesh position={[0, 0.05, Z + 1.7]}><boxGeometry args={[20, 0.28, 2]} /><meshStandardMaterial color="#7c4a24" roughness={0.3} metalness={0.15} /></mesh>
      <mesh position={[0, -1.6, Z + 1.9]}><boxGeometry args={[20, 3.1, 1.3]} /><meshStandardMaterial color="#4a2d1a" roughness={0.6} /></mesh>
      <mesh position={[0, -0.15, Z + 2.72]}><boxGeometry args={[20, 0.08, 0.06]} /><meshBasicMaterial color="#ffb347" toneMapped={false} /></mesh>
      <mesh ref={straccio}><boxGeometry args={[0.95, 0.09, 0.6]} /><meshStandardMaterial color="#d8c8a0" roughness={1} /></mesh>
      <group ref={g} position={[-7, 0.22, Z + 1.7]}><group scale={0.72}><Boccale /></group></group>
    </>
  )
}

/* ---------- 28. il gatto del bar ---------- */
export function Gatto() {
  const alto = useAlto(), g = useRef<THREE.Group>(null), zampe = useRef<(THREE.Mesh | null)[]>([]), testa = useRef<THREE.Group>(null), coda = useRef<THREE.Group>(null), occhio = useRef<(THREE.Mesh | null)[]>([])
  const p = usePassi([600, 2900, 3700, 4700], (k) => { if (k === 1) sfx('hop', 0.3); if (k === 2) suono('gatto'); if (k === 3) { sfx('card'); sfx('whoosh', 0.5) } if (k === 4) suono('gatto') })
  const z = alto ? -1.4 : -1, da = alto ? -4.4 : -7.4, a = alto ? 0.5 : 0.8
  useTempo((t) => {
    const k = Math.min(1, t / 2.6), va = k < 1, x = da + (a - da) * k
    if (g.current) { g.current.position.set(x, Math.abs(Math.sin(t * 9)) * 0.05 * (va ? 1 : 0), z); g.current.rotation.y = liscia((t - 2.6) / 0.35) * -1.25 }
    zampe.current.forEach((o, i) => { if (!o) return; const zampata = i === 0 ? Math.sin(Math.min(1, Math.max(0, (t - 3.4) / 0.5)) * Math.PI) : 0; o.rotation.z = va ? Math.sin(t * 9 + (i % 3 ? Math.PI : 0)) * 0.5 : zampata * 1.5 })
    if (testa.current) testa.current.rotation.set(0, 0, Math.sin(t * 3) * 0.05 + (t > 4.6 ? Math.sin((t - 4.6) * 6) * 0.1 : 0))
    if (coda.current) coda.current.rotation.set(Math.sin(t * 2.6) * 0.5, 0, 0.5 + Math.sin(t * 1.9) * 0.22)
    const chiuso = t % 2.7 < 0.12 ? 0.1 : 1
    occhio.current.forEach((o) => o?.scale.set(1, chiuso, 1))
  })
  const Pelo = () => <meshStandardMaterial color="#2a2422" roughness={0.9} emissive="#1c1512" emissiveIntensity={0.6} />
  const carte: CartaSpec[] = [
    { id: 'S7', faccia: 'S7', su: true, p: [-1.4, 0.02, alto ? 1.3 : 1.2], rot: -6, s: 1.5 },
    { id: 'C4', faccia: 'C4', su: true, p: p >= 3 ? (alto ? [2.5, 0.05, 3.7] : [4.4, 0.05, 2.6]) : [0.7, 0.02, alto ? 1 : 0.9], rot: p >= 3 ? 118 : 5, s: 1.5 },
  ]
  return (
    <>
      <Sala mano={2} umore={p >= 3 ? 'felice' : undefined} />
      <Carte carte={carte} />
      <group ref={g} position={[da, 0, z]} scale={1.05}>
        <mesh position={[0, 0.85, 0]} rotation-z={Math.PI / 2}><capsuleGeometry args={[0.36, 0.95, 8, 18]} /><Pelo /></mesh>
        <mesh position={[0.52, 1.02, 0]} rotation-z={-0.7}><capsuleGeometry args={[0.25, 0.3, 6, 14]} /><Pelo /></mesh>
        <group ref={testa} position={[0.84, 1.36, 0]}>
          <mesh><sphereGeometry args={[0.36, 22, 16]} /><Pelo /></mesh>
          {[-1, 1].map((l) => <mesh key={l} position={[-0.02, 0.36, l * 0.2]} rotation-x={l * 0.22}><coneGeometry args={[0.14, 0.32, 4]} /><Pelo /></mesh>)}
          {[-1, 1].map((l, i) => <mesh key={l} ref={(o) => void (occhio.current[i] = o)} position={[0.32, 0.06, l * 0.14]}><sphereGeometry args={[0.07, 12, 10]} /><meshBasicMaterial color="#c9f24d" toneMapped={false} /></mesh>)}
          {[-1, 1].map((l) => <mesh key={l} position={[0.385, 0.06, l * 0.145]}><boxGeometry args={[0.02, 0.11, 0.025]} /><meshBasicMaterial color="#000" /></mesh>)}
          <mesh position={[0.35, -0.07, 0]}><sphereGeometry args={[0.04, 8, 6]} /><meshBasicMaterial color="#d98a80" /></mesh>
        </group>
        {[[0.5, 0.2], [0.5, -0.2], [-0.5, 0.2], [-0.5, -0.2]].map(([x, zz], i) => <group key={i} position={[x, 0.68, zz]}><mesh ref={(o) => void (zampe.current[i] = o)}><cylinderGeometry args={[0.11, 0.09, 1.3, 10]} /><Pelo /></mesh></group>)}
        <group ref={coda} position={[-0.8, 1, 0]}>{Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-Math.sin(i * 0.24) * 0.55, i * 0.15, 0]}><sphereGeometry args={[0.115 - i * 0.004, 10, 8]} /><Pelo /></mesh>)}</group>
        <mesh position={[0.66, 1.12, 0]} rotation={[0, 0.2, 0.85]}><torusGeometry args={[0.27, 0.035, 8, 26]} /><meshStandardMaterial color="#b0301f" /></mesh>
      </group>
    </>
  )
}

/* ---------- 29. fuori dalla finestra ---------- */
const CIELI: [string, string][] = [['#6fb1d6', '#cfe6ee'], ['#d9683a', '#f5c98a'], ['#0d1833', '#2a3a66'], ['#33405a', '#6b7a94']]
export function Finestra() {
  const alto = useAlto(), Z = -9.5, W = alto ? 4.6 : 8, H = alto ? 5 : 4.4
  const cielo = usePittura(256, 256, () => {}, []), gocce = useRef<THREE.InstancedMesh>(null), ora = useRef(-1), mat = useRef<THREE.MeshStandardMaterial>(null)
  const o = useMemo(() => new THREE.Object3D(), []), A = useMemo(() => new THREE.Color(), []), B = useMemo(() => new THREE.Color(), [])
  useEffect(() => { const s = sottofondo('pioggia'); const t = setTimeout(() => s.a(0.35), 4300); return () => { clearTimeout(t); s.via() } }, [])
  useTempo((t) => {
    // giorno, tramonto, notte con la neve, pioggia
    const k = Math.min(2.999, t / 1.5), i = Math.floor(k), e = liscia((k - i) * 1.6 - 0.3), passo = Math.floor(k * 24)
    if (passo !== ora.current) {
      ora.current = passo
      const c = (cielo.image as HTMLCanvasElement).getContext('2d')!, gr = c.createLinearGradient(0, 0, 0, 256)
      gr.addColorStop(0, `#${A.set(CIELI[i][0]).lerp(B.set(CIELI[i + 1][0]), e).getHexString()}`); gr.addColorStop(1, `#${A.set(CIELI[i][1]).lerp(B.set(CIELI[i + 1][1]), e).getHexString()}`)
      c.fillStyle = gr; c.fillRect(0, 0, 256, 256)
      // i palazzi di fronte, con le finestre che si accendono
      const buio = Math.min(1, Math.max(0, k - 0.7))
      ;[[0, 90, 60], [56, 130, 48], [100, 78, 62], [158, 118, 44], [198, 96, 60]].forEach(([x, h, w], n) => { c.fillStyle = `rgba(28,20,24,${0.55 + buio * 0.4})`; c.fillRect(x, 256 - h, w, h); for (let q = 0; q < 12; q++) { c.fillStyle = (q * 7 + n * 3) % 5 < 3 * buio ? '#ffd27a' : 'rgba(0,0,0,.25)'; c.fillRect(x + 8 + (q % 3) * (w / 3.4), 256 - h + 10 + Math.floor(q / 3) * 21, 8, 11) } })
      cielo.needsUpdate = true
    }
    const neve = k > 1.6 && k < 2.6, piove = k >= 2.6
    for (let n = 0; n < 90; n++) {
      const v = piove ? 2.6 : 0.28, q = (t * v + (n * 0.618) % 1) % 1
      o.position.set((((n * 0.377) % 1) - 0.5) * W + (neve ? Math.sin(t + n) * 0.15 : 0), H / 2 - q * H, 0.06)
      o.scale.set(piove ? 0.35 : 1, piove ? 7 : 1, 1)
      if (!neve && !piove) o.scale.setScalar(0)
      o.updateMatrix(); gocce.current?.setMatrixAt(n, o.matrix)
    }
    if (gocce.current) gocce.current.instanceMatrix.needsUpdate = true
  })
  const y = alto ? 3.9 : 3.5
  return (
    <>
      <Sala mano={3} s={1.2} />
      <Camera pos={[0, 5.4, alto ? 9.5 : 5]} look={[0, alto ? 2.6 : 2.9, -9]} />
      <group position={[0, y, Z]}>
        <mesh><planeGeometry args={[W, H]} /><meshBasicMaterial map={cielo} toneMapped={false} fog={false} /></mesh>
        <instancedMesh ref={gocce} args={[undefined, undefined, 90]} frustumCulled={false}><circleGeometry args={[0.045, 8]} /><meshBasicMaterial color="#eef6ff" transparent opacity={0.85} fog={false} toneMapped={false} /></instancedMesh>
        {[[0, H / 2, W + 0.4, 0.3], [0, -H / 2, W + 0.8, 0.36], [-W / 2, 0, 0.3, H], [W / 2, 0, 0.3, H], [0, 0, 0.16, H], [0, 0, W, 0.16]].map(([x, yy, w, h], i) => <mesh key={i} position={[x, yy, 0.12]}><boxGeometry args={[w, h, 0.24]} /><meshStandardMaterial ref={i ? undefined : mat} color="#7c4a24" roughness={0.5} /></mesh>)}
      </group>
    </>
  )
}
export function Orologio() {
  const p = usePassi([1200, 2600, 4100])
  return <p key={p} className="consiglio pointer-events-none absolute left-1/2 top-14 z-20 w-max -translate-x-1/2" style={{ animation: 'posa .25s' }}>{['Ore 13, sole', 'Ore 19, tramonto', 'Ore 23, nevica', 'Piove'][p]}</p>
}

/* ---------- 30. il bar si zittisce ---------- */
export function Silenzio() {
  const alto = useAlto(), carta = useRef<THREE.Group>(null), fatto = useRef(false), voci = useRef<ReturnType<typeof sottofondo> | null>(null)
  const f = useFaccia(28 - 12, 0), dorso = useTex('v2/carte/retri.webp')
  const r = useMemo(() => { if (!dorso) return null; const c = dorso.clone(); c.repeat.set(1 / 5, 1 / 2); c.offset.set(0, 0.5); return c }, [dorso])
  useEffect(() => { const s = (voci.current = sottofondo('brusio')); s.a(0.75, 0.2); return s.via }, [])
  const p = usePassi([1500, 2000, 2700, 3400], (k) => { if (k === 1) voci.current?.a(0.0001, 0.12); if (k > 1 && k < 5) sfx('heart', 0.8) })
  useTempo((t) => {
    const k = Math.min(1, Math.max(0, (t - 1.7) / 2.5)), e = k < 0.92 ? k * 0.5 : 0.46 + ((k - 0.92) / 0.08) * 0.54
    if (carta.current) { carta.current.position.set((1 - e) * 1.2, 4.4 * (1 - e) + 0.05, (alto ? 3.4 : 2.6) * (1 - e) + 0.4); carta.current.rotation.set(-Math.PI / 2 + (1 - e) * 0.9, (1 - liscia(k * 1.15)) * 2.4, (1 - e) * 0.5); carta.current.visible = t > 1.5 }
    if (k >= 1 && !fatto.current) { fatto.current = true; sfx('cupSlam'); sfx('sette'); thump(1); shake(0.9); onda([0, 0.05, 0.4], '#ffc765', 3.4); scintille([0, 0.3, 0.4], '#ffe2b0', 30, 1.2); voci.current?.a(1.2, 0.05) }
  })
  return (
    <>
      <Sala chi={FROTTOLA} umore={p >= 4 ? 'triste' : undefined} />
      <group ref={carta} scale={1.9}>
        {f && <mesh position-z={0.006}><planeGeometry args={[1, 1.6]} /><meshBasicMaterial map={f} toneMapped={false} /></mesh>}
        {r && <mesh rotation-y={Math.PI}><planeGeometry args={[1, 1.6]} /><meshBasicMaterial map={r} toneMapped={false} /></mesh>}
      </group>
    </>
  )
}
/** quanto rumore c'è nel locale, disegnato: il suono da solo non si vede */
export function Onde() {
  const p = usePassi([1500, 4200])
  return (
    <>
      <div className="pointer-events-none absolute inset-0 transition-opacity duration-500" style={{ opacity: p === 1 ? 1 : 0, background: 'radial-gradient(ellipse at 50% 45%, transparent 22%, rgb(0 0 0 / .75) 85%)' }} />
      <div className="pointer-events-none absolute inset-x-0 z-20 flex h-12 items-center justify-center gap-1" style={{ bottom: 'calc(var(--sotto) + 10px)' }}>
        {Array.from({ length: 21 }, (_, i) => <i key={i} className="w-1.5 rounded-full transition-[height] duration-200" style={{ background: 'var(--oro)', height: p === 1 ? 4 : `${22 + ((i * 47) % 70)}%`, animation: p === 1 ? 'none' : `pulse ${0.35 + ((i * 13) % 9) / 20}s ease-in-out infinite alternate` }} />)}
      </div>
    </>
  )
}

/* ---------- 31. ricercato ---------- */
export function Ricercato() {
  const alto = useAlto(), g = useRef<THREE.Group>(null), faccia = useTex('v2/busti/bot-spericolato.webp'), chiodi = useRef<(THREE.Mesh | null)[]>([])
  const foglio = usePittura(720, 1000, (c, W, H) => {
    c.fillStyle = '#e4cd9b'; c.fillRect(0, 0, W, H)
    for (let i = 0; i < 240; i++) { c.fillStyle = `rgba(${i % 2 ? '120,80,30' : '255,240,200'},.07)`; c.beginPath(); c.arc((i * 137) % W, (i * 211) % H, 6 + (i % 34), 0, 7); c.fill() }
    c.strokeStyle = '#4a2d1a'; c.lineWidth = 8; c.strokeRect(30, 30, W - 60, H - 60)
    c.fillStyle = '#3a2012'; c.textAlign = 'center'
    const r = (t: string, y: number, px: number) => { c.font = `${px}px "Lilita One", sans-serif`; c.fillText(t, W / 2, y, W - 110) }
    r('RICERCATO', 140, 110); r('Cugino All-In', 730, 76); r('per rilanci a occhi chiusi', 790, 38); r('TAGLIA: 3 BIRRE', 900, 72)
    c.fillStyle = '#c9ae76'; c.fillRect(140, 175, 440, 470); c.strokeRect(140, 175, 440, 470)
  }, [])
  usePassi([750, 1150, 1500, 2400], (k) => { if (k === 1) sfx('whoosh'); if (k === 2 || k === 3) { suono('martello'); thump(0.7); shake(0.35) } if (k === 4) suono('campana') })
  const W = alto ? 4.5 : 3.7, H = W * (1000 / 720), y = alto ? 3.4 : 3.1
  useTempo((t) => {
    const e = liscia((t - 0.4) / 0.4)
    if (g.current) { g.current.position.set((1 - e) * 5, y + (1 - e) * 3, 0); g.current.rotation.z = (1 - e) * 0.9 + (t < 1.5 && t > 0.8 ? Math.sin(t * 8) * 0.06 - 0.05 : 0) }
    chiodi.current.forEach((o, i) => { if (!o) return; const q = liscia((t - (i ? 1.4 : 1.05)) / 0.1); o.position.z = 2 - q * 1.86; o.visible = t > (i ? 1.3 : 0.95) })
  })
  return (
    <>
      <Sala chi={{ name: 'Cugino All-In', kind: 'bot', avatar: 'bot-spericolato' }} />
      <group ref={g} position={[5, y, 0]}>
        <mesh position-z={-0.12}><boxGeometry args={[W + 0.9, H + 0.7, 0.16]} /><meshStandardMaterial color="#5b3a22" roughness={0.7} /></mesh>
        <mesh><planeGeometry args={[W, H]} /><meshBasicMaterial map={foglio} toneMapped={false} /></mesh>
        {faccia && <mesh position={[0, H * 0.092, 0.02]}><planeGeometry args={[W * 0.58, W * 0.62]} /><meshBasicMaterial map={faccia} color="#d8b98a" transparent toneMapped={false} /></mesh>}
        {[-1, 1].map((l, i) => <mesh key={l} ref={(o) => void (chiodi.current[i] = o)} position={[l * W * 0.43, H * 0.46, 2]} visible={false}><sphereGeometry args={[0.11, 14, 10]} /><meshStandardMaterial color="#d9a514" metalness={0.7} roughness={0.3} /></mesh>)}
      </group>
    </>
  )
}

/* ---------- 32. il muro dei ricordi ---------- */
const FOTO: [string, string, number, number, number][] = [
  ['art/covers/scopa.webp', 'Prima scopa', -1.25, 1.35, -5], ['art/covers/briscola.webp', '120 a zero', 1.2, 1.5, 4], ['art/covers/navale.webp', 'Tutta la flotta', -1.2, -0.55, 3], ['art/covers/tombola.webp', 'Tombola di Natale', 1.25, -0.4, -4],
]
function Polaroid({ img, testo, at, gradi, quando }: { img: string; testo: string; at: V3; gradi: number; quando: number }) {
  const t = useTex(img), g = useRef<THREE.Group>(null)
  const carta = usePittura(360, 340, (c, W, H) => { c.fillStyle = '#f7f0df'; c.fillRect(0, 0, W, H); c.fillStyle = '#3a2012'; c.font = `44px ${GESSO}`; c.textAlign = 'center'; c.fillText(testo, W / 2, H - 22, W - 20) }, [])
  useTempo((s) => { if (g.current) { const e = liscia((s - quando) / 0.25); g.current.scale.setScalar(Math.max(0.001, e * (1 + (1 - e) * 1.5))); g.current.position.z = at[2] + (1 - e) * 3; g.current.rotation.z = (gradi * Math.PI) / 180 + Math.sin((s - quando) * 13) * 0.1 * Math.exp(-Math.max(0, s - quando) * 4) } })
  return (
    <group ref={g} position={at} scale={0.001}>
      <mesh><planeGeometry args={[1.95, 1.84]} /><meshBasicMaterial map={carta} toneMapped={false} /></mesh>
      {t && <mesh position={[0, 0.17, 0.01]}><planeGeometry args={[1.75, 1.3]} /><meshBasicMaterial map={t} toneMapped={false} /></mesh>}
      <mesh position={[0, 0.88, 0.06]}><sphereGeometry args={[0.07, 12, 8]} /><meshStandardMaterial color="#c43d2c" roughness={0.3} /></mesh>
    </group>
  )
}
export function Muro() {
  const alto = useAlto(), Z = -14, y = 5.2, coppa = useTex('art/trophies/coppa.webp')
  usePassi([700, 1150, 1600, 2050, 2700], (k) => { if (k < 5) { suono('scatto'); sfx('stamp', 0.35) } else { sfx('medal'); scintille([alto ? 0 : 4.4, y, Z + 1], '#ffc765', 26, 1) } })
  const medaglie = ['scopa-3', 'cappotto', 'occhio-falco']
  return (
    <>
      <Camera pos={[0, y + 0.4, Z + (alto ? 20 : 11)]} look={[0, y + (alto ? 0.4 : -0.1), Z]} />
      <group position={[0, y, Z]}>
        <mesh position-z={-0.12}><boxGeometry args={[alto ? 5.6 : 12, alto ? 7.6 : 5, 0.16]} /><meshStandardMaterial color="#5b3a22" roughness={0.7} /></mesh>
        <mesh position-z={-0.03}><planeGeometry args={[alto ? 5.3 : 11.6, alto ? 7.3 : 4.7]} /><meshStandardMaterial color="#8a6238" roughness={1} /></mesh>
        <group position={[alto ? 0 : -3, alto ? 1.35 : -0.35, 0]}>{FOTO.map(([img, testo, x, yy, gr], i) => <Polaroid key={img} img={img} testo={testo} at={[x, yy, 0.05 + i * 0.01]} gradi={gr} quando={0.6 + i * 0.45} />)}</group>
        <group position={alto ? [0, -2.2, 0.1] : [3.3, 0, 0.1]}>
          {coppa && <mesh position-x={alto ? -1.5 : 0}  position-y={alto ? 0 : 0.6}><planeGeometry args={[1.9, 1.9]} /><meshBasicMaterial map={coppa} transparent toneMapped={false} /></mesh>}
          {medaglie.map((m, i) => <Medaglia key={m} id={m} at={alto ? [0.1 + i * 0.95, 0, 0] : [(i - 1) * 1.3, -1.3, 0]} />)}
        </group>
      </group>
    </>
  )
}
function Medaglia({ id, at }: { id: string; at: V3 }) {
  const t = useTex(`art/medals/${id}.webp`)
  return t && <mesh position={at}><planeGeometry args={[0.95, 0.95]} /><meshBasicMaterial map={t} transparent toneMapped={false} /></mesh>
}

/* ---------- 33. la moviola ---------- */
export function Moviola() {
  const alto = useAlto(), g = useRef<THREE.Group>(null), colpi = useRef(0), f = useFaccia(20, 0)
  const S = 1.75
  const botto = (lento: boolean) => { sfx('cupSlam'); thump(1); shake(lento ? 0.5 : 0.8); onda([0.6, 0.05, 0.3], '#ffc765', 3); scintille([0.6, 0.2, 0.3], '#ffe2b0', 26, lento ? 0.7 : 1.1); if (lento) sfx('clutch') }
  const p = usePassi([1500, 2050], (k) => { if (k === 1) suono('indietro') })
  useTempo((t) => {
    const lento = t > 2.05, q = lento ? Math.min(1, (t - 2.05) / 2.6) : t > 1.5 ? 1 - Math.min(1, (t - 1.5) / 0.55) : Math.min(1, Math.max(0, (t - 0.4) / 0.32))
    const e = lento ? q ** 1.5 : q
    if (g.current) { g.current.position.set(0.6 + (1 - e) * 1, 0.05 + Math.sin((1 - e) * 1.57) * 3.6, 0.3 + (1 - e) * (alto ? 5 : 4)); g.current.rotation.set(-Math.PI / 2 + (1 - e) * 1.25, (1 - e) * 0.5, -0.1 + (1 - e) * 0.7) }
    if (!lento && q >= 1 && t < 1 && colpi.current === 0) { colpi.current = 1; botto(false) }
    if (lento && q >= 1 && colpi.current === 1) { colpi.current = 2; botto(true) }
  })
  return (
    <>
      <Sala mano={2} umore={p === 2 ? 'triste' : undefined} />
      {p === 2 && <Camera pos={[alto ? -4.4 : -5, 4, alto ? 9.6 : 6]} look={[0.3, 0.9, 0]} />}
      <Carte carte={[{ id: 'C3', faccia: 'C3', su: true, p: [-0.9, 0.02, -0.25], rot: -7, s: S }]} />
      <group ref={g} scale={S}>{f && <mesh><boxGeometry args={[1, 1.6, 0.02]} />{[0, 1, 2, 3, 4, 5].map((i) => i === 4 ? <meshBasicMaterial key={i} attach={`material-${i}`} map={f} toneMapped={false} /> : <meshStandardMaterial key={i} attach={`material-${i}`} color="#1c2548" />)}</mesh>}</group>
    </>
  )
}
export function MoviolaSopra() {
  const p = usePassi([1500, 2050, 5600])
  if (!p || p > 2) return null
  return (
    <div className="pointer-events-none absolute inset-2 z-20 rounded-2xl border-4" style={{ borderColor: '#fff3d6aa' }}>
      <b className="absolute left-3 top-12 flex items-center gap-2 font-display text-xl" style={{ color: '#fff3d6', textShadow: '0 2px 6px #000' }}><i className="h-3.5 w-3.5 animate-pulse rounded-full" style={{ background: '#e0412c' }} />{p === 1 ? '◀◀' : 'MOVIOLA'}</b>
      <span className="absolute right-3 top-12 font-cifre text-sm" style={{ color: '#fff3d6', textShadow: '0 2px 6px #000' }}>al rallentatore</span>
    </div>
  )
}

/* ---------- 34. si accendono le luci ---------- */
export function Apertura() {
  const alto = useAlto()
  useEffect(() => { useSala.setState({ modo: 'menu' }); return () => useSala.setState({ modo: 'tavolo' }) }, [])
  usePassi([700, 1500, 2300, 3100, 3700], (k) => { if (k <= 4) { suono('leva'); thump(0.4) } if (k === 4) shake(0.3); if (k === 5) suono('campanello') })
  return (
    <>
      <Camera pos={[0, 4.8, alto ? 18 : 11.5]} look={[0, alto ? 3.2 : 3, -4]} />
      <Compagnia />
    </>
  )
}
function Compagnia() {
  const alto = useAlto(), p = usePassi([3800])
  const dx = alto ? 2 : 3.2
  return <><Tavolo w={alto ? 6.2 : 9} d={5} />{[ZIO, PING, GLITCH].map((c, i) => <Personaggio key={i} seat={c} posto={i + 1} at={[(i - 1) * dx, -0.42, -3.4]} yaw={0} s={alto ? 0.95 : 1.2} umore={p ? 'felice' : undefined} />)}</>
}
/** il buio che se ne va un pezzo alla volta: bancone, lampada, insegna, tutto */
export function Interruttori() {
  const p = usePassi([700, 1500, 2300, 3100])
  const { w, h } = useVista()
  const zone = [[50, 62, 34, 20], [50, 36, 60, 16], [50, 14, 60, 24]]
  if (p >= 4) return null
  return (
    <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden data-m={`${w}x${h}`}>
      <defs>
        <radialGradient id="buco"><stop offset=".45" stopColor="#000" /><stop offset="1" stopColor="#fff" /></radialGradient>
        <mask id="luci"><rect width="100" height="100" fill="#fff" />{zone.slice(0, p).map(([x, y, rx, ry]) => <ellipse key={y} cx={x} cy={y} rx={rx} ry={ry} fill="url(#buco)" style={{ mixBlendMode: 'multiply' }} />)}</mask>
      </defs>
      <rect width="100" height="100" fill="#050302" opacity=".965" mask="url(#luci)" />
    </svg>
  )
}

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { sfx, thump } from '../src/core/fx'
import { shake } from '../src/play/shake'
import type { Seat } from '../src/play/useMatch'
import { Tavolo } from '../src/tre/bisca'
import { Tutte as Carte, manoDi, type CartaSpec } from '../src/tre/carte'
import { onda, scintille } from '../src/tre/effetti'
import { gesto, Personaggio } from '../src/tre/giocatori'
import { Disco } from '../src/tre/pezzi'
import { usePittura, useTex } from '../src/tre/risorse'
import { useVista, type V3 } from '../src/tre/scena'

export const ZIO: Seat = { name: 'Zio Lag', kind: 'bot', level: 'facile', avatar: 'bot-facile' }
export const PING: Seat = { name: 'Nonna Ping', kind: 'bot', level: 'medio', avatar: 'bot-medio' }
export const GLITCH: Seat = { name: 'Prof. Glitch', kind: 'bot', level: 'difficile', avatar: 'bot-difficile' }

/** a che punto siamo: 0, 1, 2... quando passano i tempi (in ms) dal montaggio */
export function usePassi(tempi: number[], fai?: (k: number) => void) {
  const [k, setK] = useState(0)
  useEffect(() => {
    const t = tempi.map((ms, i) => setTimeout(() => { setK(i + 1); fai?.(i + 1) }, ms))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return k
}
export const useAlto = () => useVista((v) => v.aspect < 0.86)
export const liscia = (k: number) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x) }
/** tempo dal montaggio, a ogni fotogramma */
export function useTempo(f: (t: number, dt: number) => void) {
  const t = useRef(0)
  useFrame((_, dt) => { const d = Math.min(dt, 0.1); t.current += d; f(t.current, d) })
}

export function Sala({ chi = ZIO, umore, mano = 0, posto = 1, s = 1.35 }: { chi?: Seat; umore?: 'felice' | 'triste' | 'fiero'; mano?: number; posto?: number; s?: number }) {
  const alto = useAlto()
  const [w, d] = alto ? [6.6, 9.4] : [12.4, 7.4]
  const at: V3 = [0, -0.42, -d / 2 - 0.95]
  const carte: CartaSpec[] = Array.from({ length: mano }, (_, i) => ({ id: `m${i}`, su: false, ...manoDi({ at, yaw: 0, s, p: posto }, i, mano) }))
  return (
    <>
      <Tavolo w={w} d={d} />
      <Personaggio seat={chi} posto={posto} at={at} yaw={0} s={s} umore={umore} />
      {mano > 0 && <Carte carte={carte} />}
    </>
  )
}

/* ---------- 1. la scopa ---------- */
const PRESE_IT = ['D7', 'C3', 'S5', 'B2']
export function Scopa() {
  const alto = useAlto()
  const g = useRef<THREE.Group>(null)
  const arrivo: V3 = alto ? [2.35, 0, 3.1] : [4.7, 0, 1.9]
  const passo = alto ? 1.5 : 1.95
  const da = alto ? -3.1 : -4.6
  const [via, setVia] = useState(0)
  const viaRef = useRef(0)
  useTempo((t) => {
    const o = g.current
    if (!o) return
    // entra dall'alto, due colpetti, poi spazza tutto verso il mazzetto di chi ha preso
    const entra = liscia((t - 0.7) / 0.45), corsa = liscia((t - 1.45) / 0.95), esce = liscia((t - 2.75) / 0.4)
    const colpetti = t > 1.1 && t < 1.45 ? Math.abs(Math.sin((t - 1.1) * 18)) * 0.25 : 0
    const x = da + corsa * (arrivo[0] - da + 0.1)
    o.position.set(x, (1 - entra) * 5 + colpetti + esce * 6, corsa * (alto ? 1.4 : 0.8))
    o.rotation.set(-0.25, 0, 0.3 - corsa * 0.55 + Math.sin(t * 13) * 0.07 * corsa * (1 - corsa) * 4)
    o.visible = t > 0.6 && esce < 1
    const n = PRESE_IT.filter((_, i) => x > posX(i) - 0.55).length
    if (n > viaRef.current && corsa > 0) {
      viaRef.current = n
      setVia(n)
      sfx('take', 0.5)
      scintille([posX(n - 1), 0.1, 0], '#ffe2b0', 7, 0.6)
    }
  })
  usePassi([1100, 1280, 1450, 2500], (k) => { if (k < 3) sfx('hop', 0.6); if (k === 3) sfx('whoosh'); if (k === 4) { sfx('scopa'); shake(0.4) } })
  const posX = (i: number) => (i - 1.5) * passo
  const carte: CartaSpec[] = PRESE_IT.map((c, i) => via > i
    ? { id: c, faccia: c, su: false, p: [arrivo[0], 0.02 + i * 0.03, arrivo[2]], rot: i * 7 - 12, s: 1.2 }
    : { id: c, faccia: c, su: true, p: [posX(i), 0.02, 0], rot: ((i * 13) % 7) - 3, s: alto ? 1.4 : 1.75 })
  return (
    <>
      <Sala mano={2} umore={via === 4 ? 'triste' : undefined} />
      <Carte carte={carte} />
      <group ref={g} visible={false} scale={alto ? 0.95 : 1.15}><Ramazza /></group>
    </>
  )
}
function Ramazza() {
  const setole = useMemo(() => Array.from({ length: 70 }, (_, i) => { const k = (i % 14) / 13 - 0.5, r = Math.floor(i / 14) / 4 - 0.5; return { x: r * 0.34, z: k * 1.9, i } }), [])
  return (
    <group>
      <mesh position={[0, 3.1, 0]}><cylinderGeometry args={[0.075, 0.085, 4.4, 14]} /><meshStandardMaterial color="#b5793f" roughness={0.6} /></mesh>
      <mesh position={[0, 5.3, 0]}><sphereGeometry args={[0.11, 14, 10]} /><meshStandardMaterial color="#c43d2c" roughness={0.5} /></mesh>
      <mesh position={[0, 0.98, 0]}><boxGeometry args={[0.42, 0.26, 1.9]} /><meshStandardMaterial color="#7c5a3c" roughness={0.55} /></mesh>
      <mesh position={[0, 0.83, 0]}><boxGeometry args={[0.44, 0.07, 1.94]} /><meshStandardMaterial color="#c43d2c" roughness={0.6} /></mesh>
      {setole.map((s) => <mesh key={s.i} position={[s.x * 1.25, 0.42, s.z * 1.06]} rotation={[s.z * -0.16, 0, s.x * 0.5]}><cylinderGeometry args={[0.05, 0.028, 0.86, 5]} /><meshStandardMaterial color={['#d8cd95', '#c9ba7c', '#e6dcab'][s.i % 3]} roughness={0.85} /></mesh>)}
    </group>
  )
}

/* ---------- 2. la spizzicata ---------- */
export function Spizzica({ tira }: { /** quanto tira il dito (0-1); null = si muove da sola */ tira: number | null }) {
  const alto = useAlto()
  const faccia = useTex('v2/carte/pop-full.webp'), retri = useTex('v2/carte/retri.webp')
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(1, 1.6, 14, 46); g.userData.base = (g.attributes.position.array as Float32Array).slice(); return g }, [])
  const taglio = (t: THREE.Texture | null, i: number, col: number, rig: number, specchia = false) => {
    if (!t) return null
    const c = t.clone()
    c.wrapS = THREE.RepeatWrapping
    c.repeat.set((specchia ? -1 : 1) / col, 1 / rig)
    c.offset.set(((i % col) + (specchia ? 1 : 0)) / col, 1 - (Math.floor(i / col) + 1) / rig)
    return c
  }
  // D7: seme D = 1, valore 7
  const f = useMemo(() => taglio(faccia, 16, 8, 5, true), [faccia]), r = useMemo(() => taglio(retri, 0, 5, 2), [retri])
  const tondo = usePittura(200, 320, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(1, 1, W - 2, H - 2, 18); c.fill() }, [])
  const k = useRef(0), fatto = useRef(false), g = useRef<THREE.Group>(null)
  const [aperta, setAperta] = useState(false)
  useTempo((t, dt) => {
    // da sola: prova, ci ripensa, tira ancora un po', poi si gira
    const sola = t < 0.8 ? 0 : t < 2 ? liscia((t - 0.8) / 1.2) * 0.4 : t < 2.7 ? 0.4 - liscia((t - 2) / 0.7) * 0.18 : t < 4.4 ? 0.22 + liscia((t - 2.7) / 1.7) * 0.56 : 1
    const meta = fatto.current ? 1 : (tira ?? sola)
    k.current += (meta - k.current) * (1 - Math.exp(-dt * 12))
    if (k.current > 0.9 && !fatto.current) { fatto.current = true; setAperta(true); sfx('sette'); shake(0.4); scintille([0, 1.4, alto ? 3 : 2.6], '#ffc765', 26, 1) }
    const o = g.current
    if (o) {
      const trema = (1 - Math.abs(k.current - 0.6) * 2) * 0.012
      o.position.x = fatto.current ? 0 : Math.sin(t * 31) * Math.max(0, trema)
      o.rotation.y += ((fatto.current ? Math.PI : 0) - o.rotation.y) * (1 - Math.exp(-dt * 9))
    }
    // la carta si arrotola dal bordo basso attorno a un cilindro: sotto si legge la faccia poco alla volta
    const p = geo.attributes.position.array as Float32Array, b = geo.userData.base as Float32Array
    const R = 0.17, linea = -0.82 + (fatto.current ? 0 : k.current) * 1.05
    for (let i = 0; i < p.length; i += 3) {
      const x = b[i], y = b[i + 1], d = linea + x * 0.16 - y
      if (d <= 0 || fatto.current) { p[i + 1] = y; p[i + 2] = 0 }
      else if (d < Math.PI * R) { p[i + 1] = linea + x * 0.16 - Math.sin(d / R) * R; p[i + 2] = R - Math.cos(d / R) * R }
      else { p[i + 1] = linea + x * 0.16 + (d - Math.PI * R); p[i + 2] = 2 * R }
    }
    geo.attributes.position.needsUpdate = true
    geo.computeVertexNormals()
  })
  return (
    <>
      <Sala chi={GLITCH} mano={2} umore={aperta ? 'triste' : undefined} />
      <Carte carte={[{ id: 'S-10', faccia: 'S10', su: true, p: alto ? [-1.6, 0.02, 0.4] : [-2.4, 0.02, 0.6], rot: 6, s: alto ? 1.5 : 1.7 }]} />
      <group position={[0, alto ? 1.5 : 1.45, alto ? 3 : 2.6]} rotation-x={alto ? -0.62 : -0.45} scale={alto ? 2.1 : 1.8}>
        <group ref={g}>
          {r && <mesh geometry={geo}><meshBasicMaterial map={r} alphaMap={tondo} alphaTest={0.5} toneMapped={false} side={THREE.FrontSide} /></mesh>}
          {f && <mesh geometry={geo}><meshBasicMaterial map={f} alphaMap={tondo} alphaTest={0.5} toneMapped={false} side={THREE.BackSide} /></mesh>}
        </group>
      </group>
    </>
  )
}

/* ---------- 3. il brindisi ---------- */
export function Brindisi() {
  const alto = useAlto()
  const a = useRef<THREE.Group>(null), b = useRef<THREE.Group>(null), battuto = useRef(false)
  const z = alto ? 1.4 : 1.6, y = alto ? 1.4 : 1.1
  useTempo((t) => {
    const k = liscia((t - 0.5) / 0.6), ind = Math.sin(Math.min(1, Math.max(0, (t - 1.15) / 0.3)) * Math.PI) * 0.5
    const urto = t > 1.55 ? Math.exp(-(t - 1.55) * 5) * Math.cos((t - 1.55) * 26) : 0
    const dist = 6 - k * 4.5 + ind - liscia((t - 1.38) / 0.17) * 0.6
    for (const [o, l] of [[a.current, -1], [b.current, 1]] as const) {
      if (!o) continue
      o.position.set(l * (dist + Math.abs(urto) * 0.12), y - (1 - k) * 1.5, z)
      o.rotation.z = l * (0.1 + liscia((t - 1.38) / 0.17) * 0.22 + urto * 0.08)
    }
    if (t > 1.55 && !battuto.current) {
      battuto.current = true
      sfx('coinLand'); thump(0.8); shake(0.45)
      scintille([0, y + 2.2, z], '#fff3d6', 34, 1.15); scintille([0, y + 2.1, z], '#ffc765', 16, 0.9)
    }
  })
  const p = usePassi([1700])
  return (
    <>
      <Sala umore={p ? 'felice' : undefined} />
      <group ref={a} position={[-9, 0, z]}><Boccale /></group>
      <group ref={b} position={[9, 0, z]} rotation-y={Math.PI}><Boccale /></group>
    </>
  )
}
export function Boccale() {
  const fluido = useRef<THREE.Group>(null)
  useTempo((t) => { if (fluido.current) { const u = t > 1.55 ? Math.exp(-(t - 1.55) * 2.4) : 0; fluido.current.rotation.z = Math.sin(t * 13) * 0.16 * u; fluido.current.position.y = u * 0.09 * Math.abs(Math.sin(t * 11)) } })
  return (
    <group scale={1.5}>
      <mesh position={[0, 0.72, 0]}><cylinderGeometry args={[0.56, 0.52, 1.3, 28]} /><meshStandardMaterial color="#e08a1e" emissive="#b45c08" emissiveIntensity={0.55} roughness={0.25} /></mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <mesh key={i} position={[Math.cos(i * 0.785) * 0.57, 0.75, Math.sin(i * 0.785) * 0.57]}><capsuleGeometry args={[0.075, 0.95, 4, 8]} /><meshStandardMaterial color="#ffcf7a" transparent opacity={0.5} roughness={0.1} /></mesh>)}
      <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.66, 0.62, 1.62, 28, 1, true]} /><meshStandardMaterial color="#fff6e0" transparent opacity={0.17} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.63, 0.6, 0.14, 28]} /><meshStandardMaterial color="#f7e3bd" transparent opacity={0.75} roughness={0.1} /></mesh>
      <group ref={fluido}>
        {Array.from({ length: 15 }, (_, i) => { const r = i ? (i < 6 ? 0.24 : 0.46) : 0, k = i < 6 ? i * 1.257 : i * 0.698; return <mesh key={i} position={[Math.cos(k) * r, 1.46 + ((i * 7) % 5) * 0.03, Math.sin(k) * r]}><sphereGeometry args={[0.23, 14, 10]} /><meshStandardMaterial color="#fff6e2" emissive="#e8d9b8" emissiveIntensity={0.35} roughness={0.9} /></mesh> })}
      </group>
      <mesh position={[-0.78, 0.8, 0]} rotation-z={0}><torusGeometry args={[0.36, 0.09, 12, 26]} /><meshStandardMaterial color="#ffe9c0" transparent opacity={0.6} roughness={0.1} /></mesh>
    </group>
  )
}

/* ---------- 4. la lavagna ---------- */
const RIGHE: [string, string, string][] = [['Carte', '1', '0'], ['Denari', '0', '1'], ['Settebello', '1', '0'], ['Primiera', '1', '0'], ['Scope', '2', '1']]
export function Lavagna() {
  const alto = useAlto()
  const tela = usePittura(1024, 1180, (c) => base(c), [])
  const g = useRef<THREE.Group>(null), scritto = useRef(-1), gesso = useRef<THREE.Group>(null)
  const W = alto ? 5.4 : 5.6, H = W * 1.152
  useTempo((t) => {
    const cade = liscia((t - 0.3) / 0.5), rim = t > 0.8 ? Math.exp(-(t - 0.8) * 4) * Math.sin((t - 0.8) * 14) * 0.05 : 0
    if (g.current) { g.current.position.y = (alto ? 3.5 : 3.2) + (1 - cade) * 9; g.current.rotation.z = rim }
    const fatto = Math.min(1, Math.max(0, (t - 1) / 4.2))
    const n = Math.floor(fatto * 300)
    if (n !== scritto.current) {
      const c = (tela.image as HTMLCanvasElement).getContext('2d')!
      base(c)
      const at = scrivi(c, fatto)
      tela.needsUpdate = true
      if (gesso.current) { gesso.current.visible = fatto > 0 && fatto < 1; gesso.current.position.set((at[0] / 1024 - 0.5) * W, (0.5 - at[1] / 1180) * H, 0.16) }
      if (n % 9 === 0 && fatto < 1 && fatto > 0) sfx('hop', 0.12)
      scritto.current = n
    }
  })
  const p = usePassi([5400], () => { sfx('stamp', 0.6); shake(0.3) })
  return (
    <>
      <Sala umore={p ? 'triste' : undefined} mano={0} />
      <group ref={g} position={[0, 12, alto ? -0.6 : -0.4]} rotation-x={-0.12}>
        {[-1, 1].map((l) => <mesh key={l} position={[l * W * 0.36, H / 2 + 3, 0]}><cylinderGeometry args={[0.035, 0.035, 6, 8]} /><meshStandardMaterial color="#b98a45" metalness={0.6} roughness={0.4} /></mesh>)}
        <mesh position={[0, 0, -0.08]}><boxGeometry args={[W + 0.5, H + 0.5, 0.16]} /><meshStandardMaterial color="#8a5229" roughness={0.6} /></mesh>
        <mesh position={[0, 0, 0.01]}><planeGeometry args={[W, H]} /><meshBasicMaterial map={tela} toneMapped={false} /></mesh>
        <group ref={gesso} visible={false}><mesh rotation-z={-0.7} position={[0.2, 0.22, 0]}><cylinderGeometry args={[0.07, 0.06, 0.62, 10]} /><meshStandardMaterial color="#fffdf4" roughness={0.9} /></mesh></group>
      </group>
    </>
  )
}
function base(c: CanvasRenderingContext2D) {
  c.fillStyle = '#23352b'; c.fillRect(0, 0, 1024, 1180)
  // aloni del cancellino
  for (let i = 0; i < 9; i++) { c.strokeStyle = `rgba(230,240,225,${0.018 + (i % 3) * 0.012})`; c.lineWidth = 90; c.beginPath(); c.moveTo(-40, 90 + i * 135); c.quadraticCurveTo(500, 20 + i * 135 + (i % 2) * 130, 1070, 130 + i * 125); c.stroke() }
}
function scrivi(c: CanvasRenderingContext2D, k: number): [number, number] {
  const pezzi: { t: string; x: number; y: number; px: number; col: string; fine?: boolean }[] = [
    { t: 'Noi', x: 560, y: 150, px: 104, col: '#bfe6cc' }, { t: 'Loro', x: 770, y: 150, px: 104, col: '#ffc1a6' },
    ...RIGHE.flatMap(([a, b, d], i) => [{ t: a, x: 70, y: 310 + i * 130, px: 104, col: '#f4f1e4' }, { t: b, x: 610, y: 310 + i * 130, px: 118, col: '#bfe6cc' }, { t: d, x: 830, y: 310 + i * 130, px: 118, col: '#ffc1a6' }]),
    { t: '5', x: 600, y: 1090, px: 200, col: '#ffe08a' }, { t: '2', x: 815, y: 1090, px: 200, col: '#ffc1a6' },
  ]
  let resta = k * (pezzi.length + 1.5), at: [number, number] = [80, 80]
  c.textBaseline = 'alphabetic'
  for (const [i, p] of pezzi.entries()) {
    if (resta <= 0) break
    // prima dei totali si tira la riga
    if (i === pezzi.length - 2) {
      const q = Math.min(1, resta / 1.5); c.strokeStyle = '#f4f1e4'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(80, 905); c.lineTo(80 + 860 * q, 899); c.stroke()
      if (q < 1) return [80 + 860 * q, 899]
      resta -= 1.5
    }
    if (resta <= 0) break
    const q = Math.min(1, resta)
    c.font = `${p.px}px Gesso, cursive`
    const w = c.measureText(p.t).width
    c.save(); c.beginPath(); c.rect(p.x - 10, p.y - p.px * 1.1, (w + 24) * q, p.px * 1.5); c.clip()
    c.fillStyle = p.col; c.globalAlpha = 0.92; c.fillText(p.t, p.x, p.y)
    // grana del gesso
    c.globalAlpha = 0.5; c.fillStyle = '#23352b'
    for (let j = 0; j < 46; j++) c.fillRect(p.x + ((j * 97) % Math.max(1, w)), p.y - ((j * 53) % p.px), 3, 2)
    c.restore()
    at = [p.x + w * q, p.y - p.px * (0.3 + 0.25 * Math.sin(k * 900))]
    resta -= 1
  }
  return at
}

/* ---------- 5. il taglio di briscola, uno per seme ---------- */
const SEMI = [{ c: 'S3', nome: 'Spade' }, { c: 'B3', nome: 'Bastoni' }, { c: 'C3', nome: 'Coppe' }, { c: 'D3', nome: 'Denari' }]
export function Taglio({ seme }: { seme: number }) {
  const alto = useAlto()
  const S = alto ? 1.75 : 1.84
  const p = usePassi([500, 1050, 2600], (k) => { if (k === 2) { sfx(['whoosh', 'cupSlam', 'splash', 'chips'][seme] as never); thump(0.9); shake(seme === 1 ? 0.75 : 0.4); onda([0.5, 0.05, 0.2], ['#cfeaf5', '#e0b070', '#ff9a7a', '#ffc765'][seme], 2.4) } })
  const vinta = seme === 0 ? 'C1' : 'S1'
  const carte: CartaSpec[] = [
    { id: 'v', faccia: vinta, su: true, p: p >= 2 && seme !== 2 ? [alto ? -1.25 : -1.7, 0.02, -0.5] : [-0.75, 0.02, -0.35], rot: p >= 2 ? (seme === 1 ? 38 : 18) : -5, s: S, spenta: p >= 2 },
    { id: 'b', faccia: SEMI[seme].c, su: true, p: p >= 1 ? [0.55, 0.05, 0.25] : [0, 0.4, 7.5], rot: 5, s: S, peso: 0.8, da: [0, 0.4, 8], luce: p >= 2 ? '#ffc765' : null },
  ]
  return (
    <>
      <Sala mano={2} umore={p >= 3 ? 'triste' : undefined} />
      <Carte carte={carte} />
      {p >= 2 && [<Fendente key="s" />, <Randello key="b" />, <Vino key="c" />, <Monete key="d" />][seme]}
    </>
  )
}
export const NOMI_SEMI = SEMI.map((s) => s.nome)
/** spade: un colpo di lama che attraversa il tavolo */
function Fendente() {
  const m = useRef<THREE.Mesh>(null), l = useRef<THREE.Mesh>(null)
  useTempo((t) => {
    const k = Math.min(1, t / 0.28)
    for (const [o, z] of [[m.current, 1], [l.current, 0.35]] as const) if (o) { o.scale.set(liscia(k), z * Math.max(0.001, 1 - liscia((t - 0.2) / 0.5)), 1); (o.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - Math.max(0, t - 0.2) / 0.5) }
    if (t < 0.25) scintille([-2.6 + k * 5.2, 0.15, -1.3 + k * 2], '#dff4ff', 2, 0.7)
  })
  const forma = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-3.4, 0); s.quadraticCurveTo(0, 0.42, 3.4, 0); s.quadraticCurveTo(0, -0.16, -3.4, 0); return new THREE.ShapeGeometry(s, 24) }, [])
  return (
    <group position={[-0.1, 0.35, -0.1]} rotation={[-Math.PI / 2, 0, -0.42]}>
      <mesh ref={m} geometry={forma} renderOrder={9}><meshBasicMaterial color="#8fd8f5" transparent depthTest={false} toneMapped={false} /></mesh>
      <mesh ref={l} geometry={forma} renderOrder={10}><meshBasicMaterial color="#ffffff" transparent depthTest={false} toneMapped={false} /></mesh>
    </group>
  )
}
/** bastoni: una randellata, e il tavolo salta */
function Randello() {
  const g = useRef<THREE.Group>(null)
  useTempo((t) => { if (g.current) { g.current.rotation.z = -0.2 + Math.max(0, 1 - t / 0.1) * 1.3 + liscia((t - 0.55) / 0.35) * 1.6; g.current.visible = t < 0.9 } })
  return (
    <group ref={g} position={[3.4, 0.4, -0.5]}>
      <mesh position={[-2.1, 0.2, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.34, 0.16, 4, 12]} /><meshStandardMaterial color="#6b5236" roughness={0.9} /></mesh>
      {[-3.4, -2.6, -1.7].map((x, i) => <mesh key={x} position={[x, 0.2 + (i % 2 ? 0.27 : -0.1), i % 2 ? 0.1 : 0.27]}><sphereGeometry args={[0.13, 10, 8]} /><meshStandardMaterial color="#4d3a26" roughness={0.9} /></mesh>)}
    </group>
  )
}
/** coppe: la coppa trabocca e l'onda spinge via la carta */
function Vino() {
  const m = useRef<THREE.InstancedMesh>(null)
  const gocce = useMemo(() => Array.from({ length: 90 }, (_, i) => { const a = i * 2.399, v = 1.1 + ((i * 37) % 50) / 22; return { x: Math.cos(a) * v, z: Math.sin(a) * v * 0.8, y: 3 + ((i * 53) % 40) / 13, r: 0.05 + ((i * 29) % 10) / 90 } }), [])
  const o = useMemo(() => new THREE.Object3D(), []), macchia = useRef<THREE.Mesh>(null)
  useTempo((t) => {
    gocce.forEach((g, i) => { const y = 0.3 + g.y * t - 5.2 * t * t; o.position.set(0.5 + g.x * t * 1.5, Math.max(0.03, y), 0.2 + g.z * t * 1.5); const s = y < 0 ? Math.max(0, 1 - (t - 0.8) * 1.4) : 1; o.scale.set(g.r * s, g.r * s * (y < 0 ? 0.3 : 1.25), g.r * s); o.updateMatrix(); m.current?.setMatrixAt(i, o.matrix) })
    if (m.current) m.current.instanceMatrix.needsUpdate = true
    if (macchia.current) { macchia.current.scale.setScalar(0.4 + liscia(t / 0.6) * 2.1); (macchia.current.material as THREE.MeshBasicMaterial).opacity = 0.6 * Math.max(0, 1 - Math.max(0, t - 0.6) / 1) }
  })
  return (
    <>
      <mesh ref={macchia} position={[0.5, 0.035, 0.2]} rotation-x={-Math.PI / 2}><circleGeometry args={[1, 40]} /><meshBasicMaterial color="#8e1f2a" transparent depthWrite={false} /></mesh>
      <instancedMesh ref={m} args={[undefined, undefined, gocce.length]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6e1526" emissive="#4a0a16" emissiveIntensity={0.6} roughness={0.15} /></instancedMesh>
    </>
  )
}
/** denari: le monete saltano fuori dalla carta e ballano sul panno */
function Monete() { return <Pioggia n={34} da={[0.5, 0.2, 0.2]} colore="#d9a514" lato="#b98200" r={0.2} su={5.4} largo={1.5} /> }
export function Pioggia({ n, da, colore, lato, r, su, largo, cade, palle }: { /** palline invece di monete */ palle?: boolean; n: number; da: V3; colore: string; lato: string; r: number; su: number; largo: number; cade?: boolean }) {
  const m = useRef<THREE.InstancedMesh>(null)
  const o = useMemo(() => new THREE.Object3D(), [])
  const c = useMemo(() => new THREE.Color(), [])
  const l = useMemo(() => Array.from({ length: n }, (_, i) => { const a = i * 2.399, q = 0.35 + ((i * 41) % 60) / 60; return cade
    ? { p: new THREE.Vector3(((i * 0.618) % 1 - 0.5) * largo * 2, 6 + ((i * 37) % 50) / 7, -2.6 + ((i * 53) % 60) / 11), v: new THREE.Vector3(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.4), w: 5 + (i % 5) * 2, g: 0, fermo: false, asse: a }
    : { p: new THREE.Vector3(...da), v: new THREE.Vector3(Math.cos(a) * q * largo * 1.6, su * (0.7 + ((i * 29) % 30) / 70), Math.sin(a) * q * largo * 1.25), w: 9 + (i % 5) * 2, g: 0, fermo: false, asse: a } }), [n]) // eslint-disable-line react-hooks/exhaustive-deps
  const suoni = useRef(0)
  useEffect(() => { const im = m.current; if (!im || !cade) return; const col = ['#8e2418', '#c99a35', '#2f5f40', '#d8c8a0', '#b06a1c']; l.forEach((_, i) => im.setColorAt(i, c.set(col[i % 5]))); if (im.instanceColor) im.instanceColor.needsUpdate = true }, [l, c, cade])
  useTempo((_, dt) => {
    l.forEach((x, i) => {
      if (!x.fermo) {
        x.v.y -= 13 * dt; x.p.addScaledVector(x.v, dt); x.g += x.w * dt
        if (x.p.y < 0.06 && x.v.y < 0) { x.p.y = 0.06; x.v.set(x.v.x * 0.6, -x.v.y * 0.42, x.v.z * 0.6); x.w *= 0.6; if (suoni.current++ % 6 === 0) sfx('hop', 0.25); if (x.v.y < 0.7) { x.fermo = true; x.g = 0 } }
      }
      o.position.copy(x.p); o.rotation.set(Math.sin(x.asse) * x.g, x.asse, Math.cos(x.asse) * x.g); o.updateMatrix(); m.current?.setMatrixAt(i, o.matrix)
    })
    if (m.current) m.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={m} args={[undefined, undefined, n]} frustumCulled={false}>{palle ? <sphereGeometry args={[r, 18, 14]} /> : <cylinderGeometry args={cade ? [r * 0.8, r, r * 0.55, 21] : [r, r, r * 0.28, 24]} />}<meshStandardMaterial color={cade ? '#fff' : colore} emissive={cade ? '#000' : lato} emissiveIntensity={0.5} metalness={0.35} roughness={0.32} /></instancedMesh>
}

/* ---------- 6. il pugno sul tavolo ---------- */
export function Pugno() {
  const alto = useAlto()
  const p = usePassi([900, 1250, 1500, 1720], (k) => { if (k === 1) gesto(1, 'pugno'); if (k === 2) { thump(1); sfx('cupSlam'); shake(0.85); onda([0, 0.05, -2.2], '#ffc765', 3); scintille([0, 0.2, -2.4], '#ffe2b0', 18, 0.9) } })
  const su = p === 2 ? 1 : p === 3 ? 0.35 : 0
  const ids = ['C5', 'S8', 'B6', 'D2']
  const carte: CartaSpec[] = ids.map((c, i) => ({ id: c, faccia: c, su: true, p: [(i - 1.5) * (alto ? 1.5 : 2.1), 0.02 + su * (0.75 + (i % 3) * 0.3), (i % 2 ? 0.5 : -0.3) + (p >= 2 ? (i % 2 ? 0.22 : 0.12) : 0)], rot: (i * 7 - 9) + (p >= 2 ? (i % 2 ? 17 : -21) : 0), s: alto ? 1.35 : 1.7 }))
  return (
    <>
      <Sala umore={p >= 4 ? 'triste' : undefined} mano={0} />
      <Carte carte={carte} />
    </>
  )
}

/* ---------- 7. le porte del locale ---------- */
export function Porte() {
  const a = useRef<THREE.Group>(null), b = useRef<THREE.Group>(null), g = useRef<THREE.Group>(null)
  const legno = usePittura(512, 1024, (c, W, H) => {
    c.fillStyle = '#7a4726'; c.fillRect(0, 0, W, H)
    for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(${i % 2 ? '40,18,6' : '190,120,70'},.16)`; c.lineWidth = 2 + (i % 4); c.beginPath(); c.moveTo((i * 47) % W, 0); c.bezierCurveTo((i * 47) % W + 20, H * 0.3, (i * 47) % W - 24, H * 0.6, (i * 47) % W + 8, H); c.stroke() }
    c.lineWidth = 34; c.strokeStyle = '#5a3018'; c.strokeRect(17, 17, W - 34, H - 34); c.strokeRect(60, 540, W - 120, H - 610)
    // stecche inclinate, come le porte dei saloon
    for (let y = 80; y < 500; y += 46) { c.fillStyle = '#4a2611'; c.fillRect(60, y + 26, W - 120, 14); c.fillStyle = '#a5683a'; c.fillRect(60, y, W - 120, 26) }
  }, [])
  useTempo((t) => {
    // spinta, poi le ante vanno avanti e indietro sempre meno
    const k = t < 0.9 ? 0 : 1.75 * (1 - Math.exp(-(t - 0.9) * 1.7) * Math.cos((t - 0.9) * 2.9))
    if (a.current && b.current) { a.current.rotation.y = k; b.current.rotation.y = -k }
    const v = useVista.getState()
    if (g.current) {
      const D = 4.2 - liscia((t - 1.3) / 1.7) * 4.8, h = 2 * 4.2 * Math.tan((v.fov * Math.PI) / 360), w = h * v.aspect
      const dir = new THREE.Vector3(...v.look).sub(new THREE.Vector3(...v.pos)).normalize()
      g.current.position.set(...v.pos).addScaledVector(dir, D)
      g.current.lookAt(new THREE.Vector3(...v.pos).addScaledVector(dir, -20))
      g.current.scale.set(w * 0.53, h * 1.06, 1)
      g.current.visible = D > 0.6
    }
  })
  usePassi([900, 1500], (k) => { if (k === 1) { sfx('whoosh'); thump(0.6) } else sfx('coin', 0.4) })
  const anta = (l: number) => (
    <group position={[-l * 0.5, 0, 0]}>
      <mesh><boxGeometry args={[1, 1, 0.07]} /><meshBasicMaterial map={legno} toneMapped={false} /></mesh>
      <mesh position={[-l * 0.4, -0.02, 0.05]}><planeGeometry args={[0.05, 0.13]} /><meshBasicMaterial color="#ffc765" toneMapped={false} /></mesh>
    </group>
  )
  return (
    <>
      <Sala mano={3} />
      <group ref={g} renderOrder={50}>
        <group ref={a} position={[-1, 0, 0]}><group scale={[-1, 1, 1]}>{anta(1)}</group></group>
        <group ref={b} position={[1, 0, 0]}>{anta(1)}</group>
      </group>
    </>
  )
}

/* ---------- 8. tappi al posto dei coriandoli ---------- */
export function Tappi() {
  const p = usePassi([500, 900], (k) => k === 1 && sfx('win' as never))
  return (
    <>
      <Sala chi={PING} umore={p ? 'felice' : undefined} />
      {p >= 1 && <Pioggia n={64} da={[0, 0, 0]} colore="#fff" lato="#000" r={0.27} su={0} largo={useVista.getState().aspect < 0.86 ? 3 : 6} cade />}
    </>
  )
}

/* ---------- 9. gettoni e pedine nel tema del bar ---------- */
export function Gettoni() {
  const alto = useAlto()
  const n = (testo: string, fondo: string, bordo: string, segno: string) => (c: CanvasRenderingContext2D) => {
    c.fillStyle = fondo; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill()
    c.strokeStyle = bordo; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(128, 128, 88, 0, 7); c.stroke()
    c.font = '110px "Lilita One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = segno; c.fillText(testo, 128, 138)
  }
  const avorio = usePittura(256, 256, n('N', '#f0deb4', '#a8713f', '#8a4a24'), []), rosso = usePittura(256, 256, n('N', '#b0301f', '#ffc765', '#ffc765'), [])
  const Nuovo = ({ t, l }: { t: THREE.Texture; l: string }) => (
    <group>
      <mesh position-y={0.14}><cylinderGeometry args={[0.62, 0.64, 0.28, 40]} /><meshStandardMaterial color={l} roughness={0.5} /></mesh>
      <mesh position-y={0.285} rotation-x={-Math.PI / 2}><circleGeometry args={[0.61, 40]} /><meshBasicMaterial map={t} toneMapped={false} /></mesh>
    </group>
  )
  const g = useRef<THREE.Group>(null)
  useTempo((t) => g.current?.children.forEach((o, i) => { o.position.y = Math.max(0, 4 - Math.max(0, t - 0.3 - i * 0.12) * 11); o.rotation.y = Math.sin(t * 0.8 + i) * 0.14 }))
  const dx = alto ? 1.5 : 2.6, dz = 1.65
  return (
    <>
      <Sala />
      <group ref={g} position={[0, 0.02, alto ? -0.4 : 0]}>
        {[0, 1, 2, 3].map((i) => <group key={i} position={[-dx + (i % 2 ? 0.75 : -0.75) * (alto ? 0.9 : 1), 0, (i < 2 ? -0.5 : 0.5) * dz]}><Disco tipo={(i + (i > 1 ? 1 : 0)) % 2 ? 'magenta' : 'ciano'} r={0.62} h={0.28} /></group>)}
        {[0, 1, 2, 3].map((i) => <group key={i + 4} position={[dx + (i % 2 ? 0.75 : -0.75) * (alto ? 0.9 : 1), 0, (i < 2 ? -0.5 : 0.5) * dz]}><Nuovo t={(i + (i > 1 ? 1 : 0)) % 2 ? rosso : avorio} l={(i + (i > 1 ? 1 : 0)) % 2 ? '#7a1c12' : '#c9a874'} /></group>)}
      </group>
    </>
  )
}

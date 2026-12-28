import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Presa } from './mani'
import { texAlone, usePittura } from './risorse'

/**
 * Ognuno col suo vizio: quello che i personaggi tengono davvero tra le dita quando hanno le mani libere.
 * Sono disegni con lo stesso tratto dei personaggi: stanno davanti al petto e dietro alle dita, che si ridisegnano sopra.
 */
export type Vizio = 'birra' | 'maglia' | 'cubo' | 'moneta' | 'camomilla' | 'gettoni' | 'mazzo' | 'bibita' | 'dado' | 'bicchiere'
const VIZI: Record<string, Vizio> = {
  'bot-facile': 'birra', 'bot-medio': 'maglia', 'bot-difficile': 'cubo', 'bot-bugiardo': 'moneta', 'bot-prudente': 'camomilla', 'bot-spericolato': 'gettoni', 'don-fiches': 'mazzo',
  a1: 'bibita', a2: 'dado', a3: 'moneta', a4: 'gettoni', a5: 'cubo', a6: 'birra', a7: 'mazzo', a8: 'gettoni', a9: 'bibita', a10: 'dado', a11: 'bibita', a12: 'moneta', a13: 'camomilla', a14: 'birra', a15: 'mazzo', a16: 'gettoni',
}
export const vizioDi = (id: string): Vizio => VIZI[id] ?? 'bibita'
/** si porta alla bocca */
export const SI_BEVE = new Set<Vizio>(['birra', 'camomilla', 'bibita'])

/** scritto dal personaggio a ogni fotogramma */
export interface Mestiere {
  /** 0 = messo via, 1 = in mano */
  vis: number
  /** 0-1: quanto è vicino alla bocca */
  sorso: number
  t: number
}
export const nuovoMestiere = () => ({ vis: 0, sorso: 0, t: 0, prossimo: 5 + Math.random() * 9, fino: -1, da: 0, libero: 0 })

type G = CanvasRenderingContext2D
const INK = '#1c100c'
const tratto = (g: G, w = 7) => { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke() }
const sfuma = (g: G, x0: number, y0: number, x1: number, y1: number, c: string[]) => { const s = g.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => s.addColorStop(i / (c.length - 1), k)); return s }

function birra(g: G) {
  g.beginPath(); g.ellipse(184, 142, 36, 46, 0, 0, 7); g.lineWidth = 30; g.strokeStyle = INK; g.stroke(); g.lineWidth = 17; g.strokeStyle = '#d9c7a4'; g.stroke()
  g.beginPath(); g.moveTo(54, 66); g.lineTo(62, 232); g.quadraticCurveTo(116, 250, 170, 232); g.lineTo(178, 66); g.closePath()
  g.fillStyle = sfuma(g, 54, 0, 178, 0, ['#a8600f', '#e6a02c', '#f3bd4e', '#c97a18']); g.fill()
  for (const x of [84, 116, 148]) { g.beginPath(); g.roundRect(x - 9, 98, 18, 112, 9); g.fillStyle = 'rgba(255,232,170,.42)'; g.fill() }
  g.beginPath(); g.moveTo(54, 66); g.lineTo(62, 232); g.quadraticCurveTo(116, 250, 170, 232); g.lineTo(178, 66); tratto(g)
  const s = [[62, 60, 23], [94, 46, 27], [130, 44, 28], [164, 58, 24], [112, 64, 28], [74, 82, 15], [150, 78, 17]]
  for (const [x, y, r] of s) { g.beginPath(); g.arc(x, y, r, 0, 7); tratto(g, 9) }
  for (const [x, y, r] of s) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fbf1dc'; g.fill() }
  g.beginPath(); g.arc(94, 54, 17, 3.4, 5.4); g.strokeStyle = '#e2cfa9'; g.lineWidth = 5; g.stroke()
}
function camomilla(g: G) {
  g.beginPath(); g.ellipse(128, 218, 104, 21, 0, 0, 7); g.fillStyle = '#e6d9bf'; g.fill(); tratto(g)
  g.beginPath(); g.ellipse(196, 146, 30, 30, 0, 0, 7); g.lineWidth = 25; g.strokeStyle = INK; g.stroke(); g.lineWidth = 12; g.strokeStyle = '#efe5cf'; g.stroke()
  g.beginPath(); g.moveTo(50, 100); g.quadraticCurveTo(56, 208, 100, 214); g.lineTo(152, 214); g.quadraticCurveTo(196, 208, 202, 100); g.closePath()
  g.fillStyle = sfuma(g, 50, 0, 202, 0, ['#cfc0a2', '#f6eedd', '#fffaf0', '#d8caad']); g.fill(); tratto(g)
  g.beginPath(); g.ellipse(126, 100, 76, 17, 0, 0, 7); g.fillStyle = '#d99a2a'; g.fill(); tratto(g)
  // la bustina
  g.beginPath(); g.moveTo(92, 108); g.quadraticCurveTo(82, 132, 88, 148); g.strokeStyle = '#8a7350'; g.lineWidth = 4; g.stroke()
  g.beginPath(); g.roundRect(70, 146, 38, 34, 4); g.fillStyle = '#e8b23a'; g.fill(); tratto(g, 5)
  g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(89 + Math.cos(i * 1.047) * 8, 163 + Math.sin(i * 1.047) * 8, 4.6, 0, 7); g.fill() }
  g.fillStyle = '#b4731a'; g.beginPath(); g.arc(89, 163, 4.4, 0, 7); g.fill()
}
function bibita(g: G) {
  g.beginPath(); g.moveTo(140, 120); g.lineTo(166, 14); g.lineTo(198, 6); g.lineWidth = 19; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.stroke()
  g.lineWidth = 10; g.strokeStyle = '#f4ead6'; g.stroke(); g.setLineDash([9, 13]); g.lineCap = 'butt'; g.strokeStyle = '#b8352a'; g.stroke(); g.setLineDash([])
  g.beginPath(); g.moveTo(66, 56); g.lineTo(80, 238); g.quadraticCurveTo(126, 250, 172, 238); g.lineTo(186, 56); g.closePath(); g.fillStyle = 'rgba(244,234,214,.35)'; g.fill()
  g.beginPath(); g.moveTo(69, 90); g.lineTo(80, 236); g.quadraticCurveTo(126, 248, 172, 236); g.lineTo(183, 90); g.closePath(); g.fillStyle = sfuma(g, 66, 0, 186, 0, ['#a63312', '#e0641e', '#f0862f', '#b8431a']); g.fill()
  for (const [x, y, r] of [[96, 104, 0.3], [138, 116, -0.35], [110, 142, 0.7]]) { g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.roundRect(-15, -15, 30, 30, 6); g.fillStyle = 'rgba(255,240,214,.5)'; g.fill(); g.restore() }
  g.beginPath(); g.moveTo(66, 56); g.lineTo(80, 238); g.quadraticCurveTo(126, 250, 172, 238); g.lineTo(186, 56); tratto(g)
  g.beginPath(); g.moveTo(84, 78); g.lineTo(94, 220); g.strokeStyle = 'rgba(255,246,226,.6)'; g.lineWidth = 7; g.stroke()
  g.beginPath(); g.arc(64, 58, 30, 0, 7); g.fillStyle = '#f0b02c'; g.fill(); tratto(g); g.beginPath(); g.arc(64, 58, 21, 0, 7); g.fillStyle = '#fbdc83'; g.fill()
  g.strokeStyle = '#f0b02c'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { const a = i * 0.785; g.beginPath(); g.moveTo(64 - Math.cos(a) * 20, 58 - Math.sin(a) * 20); g.lineTo(64 + Math.cos(a) * 20, 58 + Math.sin(a) * 20); g.stroke() }
}
function moneta(g: G) {
  g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fillStyle = sfuma(g, 30, 30, 220, 230, ['#ffe9a0', '#e6b23c', '#a8701a']); g.fill(); tratto(g, 12)
  g.beginPath(); g.arc(128, 128, 84, 0, 7); g.strokeStyle = '#8f5d14'; g.lineWidth = 8; g.stroke()
  g.fillStyle = '#7d4f10'; g.font = '900 118px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 128, 136)
}
const disegnaGettone = (c: string) => (g: G) => {
  g.beginPath(); g.ellipse(128, 142, 104, 66, 0, 0, 7); g.fillStyle = INK; g.fill(); g.lineWidth = 12; g.strokeStyle = INK; g.stroke()
  g.beginPath(); g.ellipse(128, 142, 104, 66, 0, 0, 7); g.fillStyle = c; g.fill()
  g.beginPath(); g.ellipse(128, 116, 104, 66, 0, 0, 7); g.fillStyle = c; g.fill(); tratto(g, 8)
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; g.save(); g.translate(128 + Math.cos(a) * 86, 116 + Math.sin(a) * 54); g.rotate(a); g.fillStyle = '#f6ead0'; g.fillRect(-13, -13, 26, 26); g.restore() }
  g.beginPath(); g.ellipse(128, 116, 60, 37, 0, 0, 7); g.fillStyle = '#f6ead0'; g.fill(); g.lineWidth = 6; g.strokeStyle = 'rgba(28,16,12,.55)'; g.stroke()
}
function carta(g: G) {
  g.beginPath(); g.roundRect(50, 8, 156, 240, 16); g.fillStyle = '#f4e8cf'; g.fill(); tratto(g, 9)
  g.beginPath(); g.roundRect(66, 24, 124, 208, 8); g.fillStyle = '#8e2418'; g.fill(); g.save(); g.clip()
  g.strokeStyle = '#d8a24a'; g.lineWidth = 4; for (let i = -240; i < 420; i += 26) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.moveTo(i, 0); g.lineTo(i - 256, 256); g.stroke() }
  g.restore()
}
const ADESIVI = ['#c9302c', '#e0a522', '#2f7d4f', '#2c5fa8', '#efe6d2', '#d9661f']
/** un cubo visto di spigolo: tre facce, ognuna riempita da `faccia` in un quadrato di lato 1 */
function spigolo(g: G, ox: number, faccia: (f: number) => void) {
  const c = [128 + ox, 128], a = 92, k = 0.866
  const F: [number, number, number, number, number, number][] = [[a * k, a * 0.5, -a * k, a * 0.5, c[0], c[1] - a], [a * k, a * 0.5, 0, a, c[0] - a * k, c[1] - a * 0.5], [a * k, -a * 0.5, 0, a, c[0], c[1]]]
  F.forEach((m, f) => { g.save(); g.transform(...m); faccia(f); g.restore() })
  g.beginPath()
  for (let i = 0; i < 6; i++) { const q = -Math.PI / 2 + i * 1.0472; g[i ? 'lineTo' : 'moveTo'](c[0] + Math.cos(q) * a, c[1] + Math.sin(q) * a) }
  g.closePath(); tratto(g, 9)
}
const OMBRE = ['rgba(255,255,255,.14)', 'rgba(20,8,4,.12)', 'rgba(20,8,4,.34)']
function cubo(g: G) {
  for (let n = 0; n < 4; n++) spigolo(g, n * 256, (f) => {
    g.fillStyle = '#211815'; g.fillRect(0, 0, 1, 1)
    for (let i = 0; i < 9; i++) { g.fillStyle = ADESIVI[(n * 7 + f * 5 + i * (n + 2) + (i >> 1)) % 6]; g.beginPath(); g.roundRect((i % 3) / 3 + 0.03, Math.floor(i / 3) / 3 + 0.03, 0.275, 0.275, 0.05); g.fill() }
    g.fillStyle = OMBRE[f]; g.fillRect(0, 0, 1, 1)
  })
}
const PUNTI: [number, number][][] = [[[0.5, 0.5]], [[0.27, 0.27], [0.73, 0.73]], [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]], [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]], [[0.27, 0.22], [0.27, 0.5], [0.27, 0.78], [0.73, 0.22], [0.73, 0.5], [0.73, 0.78]]]
function dado(g: G) {
  const T = [[0, 1, 2], [4, 0, 3], [2, 5, 0], [5, 3, 1]]
  for (let n = 0; n < 4; n++) spigolo(g, n * 256, (f) => {
    g.fillStyle = '#f3e7cd'; g.fillRect(0, 0, 1, 1)
    g.fillStyle = '#8e2418'; for (const [x, y] of PUNTI[T[n][f]]) { g.beginPath(); g.arc(x, y, 0.105, 0, 7); g.fill() }
    g.fillStyle = OMBRE[f]; g.fillRect(0, 0, 1, 1)
  })
}
function maglia(g: G, W: number, H: number) {
  g.beginPath(); g.moveTo(8, 6); g.lineTo(W - 8, 6); g.lineTo(W - 12, H - 10); g.quadraticCurveTo(W / 2, H + 4, 12, H - 10); g.closePath(); g.save(); g.clip()
  for (let y = 0; y * 17 < H; y++) for (let x = 0; x * 20 < W; x++) {
    g.fillStyle = Math.floor(y / 3) % 2 ? '#e3d0a6' : '#a5342a'; g.fillRect(x * 20, y * 17, 20, 17)
    g.beginPath(); g.moveTo(x * 20 + 2, y * 17 + 2); g.lineTo(x * 20 + 10, y * 17 + 14); g.lineTo(x * 20 + 18, y * 17 + 2); g.strokeStyle = 'rgba(40,12,8,.5)'; g.lineWidth = 3.5; g.stroke()
  }
  g.restore(); tratto(g, 8)
}
function ferro(g: G) {
  g.beginPath(); g.moveTo(22, 128); g.lineTo(486, 128); g.lineWidth = 19; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#e0b04a'; g.stroke()
  g.beginPath(); g.arc(26, 128, 17, 0, 7); g.fillStyle = '#c43d2c'; g.fill(); tratto(g, 7)
}

function bicchiere(g: G) {
  g.beginPath(); g.moveTo(72, 40); g.lineTo(86, 226); g.quadraticCurveTo(126, 238, 166, 226); g.lineTo(180, 40); g.closePath(); g.fillStyle = sfuma(g, 70, 0, 182, 0, ['#c9d6d2', '#f3f6ee', '#dfe8e2', '#b4c4c0']); g.globalAlpha = 0.72; g.fill(); g.globalAlpha = 1; tratto(g)
  g.beginPath(); g.ellipse(126, 40, 54, 12, 0, 0, 7); g.fillStyle = 'rgba(40,24,16,.35)'; g.fill(); tratto(g, 5)
  g.beginPath(); g.moveTo(94, 70); g.lineTo(103, 206); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke()
}
function straccio(g: G) {
  g.beginPath(); g.moveTo(40, 92); g.bezierCurveTo(80, 50, 170, 60, 214, 96); g.bezierCurveTo(238, 150, 214, 210, 190, 236); g.bezierCurveTo(160, 214, 146, 244, 118, 226); g.bezierCurveTo(90, 246, 66, 216, 44, 226); g.bezierCurveTo(24, 180, 26, 130, 40, 92); g.closePath()
  g.fillStyle = '#e6d6b2'; g.fill(); g.save(); g.clip(); g.strokeStyle = '#a5342a'; g.lineWidth = 9; for (const y of [84, 104, 196]) { g.beginPath(); g.moveTo(10, y); g.bezierCurveTo(90, y - 18, 160, y + 22, 250, y); g.stroke() } g.restore(); tratto(g)
}
const PIANO = new THREE.PlaneGeometry(1, 1)
function Foglio({ t, w, h, r, p, z, giro, ordine = 0, avanti = 20000 }: { /** di quanto conta come più vicino: da lontano ne serve meno, se no si vede attraverso chi sta davanti */ avanti?: number; t: THREE.Texture; w: number; h: number; r?: React.Ref<THREE.Mesh>; p?: [number, number]; z?: number; giro?: number; ordine?: number }) {
  return (
    <mesh ref={r} geometry={PIANO} position={[p?.[0] ?? 0, p?.[1] ?? 0, z ?? 0]} rotation-z={giro ?? 0} scale={[w, h, 1]} renderOrder={1 + ordine * 0.01}>
      {/* stessa luce spenta dei personaggi: se no sotto la lampada il bianco si brucia */}
      {/* il petto si gonfia verso chi guarda e se li mangerebbe: contano come più vicini, senza spostarli, e le dita restano davanti */}
      <meshBasicMaterial map={t} color="#cfc6bd" transparent alphaTest={0.05} depthWrite={false} polygonOffset polygonOffsetUnits={-avanti} toneMapped={false} />
    </mesh>
  )
}
type P = { m: Mestiere }

/** beve: si alza, si inclina verso la bocca e torna giù */
function DaBere({ m, che }: P & { che: 'birra' | 'camomilla' | 'bibita' }) {
  const t = usePittura(256, 256, che === 'birra' ? birra : che === 'camomilla' ? camomilla : bibita, [che])
  const g = useRef<THREE.Group>(null), fumo = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    if (g.current) { g.current.rotation.set(-m.sorso * 0.4, 0, Math.sin(m.t * 1.3) * 0.03 + m.sorso * 0.06); g.current.position.z = m.sorso * 0.24 }
    fumo.current.forEach((o, i) => {
      if (!o) return
      const q = (m.t * 0.33 + i / 3) % 1
      o.position.set(Math.sin(m.t * 1.7 + i * 2) * 0.06, 0.16 + q * 0.5, 0.02)
      o.scale.setScalar(0.22 + q * 0.3);
      (o.material as THREE.MeshBasicMaterial).opacity = 0.32 * Math.sin(q * Math.PI)
    })
  })
  const w = che === 'camomilla' ? 0.98 : 1.08
  return (
    <group ref={g}>
      <Foglio t={t} w={w} h={w} p={[che === 'bibita' ? 0 : 0.05, 0.16]} />
      {che === 'camomilla' && [0, 1, 2].map((i) => <mesh key={i} ref={(o) => void (fumo.current[i] = o)} geometry={PIANO} renderOrder={1.1}><meshBasicMaterial map={texAlone()} color="#fff4e0" transparent depthWrite={false} polygonOffset polygonOffsetUnits={-20000} toneMapped={false} /></mesh>)}
    </group>
  )
}
/** la sciarpa cresce, i ferri si incrociano svelti */
function Maglia({ m }: P) {
  const t = usePittura(200, 256, maglia, []), f = usePittura(512, 256, ferro, [])
  const a = useRef<THREE.Mesh>(null), b = useRef<THREE.Mesh>(null), s = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const v = Math.sin(m.t * 9), pausa = Math.sin(m.t * 0.6) > 0.82 ? 0.1 : 1
    if (a.current) { a.current.rotation.z = -0.62 + v * 0.13 * pausa; a.current.position.set(-0.17 + v * 0.03 * pausa, 0.3, 0.04) }
    if (b.current) { b.current.rotation.z = Math.PI + 0.62 + Math.sin(m.t * 9 + 2.2) * 0.13 * pausa; b.current.position.set(0.17 - v * 0.03 * pausa, 0.3, 0.05) }
    if (s.current) { const h = 0.5 + 0.3 * Math.min(1, m.t / 240); s.current.scale.y = h; s.current.position.set(0, 0.3 - h / 2 + Math.abs(v) * 0.012 * pausa, 0.02) }
  })
  return <><Foglio r={s} t={t} w={0.62} h={0.5} /><Foglio r={a} t={f} w={1.16} h={0.58} ordine={1} /><Foglio r={b} t={f} w={1.16} h={0.58} ordine={2} /></>
}
/** cubo e dado: uno scatto, si gira e mostra altre facce */
function Rotola({ m, che }: P & { che: 'cubo' | 'dado' }) {
  const t = usePittura(1024, 256, che === 'cubo' ? cubo : dado, [che])
  const facce = useMemo(() => { const c = t.clone(); c.repeat.set(0.25, 1); c.needsUpdate = true; return c }, [t])
  const r = useRef<THREE.Mesh>(null), n = useRef(-1)
  const passo = che === 'cubo' ? 0.85 : 1.5
  useFrame(() => {
    const k = Math.floor(m.t / passo), q = (m.t / passo - k) * passo
    if (k !== n.current) { n.current = k; facce.offset.x = ((k * 3 + (k >> 2)) % 4) / 4 }
    const e = Math.exp(-q * 7)
    if (!r.current) return
    r.current.rotation.z = (k % 2 ? 1 : -1) * e * (che === 'cubo' ? 0.55 : 2.4)
    r.current.position.y = 0.14 + (che === 'dado' ? Math.sin(Math.min(1, q / 0.5) * Math.PI) * 0.4 : Math.sin(m.t * 2) * 0.012)
  })
  const w = che === 'cubo' ? 0.92 : 0.5
  return <Foglio r={r} t={facce} w={w} h={w} />
}
/** la lancia, gira in aria e la riprende */
function Lancio({ m }: P) {
  const t = usePittura(256, 256, moneta, []), r = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const q = (m.t % 2.3) / 2.3, k = Math.min(1, q / 0.42), su = 4 * k * (1 - k)
    if (!r.current) return
    r.current.position.set(Math.sin(m.t * 0.9) * 0.03, 0.1 + su * 0.85, 0.05)
    r.current.scale.x = 0.42 * Math.max(0.1, Math.abs(k < 1 ? Math.cos(k * Math.PI * 6) : Math.cos(Math.sin((q - 0.42) * 9) * 0.5)))
  })
  return <Foglio r={r} t={t} w={0.42} h={0.42} />
}
/** la cascata: i gettoni (o le carte) passano da una mano all'altra uno dietro l'altro, poi tornano */
function Cascata({ m, che }: P & { che: 'gettoni' | 'mazzo' }) {
  const c1 = usePittura(256, 256, che === 'mazzo' ? carta : disegnaGettone('#a5281e'), [che]), c2 = usePittura(256, 256, disegnaGettone('#2f6b46'), [])
  const l = useRef<(THREE.Mesh | null)[]>([]), N = che === 'mazzo' ? 9 : 6
  useFrame(() => {
    const giro = 2.6, k = Math.floor(m.t / giro), q = (m.t - k * giro) / giro, verso = k % 2 ? 1 : -1
    l.current.forEach((o, i) => {
      if (!o) return
      const e = Math.min(1, Math.max(0, (q - 0.18 - i * 0.045) / 0.26)), x = (1 - 2 * e) * verso
      const pila = e < 1 && e > 0 ? 0 : 1, j = e >= 1 ? i : N - 1 - i
      const passo = che === 'mazzo' ? 0.012 : 0.05
      o.position.set(-x * 0.3 + (che === 'mazzo' ? j * 0.008 : 0), 0.12 + j * passo * pila + Math.sin(e * Math.PI) * (che === 'mazzo' ? 0.42 : 0.5), 0.03 + j * 0.008)
      o.rotation.z = (che === 'mazzo' ? -x * -0.22 : 0) + Math.sin(e * Math.PI) * verso * (che === 'mazzo' ? 0.3 : 0.7)
    })
  })
  const w = che === 'mazzo' ? 0.66 : 0.5
  return <>{Array.from({ length: N }, (_, i) => <Foglio key={i} r={(o: THREE.Mesh | null) => void (l.current[i] = o)} t={che === 'gettoni' && i % 2 ? c2 : c1} w={w} h={w} ordine={i} />)}</>
}

/** il barista: gira il bicchiere e lo asciuga */
function Asciuga({ m }: P) {
  const a = usePittura(256, 256, bicchiere, []), b = usePittura(256, 256, straccio, []), g = useRef<THREE.Mesh>(null), s = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const v = Math.sin(m.t * 5) * (Math.sin(m.t * 0.5) > -0.6 ? 1 : 0.1)
    if (g.current) g.current.rotation.z = 0.22 + Math.sin(m.t * 0.9) * 0.12
    if (s.current) { s.current.position.set(0.12 + v * 0.05, 0.12 + v * 0.13, 0.05); s.current.rotation.z = -0.3 + v * 0.25 }
  })
  return <><Foglio r={g} t={a} w={0.96} h={0.96} p={[-0.05, 0.22]} avanti={6000} /><Foglio r={s} t={b} w={0.6} h={0.6} ordine={1} avanti={6000} /></>
}

/** l'oggetto, agganciato alle dita; quando il personaggio gioca o ha le carte in mano lo mette via */
export function InMano({ vizio, presa, m }: { vizio: Vizio; presa: Presa; m: Mestiere }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    const o = g.current
    if (!o) return
    o.visible = m.vis > 0.02
    if (!o.visible) return
    // spunta dalle dita crescendo: se salisse da sotto passerebbe davanti al bordo del tavolo
    o.position.set(presa.dita.x, presa.dita.y - (1 - m.vis) * 0.3 + m.sorso * 0.12, presa.dita.z + 0.04)
    o.scale.setScalar(Math.max(0.05, m.vis))
    o.rotation.z = presa.giro * 0.5
  })
  return (
    <group ref={g} visible={false}>
      {vizio === 'birra' || vizio === 'camomilla' || vizio === 'bibita' ? <DaBere m={m} che={vizio} /> : vizio === 'maglia' ? <Maglia m={m} /> : vizio === 'cubo' || vizio === 'dado' ? <Rotola m={m} che={vizio} /> : vizio === 'moneta' ? <Lancio m={m} /> : vizio === 'bicchiere' ? <Asciuga m={m} /> : <Cascata m={m} che={vizio} />}
    </group>
  )
}

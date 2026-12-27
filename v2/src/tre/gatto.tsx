import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

/** Il gatto rosso del bar, disegnato con lo stesso tratto dei personaggi. Si ridisegna a ogni fotogramma solo mentre è in giro. */
export interface Gatto {
  /** 0 = fermo, 1 = cammina */
  va: number
  /** da che parte cammina */
  verso: 1 | -1
  /** 0 = in piedi, 1 = seduto di fronte */
  siede: number
  /** zampata con la zampa davanti (0-1) */
  zampa: number
  /** miagola (0-1) */
  bocca: number
  /** occhi: destra e alto (-1..1) */
  ox: number
  oy: number
  /** quanto è alzata la testa quando annusa in basso (-1..1) */
  testa: number
}
export const nuovoGatto = (): Gatto => ({ va: 0, verso: 1, siede: 0, zampa: 0, bocca: 0, ox: 0, oy: 0, testa: 0 })

type G = CanvasRenderingContext2D
const INK = '#1c100c', PELO = '#c8742c', SCURO = '#93481a', CHIARO = '#f0dcc0', W = 420, H = 340, TERRA = 318
const linea = (g: G, w: number, c: string) => { g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke() }
/** un arto: linea spessa col bordo d'inchiostro */
function arto(g: G, traccia: () => void, w: number, c: string) {
  g.beginPath(); traccia(); linea(g, w + 11, INK)
  g.beginPath(); traccia(); linea(g, w, c)
}
function gamba(g: G, x: number, y: number, fx: number, fy: number, piega: number, c: string, w = 25) {
  const dx = fx - x, dy = fy - y, d = Math.min(118, Math.hypot(dx, dy)), h = Math.sqrt(Math.max(0, 60 * 60 - (d / 2) ** 2)) * piega
  const mx = x + dx / 2 + (dy / d) * h * -1, my = y + dy / 2 + (dx / d) * h
  arto(g, () => { g.moveTo(x, y); g.quadraticCurveTo(mx, my, fx, fy) }, w, c)
  g.beginPath(); g.ellipse(fx + 6, fy + 1, 19, 12, 0, 0, 7); g.fillStyle = CHIARO; g.fill(); linea(g, 5.5, INK)
}
function muso(g: G, x: number, y: number, k: Gatto, t: number) {
  g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.4) * 0.05)
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * 50, -18); g.lineTo(s * (50 + (Math.sin(t * 0.9 + s) > 0.97 ? 7 : 0)), -78); g.lineTo(s * 9, -48); g.closePath(); g.fillStyle = PELO; g.fill(); linea(g, 7, INK)
    g.beginPath(); g.moveTo(s * 43, -34); g.lineTo(s * 42, -62); g.lineTo(s * 21, -47); g.closePath(); g.fillStyle = '#dd9a8a'; g.fill()
  }
  g.beginPath(); g.moveTo(-58, 0); g.bezierCurveTo(-60, -46, -30, -56, 0, -56); g.bezierCurveTo(30, -56, 60, -46, 58, 0); g.bezierCurveTo(56, 36, 28, 49, 0, 49); g.bezierCurveTo(-28, 49, -56, 36, -58, 0); g.closePath()
  g.fillStyle = PELO; g.fill(); g.save(); g.clip()
  g.strokeStyle = SCURO; g.lineWidth = 8; g.lineCap = 'round'
  for (const [a, b, c, d] of [[0, -60, 0, -32], [-15, -58, -13, -37], [15, -58, 13, -37], [-60, 4, -42, 5], [60, 4, 42, 5], [-58, 20, -41, 17], [58, 20, 41, 17]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke() }
  g.beginPath(); g.ellipse(-14, 24, 21, 18, 0, 0, 7); g.ellipse(14, 24, 21, 18, 0, 0, 7); g.ellipse(0, 38, 20, 13, 0, 0, 7); g.fillStyle = CHIARO; g.fill()
  g.restore()
  g.beginPath(); g.moveTo(-58, 0); g.bezierCurveTo(-60, -46, -30, -56, 0, -56); g.bezierCurveTo(30, -56, 60, -46, 58, 0); g.bezierCurveTo(56, 36, 28, 49, 0, 49); g.bezierCurveTo(-28, 49, -56, 36, -58, 0); g.closePath(); linea(g, 7, INK)
  const batte = t % 3.7 < 0.13 ? 0.12 : 1
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * 25, -7); g.scale(1, batte)
    g.beginPath(); g.ellipse(0, 0, 14, 12.5, s * 0.16, 0, 7); g.fillStyle = '#d9d06a'; g.fill(); linea(g, 5, INK)
    g.beginPath(); g.ellipse(k.ox * 5, -k.oy * 4, 4.8, 10, 0, 0, 7); g.fillStyle = '#140b08'; g.fill()
    g.beginPath(); g.arc(k.ox * 5 - 4, -k.oy * 4 - 5, 2.6, 0, 7); g.fillStyle = '#fff'; g.fill(); g.restore()
  }
  g.beginPath(); g.moveTo(-7, 12); g.lineTo(7, 12); g.lineTo(0, 20); g.closePath(); g.fillStyle = '#c4695c'; g.fill(); linea(g, 3.5, INK)
  if (k.bocca > 0.05) { g.beginPath(); g.ellipse(0, 28 + k.bocca * 5, 9, 11 * k.bocca, 0, 0, 7); g.fillStyle = '#7c2a24'; g.fill(); linea(g, 4, INK) }
  else { g.beginPath(); g.moveTo(-12, 26); g.quadraticCurveTo(-5, 32, 0, 21); g.quadraticCurveTo(5, 32, 12, 26); linea(g, 4, INK) }
  for (const s of [-1, 1]) for (const [a, b] of [[17, 11], [23, 24]]) { g.beginPath(); g.moveTo(s * 28, a); g.quadraticCurveTo(s * 52, a - 3, s * 80, b); linea(g, 2.6, '#fbeedd') }
  g.restore()
}
export function disegnaGatto(g: G, k: Gatto, t: number, passo: number) {
  g.clearRect(0, 0, W, H)
  if (k.siede > 0.5) {
    // seduto, di fronte: la coda gira attorno alle zampe
    const m = Math.sin(t * 1.6)
    arto(g, () => { g.moveTo(268, 282); g.bezierCurveTo(350, 300, 352 + m * 10, 236, 318 + m * 24, 206) }, 20, PELO)
    g.beginPath(); g.moveTo(210, 128); g.bezierCurveTo(150, 150, 118, 236, 130, TERRA - 6); g.lineTo(290, TERRA - 6); g.bezierCurveTo(302, 236, 270, 150, 210, 128); g.closePath(); g.fillStyle = PELO; g.fill(); g.save(); g.clip()
    g.beginPath(); g.ellipse(210, 208, 33, 66, 0, 0, 7); g.fillStyle = CHIARO; g.fill()
    for (const s of [-1, 1]) for (const y of [198, 226, 254]) { g.beginPath(); g.moveTo(210 + s * 90, y); g.lineTo(210 + s * 60, y + 7); linea(g, 9, SCURO) }
    g.restore(); g.beginPath(); g.moveTo(210, 128); g.bezierCurveTo(150, 150, 118, 236, 130, TERRA - 6); g.lineTo(290, TERRA - 6); g.bezierCurveTo(302, 236, 270, 150, 210, 128); g.closePath(); linea(g, 7.5, INK)
    for (const s of [-1, 1]) { const su = s > 0 ? k.zampa * 96 : 0; gamba(g, 210 + s * 23, 238, 204 + s * (23 + su * 0.32), TERRA - 8 - su, 0.05, PELO, 27) }
    muso(g, 210, 100 - k.testa * 8, k, t)
    return
  }
  // di profilo, va verso destra (per la sinistra si specchia il foglio)
  const p = passo * Math.PI * 2, su = Math.abs(Math.sin(p)) * -4 * k.va, terra = TERRA - 10
  const zampa = (hip: number, y: number, f: number, dietro: boolean, c: string, tira = 0) => {
    const a = p + f * Math.PI * 2, fx = hip + Math.cos(a) * 34 * k.va + tira * 74, fy = terra - Math.max(0, Math.sin(a)) * 24 * k.va - tira * 62
    gamba(g, hip, y + su, fx, fy, dietro ? 0.55 : -0.28, c)
  }
  const c = Math.sin(t * 2.1), c2 = Math.sin(t * 1.3 + 1)
  arto(g, () => { g.moveTo(92, 178 + su); g.bezierCurveTo(38, 172, 26 + c * 12, 118, 52 + c2 * 10, 62 + c * 8) }, 19, PELO)
  zampa(128, 214, 0.5, true, SCURO); zampa(262, 218, 0.0, false, SCURO)
  const corpo = () => { g.beginPath(); g.moveTo(84, 182); g.bezierCurveTo(88, 138, 150, 146, 200, 146); g.bezierCurveTo(250, 146, 292, 122, 318, 158); g.bezierCurveTo(334, 190, 316, 238, 274, 244); g.bezierCurveTo(220, 250, 170, 236, 130, 242); g.bezierCurveTo(98, 242, 80, 216, 84, 182); g.closePath() }
  g.save(); g.translate(0, su); corpo(); g.fillStyle = PELO; g.fill(); g.save(); g.clip()
  g.beginPath(); g.ellipse(215, 254, 100, 26, 0, 0, 7); g.fillStyle = CHIARO; g.fill()
  for (const x of [118, 150, 182, 214, 246]) { g.beginPath(); g.moveTo(x, 136); g.quadraticCurveTo(x - 9, 168, x + 3, 194); linea(g, 10, SCURO) }
  g.restore(); corpo(); linea(g, 7.5, INK); g.restore()
  zampa(118, 214, 0.0, true, PELO); zampa(284, 214, 0.5, false, PELO, k.zampa)
  muso(g, 326, 118 + su - k.testa * 14, k, t)
}

/** Il foglio col gatto. `muovi` lo guida: posizione, posa e quando non c'è. */
export function GattoInScena({ s = 1, muovi }: { s?: number; muovi: (k: Gatto, o: THREE.Group, t: number, dt: number) => boolean }) {
  const { tela, tex } = useMemo(() => {
    const tela = document.createElement('canvas')
    tela.width = W
    tela.height = H
    const tex = new THREE.CanvasTexture(tela)
    tex.colorSpace = THREE.SRGBColorSpace
    return { tela, tex }
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  const o = useRef<THREE.Group>(null), k = useMemo(nuovoGatto, []), v = useRef({ t: 0, passo: 0, x: 0 })
  useFrame((_, dt0) => {
    const g = o.current
    if (!g) return
    const dt = Math.min(dt0, 0.1), w = v.current
    w.t += dt
    g.visible = muovi(k, g, w.t, dt)
    if (!g.visible) return
    // le zampe vanno avanti quanto la strada fatta: niente piedi che scivolano
    w.passo += Math.abs(g.position.x - w.x) / (1.05 * s)
    w.x = g.position.x
    g.scale.set(s * (k.siede > 0.5 ? 1 : k.verso), s, s)
    disegnaGatto(tela.getContext('2d')!, k, w.t, w.passo)
    tex.needsUpdate = true
  })
  return (
    <group ref={o} visible={false}>
      <mesh position={[0, ((H / 2 - (H - TERRA)) / W) * 2.4, 0]}>
        <planeGeometry args={[2.4, (2.4 * H) / W]} />
        <meshBasicMaterial map={tex} color="#d8cec4" transparent alphaTest={0.02} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0.05]}>
        <planeGeometry args={[1.9, 0.55]} />
        <meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} alphaMap={ombra()} />
      </mesh>
    </group>
  )
}
let om: THREE.CanvasTexture | null = null
function ombra() {
  if (om) return om
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 4, 32, 32, 32)
  r.addColorStop(0, '#fff')
  r.addColorStop(1, '#000')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return (om = new THREE.CanvasTexture(c))
}

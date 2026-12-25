import { ORO } from '../core/tinta'
import { SALA } from '../tema'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useSettings } from '../core/settings'
import type { Seat } from '../play/useMatch'
import { PAVIMENTO } from './bisca'
import { onda, scintille } from './effetti'
import { Personaggio } from './giocatori'
import { Molla, type Umore } from './recita'
import { piastra, texAlone, usePittura } from './risorse'
import { inquadra, type V3, type Vista } from './scena'

/** Il palco della premiazione: gradini che salgono con sopra i personaggi, e i riflettori. */
export interface Gradino {
  seat: Seat
  /** scritto davanti; senza numero il gradino è liscio */
  numero?: number
  x: number
  /** altezza del piano e quanto sta avanti */
  y: number
  z: number
  s: number
  largo: number
  oro: boolean
  umore: Umore | null
  /** dov'è chi vince, visto da qui (-1, 0, 1) */
  guarda: number
}
type Chi = { seat: Seat; posto: number }

/** fine partita: chi vince in alto al centro, gli altri ai lati (in verticale davanti, più in basso) */
export function scenaPartita(vince: Seat[], perde: Seat[], alto: boolean): Gradino[] {
  const W = vince.length, L = perde.length
  const pv = alto ? Math.min(2.7, 6.4 / W) : 2.9
  const sv = alto ? (W > 2 ? 0.95 : W > 1 ? 1.15 : 1.5) : W > 2 ? 1.15 : 1.4
  const su: Gradino[] = vince.map((seat, i) => ({ seat, x: (i - (W - 1) / 2) * pv, y: alto ? 1.5 : 0.7, z: alto ? -1 : 0, s: sv, largo: Math.min(pv, 2.9), oro: true, umore: 'felice', guarda: 0 }))
  const pl = alto ? Math.min(2.5, 6.6 / Math.max(1, L)) : L > 3 ? 2.2 : 2.7
  const giu: Gradino[] = perde.map((seat, k) => {
    const lato = k % 2 ? -1 : 1
    const x = alto ? (L === 1 ? 1.35 : (k - (L - 1) / 2) * pl) : lato * ((W * pv) / 2 + 0.35 + pl / 2 + Math.floor(k / 2) * pl)
    return { seat, x, y: alto ? -2.5 : -0.75, z: alto ? 1.5 : 0.7, s: alto ? (L > 3 ? 0.8 : L > 2 ? 0.95 : 1.15) : L > 3 ? 1 : 1.2, largo: Math.min(pl, 2.6), oro: false, umore: 'triste', guarda: Math.abs(x) < 0.2 ? 0 : -Math.sign(x) }
  })
  return [...su, ...giu]
}

/** fine torneo: podio vero. Chi arriva quarto o peggio resta giù, davanti, e si affaccia alla fine */
export function scenaPodio(chi: Chi[], alto: boolean): Gradino[] {
  const primi = chi.filter((c) => c.posto === 1), altri = chi.filter((c) => c.posto > 1 && c.posto <= 3)
  const passo = alto ? 2.3 : 2.95
  const s = alto ? 1.12 : 1.35
  const n = primi.length
  const alt = [0, alto ? 1.7 : 1.05, alto ? 0.1 : -0.1, alto ? -0.8 : -0.75]
  const out: Gradino[] = primi.map((c, i) => ({ seat: c.seat, numero: 1, x: (i - (n - 1) / 2) * passo, y: alt[1], z: 0, s: s * (n > 1 ? 0.95 : 1.08), largo: passo, oro: true, umore: 'felice', guarda: 0 }))
  altri.forEach((c, k) => {
    const lato = k % 2 ? 1 : -1
    out.push({ seat: c.seat, numero: c.posto, x: lato * ((n * passo) / 2 + passo / 2 + Math.floor(k / 2) * passo), y: alt[c.posto], z: 0.12, s: s * 0.95, largo: passo, oro: false, umore: chi.length === 2 ? 'triste' : 'fiero', guarda: -lato })
  })
  // sul telefono dritto davanti al podio c'è posto per uno solo: gli altri coprirebbero i nomi e stanno nel tabellone
  chi.filter((c) => c.posto > 3).slice(0, alto ? 1 : undefined).forEach((c, k) => out.push({ seat: c.seat, x: alto ? 0 : (4.6 + 2.25 * Math.floor(k / 2)) * (k % 2 ? -1 : 1), y: alto ? -2.8 : -1.6, z: 2.6, s: alto ? 0.95 : 1.05, largo: 2.2, oro: false, umore: 'triste', guarda: alto ? 0 : k % 2 ? 1 : -1 }))
  return out
}

/** dove sta la testa di chi è su un gradino: coppa e scritte si agganciano qui */
export const sopraTesta = (g: Gradino, su = 0): V3 => [g.x, g.y + 2.75 * g.s + su, g.z - 0.4]

export function vistaPremi(g: Gradino[], w: number, h: number, o: { su?: number; giu?: number; aria?: number } = {}): Vista {
  const punti: V3[] = g.flatMap((x) => [[x.x - x.largo / 2, x.y - (x.numero ? 2.3 : 0.9), x.z + 0.9], [x.x + x.largo / 2, x.y - (x.numero ? 2.3 : 0.9), x.z + 0.9], [x.x, x.y + (2.75 + (x.oro ? (o.aria ?? 0) : 0)) * x.s, x.z]] as V3[])
  return inquadra(punti, 7, w, h, { su: o.su ?? 120, giu: o.giu ?? 24, lati: w < h ? 8 : 40 })
}

/** un gradino di legno col filo acceso: sale da sotto con chi ci sta sopra */
function Colonna({ g, da, spento }: { g: Gradino; /** secondi prima di salire; null = ancora giù */ da: number | null; spento: boolean }) {
  const t = SALA
  const lite = useSettings((s) => s.lite)
  const gr = useRef<THREE.Group>(null)
  const st = useRef({ t: 0, m: new Molla(1.25, 0.62), su: false })
  const alta = g.y - PAVIMENTO
  const numero = usePittura(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256)
    if (!g.numero) return
    c.font = '190px "Lilita One", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineWidth = 12
    c.strokeStyle = 'rgba(0,0,0,.55)'
    c.strokeText(String(g.numero), 128, 138)
    c.fillStyle = ['#fff', ORO, '#dfe6f2', '#e39a5c'][g.numero] ?? '#fff'
    c.fillText(String(g.numero), 128, 138)
  }, [g.numero])
  const piano = useMemo(() => piastra(g.largo - 0.08, 1.9, 0.16), [g.largo])
  useEffect(() => () => piano.dispose(), [piano])
  const filo = g.oro ? ORO : t.a
  useFrame((_, dt0) => {
    const c = st.current, o = gr.current
    if (!o) return
    // tempo vero, anche se il telefono va a scatti: titolo e suoni non aspettano
    const dt = Math.min(dt0, 0.25)
    c.t += dt
    const parte = da !== null && c.t > da
    if (parte && !c.su) {
      c.su = true
      if (g.oro) setTimeout(() => {
        scintille([g.x, g.y + 0.2, g.z + 0.9], ORO, 26, 1.3)
        onda([g.x, g.y, g.z], ORO, 2.4)
      }, 330)
    }
    const giu = -(alta + 5.5 * g.s)
    o.position.y = lite ? (parte ? 0 : giu) : giu * (1 - c.m.verso(parte ? 1 : 0, dt))
    o.visible = c.m.x > 0.01 || (lite && parte)
  })
  return (
    <group ref={gr} visible={false}>
      <mesh position={[g.x, PAVIMENTO + alta / 2 - 0.05, g.z]} castShadow receiveShadow>
        <boxGeometry args={[g.largo - 0.08, alta, 1.8]} />
        <meshStandardMaterial color={t.legno} roughness={0.55} metalness={0.12} />
      </mesh>
      {/* cornice del pannello davanti */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[g.x + k * (g.largo / 2 - 0.2), g.y - 0.25 - alta * 0.4, g.z + 0.91]}>
          <boxGeometry args={[0.05, alta * 0.8, 0.03]} />
          <meshStandardMaterial color={g.oro ? '#d79a3a' : t.sedia} emissive={g.oro ? '#6b430e' : '#000'} roughness={0.35} metalness={0.5} />
        </mesh>
      ))}
      <mesh geometry={piano} rotation-x={-Math.PI / 2} position={[g.x, g.y - 0.05, g.z]}>
        <meshStandardMaterial color={g.oro ? '#8a5a1c' : t.sedia} roughness={0.4} metalness={0.25} />
      </mesh>
      {/* filo acceso sul bordo davanti, e il suo riflesso sul legno */}
      <mesh position={[g.x, g.y - 0.02, g.z + 0.93]}>
        <boxGeometry args={[g.largo - 0.16, 0.07, 0.05]} />
        <meshBasicMaterial color={filo} toneMapped={false} />
      </mesh>
      <mesh position={[g.x, g.y - 0.3, g.z + 0.915]}>
        <planeGeometry args={[g.largo * 1.1, 1.3]} />
        <meshBasicMaterial map={texAlone()} color={filo} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {g.numero && (
        <mesh position={[g.x, g.y - 0.92, g.z + 0.92]}>
          <planeGeometry args={[1.25, 1.25]} />
          <meshBasicMaterial map={numero} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      <Personaggio seat={g.seat} at={[g.x, g.y - 0.42, g.z - 0.45]} yaw={g.guarda && g.umore === 'triste' ? -0.02 * g.guarda : 0} s={g.s} active={g.oro && !spento} guarda={g.guarda} umore={spento ? null : g.umore} />
    </group>
  )
}

/** fascio di luce dall'alto: cerca in giro, poi si ferma su chi vince */
function Faro({ x0, verso, fermo, colore, fase }: { x0: number; verso: V3; fermo: boolean; colore: string; fase: number }) {
  const m = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const lite = useSettings((s) => s.lite)
  const tinta = usePittura(4, 128, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 128)
    l.addColorStop(0, 'rgba(255,255,255,.75)')
    l.addColorStop(0.5, 'rgba(255,255,255,.22)')
    l.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = l
    g.fillRect(0, 0, 4, 128)
  }, [])
  const cono = useMemo(() => new THREE.CylinderGeometry(0.12, 1.75, 13, 26, 1, true).translate(0, -6.5, 0), [])
  useEffect(() => () => cono.dispose(), [cono])
  const p = useRef(new THREE.Vector2(x0 * 0.6, 0))
  useFrame(({ clock }, dt) => {
    if (!m.current) return
    const t = clock.elapsedTime
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * (fermo ? 7 : 4))
    p.current.x += ((fermo || lite ? verso[0] : Math.sin(t * 2.6 + fase) * 5) - p.current.x) * k
    p.current.y += ((fermo || lite ? verso[1] : Math.cos(t * 1.9 + fase * 2) * 1.4) - p.current.y) * k
    m.current.rotation.z = Math.atan2(p.current.x - x0, 9.5 - p.current.y)
    if (mat.current) mat.current.opacity += ((fermo ? 0.3 : 0.2) - mat.current.opacity) * k
  })
  return (
    <group ref={m} position={[x0, 9.5, -1.7]}>
      <mesh geometry={cono}>
        <meshBasicMaterial ref={mat} map={tinta} color={colore} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} />
      </mesh>
    </group>
  )
}

export function Palchetto({ gradini, tempi, fermo, spento }: { gradini: Gradino[]; /** quando sale ognuno (secondi dal montaggio); null = non ancora */ tempi: (number | null)[]; /** riflettori puntati su chi vince */ fermo: boolean; /** nessuno recita ancora */ spento: (i: number) => boolean }) {
  const t = SALA
  const re = gradini.filter((g) => g.oro)
  const cx = re.reduce((a, g) => a + g.x, 0) / Math.max(1, re.length)
  const luce = useRef<THREE.PointLight>(null)
  useFrame((_, dt) => {
    if (luce.current) luce.current.intensity += ((fermo ? 60 : 10) - luce.current.intensity) * (1 - Math.exp(-dt * 5))
  })
  const meta: V3 = [cx, (re[0]?.y ?? 0) + 1.6, 0]
  return (
    <>
      <pointLight ref={luce} position={[cx, (re[0]?.y ?? 0) + 4.5, 4]} color={t.lampada} intensity={10} distance={14} decay={1.6} />
      <directionalLight position={[0, 5, 9]} intensity={0.9} color={t.lampada} />
      <Faro x0={-6} fase={0} verso={meta} fermo={fermo} colore={t.a} />
      <Faro x0={6} fase={2.4} verso={meta} fermo={fermo} colore={t.b} />
      <Faro x0={0} fase={4.1} verso={meta} fermo={fermo} colore={t.lampada} />
      {gradini.map((g, i) => <Colonna key={`${i}-${g.seat.name}`} g={g} da={tempi[i]} spento={spento(i)} />)}
    </>
  )
}

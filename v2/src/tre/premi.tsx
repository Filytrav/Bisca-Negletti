import { ORO } from '../core/tinta'
import { SALA } from '../tema'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { thump } from '../core/fx'
import { speedFactor, useSettings } from '../core/settings'
import type { Seat } from '../play/useMatch'
import { PAVIMENTO } from './bisca'
import { onda, scintille } from './effetti'
import { Personaggio } from './giocatori'
import { Boccale, SalaBassa } from './momenti/oggetti'
import { suono } from './momenti/suoni'
import { Molla, type Umore } from './recita'
import { piastra, texAlone, usePittura } from './risorse'
import { inquadra, type V3, type Vista } from './scena'
import { Legno, Ottone } from './legno'

/** Le premiazioni. Fine partita al bancone, fine torneo sul podio: gradini che salgono con sopra i personaggi, e i riflettori. */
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

/** chi sta al bancone a fine partita: `y` è il piano su cui appoggia le mani */
export interface Avventore { seat: Seat; x: number; y: number; z: number; s: number; vince: boolean; guarda: number }

/** fine partita: tutti al bancone, chi vince in mezzo. Col telefono dritto chi perde sta al tavolino davanti */
export function scenaPartita(vince: Seat[], perde: Seat[], alto: boolean): Avventore[] {
  const W = vince.length, L = perde.length
  const pv = alto ? Math.min(3, 6.2 / W) : 3
  const sv = alto ? (W > 2 ? 1 : W > 1 ? 1.2 : 1.6) : W > 2 ? 1.2 : 1.5
  const su: Avventore[] = vince.map((seat, i) => ({ seat, x: (i - (W - 1) / 2) * pv, y: alto ? 1.3 : 0, z: 0, s: sv, vince: true, guarda: 0 }))
  const pl = alto ? Math.min(2.4, 6.4 / Math.max(1, L)) : L > 3 ? 2.1 : 2.5
  const sp = Math.min(sv * 0.85, alto ? (L > 3 ? 0.78 : L > 2 ? 0.92 : 1.1) : L > 3 ? 0.95 : 1.12)
  const giu: Avventore[] = perde.map((seat, k) => {
    const lato = k % 2 ? -1 : 1
    const x = alto ? (k - (L - 1) / 2) * pl : lato * ((W * pv) / 2 + 0.3 + pl / 2 + Math.floor(k / 2) * pl)
    return { seat, x, y: alto ? -2.3 : 0, z: alto ? 2.6 : 0, s: sp, vince: false, guarda: Math.abs(x) < 0.2 ? 0 : -Math.sign(x) }
  })
  // uno solo da una parte: si ricentra tutto
  const l = [...su, ...giu], c = alto ? 0 : (Math.min(...l.map((g) => g.x - g.s)) + Math.max(...l.map((g) => g.x + g.s))) / 2
  // ognuno un filo più indietro dell'altro: dove le braccia si toccano una sta davvero davanti
  return l.map((g, i) => ({ ...g, x: g.x - c, z: g.z - i * 0.07 }))
}
export function vistaBanco(l: Avventore[], w: number, h: number): Vista {
  const punti: V3[] = l.flatMap((g) => [[g.x - g.s * (g.vince ? 1.25 : 0.95), g.y - (g.vince && w < h ? 0.4 : 0.75), g.z + 0.9], [g.x + g.s * (g.vince ? 1.25 : 0.95), g.y + 2.75 * g.s, g.z]] as V3[])
  // col telefono di lato l'insegna sta sopra e il resto non deve sparire
  return inquadra(punti, 5, w, h, { su: h < 480 ? 92 : w < h ? 178 : 168, giu: h < 480 ? 6 : 26, lati: w < h ? 10 : 40 })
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
        <Legno color={t.legno} asse="y" lucido={0.4} />
      </mesh>
      {/* cornice del pannello davanti */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[g.x + k * (g.largo / 2 - 0.2), g.y - 0.25 - alta * 0.4, g.z + 0.91]}>
          <boxGeometry args={[0.05, alta * 0.8, 0.03]} />
          <meshStandardMaterial color={g.oro ? '#d79a3a' : t.sedia} emissive={g.oro ? '#6b430e' : '#000'} roughness={0.35} metalness={0.5} />
        </mesh>
      ))}
      <mesh geometry={piano} rotation-x={-Math.PI / 2} position={[g.x, g.y - 0.05, g.z]}>
        <Legno color={g.oro ? '#8a5220' : t.sedia} />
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
      <Personaggio inPiedi seat={g.seat} at={[g.x, g.y - 0.42, g.z - 0.45]} yaw={g.guarda && g.umore === 'triste' ? -0.02 * g.guarda : 0} s={g.s} active={g.oro && !spento} guarda={g.guarda} umore={spento ? null : g.umore} />
    </group>
  )
}

/** il podio: sala in penombra e una lampada sola, che si accende su chi ha vinto */
export function Palchetto({ gradini, tempi, fermo, spento }: { gradini: Gradino[]; /** quando sale ognuno (secondi dal montaggio); null = non ancora */ tempi: (number | null)[]; /** si accende la lampada su chi vince */ fermo: boolean; /** nessuno recita ancora */ spento: (i: number) => boolean }) {
  const t = SALA
  const re = gradini.filter((g) => g.oro)
  const cx = re.reduce((a, g) => a + g.x, 0) / Math.max(1, re.length)
  const luce = useRef<THREE.PointLight>(null)
  useFrame((_, dt) => {
    if (luce.current) luce.current.intensity += ((fermo ? 60 : 10) - luce.current.intensity) * (1 - Math.exp(-dt * 5))
  })
  const largo = re.length > 1 ? (re[re.length - 1].x - re[0].x) / 2 : 0
  return (
    <>
      <pointLight ref={luce} position={[cx, (re[0]?.y ?? 0) + 4.5, 4]} color={t.lampada} intensity={10} distance={14} decay={1.6} />
      <directionalLight position={[0, 5, 9]} intensity={0.9} color={t.lampada} />
      <SalaBassa />
      <Fascio x={cx} y={re[0]?.y ?? 0} largo={largo} acceso={fermo} />
      {gradini.map((g, i) => <Colonna key={`${i}-${g.seat.name}`} g={g} da={tempi[i]} spento={spento(i)} />)}
    </>
  )
}

/** un piano di legno lungo quanto la sala, col bordo d'ottone */
function Banco({ y, z, alto }: { y: number; z: number; alto: number }) {
  const LEGNO = '#3d2113'
  return (
    <group position={[0, y, z]}>
      <mesh position={[0, -0.14, 0.35]} receiveShadow><boxGeometry args={[26, 0.28, 1.9]} /><Legno color="#53301b" misura={6} vena={0.6} lucido={0.3} luce={0.9} /></mesh>
      <mesh position={[0, -0.25, 1.31]}><boxGeometry args={[26, 0.06, 0.04]} /><Ottone /></mesh>
      {/* sotto è come il bancone della sala: telaio di mogano e pannelli verdi, col filo d'ottone */}
      <mesh position={[0, -0.28 - alto / 2, 1.1]}><boxGeometry args={[26, alto, 0.2]} /><Legno color={LEGNO} misura={3.4} vena={0.55} lucido={0.42} luce={0.7} /></mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <group key={i} position={[(i - 4) * 2.7, -0.3 - alto / 2, 1.2]}>
          <mesh><boxGeometry args={[2.26, alto * 0.72 + 0.06, 0.05]} /><Ottone /></mesh>
          <mesh position-z={0.012}><boxGeometry args={[2.2, alto * 0.72, 0.05]} /><meshStandardMaterial color="#0f2925" roughness={0.5} envMapIntensity={0.7} /></mesh>
          <mesh position-z={0.03}><boxGeometry args={[1.8, alto * 0.72 - 0.4, 0.05]} /><meshStandardMaterial color="#13332d" roughness={0.45} envMapIntensity={0.8} /></mesh>
        </group>
      ))}
    </group>
  )
}

/** il giro lo paga chi perde: il boccale scivola sul legno e si ferma davanti a chi ha vinto */
function Giro({ g, dopo, da, accanto }: { g: Avventore; dopo: number; da: 1 | -1; /** quanto di fianco si ferma */ accanto: number }) {
  const o = useRef<THREE.Group>(null)
  const st = useRef({ t: 0, voce: 0 })
  const DURA = 0.95
  const meta = g.x + da * accanto * g.s
  useFrame((_, dt) => {
    const c = st.current, b = o.current
    if (!b) return
    c.t += Math.min(dt, 0.1) / speedFactor()
    const q = c.t - dopo
    b.visible = q > 0
    if (q <= 0) return
    if (!c.voce) {
      c.voce = 1
      suono('scivola')
    }
    const k = Math.min(1, q / DURA), e = 1 - (1 - k) ** 2.4
    b.position.x = meta + da * 7 * (1 - e)
    if (k === 1 && c.voce === 1) {
      c.voce = 2
      suono('vetro')
      thump(0.35)
      scintille([meta, g.y + 1.25 * g.s, g.z + 1.1], '#fff3d6', 14, 0.7)
    }
    const f = q - DURA
    b.rotation.set(0, da * (1 - e) * 4, f > 0 ? -da * Math.sin(f * 15) * 0.09 * Math.exp(-f * 5) : da * 0.05)
  })
  return <group ref={o} position={[99, g.y, g.z + 0.85]} scale={0.6 * g.s} visible={false}><group rotation-y={da > 0 ? Math.PI : 0}><Boccale urto={dopo + DURA} /></group></group>
}

/**
 * Fine partita: la sala è in penombra, poi si accende una lampada sola, su chi ha vinto. Il resto resta fermo e scuro,
 * così si capisce subito chi ha vinto e chi paga.
 */
export function FineAlBanco({ chi, ecco }: { chi: Avventore[]; /** si è accesa la lampada */ ecco: boolean }) {
  const { lampada } = SALA
  const re = chi.filter((g) => g.vince), cx = re.reduce((a, g) => a + g.x, 0) / re.length, y = re[0].y
  const su = useRef<THREE.PointLight>(null), sala = useRef<THREE.DirectionalLight>(null)
  const alto = chi.some((g) => g.y !== y)
  const largo = re.length > 1 ? (re[re.length - 1].x - re[0].x) / 2 : 0
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 14)
    if (su.current) su.current.intensity += ((ecco ? 46 : 0) - su.current.intensity) * k
    if (sala.current) sala.current.intensity += ((ecco ? 0.75 : 0.4) - sala.current.intensity) * k
  })
  // il giro arriva dalla parte di chi perde
  const da = !alto && chi.some((g) => !g.vince && g.x > cx) ? 1 : alto ? 1 : -1
  return (
    <>
      <directionalLight ref={sala} position={[0, 4, 9]} intensity={0.4} color={lampada} />
      <pointLight ref={su} position={[cx, y + 5, 3]} color={lampada} intensity={0} distance={11} decay={1.5} />
      <SalaBassa />
      <Fascio x={cx} y={y} largo={largo} acceso={ecco} />
      <Banco y={y} z={0} alto={alto ? 3 : 4} />
      {alto && <Banco y={chi.find((g) => !g.vince)!.y} z={2.6} alto={3} />}
      {chi.map((g, i) => (
        <Personaggio inPiedi key={`${i}-${g.seat.name}`} seat={g.seat} at={[g.x, g.y - 0.42, g.z - 0.45]} yaw={0} s={g.s} active={g.vince && ecco} guarda={g.guarda} umore={ecco ? (g.vince ? 'felice' : 'triste') : null} />
      ))}
      {ecco && re.map((g, i) => <Giro key={i} g={g} dopo={0.55 + i * 0.22} da={da} accanto={re.length > 1 ? 0.62 : 0.98} />)}
    </>
  )
}
/** il fascio di una lampada: stretto in alto, largo e sfumato in basso */
function Fascio({ x, y, largo = 0, acceso }: { x: number; y: number; largo?: number; acceso: boolean }) {
  const cono = useRef<THREE.MeshBasicMaterial>(null)
  const tinta = usePittura(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256)
    const l = g.createLinearGradient(0, 0, 0, 256)
    l.addColorStop(0, 'rgba(255,255,255,.95)')
    l.addColorStop(0.55, 'rgba(255,255,255,.4)')
    l.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = l
    for (let i = 0; i < 12; i++) {
      g.globalAlpha = 0.14
      g.beginPath()
      g.moveTo(128 - 12 - i * 1.4, 0)
      g.lineTo(128 + 12 + i * 1.4, 0)
      g.lineTo(128 + 62 + i * 5, 256)
      g.lineTo(128 - 62 - i * 5, 256)
      g.fill()
    }
    g.globalAlpha = 1
  }, [])
  useFrame((_, dt) => {
    if (cono.current) cono.current.opacity += ((acceso ? 0.34 : 0) - cono.current.opacity) * (1 - Math.exp(-Math.min(dt, 0.1) * 14))
  })
  return (
    <mesh position={[x, y + 4.4, -1.6]}>
      <planeGeometry args={[5.4 + largo * 2, 10]} />
      <meshBasicMaterial ref={cono} map={tinta} color={SALA.lampada} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
    </mesh>
  )
}

import { SALA } from '../../tema'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { sfx, thump } from '../../core/fx'
import { shake } from '../../play/shake'
import type { Seat } from '../../play/useMatch'
import { onda, scintille } from '../effetti'
import { PilaFiches } from '../gettoni'
import { Personaggio } from '../giocatori'
import { Disco, type TipoDisco } from '../pezzi'
import type { V3, Vista } from '../scena'
import { useFrame } from '@react-three/fiber'
import { Pioggia } from './oggetti'
import { Bande, Camera, Fumetto, liscia, momento, Scritta, useAlto, usePassi, useTempo } from './regia'
import { suono } from './suoni'

const OTTONE = <meshStandardMaterial color="#b98225" metalness={0.6} roughness={0.32} />

/* ================= Blackjack: il rastrello del banco ================= */
/** Don Fiches spinge la vincita fino a chi ha vinto. `don` è la sua mano. Nel Sette e mezzo è il banco che tira via la puntata di chi sballa */
export function rastrello(don: V3, da: V3, a: V3, quanto: number, s: number, ferma = true) {
  return momento({ ms: 2750, ferma, nodo: <Rastrello don={don} da={da} a={a} quanto={quanto} s={s} /> })
}
/** quando le fiches cominciano a muoversi e quanto ci mettono (secondi) */
const SPINGE = [0.72, 1.15]
function Rastrello({ don, da, a, quanto, s }: { don: V3; da: V3; a: V3; quanto: number; s: number }) {
  const testa = useRef<THREE.Group>(null), asta = useRef<THREE.Group>(null), pila = useRef<THREE.Group>(null)
  const pala = useMemo(() => {
    // la pala è appena curva, così raccoglie le fiches invece di perderle ai lati
    const f = new THREE.Shape()
    f.moveTo(-1.35, 0)
    f.quadraticCurveTo(0, 0.42, 1.35, 0)
    f.lineTo(1.35, 0.13)
    f.quadraticCurveTo(0, 0.56, -1.35, 0.13)
    f.closePath()
    return new THREE.ExtrudeGeometry(f, { depth: 0.3, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 24 }).rotateX(Math.PI / 2).translate(0, 0.33, 0)
  }, [])
  usePassi([420, 760, 1150, 1500, 1880, 2350], (k) => {
    if (k === 1) sfx('cupSlam', 0.4)
    if (k > 1 && k < 5) {
      sfx('chips', 0.8)
      suono('scivola')
    }
    if (k === 5) {
      sfx('coin')
      thump(0.5)
      scintille([a[0], 0.35, a[2]], '#ffc765', 22, 0.95)
    }
  })
  const v = useMemo(() => ({ dir: new THREE.Vector3(a[0] - da[0], 0, a[2] - da[2]).normalize(), su: new THREE.Vector3(0, 0, -1), p: new THREE.Vector3(), m: new THREE.Vector3(), d: new THREE.Vector3(), q: new THREE.Quaternion() }), [a, da])
  const giro = Math.atan2(v.dir.x, v.dir.z)
  useTempo((t) => {
    const cala = liscia((t - 0.12) / 0.32), va = liscia((t - SPINGE[0]) / SPINGE[1]), via = liscia((t - 2.02) / 0.5)
    // dopo la spinta il rastrello torna indietro e si alza
    const k = va - via * 0.75
    v.p.set(da[0] + (a[0] - da[0]) * k, 0.03 + (1 - cala) * 1.6 + via * 1.1, da[2] + (a[2] - da[2]) * k).addScaledVector(v.dir, -0.62 * s - (1 - cala) * 0.4)
    if (testa.current) {
      testa.current.position.copy(v.p)
      testa.current.rotation.set(0, giro, Math.sin(t * 17) * 0.02 * va * (1 - va) * 4)
      testa.current.visible = t > 0.1 && via < 1
    }
    if (asta.current) {
      // il manico va dalla pala alla mano di Don Fiches
      v.m.set(don[0], don[1], don[2])
      v.p.y += 0.26 * s
      v.d.subVectors(v.m, v.p)
      const lungo = v.d.length()
      asta.current.position.copy(v.p)
      asta.current.quaternion.setFromUnitVectors(v.su, v.d.normalize())
      asta.current.scale.set(1, 1, lungo)
      asta.current.visible = t > 0.1 && via < 1
    }
    if (pila.current) {
      const sp = liscia((t - 2.4) / 0.3)
      pila.current.position.set(da[0] + (a[0] - da[0]) * va, 0, da[2] + (a[2] - da[2]) * va)
      pila.current.rotation.set(Math.sin(t * 23) * 0.03 * va * (1 - va) * 4, giro, 0)
      pila.current.scale.setScalar(Math.max(0.001, 1 - sp))
    }
  })
  const met = Math.max(5, Math.round(quanto / 2 / 5) * 5)
  return (
    <>
      <group ref={pila} position={da}>
        <PilaFiches at={[-0.42 * s, 0, 0]} v={met} s={s} max={9} />
        <PilaFiches at={[0.42 * s, 0, 0.06]} v={Math.max(5, quanto - met)} s={s} max={9} />
      </group>
      <group ref={testa} visible={false} scale={s * 0.72}>
        <mesh geometry={pala} castShadow><meshStandardMaterial color="#5a3722" roughness={0.45} /></mesh>
        <mesh geometry={pala} position-y={0.31} scale={[1.01, 0.12, 1.02]}>{OTTONE}</mesh>
        <mesh position={[0, 0.3, 0.16]} castShadow><cylinderGeometry args={[0.17, 0.2, 0.2, 18]} />{OTTONE}</mesh>
      </group>
      <group ref={asta} visible={false}>
        <mesh position-z={-0.5} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.045 * s, 0.062 * s, 1, 12]} /><meshStandardMaterial color="#8a6340" roughness={0.5} /></mesh>
      </group>
    </>
  )
}

/* ================= Sette e mezzo: il campanello del bancone ================= */
/** due colpi sul campanello per il sette e mezzo normale; quello reale ha già la sua scena */
export function campanello(at: V3, s: number) {
  return momento({ ms: 2700, ferma: false, nodo: <Campanello at={at} s={s} /> })
}
const RINTOCCHI = [0.6, 0.95]
function Campanello({ at, s }: { at: V3; s: number }) {
  const g = useRef<THREE.Group>(null), b = useRef<THREE.Mesh>(null)
  usePassi(RINTOCCHI.map((c) => c * 1000), () => {
    suono('campanello')
    onda([at[0], 0, at[2]], '#ffc765', 3.2 * s)
    scintille([at[0], 0.9 * s, at[2]], '#ffc765', 18, 0.8)
  })
  useTempo((t) => {
    if (!g.current || !b.current) return
    g.current.scale.setScalar(Math.max(0.001, s * liscia(t / 0.25) * (1 - liscia((t - 2.3) / 0.3))))
    b.current.position.y = 0.98 - Math.max(0, ...RINTOCCHI.map((c) => 1 - Math.abs(t - c) / 0.1)) * 0.13
    g.current.rotation.z = Math.sin(t * 40) * 0.05 * (t > RINTOCCHI[0] ? Math.exp(-Math.max(0, t - RINTOCCHI[1]) * 3) : 0)
  })
  return (
    <group ref={g} position={at} scale={0.001}>
      <mesh position-y={0.1} castShadow><cylinderGeometry args={[0.85, 0.95, 0.2, 36]} /><meshStandardMaterial color="#3a2114" roughness={0.5} /></mesh>
      <mesh position-y={0.22} castShadow><sphereGeometry args={[0.72, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />{OTTONE}</mesh>
      <mesh ref={b} position-y={0.98}><cylinderGeometry args={[0.11, 0.11, 0.16, 18]} />{OTTONE}</mesh>
    </group>
  )
}

/* ================= Dadi e Carte bugiarde: sotto la lampada ================= */
export const LAMPADA_MS = 2500
/** chi è accusato suda sotto la lampada, poi si scopre tutto (`fine`) */
export function lampada(chi: Seat, dice: string, fine: () => void) {
  const alto = innerWidth / innerHeight < 0.86
  return momento({ ms: LAMPADA_MS, ribalta: true, fine, vista: vistaLampada(alto, 1), nodo: <Lampada chi={chi} />, sopra: <Buio dice={dice} /> })
}
const vistaLampada = (alto: boolean, k: number): Vista => ({ pos: [0, 2.35, (alto ? 7.6 : 5.7) * k], look: [0, alto ? 1.95 : 1.85, 0], fov: 34 })
function Lampada({ chi }: { chi: Seat }) {
  const alto = useAlto(), { legno, muro } = SALA
  const lamp = useRef<THREE.Group>(null), gocce = useRef<THREE.InstancedMesh>(null)
  const o = useMemo(() => new THREE.Object3D(), [])
  const p = usePassi([330, 700, 1150, 1800], (k) => {
    if (k === 1) suono('leva')
    if (k > 1) sfx('heart')
  })
  useTempo((t) => {
    if (lamp.current) {
      lamp.current.rotation.z = Math.sin(t * 2.6) * 0.2 * Math.exp(-t * 0.35)
      lamp.current.position.y = 5.1 + (1 - liscia((t - 0.05) / 0.3)) * 3
    }
    for (let i = 0; i < 6; i++) {
      const q = (t * 0.7 + i / 6) % 1
      o.position.set((i % 2 ? 0.62 : -0.62) + Math.sin(i * 5) * 0.1, 2.75 - q * q * 1.5, 0.5)
      const k = t > 0.8 && q < 0.9 ? 0.045 : 0
      o.scale.set(k, k * 1.7, k)
      o.updateMatrix()
      gocce.current?.setMatrixAt(i, o.matrix)
    }
    if (gocce.current) gocce.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      {p >= 1 && <Camera {...vistaLampada(alto, 0.78)} segui={0.8} />}
      <mesh position={[0, 3, -2.4]}><planeGeometry args={[30, 14]} /><meshBasicMaterial color={new THREE.Color(muro).multiplyScalar(0.35)} /></mesh>
      <mesh position={[0, -0.35, 1.5]}><boxGeometry args={[14, 0.3, 2.2]} /><meshStandardMaterial color={legno} roughness={0.55} /></mesh>
      <pointLight position={[0, 4.4, 1.6]} intensity={p >= 1 ? 26 : 0} color="#ffe2a8" distance={9} />
      <Personaggio inPiedi vicino seat={chi} posto={92} at={[0, -0.35, 0]} yaw={0} s={1.35} prova={{ key: 1, cosa: 5 }} />
      <group ref={lamp} position={[0, 8, 0.9]}>
        <mesh position-y={2}><cylinderGeometry args={[0.025, 0.025, 4, 6]} /><meshStandardMaterial color="#1d1712" /></mesh>
        <mesh position-y={-0.1}><coneGeometry args={[0.85, 0.6, 32, 1, true]} /><meshStandardMaterial color="#2f5f40" side={THREE.DoubleSide} roughness={0.4} /></mesh>
        <mesh position-y={0.24}><cylinderGeometry args={[0.1, 0.13, 0.2, 14]} />{OTTONE}</mesh>
        <mesh position-y={-0.28}><sphereGeometry args={[0.2, 14, 10]} /><meshBasicMaterial color={p >= 1 ? '#fff3c4' : '#5a4a30'} toneMapped={false} /></mesh>
        {p >= 1 && <mesh position-y={-2.9}><coneGeometry args={[2.3, 5.2, 36, 1, true]} /><meshBasicMaterial color="#ffd98a" transparent opacity={0.13} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>}
      </group>
      <instancedMesh ref={gocce} args={[undefined, undefined, 6]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#bfe6f2" transparent opacity={0.85} toneMapped={false} /></instancedMesh>
    </>
  )
}
function Buio({ dice }: { dice: string }) {
  const p = usePassi([330])
  return (
    <>
      <Bande da={40} a={LAMPADA_MS - 150} alte="12%" />
      <div className="absolute inset-0 transition-opacity duration-150" style={{ opacity: p ? 1 : 0.4, background: 'radial-gradient(ellipse 62% 46% at 50% 45%, transparent 35%, rgb(0 0 0 / .82) 100%)' }} />
      {p > 0 && <Fumetto at={[0.55, 2.7, 0.4]} testo={dice} su={0.75} />}
      <Scritta testo="Dice la verità?" dopo={950} dura={LAMPADA_MS} />
    </>
  )
}

/* ================= Dama: la mangiata a catena ================= */
/** quanto dura un salto della catena (ms) */
export const SALTO = 460
/** i salti danno una nota sempre più alta; le mangiate volano sul mucchio a lato, una per volta */
export function catena(salti: V3[], mangiate: V3[], tipi: TipoDisco[], pila: (i: number) => { at: V3; s: number }, fine: () => void) {
  const n = salti.length - 1
  return momento({ ms: n * SALTO + 750, fine, nodo: <Catena salti={salti} mangiate={mangiate} tipi={tipi} pila={pila} />, sopra: <Contatore n={n} /> })
}
function Catena({ salti, mangiate, tipi, pila }: { salti: V3[]; mangiate: V3[]; tipi: TipoDisco[]; pila: (i: number) => { at: V3; s: number } }) {
  const g = useRef<(THREE.Group | null)[]>([])
  usePassi(mangiate.map((_, i) => (i + 1) * SALTO), (k) => {
    const [x, y, z] = salti[Math.min(k, salti.length - 1)], ultimo = k === mangiate.length
    suono('gradino', k - 1)
    sfx('eat')
    thump(Math.min(1, 0.35 + k * 0.18))
    shake(Math.min(0.9, 0.12 + k * 0.18))
    onda([x, y + 0.03, z], '#ffc765', 1 + k * 0.4)
    scintille([x, y + 0.15, z], '#ffe2b0', 6 + k * 5, 0.5 + k * 0.15)
    if (ultimo && k > 2) sfx('scopa')
  })
  useTempo((t) => {
    g.current.forEach((o, i) => {
      if (!o) return
      const q = liscia((t - (i + 0.62) * SALTO / 1000) / 0.55), da = mangiate[i], m = pila(i)
      o.position.set(da[0] + (m.at[0] - da[0]) * q, da[1] + (m.at[1] - da[1]) * q + Math.sin(q * Math.PI) * 2.1, da[2] + (m.at[2] - da[2]) * q)
      o.rotation.set(q * Math.PI * 4, 0, q * Math.PI * 2)
      o.scale.setScalar(1 + (m.s - 1) * q)
    })
  })
  return <>{mangiate.map((da, i) => <group key={i} ref={(o) => void (g.current[i] = o)} position={da}><Disco tipo={tipi[i]} r={0.42} h={0.2} /></group>)}</>
}
function Contatore({ n }: { n: number }) {
  const p = usePassi(Array.from({ length: n }, (_, i) => (i + 1) * SALTO))
  return p > 0 ? <div className="absolute inset-x-0 top-[16%] text-center"><b key={p} className="conta inline-block font-display text-oro" style={{ fontSize: `${36 + p * 13}px`, animation: 'posa .22s cubic-bezier(.2,.9,.3,1.6)', rotate: '-5deg' }}>x{p}</b></div> : null
}

/* ================= Intesa: la clessidra ================= */
const VETRO = new THREE.LatheGeometry([[0.98, 0], [1, 0.5], [0.8, 1.15], [0.12, 1.62], [0.12, 1.72], [0.8, 2.2], [1, 2.85], [0.98, 3.34]].map(([x, y]) => new THREE.Vector2(x, y)), 36)
const SABBIA = [new THREE.CylinderGeometry(0.86, 0.08, 1.05, 30).translate(0, 0.525, 0), new THREE.CylinderGeometry(0.12, 0.92, 1, 30).translate(0, 0.5, 0)]
/** sta sul tavolo per tutta la manche: si capovolge al via, la sabbia è il tempo vero, trema negli ultimi secondi */
export function Clessidra({ at, s, resta, corre, urgente, giro }: { at: V3; s: number; /** da 1 a 0 */ resta: number; corre: boolean; urgente: boolean; /** cambia a ogni manche: si capovolge */ giro: number }) {
  const g = useRef<THREE.Group>(null), su = useRef<THREE.Mesh>(null), giu = useRef<THREE.Mesh>(null), filo = useRef<THREE.Mesh>(null)
  const v = useRef({ giro, t: 1, k: 1 - resta })
  useFrame(({ clock }, dt) => {
    const c = v.current
    if (c.giro !== giro) {
      c.giro = giro
      c.t = 0
      sfx('whoosh', 0.5)
    }
    const prima = c.t
    c.t = Math.min(1, c.t + dt / 0.6)
    if (prima < 1 && c.t === 1) sfx('cupSlam', 0.5)
    c.k += (1 - resta - c.k) * Math.min(1, dt * 6)
    const k = Math.max(0, Math.min(1, c.k)), e = liscia(c.t)
    if (g.current) {
      g.current.rotation.z = (1 - e) * Math.PI + (urgente ? Math.sin(clock.elapsedTime * 40) * 0.05 : 0)
      g.current.position.y = 1.76 + Math.sin(e * Math.PI) * 1.2
    }
    if (su.current) {
      su.current.scale.setScalar(Math.max(0.001, 1 - k) ** 0.45)
      su.current.visible = k < 0.995
    }
    giu.current?.scale.set(0.35 + 0.65 * k ** 0.4, Math.max(0.001, k ** 0.6), 0.35 + 0.65 * k ** 0.4)
    if (filo.current) filo.current.visible = corre && k < 0.99
  })
  const sabbia = <meshStandardMaterial color={urgente ? '#d98a4a' : '#d8b87a'} roughness={1} emissive="#6a4a1c" emissiveIntensity={0.25} />
  return (
    <group position={at} scale={s}>
      <group ref={g} position-y={1.76}>
        <group position-y={-1.67}>
          <mesh geometry={VETRO}><meshStandardMaterial color="#e6f4f6" transparent opacity={0.22} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
          <mesh ref={su} position-y={1.7} geometry={SABBIA[0]}>{sabbia}</mesh>
          <mesh ref={giu} position-y={0.03} geometry={SABBIA[1]}>{sabbia}</mesh>
          <mesh ref={filo} position-y={0.95}><cylinderGeometry args={[0.03, 0.03, 1.6, 8]} /><meshBasicMaterial color="#e0c48a" /></mesh>
          {[-0.08, 3.42].map((y) => (
            <group key={y} position-y={y}>
              <mesh castShadow><cylinderGeometry args={[1.22, 1.22, 0.18, 36]} /><meshStandardMaterial color="#5a3722" roughness={0.45} /></mesh>
              <mesh><cylinderGeometry args={[1.235, 1.235, 0.05, 36]} />{OTTONE}</mesh>
            </group>
          ))}
          {[0, 1, 2, 3].map((i) => <mesh key={i} position={[Math.cos(i * 1.571 + 0.785) * 1.1, 1.67, Math.sin(i * 1.571 + 0.785) * 1.1]} castShadow><cylinderGeometry args={[0.065, 0.065, 3.4, 10]} />{OTTONE}</mesh>)}
        </group>
      </group>
    </group>
  )
}

/* ================= Briscola chiamata: aggiudicato! ================= */
const COLPI = [0.5, 0.95, 1.6]
export function aggiudicato(at: V3, s: number, chi: string, fine: () => void) {
  return momento({ ms: 3000, fine, nodo: <Martelletto at={at} s={s} />, sopra: <Conto chi={chi} /> })
}
function Conto({ chi }: { chi: string }) {
  const p = usePassi([...COLPI.map((x) => x * 1000)])
  return (
    <>
      {p > 0 && p < 3 && <div className="absolute inset-x-0 top-[24%] text-center"><b key={p} className="conta inline-block font-display text-5xl text-oro" style={{ animation: 'posa .2s ease-out' }}>{p === 1 ? 'E uno…' : 'e due…'}</b></div>}
      <Scritta testo="AGGIUDICATO!" sotto={chi} dopo={COLPI[2] * 1000 + 40} dura={1300} />
    </>
  )
}
function Martelletto({ at, s }: { at: V3; s: number }) {
  const g = useRef<THREE.Group>(null), base = useRef<THREE.Group>(null)
  usePassi(COLPI.map((x) => x * 1000), (k) => {
    suono('martello')
    thump(k === 3 ? 1 : 0.5)
    shake(k === 3 ? 0.75 : 0.22)
    onda([at[0], 0.06, at[2]], '#ffc765', k === 3 ? 3 : 1.4)
    if (k === 3) scintille([at[0], 0.5 * s, at[2]], '#ffe2b0', 24, 1)
  })
  useTempo((t) => {
    const via = liscia((t - 2.5) / 0.4), entra = liscia(t / 0.25)
    let a = 0.8
    for (const [i, c] of COLPI.entries()) {
      const q = t - c, su = i === 2 ? 0.62 : 0.3
      if (q > -0.3 && q <= -0.08) a = 0.8 + Math.sin(((q + 0.3) / 0.22) * Math.PI / 2) * su
      else if (q > -0.08 && q < 0) a = (0.8 + su) * (-q / 0.08)
      else if (q >= 0 && q < 0.12) a = Math.sin((q / 0.12) * Math.PI) * 0.1
      else if (q >= 0.12 && q < 0.32 && i < 2) a = 0.8 * liscia((q - 0.12) / 0.2)
      else if (q >= 0.12 && i === 2) a = 0.8 * liscia((q - 0.9) / 0.3)
    }
    if (g.current) {
      g.current.rotation.z = -a
      g.current.position.set(2.35 + (1 - entra) * 5 + via * 6, 0.82 + via * 2, 0)
    }
    if (base.current) base.current.scale.setScalar(Math.max(0.001, entra * (1 - via)))
  })
  return (
    <group position={at} scale={s}>
      <group ref={base}>
        <mesh position-y={0.17} castShadow receiveShadow><cylinderGeometry args={[0.92, 1.02, 0.34, 36]} /><meshStandardMaterial color="#5a3722" roughness={0.45} /></mesh>
        <mesh position-y={0.3}><cylinderGeometry args={[0.945, 0.955, 0.05, 36]} />{OTTONE}</mesh>
      </group>
      <group ref={g} position={[8, 0.82, 0]}>
        <mesh position={[-1.1, 0, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.09, 0.13, 2.5, 14]} /><meshStandardMaterial color="#8a6340" roughness={0.5} /></mesh>
        <mesh position={[-2.35, 0, 0]} castShadow><cylinderGeometry args={[0.44, 0.44, 0.96, 28]} /><meshStandardMaterial color="#6f4a30" roughness={0.42} /></mesh>
        {[-0.3, 0.3].map((y) => <mesh key={y} position={[-2.35, y, 0]}><cylinderGeometry args={[0.465, 0.465, 0.1, 28]} />{OTTONE}</mesh>)}
      </group>
    </group>
  )
}

/* ================= Tombola: scoppia la gabbia ================= */
/** dopo quanto scoppia (ms): fino a lì la gabbia vera trema (vedi TombolaView) */
export const SCOPPIO = 1500
export function scoppia(at: V3, s: number, boom: () => void) {
  return momento({ ms: 3900, nodo: <Scoppia at={at} s={s} boom={boom} /> })
}
function Scoppia({ at, s, boom }: { at: V3; s: number; boom: () => void }) {
  const p = usePassi([200, 800, SCOPPIO], (k) => {
    if (k < 3) {
      sfx('ball')
      return shake(0.2 * k)
    }
    boom()
    sfx('boom', 0.6)
    sfx('win')
    shake(1)
    thump(1)
    onda([at[0], 0.05, at[2]], '#ffc765', 4)
    scintille([at[0], 1.4 * s, at[2]], '#ffc765', 36, 1.4)
  })
  // poche palline, che saltano fuori, rimbalzano vicino alla gabbia e spariscono: il tabellone si deve leggere
  return p >= 3 ? <Pioggia palle n={26} da={[at[0], 1.3 * s, at[2]]} colore="#e9d6ae" lato="#8a5a34" r={0.22 * s} su={5.4} largo={1.15} via={1.7} /> : null
}

import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { sfx, thump } from '../src/core/fx'
import { shake } from '../src/play/shake'
import type { Seat } from '../src/play/useMatch'
import { Tavolo } from '../src/tre/bisca'
import { Tutte as Carte, manoDi, type CartaSpec } from '../src/tre/carte'
import { Bicchiere, Dado } from '../src/tre/dadi3d'
import { onda, scintille } from '../src/tre/effetti'
import { PilaFiches } from '../src/tre/gettoni'
import { Personaggio, type Prova } from '../src/tre/giocatori'
import { Mare, Modello } from '../src/tre/mare'
import { Disco } from '../src/tre/pezzi'
import { usePittura, useTex } from '../src/tre/risorse'
import type { V3 } from '../src/tre/scena'
import { Gabbia } from '../src/tre/tombola'
import { Camera, Fumetto, Scritta } from './attrezzi'
import { GLITCH, liscia, PING, Pioggia, Sala, useAlto, usePassi, useTempo, ZIO } from './scene'
import { suono } from './suoni'

export const DON: Seat = { name: 'Don Fiches', kind: 'bot', avatar: 'don-fiches' }
export const FROTTOLA: Seat = { name: 'Don Frottola', kind: 'bot', avatar: 'bot-bugiardo' }
/** un disegno del mazzo, ritagliato dal foglio */
export function useFaccia(i: number, dentro = 0) {
  const t = useTex('v2/carte/pop-full.webp')
  return useMemo(() => {
    if (!t) return null
    const c = t.clone()
    c.repeat.set((1 - dentro * 2) / 8, (1 - dentro * 1.6) / 5)
    c.offset.set(((i % 8) + dentro) / 8, 1 - (Math.floor(i / 8) + 1 - dentro * 0.8) / 5)
    return c
  }, [t, i, dentro])
}

/** due avversari seduti di fronte, con le carte in mano */
export function Due({ a = ZIO, b = PING, mano = 3, umori = [], prove = [], guarda = [] }: { a?: Seat; b?: Seat; mano?: number; umori?: ('felice' | 'triste' | 'fiero' | undefined)[]; prove?: (Prova | null)[]; guarda?: number[] }) {
  const alto = useAlto()
  const [w, d] = alto ? [6.6, 9.4] : [12.4, 7.4]
  const posti = [a, b].map((chi, i) => ({ chi, at: [(i ? 1 : -1) * (alto ? 1.55 : 2.9), -0.42, -d / 2 - 0.95] as V3 }))
  const s = alto ? 1.12 : 1.28
  return (
    <>
      <Tavolo w={w} d={d} />
      {posti.map((p, i) => <Personaggio key={i} seat={p.chi} posto={i + 1} at={p.at} yaw={0} s={s} umore={umori[i]} prova={prove[i]} guarda={guarda[i] ?? 0} />)}
      {mano > 0 && <Carte carte={posti.flatMap((p, k) => Array.from({ length: mano }, (_, i): CartaSpec => ({ id: `m${k}-${i}`, su: false, ...manoDi({ at: p.at, yaw: 0, s, p: k + 1 }, i, mano) })))} />}
    </>
  )
}
/** dove stanno gli occhi di chi siede di fronte */
export const occhi = (x: number, alto: boolean): V3 => [x, 2.35, (alto ? -4.7 : -3.7) - 0.95]

/* ---------- 10. mezzogiorno di fuoco ---------- */
export function Mezzogiorno() {
  const alto = useAlto(), x = alto ? 1.55 : 2.9, z = occhi(0, alto)[2]
  const p = usePassi([500, 1900, 3300, 3750], (k) => { if (k === 1 || k === 2) { suono('campana'); sfx('heart') } if (k === 4) { sfx('cupSlam'); thump(1); shake(0.8); onda([0, 0.05, 0.4], '#ffc765', 3.2); scintille([0, 0.2, 0.4], '#ffe2b0', 26, 1.1) } })
  const lato = p === 1 ? -1 : 1
  return (
    <>
      <Due mano={1} umori={p >= 4 ? ['triste', 'felice'] : []} prove={[null, null]} />
      {(p === 1 || p === 2) && <Camera pos={[lato * x, 2.45, z + (alto ? 5.6 : 4)]} look={[lato * x, 2.3, z]} />}
      <Carte carte={[
        { id: 'S9', faccia: 'S9', su: true, p: [-0.8, 0.02, 0], rot: -7, s: 1.6 },
        { id: 'B3', faccia: 'B3', su: true, p: p >= 3 ? [0.75, 0.05, 0.4] : [0.75, 3, 9], da: [0.75, 3, 9], rot: 6, s: 1.6, peso: 1, luce: p >= 4 ? '#ffc765' : null },
      ]} />
    </>
  )
}
export function BandeNere() {
  const p = usePassi([300, 3300])
  return <>{['top-0', 'bottom-0'].map((c) => <div key={c} className={`pointer-events-none absolute inset-x-0 ${c} bg-black transition-[height] duration-300`} style={{ height: p === 1 ? '24%' : 0 }} />)}</>
}

/* ---------- 11. le figure si alzano ---------- */
export function Figure() {
  const alto = useAlto()
  // il re di spade, il cavallo di bastoni, l'asso di denari
  const re = useFaccia(29, 0.05)
  const sfuma = usePittura(128, 192, (g, W, H) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H)
    g.filter = 'blur(9px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(18, 16, W - 36, H - 26, 26); g.fill()
  }, [])
  const g = useRef<THREE.Group>(null), luce = useRef<THREE.Mesh>(null)
  const p = usePassi([400, 950, 3900], (k) => { if (k === 2) { sfx('king'); thump(0.8); shake(0.4); onda([0, 0.05, 0.3], '#ffc765', 3) } if (k === 3) sfx('whoosh') })
  useTempo((t) => {
    const su = liscia((t - 0.95) / 0.45) * (1 - liscia((t - 3.9) / 0.35))
    if (g.current) {
      g.current.visible = su > 0.01
      // si alza di scatto, supera un po' il dritto e torna
      g.current.rotation.x = -Math.PI / 2 + su * (Math.PI / 2 - 0.2) + Math.sin(Math.min(1, Math.max(0, (t - 1.3) / 0.6)) * Math.PI * 3) * 0.12 * Math.exp(-Math.max(0, t - 1.3) * 4)
      g.current.scale.setScalar(0.7 + su * 0.75)
      g.current.rotation.z = Math.sin(t * 2.2) * 0.035 * su
    }
    if (luce.current) (luce.current.material as THREE.MeshBasicMaterial).opacity = su * 0.32
  })
  return (
    <>
      <Sala chi={GLITCH} mano={2} umore={p === 2 ? 'triste' : undefined} />
      <Carte carte={[{ id: 'S10', faccia: 'S10', su: true, p: p >= 1 ? [0, 0.03, 0.6] : [0, 1, 8], da: [0, 1, 8], s: 2, peso: 0.7, luce: p === 2 ? '#ffc765' : null }]} />
      <group ref={g} position={[0, 0.08, alto ? 1.4 : 1.3]} visible={false}>
        {re && <mesh position-y={1.35} renderOrder={6}><planeGeometry args={[1.8, 2.8]} /><meshBasicMaterial map={re} alphaMap={sfuma} transparent toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></mesh>}
      </group>
      <mesh ref={luce} position={[0, 1.6, 0.9]}><coneGeometry args={[1.7, 3.4, 32, 1, true]} /><meshBasicMaterial color="#ffc765" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </>
  )
}

/* ---------- 12. il lazo ---------- */
const PEZZI_CORDA = 34
export function Lazo() {
  const alto = useAlto()
  const pila: V3 = alto ? [0.5, 0, -2.6] : [1.2, 0, -1.9], casa: V3 = alto ? [-1.2, 0, 3] : [-2.6, 0, 2.2]
  const cappio = useRef<THREE.Mesh>(null), corda = useRef<THREE.InstancedMesh>(null), mazzo = useRef<THREE.Group>(null)
  const o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.QuadraticBezierCurve3(), [])
  const p = usePassi([300, 750, 1200, 1700, 2050, 2650], (k) => { if (k <= 3) suono('corda'); if (k === 4) suono('schiocco'); if (k === 5) { sfx('steal'); sfx('whoosh') } if (k === 6) { sfx('take'); thump(0.8); shake(0.45); scintille([casa[0], 0.2, casa[2]], '#ffe2b0', 18, 0.9) } })
  useTempo((t) => {
    const gira = 1 - liscia((t - 1.35) / 0.35), tira = liscia((t - 2.05) / 0.55)
    // sopra la testa, poi giù attorno al mazzo, poi a casa con tutto il mazzo
    const x = THREE.MathUtils.lerp(pila[0] + Math.cos(t * 11) * 0.7 * gira - gira * 0.6, casa[0], tira)
    const z = THREE.MathUtils.lerp(pila[2] + Math.sin(t * 11) * 0.5 * gira + gira * 1.6, casa[2], tira)
    const y = 0.35 + gira * 3 + Math.sin(tira * Math.PI) * 0.8
    const r = 1.15 - liscia((t - 1.7) / 0.18) * 0.32
    if (cappio.current) { cappio.current.position.set(x, y, z); cappio.current.scale.set(r, r, 1); cappio.current.rotation.set(-Math.PI / 2 + Math.sin(t * 11) * 0.3 * gira, Math.cos(t * 11) * 0.3 * gira, 0); (cappio.current.material as THREE.Material).visible = t < 3.3 }
    if (mazzo.current) { mazzo.current.position.set(pila[0] + (casa[0] - pila[0]) * tira, Math.sin(tira * Math.PI) * 0.8, pila[2] + (casa[2] - pila[2]) * tira); mazzo.current.rotation.y = tira * 5.9 }
    const m = corda.current
    if (!m) return
    m.visible = t < 3.3
    c.v0.set(x, y, z + r * 0.8)
    c.v2.set(casa[0] + 1.6, 0.6 + gira, casa[2] + 5)
    c.v1.lerpVectors(c.v0, c.v2, 0.5)
    c.v1.y += gira * 1.6 - (1 - gira) * 0.5 * (1 - tira)
    c.v1.x += Math.sin(t * 11) * gira
    for (let i = 0; i < PEZZI_CORDA; i++) {
      const k = (i + 0.5) / PEZZI_CORDA
      c.getPoint(k, o.position)
      o.up.set(0, 1, 0)
      o.lookAt(c.getPoint(Math.min(1, k + 0.01)))
      o.scale.set(1, 1, c.v0.distanceTo(c.v2) / PEZZI_CORDA + 0.12)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  const filo = useMemo(() => new THREE.CylinderGeometry(0.055, 0.055, 1, 7).rotateX(Math.PI / 2), [])
  return (
    <>
      <Sala umore={p >= 5 ? 'triste' : undefined} mano={2} />
      <group ref={mazzo} position={pila}>
        {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[Math.sin(i * 7) * 0.05, 0.03 + i * 0.045, Math.cos(i * 5) * 0.05]} rotation-y={Math.sin(i * 3) * 0.1}><boxGeometry args={[1.1, 0.035, 1.75]} /><meshStandardMaterial color={i % 2 ? '#e9dcc0' : '#c9b48c'} roughness={0.8} /></mesh>)}
        <Carte carte={[{ id: 'cima', faccia: 'D10', su: true, p: [0, 0.68, 0], s: 1.12 }]} />
      </group>
      <mesh ref={cappio}><torusGeometry args={[1, 0.06, 8, 44]} /><meshStandardMaterial color="#c9b48c" roughness={0.95} /></mesh>
      <instancedMesh ref={corda} args={[filo, undefined, PEZZI_CORDA]} frustumCulled={false}><meshStandardMaterial color="#c9b48c" roughness={0.95} /></instancedMesh>
    </>
  )
}

/* ---------- 13. il rastrello del banco ---------- */
export function Rastrello() {
  const alto = useAlto(), g = useRef<THREE.Group>(null), pile = useRef<THREE.Group>(null)
  const da = alto ? -2.6 : -1.9, a = alto ? 2.6 : 1.6
  usePassi([1000, 1500, 2050, 2700], (k) => { if (k < 4) sfx('chips'); if (k === 4) { sfx('coin'); scintille([0, 0.4, a], '#ffc765', 20, 0.9) } })
  useTempo((t) => {
    const giu = liscia((t - 0.5) / 0.4), va = liscia((t - 0.95) / 1.7), via = liscia((t - 2.8) / 0.6)
    const z = da + (a - da) * va
    if (g.current) g.current.position.set(0, 0.06 + (1 - giu) * 2.4 + Math.sin(via * Math.PI) * 0.8, z - 0.75 - via * 7 - (1 - giu) * 2)
    if (pile.current) { pile.current.position.z = z; pile.current.rotation.x = Math.sin(t * 22) * 0.02 * va * (1 - va) * 4 }
  })
  const p = usePassi([300, 3000])
  return (
    <>
      <Sala chi={DON} umore={p >= 2 ? 'fiero' : undefined} />
      <Carte carte={[{ id: 'a', faccia: 'A-s', su: true, p: [-0.55, 0.02, alto ? 4 : 2.9], rot: -5, s: 1.15 }, { id: 'k', faccia: 'K-h', su: true, p: [0.45, 0.04, alto ? 4 : 2.9], rot: 6, s: 1.15 }]} />
      <group ref={pile} position={[0, 0, da]}>{p >= 1 && <><PilaFiches at={[-0.95, 0, 0]} v={135} s={1.25} max={10} /><PilaFiches at={[1, 0, 0.05]} v={260} s={1.25} max={10} /></>}</group>
      <group ref={g}>
        <mesh position-y={0.16}><boxGeometry args={[4.1, 0.34, 0.12]} /><meshStandardMaterial color="#5b3a22" roughness={0.5} /></mesh>
        <mesh position-y={0.35}><boxGeometry args={[4.1, 0.06, 0.16]} /><meshStandardMaterial color="#d9a514" metalness={0.6} roughness={0.35} /></mesh>
        <mesh position={[0, 0.7, -3]} rotation-x={Math.PI / 2 + 0.16}><cylinderGeometry args={[0.07, 0.07, 6.2, 10]} /><meshStandardMaterial color="#7c5a3c" roughness={0.6} /></mesh>
      </group>
    </>
  )
}

/* ---------- 14. il bicchiere lo scuoti tu ---------- */
export function Scuoti({ premi }: { /** il dito è giù; null = fa da solo */ premi: boolean | null }) {
  const alto = useAlto()
  const [solo, setSolo] = useState(0)
  const mai = useRef(true), conta = useRef(0)
  usePassi([500, 2100, 2700], (k) => setSolo(k))
  if (premi) mai.current = false
  const scuote = premi ?? (mai.current && solo === 1)
  const [giri, setGiri] = useState(0)
  const prima = useRef(false)
  const fermo = useRef(0)
  const [alza, setAlza] = useState(false)
  useTempo((t, dt) => {
    if (scuote) { conta.current += dt; if (conta.current > 0.27) { conta.current = 0; sfx('diceShake', 0.9); shake(0.12) } }
    if (scuote !== prima.current) {
      prima.current = scuote
      if (scuote) setAlza(false)
      else { fermo.current = t; setGiri((g) => g + 1); sfx('cupSlam'); thump(1); shake(0.7); onda([0, 0.05, 1], '#ffc765', 2.6) }
    }
    if (!scuote && fermo.current && !alza && t - fermo.current > 0.65) { setAlza(true); sfx('reveal'); scintille([0, 0.4, 1], '#ffc765', 16, 0.8) }
  })
  const S = alto ? 1.7 : 1.6, z = alto ? 1.2 : 0.7
  const facce = [[6, 6, 6, 2, 6], [3, 5, 5, 1, 5], [4, 4, 1, 4, 2]][giri % 3]
  return (
    <>
      <Sala chi={FROTTOLA} />
      <Bicchiere at={[alza ? 0.4 : 0, 0.02, z - (alza ? 1.6 : 0)]} s={S * 1.25} colore="#d9a514" scuote={scuote} alzato={alza} />
      {alza && facce.map((v, i) => <Dado key={i} at={[(i - 2) * 0.86, 0, z + 0.5 + (i % 2 ? 0.75 : 0)]} v={v} s={0.72} tiro={giri} da={[0, 0.2, z]} seme={i} luce={v === facce[4] ? '#ffc765' : null} />)}
    </>
  )
}

/* ---------- 15. a cavallo del siluro ---------- */
export function InGroppa() {
  const alto = useAlto(), siluro = useRef<THREE.Group>(null), nave = useRef<THREE.Group>(null), elica = useRef<THREE.Mesh>(null)
  const [cam, setCam] = useState<{ pos: V3; look: V3 } | null>(null)
  const botto = useRef(false), schiuma = useRef(0), passo = useRef(0)
  const Z = -2.9, S = 1.05
  usePassi([350], () => { sfx('torpedo'); sfx('splash', 0.6) })
  useTempo((t, dt) => {
    const k = Math.min(1, Math.max(0, (t - 0.35) / 2.1)), z = 4.8 + (Z + 0.6 - 4.8) * k ** 1.35
    if (siluro.current) { siluro.current.position.set(Math.sin(t * 7) * 0.05, ACQUA_Y, z); siluro.current.visible = k < 1 && t > 0.3 }
    if (elica.current) elica.current.rotation.z += dt * 40
    schiuma.current += dt
    if (k > 0 && k < 1 && schiuma.current > 0.035) { schiuma.current = 0; scintille([(Math.random() - 0.5) * 0.3, ACQUA_Y, z + 0.9], '#e6fbff', 2, 0.35) }
    // la camera corre dietro al siluro, poi resta a guardare
    passo.current += dt
    if (passo.current > 0.045) { passo.current = 0; if (t > 0.35 && k < 1) setCam({ pos: [0.5, 1.9, z + (alto ? 5 : 4)], look: [0, 0.7, z - 3] }) }
    if (k >= 1 && !botto.current) {
      botto.current = true
      setCam({ pos: [2.6, 3.4, Z + (alto ? 10 : 7.5)], look: [0, 0.7, Z] })
      sfx('boom'); thump(1); shake(1)
      for (const c of ['#ffb03a', '#ff5a2b', '#fff3c4']) scintille([0, 0.6, Z], c, 26, 1.5)
      scintille([0, 0.4, Z + 0.4], '#e6fbff', 30, 1.3)
      setTimeout(() => sfx('sink'), 500)
    }
    if (nave.current && botto.current) { const q = liscia((t - 2.9) / 2.9); nave.current.rotation.set(q * 0.2, 0, -q * 0.95); nave.current.position.y = ACQUA_Y - 0.05 - q * 0.75 }
  })
  return (
    <>
      <Mare vasca={{ at: [0, 0, 0], s: S }} colore="#ffb347" fondo="#0b3a55" attiva={false} />
      {cam && <Camera pos={cam.pos} look={cam.look} />}
      <group ref={nave} position={[0, ACQUA_Y - 0.05, Z]} scale={1.35}><Modello len={4} colore="#f07a55" /></group>
      <group ref={siluro} visible={false} scale={1.25}>
        <mesh rotation-x={Math.PI / 2}><capsuleGeometry args={[0.16, 0.9, 6, 14]} /><meshStandardMaterial color="#3d4a52" metalness={0.6} roughness={0.35} /></mesh>
        <mesh position-z={-0.42} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.165, 0.165, 0.14, 16]} /><meshStandardMaterial color="#b0301f" /></mesh>
        <mesh ref={elica} position-z={0.68}><boxGeometry args={[0.44, 0.07, 0.04]} /><meshStandardMaterial color="#d9a514" metalness={0.6} roughness={0.3} /></mesh>
      </group>
    </>
  )
}
const ACQUA_Y = 0.24

/* ---------- 16. la coppia che si ritrova ---------- */
export function Coppia() {
  const alto = useAlto()
  const p = usePassi([500, 1000, 1700, 2050, 3000], (k) => { if (k <= 2) sfx('flip'); if (k === 3) sfx('whoosh'); if (k === 4) { sfx('match'); shake(0.25); scintille([0, 1.9, 1.2], '#ffc765', 24, 1); scintille([0, 1.9, 1.2], '#f07a55', 14, 0.8) } if (k === 5) sfx('take') })
  const COL = alto ? 3 : 4, RIG = alto ? 4 : 2
  const dx = alto ? 1.75 : 2.2, dz = alto ? 1.95 : 2.7, s = alto ? 1.1 : 1.45
  const [a, b] = alto ? [3, 8] : [1, 7]
  const carte = Array.from({ length: COL * RIG }, (_, i): CartaSpec => {
    const base: V3 = [((i % COL) - (COL - 1) / 2) * dx, 0.02, (Math.floor(i / COL) - (RIG - 1) / 2) * dz]
    if (i !== a && i !== b) return { id: `c${i}`, su: false, p: base, s }
    const l = i === a ? -1 : 1, su = i === a ? p >= 1 : p >= 2
    if (p < 3) return { id: `c${i}`, faccia: 'C9', su, p: su ? [base[0], 0.15, base[2]] : base, s, luce: su ? '#ffc765' : null }
    if (p >= 5) return { id: `c${i}`, faccia: 'C9', su: true, p: [alto ? 2.2 : 4.6, 0.05 + (l > 0 ? 0.03 : 0), alto ? 4.1 : 2.6], rot: l * 8, s: s * 0.8 }
    // in aria, si corrono incontro e si danno una spallata
    return { id: `c${i}`, faccia: 'C9', su: true, p: [l * (p === 3 ? 1.5 : 0.72), 1.7, 1.2], rot: l * (p === 3 ? 14 : -9), s: s * 1.25, luce: '#ffc765' }
  })
  return <><Sala chi={PING} umore={p === 4 ? 'felice' : undefined} /><Carte carte={carte} /></>
}

/* ---------- 17. sotto la lampada ---------- */
export function Lampada() {
  const alto = useAlto(), at = occhi(0, alto), lamp = useRef<THREE.Group>(null), gocce = useRef<THREE.InstancedMesh>(null)
  const o = useMemo(() => new THREE.Object3D(), [])
  const p = usePassi([350, 1000, 3000, 3500], (k) => { if (k === 1) suono('leva'); if (k === 2) sfx('heart'); if (k === 3) sfx('flip'); if (k === 4) { sfx('dubito'); shake(0.6) } })
  useTempo((t) => {
    if (lamp.current) { lamp.current.rotation.z = Math.sin(t * 2.3) * 0.26 * Math.exp(-t * 0.25); lamp.current.position.y = 6.6 + (1 - liscia((t - 0.2) / 0.4)) * 4 }
    for (let i = 0; i < 7; i++) {
      const q = (t * 0.75 + i / 7) % 1
      o.position.set(at[0] + (i % 2 ? 0.52 : -0.52) + Math.sin(i * 5) * 0.16, 2.95 - q * q * 1.9, at[2] + 0.5)
      o.scale.setScalar(t > 1.2 && t < 4.6 ? 0.055 * (q < 0.9 ? 1 : 0) : 0)
      o.scale.y *= 1.6
      o.updateMatrix()
      gocce.current?.setMatrixAt(i, o.matrix)
    }
    if (gocce.current) gocce.current.instanceMatrix.needsUpdate = true
  })
  const z = alto ? 0.6 : 0.3
  return (
    <>
      <Sala chi={FROTTOLA} umore={p >= 4 ? 'triste' : undefined} mano={2} />
      {p >= 1 && p < 3 && <Camera pos={[0, 3.1, at[2] + (alto ? 8.6 : 6.6)]} look={[0, 2.2, at[2]]} />}
      <Carte carte={[{ id: 'x', faccia: '7-c', su: p >= 3, p: [0, p === 3 ? 0.8 : 0.02, z], s: 1.9, luce: p >= 4 ? '#f07a55' : null }]} />
      <group ref={lamp} position={[0, 9, at[2] + 0.9]}>
        <mesh position-y={2}><cylinderGeometry args={[0.03, 0.03, 4, 6]} /><meshStandardMaterial color="#222" /></mesh>
        <mesh position-y={-0.1}><coneGeometry args={[0.95, 0.7, 28, 1, true]} /><meshStandardMaterial color="#2f5f40" side={THREE.DoubleSide} roughness={0.4} /></mesh>
        <mesh position-y={-0.3}><sphereGeometry args={[0.24, 14, 10]} /><meshBasicMaterial color="#fff3c4" toneMapped={false} /></mesh>
        <mesh position-y={-3}><coneGeometry args={[2.5, 5.4, 32, 1, true]} /><meshBasicMaterial color="#ffd98a" transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      </group>
      <instancedMesh ref={gocce} args={[undefined, undefined, 7]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#9fe0ff" toneMapped={false} /></instancedMesh>
    </>
  )
}
export function Buio() {
  const p = usePassi([350, 3000])
  return <><div className="pointer-events-none absolute inset-0 transition-opacity duration-300" style={{ opacity: p === 1 ? 1 : 0, background: 'radial-gradient(ellipse 48% 34% at 50% 34%, transparent 40%, rgb(0 0 0 / .86) 100%)' }} />{p >= 2 && <Scritta dopo={450} testo="BUGIARDO!" colore="pink" />}</>
}

/* ---------- 18. la mangiata a catena ---------- */
const SALTI: [number, number][] = [[-3, 3], [-1, 1], [1, -1], [3, -3]]
export function Catena() {
  const alto = useAlto(), u = alto ? 0.76 : 0.82
  const pedina = useRef<THREE.Group>(null), prese = useRef<(THREE.Group | null)[]>([]), fatte = useRef(0)
  const lato = 8 * u
  usePassi([700, 1500, 2300, 3100], (k) => { if (k <= 3) return; sfx('scopa'); shake(0.9) })
  useTempo((t) => {
    const n = Math.min(3, Math.max(0, (t - 0.6) / 0.8)), i = Math.min(2, Math.floor(n)), e = Math.min(1, n - i), m = liscia(e)
    const [a, b] = [SALTI[i], SALTI[i + 1]]
    pedina.current?.position.set((a[0] + (b[0] - a[0]) * m) * u, 0.2 + Math.sin(Math.PI * m) * (1 + i * 0.6), (a[1] + (b[1] - a[1]) * m) * u)
    const giu = Math.floor(n + 0.02)
    if (giu > fatte.current) {
      const [x, z] = SALTI[giu]
      fatte.current = giu
      suono('gradino', giu * 2 - 2); sfx('eat'); thump(0.4 + giu * 0.2); shake(0.18 + giu * 0.2)
      onda([x * u, 0.25, z * u], '#ffc765', 1.1 + giu * 0.6); scintille([x * u, 0.3, z * u], '#ffe2b0', 7 * giu, 0.6 + giu * 0.2)
    }
    // le mangiate schizzano via e si impilano sul bordo
    prese.current.forEach((o, j) => {
      if (!o) return
      const q = liscia((t - 0.6 - j * 0.8 - 0.45) / 0.55), [x, z] = [SALTI[j][0] + 1, SALTI[j][1] - 1]
      const meta: V3 = alto ? [-2.4, 0.2 + j * 0.2, 4] : [4.9, 0.2 + j * 0.2, 2.4]
      o.position.set(x * u + (meta[0] - x * u) * q, 0.2 + (meta[1] - 0.2) * q + Math.sin(q * Math.PI) * 2.2, z * u + (meta[2] - z * u) * q)
      o.rotation.set(q * Math.PI * 4, 0, q * Math.PI * 2)
    })
  })
  return (
    <>
      <Sala chi={GLITCH} />
      <group>
        <mesh position-y={0.08}><boxGeometry args={[lato + 0.4, 0.16, lato + 0.4]} /><meshStandardMaterial color="#5b3a22" roughness={0.5} /></mesh>
        {Array.from({ length: 64 }, (_, i) => { const x = (i % 8) - 3.5, z = Math.floor(i / 8) - 3.5; return <mesh key={i} rotation-x={-Math.PI / 2} position={[x * u, 0.17, z * u]}><planeGeometry args={[u, u]} /><meshStandardMaterial color={((i % 8) + Math.floor(i / 8)) % 2 ? '#4a2d1a' : '#c9a874'} roughness={0.6} /></mesh> })}
        <group position={[-0.5 * u, 0, -0.5 * u]}>
          <group ref={pedina}><Disco tipo="dama-ciano" r={u * 0.43} h={0.18} luce="#ffc765" /></group>
          {[0, 1, 2].map((j) => <group key={j} ref={(o) => void (prese.current[j] = o)}><Disco tipo="magenta" r={u * 0.42} h={0.17} /></group>)}
          {[[-2, -2], [0, -3], [2, 1]].map(([x, z]) => <group key={`${x}${z}`} position={[x * u + u, 0.18, z * u]}><Disco tipo="magenta" r={u * 0.42} h={0.17} /></group>)}
          {[[1, 3], [3, 3]].map(([x, z]) => <group key={`c${x}${z}`} position={[x * u, 0.18, z * u]}><Disco tipo="ciano" r={u * 0.42} h={0.17} /></group>)}
        </group>
      </group>
    </>
  )
}
export function Contatore() {
  const p = usePassi([1400, 2200, 3000, 4300])
  return p > 0 && p < 4 ? <div className="pointer-events-none absolute inset-x-0 top-[17%] text-center"><b key={p} className="conta inline-block font-display text-neon-gold" style={{ fontSize: `${38 + p * 16}px`, animation: 'posa .25s cubic-bezier(.2,.9,.3,1.6)', rotate: '-5deg' }}>x{p}</b></div> : null
}

/* ---------- 19. si svuota la griglia ---------- */
const PIENA = '.......|...o...|..xo...|..ox.x.|x.oxoo.|xoxxoxo'.split('|')
export function Svuota() {
  const alto = useAlto(), u = alto ? 0.78 : 0.72, H = 6 * u
  const lastra = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-3.7 * u, 0); s.lineTo(3.7 * u, 0); s.lineTo(3.7 * u, H + 0.2); s.lineTo(-3.7 * u, H + 0.2); s.closePath()
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) { const h = new THREE.Path(); h.absarc((c - 3) * u, (r + 0.5) * u + 0.08, u * 0.4, 0, Math.PI * 2, true); s.holes.push(h) }
    return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 22 })
  }, [u, H])
  const pezzi = useMemo(() => PIENA.flatMap((riga, r) => [...riga].flatMap((v, c) => (v === '.' ? [] : [{ v, i: r * 7 + c, p: new THREE.Vector3((c - 3) * u, (5.5 - r) * u + 0.08, 0), v3: new THREE.Vector3(), giu: 0 }]))), [u])
  const g = useRef<(THREE.Group | null)[]>([]), sbarra = useRef<THREE.Mesh>(null), suoni = useRef(0)
  usePassi([700, 1050], (k) => { if (k === 1) sfx('stamp'); else { suono('leva'); shake(0.4) } })
  useTempo((t, dt) => {
    const apre = liscia((t - 1) / 0.25)
    if (sbarra.current) sbarra.current.position.x = apre * 8 * u
    pezzi.forEach((x, k) => {
      const o = g.current[k]
      if (!o) return
      if (t > 1.1 + x.i * 0.004 && x.giu < 1) {
        x.v3.y -= 16 * dt
        x.p.addScaledVector(x.v3, dt)
        // sotto la griglia: rimbalza, si corica e rotola verso chi guarda
        if (x.p.y < 0.12) {
          x.p.y = 0.12
          if (Math.abs(x.v3.y) > 1 && suoni.current++ % 3 === 0) sfx('drop', 0.5)
          x.v3.set((Math.sin(x.i * 9.7) * 3.4 + x.v3.x) * 0.62, Math.abs(x.v3.y) * 0.4, x.v3.z ? x.v3.z * 0.6 : 1.6 + ((x.i * 37) % 30) / 9)
          if (x.v3.y < 0.9) x.giu = 1
        }
      }
      o.position.copy(x.p)
      const piega = Math.min(1, Math.max(0, x.p.z * 1.4))
      o.rotation.set((1 - piega) * (Math.PI / 2), 0, piega && !x.giu ? x.p.z * 2 : 0)
    })
  })
  const z = alto ? -1.6 : -1.3
  return (
    <>
      <Sala chi={PING} umore="felice" />
      <group position={[0, 0.02, z]}>
        {[-0.2, 0.14].map((d) => <mesh key={d} geometry={lastra} position={[0, 0.12, d]}><meshStandardMaterial color="#7c4a24" roughness={0.5} /></mesh>)}
        <mesh ref={sbarra} position={[0, 0.08, 0]}><boxGeometry args={[7.4 * u, 0.1, 0.3]} /><meshStandardMaterial color="#d9a514" metalness={0.6} roughness={0.3} /></mesh>
        {[-1, 1].map((l) => <mesh key={l} position={[l * 3.85 * u, H * 0.5, 0]}><boxGeometry args={[0.22, H + 0.5, 0.7]} /><meshStandardMaterial color="#5b3a22" roughness={0.5} /></mesh>)}
        {pezzi.map((x, k) => <group key={k} ref={(o) => void (g.current[k] = o)}><group position-y={-0.08}><Disco tipo={x.v === 'o' ? 'ciano' : 'magenta'} r={u * 0.44} h={0.15} /></group></group>)}
      </group>
    </>
  )
}

/* ---------- 20. la clessidra ---------- */
export function Clessidra() {
  const alto = useAlto(), g = useRef<THREE.Group>(null), su = useRef<THREE.Mesh>(null), giu = useRef<THREE.Mesh>(null), filo = useRef<THREE.Mesh>(null), secondi = useRef(0)
  const vetro = useMemo(() => new THREE.LatheGeometry([[0.98, 0], [1, 0.5], [0.8, 1.15], [0.12, 1.62], [0.12, 1.72], [0.8, 2.2], [1, 2.85], [0.98, 3.34]].map(([x, y]) => new THREE.Vector2(x, y)), 36), [])
  const sabbia = useMemo(() => [new THREE.CylinderGeometry(0.86, 0.08, 1.05, 30).translate(0, 0.525, 0), new THREE.CylinderGeometry(0.12, 0.92, 1, 30).translate(0, 0.5, 0)], [])
  const DURA = 4.4
  const p = usePassi([350, 900, 5300], (k) => { if (k === 1) sfx('whoosh'); if (k === 2) sfx('cupSlam', 0.6); if (k === 3) { suono('campanello'); setTimeout(() => suono('campanello'), 160); shake(0.5); onda([0, 0.05, 0.4], '#f07a55', 3) } })
  useTempo((t) => {
    const k = Math.min(1, Math.max(0, (t - 0.9) / DURA)), fretta = Math.max(0, (k - 0.6) / 0.4) * (k < 1 ? 1 : 0)
    if (g.current) { g.current.rotation.z = (1 - liscia((t - 0.35) / 0.5)) * Math.PI + Math.sin(t * 42) * 0.045 * fretta; g.current.position.y = 1.9 + Math.sin(liscia((t - 0.35) / 0.5) * Math.PI) * 1.4 }
    if (su.current) { const q = Math.max(0.001, 1 - k) ** 0.45; su.current.scale.set(q, q, q); su.current.visible = k < 0.995 }
    if (giu.current) giu.current.scale.set(0.35 + 0.65 * k ** 0.4, Math.max(0.001, k ** 0.6), 0.35 + 0.65 * k ** 0.4)
    if (filo.current) filo.current.visible = k > 0 && k < 0.99
    if (t > 0.9 && k < 1 && t > secondi.current) { secondi.current = t + (fretta ? 0.45 - fretta * 0.2 : 0.7); if (fretta) sfx('tickUrgent', 0.6); else sfx('tick', 0.5); suono('sabbia') }
  })
  const S = alto ? 1.05 : 0.95
  return (
    <>
      <Due a={GLITCH} b={PING} mano={0} umori={p >= 3 ? ['triste', 'triste'] : []} />
      <group ref={g} position={[0, 1.9, 0.6]} scale={S}>
        <group position-y={-1.67}>
          <mesh geometry={vetro}><meshStandardMaterial color="#dff4ff" transparent opacity={0.24} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
          {/* sabbia sopra (punta in giù) e sotto (mucchietto) */}
          <mesh ref={su} position-y={1.7} geometry={sabbia[0]}><meshStandardMaterial color="#d8b25a" emissive="#9a6a1c" emissiveIntensity={0.4} roughness={1} /></mesh>
          <mesh ref={giu} position-y={0.03} geometry={sabbia[1]}><meshStandardMaterial color="#d8b25a" emissive="#9a6a1c" emissiveIntensity={0.4} roughness={1} /></mesh>
          <mesh ref={filo} position-y={0.95}><cylinderGeometry args={[0.03, 0.03, 1.6, 8]} /><meshBasicMaterial color="#e8c77a" /></mesh>
          {[-0.08, 3.42].map((y) => <mesh key={y} position-y={y}><cylinderGeometry args={[1.22, 1.22, 0.18, 36]} /><meshStandardMaterial color="#6b4326" roughness={0.45} /></mesh>)}
          {[0, 1, 2, 3].map((i) => <mesh key={i} position={[Math.cos(i * 1.571 + 0.785) * 1.1, 1.67, Math.sin(i * 1.571 + 0.785) * 1.1]}><cylinderGeometry args={[0.07, 0.07, 3.4, 10]} /><meshStandardMaterial color="#d9a514" metalness={0.6} roughness={0.35} /></mesh>)}
        </group>
      </group>
    </>
  )
}

/* ---------- 21. aggiudicato! ---------- */
export function Martelletto() {
  const alto = useAlto(), g = useRef<THREE.Group>(null)
  const COLPI = [2.2, 2.75, 3.45]
  const p = usePassi(COLPI.map((x) => x * 1000), (k) => { suono('martello'); thump(k === 3 ? 1 : 0.5); shake(k === 3 ? 0.8 : 0.25); onda([0.1, 0.4, alto ? 1.6 : 1], '#ffc765', k === 3 ? 3 : 1.4); if (k === 3) scintille([0.1, 0.5, alto ? 1.6 : 1], '#ffe2b0', 24, 1) })
  useTempo((t) => {
    if (!g.current) return
    // alza e batte: due colpi corti e uno grosso
    let a = 0.75
    for (const [i, c] of COLPI.entries()) { const q = t - c; if (q > -0.3 && q < 0) a = 0.75 + Math.sin(((q + 0.3) / 0.3) * Math.PI * 0.62) * (i === 2 ? 0.75 : 0.35) * (q > -0.07 ? -q / 0.07 : 1) - (q > -0.07 ? 0.75 * (1 + q / 0.07) : 0); else if (q >= 0 && q < 0.3) a = 0.75 * liscia(q / 0.3) }
    g.current.rotation.z = -a
    g.current.position.x = 2.3 + (1 - liscia((t - 1.5) / 0.4)) * 6
  })
  return (
    <>
      <Due mano={4} umori={p >= 3 ? ['felice', 'triste'] : []} />
      <group position={[0, 0, alto ? 1.6 : 1]}>
        <mesh position-y={0.17}><cylinderGeometry args={[0.95, 1.05, 0.34, 36]} /><meshStandardMaterial color="#5b3a22" roughness={0.45} /></mesh>
        <group ref={g} position={[8, 0.75, 0]}>
          <mesh position={[-1.1, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.09, 0.13, 2.5, 14]} /><meshStandardMaterial color="#a5683a" roughness={0.5} /></mesh>
          <mesh position={[-2.2, 0, 0]}><cylinderGeometry args={[0.44, 0.44, 1.15, 26]} /><meshStandardMaterial color="#7c4a24" roughness={0.42} /></mesh>
          {[-0.36, 0.36].map((y) => <mesh key={y} position={[-2.2, y, 0]}><cylinderGeometry args={[0.47, 0.47, 0.12, 26]} /><meshStandardMaterial color="#d9a514" metalness={0.6} roughness={0.3} /></mesh>)}
        </group>
      </group>
    </>
  )
}
export function Asta() {
  const alto = useAlto(), x = alto ? 1.55 : 2.9
  const p = usePassi([250, 750, 1250, 1750, 3450])
  return (
    <>
      {p >= 1 && p < 5 && <Fumetto at={occhi(-x, alto)} testo={p >= 3 ? '85!' : '80!'} />}
      {p >= 2 && p < 5 && <Fumetto at={occhi(x, alto)} testo={p >= 4 ? 'Passo.' : '82!'} />}
      {p >= 5 && <Scritta testo="AGGIUDICATO!" sotto="a Zio Lag, per 85" />}
    </>
  )
}

/* ---------- 22. scoppia la gabbia ---------- */
export function Scoppia() {
  const alto = useAlto()
  const [p1, setP] = useState(0)
  usePassi([200, 900, 1700], (k) => { setP(k); if (k < 3) sfx('ball'); else { sfx('boom', 0.6); sfx('win'); shake(1); scintille([0, 2, alto ? -1.5 : -1], '#ffc765', 40, 1.5) } })
  const g = useRef<THREE.Group>(null)
  useTempo((t) => { if (g.current) { const f = liscia((t - 0.6) / 1.1); g.current.position.set(Math.sin(t * 47) * 0.09 * f, 0, Math.cos(t * 39) * 0.06 * f); g.current.scale.setScalar(1 + f * 0.1) } })
  return (
    <>
      <Sala chi={DON} umore={p1 >= 3 ? 'felice' : undefined} />
      {p1 < 3 ? <group ref={g}><Gabbia at={[0, 0, alto ? -1.5 : -1]} s={alto ? 1.25 : 1.3} gira restano={78} /></group>
        : <Pioggia palle n={90} da={[0, 1.6, alto ? -1.5 : -1]} colore="#f3dfb4" lato="#a8713f" r={0.21} su={9} largo={alto ? 1.6 : 2.6} />}
    </>
  )
}

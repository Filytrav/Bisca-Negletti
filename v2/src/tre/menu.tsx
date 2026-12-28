import { ORO } from '../core/tinta'
import { SALA } from '../tema'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { coverUrl } from '../core/art'
import type { GameId } from '../core/engine'
import { useSettings } from '../core/settings'
import { useApertura } from './apertura'
import { Tavolo } from './bisca'
import { Carte, type CartaSpec } from './carte'
import { Dado } from './dadi3d'
import { gesto, Personaggio } from './giocatori'
import { PilaFiches } from './gettoni'
import { formaTonda, texAlone, useTex } from './risorse'
import type { V3 } from './scena'
import { Legno } from './legno'

/** Il menu dentro la bisca: la compagnia al tavolo e la giostra dei giochi. */

export const SEDIE: { at: V3; yaw: number }[] = [
  { at: [-1.85, -0.42, -3.6], yaw: 0.12 },
  { at: [1.85, -0.42, -3.6], yaw: -0.12 },
  { at: [-5, -0.42, -2.3], yaw: 0.72 },
  { at: [5, -0.42, -2.3], yaw: -0.72 },
]
/** tutti i personaggi, tranne Don Fiches che sta al bancone: a ogni apertura e a ogni ritorno nel menu si danno il cambio */
const TUTTI = ['bot-medio', 'bot-bugiardo', 'bot-facile', 'bot-difficile', 'a2', 'a15', 'bot-spericolato', 'a6', 'bot-prudente', 'a14', 'a5', 'a10', 'a8', 'a3', 'a13', 'a1', 'a11', 'a4', 'a9', 'a16', 'a7', 'a12']
const TURNO = 'bisca-v2:compagnia'
function prossimi(io: string) {
  let da = 0
  try {
    da = Number(localStorage.getItem(TURNO) ?? 0) || 0
    localStorage.setItem(TURNO, String((da + SEDIE.length) % TUTTI.length))
  } catch {
    /* si riparte dai primi */
  }
  // chi sta guardando non si vede seduto di fronte a sé stesso
  return Array.from({ length: SEDIE.length + 1 }, (_, i) => TUTTI[(da + i) % TUTTI.length]).filter((x) => x !== io).slice(0, SEDIE.length).map((avatar, i) => ({ ...SEDIE[i], seat: { name: avatar, kind: 'bot' as const, avatar } }))
}
const FACCE = ['C7', 'D10', 'S1', 'B9', 'D7', 'C3']
/** quello che ognuno ha davanti sul tavolo, nell'ordine di SEDIE: le sue fiches e due carte coperte */
const POSTI: { fiches: [number, number]; mano: [number, number]; rot: number }[] = [
  { fiches: [-0.75, -1.75], mano: [-1.85, -1.7], rot: 0 },
  { fiches: [0.75, -1.75], mano: [1.85, -1.7], rot: 0 },
  { fiches: [-4.95, 0.1], mano: [-4.3, -0.85], rot: 24 },
  { fiches: [4.95, 0.1], mano: [4.3, -0.85], rot: -24 },
]
/** la compagnia che gioca da sola mentre scegli */
export function Compagnia() {
  const lite = useSettings((s) => s.lite)
  const [crew] = useState(() => prossimi(`a${useSettings.getState().avatar}`))
  useEffect(() => {
    if (lite) return
    let i = 0
    const t = setInterval(() => gesto(100 + ((i += 1 + Math.floor(Math.random() * 2)) % crew.length)), 2600)
    return () => clearInterval(t)
  }, [lite])
  return (
    <>
      <Tavolo w={12.4} d={5.6} r={2.8} />
      {crew.map((c, i) => <Personaggio key={i} curioso seat={c.seat} posto={100 + i} at={c.at} yaw={c.yaw} s={1.3} active={false} guarda={0} />)}
      {POSTI.map((q, i) => <PilaFiches key={i} at={[q.fiches[0], 0, q.fiches[1]]} v={[45, 85, 60, 70][i]} max={4} s={0.72} />)}
      <Dado at={[3.05, 0, 1.35]} v={5} s={0.46} tiro={0} />
      <Dado at={[3.65, 0, 1.65]} v={3} s={0.46} tiro={0} />
    </>
  )
}

/** le carte sul tavolo della compagnia (fuori da InScena: ci pensa Carte) */
export function CarteCompagnia() {
  /** durante l'apertura le carte stanno ancora nel mazzo e partono una alla volta */
  const date = useApertura((s) => (s.in ? s.date : 99))
  const [daMazzo] = useState(() => useApertura.getState().in)
  const carte = useMemo<CartaSpec[]>(() => {
    // il mazzo a sinistra, bello dritto; due coperte davanti a ognuno; le quattro giocate in fila sotto allo stemma del panno, staccate
    const mazzo = Array.from({ length: 8 }, (_, i): CartaSpec => ({ id: `m-mazzo${i}`, su: false, p: [-3.3, 0.02 + i * 0.024, 1.6], rot: 0, s: 1.05 }))
    const mani = [0, 1].flatMap((i) => POSTI.map((q, k): CartaSpec => ({ id: `m-mano${k}${i}`, su: false, p: [q.mano[0] + (i - 0.5) * 0.34, 0.02 + i * 0.012, q.mano[1]], rot: q.rot + (i ? -7 : 7), s: 0.8 })))
    const giocate = FACCE.slice(0, 4).map((f, i): CartaSpec => ({ id: `m-${f}`, faccia: f, su: true, p: [-1.8 + i * 1.2, 0.02, 1.78], rot: [-2, 1.5, -1, 2][i], s: 1, ...(!daMazzo && { da: [-3.3, 0.2, 1.6], attesa: 500 + i * 220 }) }))
    const ultime = [...mani, ...giocate]
    return [...mazzo, ...ultime.map((c, i) => (i < date ? c : { ...c, su: false, p: [-3.3, 0.212 + (ultime.length - 1 - i) * 0.024, 1.6] as V3, rot: 0, s: 1.05 }))]
  }, [date, daMazzo])
  return <Carte carte={carte} />
}

/* ---------------- giostra ---------------- */
const LARGO = 4.4, ALTO = 3.3
const CORNICE = new THREE.ExtrudeGeometry(formaTonda(LARGO + 0.34, ALTO + 0.34, 0.42), { depth: 0.22, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 12 })
const FACCIA = (() => {
  const g = new THREE.ShapeGeometry(formaTonda(LARGO, ALTO, 0.28), 12)
  const p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / LARGO + 0.5, p.getY(i) / ALTO + 0.5)
  return g
})()
const FILO = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(formaTonda(LARGO + 0.42, ALTO + 0.42, 0.44).getSpacedPoints(80).slice(0, -1).map((p) => new THREE.Vector3(p.x, p.y, 0.12)), true), 140, 0.045, 6, true)

/** posizione della giostra: numero con la virgola, lo muovono il dito, le frecce e i tasti */
export const giostra = { ora: 0, meta: 0 }
export function Giostra({ giochi, poteri, su, s = 1, apri }: { giochi: GameId[]; poteri: boolean; su: number; s?: number; /** gioco che si sta aprendo: la copertina viene incontro */ apri: boolean }) {
  useFrame((_, dt) => {
    giostra.ora += (giostra.meta - giostra.ora) * (1 - Math.exp(-dt * 10))
  })
  return (
    <group position={[0, su, 4]} scale={s}>
      {giochi.map((g, i) => <Copertina key={g} g={g} i={i} poteri={poteri} apri={apri} />)}
    </group>
  )
}
function Copertina({ g, i, poteri, apri }: { g: GameId; i: number; poteri: boolean; apri: boolean }) {
  const o = useRef<THREE.Group>(null)
  const img = useRef<THREE.MeshBasicMaterial>(null)
  const filo = useRef<THREE.MeshBasicMaterial>(null)
  const alone = useRef<THREE.MeshBasicMaterial>(null)
  const tex = useTex(coverUrl(g).replace(import.meta.env.BASE_URL, ''))
  const t = SALA
  const colore = useMemo(() => new THREE.Color(poteri ? ORO : t.ottone), [poteri, t])
  const z = useRef(0)
  useFrame(({ clock, pointer }, dt) => {
    const m = o.current
    if (!m) return
    const d = i - giostra.ora
    const a = Math.abs(d)
    m.visible = a < 3.6
    if (!m.visible) return
    const lato = Math.sign(d) * Math.min(1, a)
    const vicino = Math.max(0, 1 - a)
    z.current += ((apri && a < 0.5 ? 3.2 : 0) - z.current) * Math.min(1, dt * 7)
    m.position.set(lato * 3.5 + Math.sign(d) * Math.max(0, a - 1) * 1.75, Math.sin(clock.elapsedTime * 1.3 + i) * 0.05 * vicino - a * 0.08, -a * 1.35 + vicino * 0.5 + z.current)
    m.rotation.y = -lato * 0.78 + vicino * pointer.x * 0.16
    m.rotation.x = vicino * -pointer.y * 0.1
    const k = 0.32 + 0.68 * Math.max(vicino, 0.35 - a * 0.08)
    img.current?.color.setScalar(k)
    filo.current?.color.copy(colore).multiplyScalar(0.35 + vicino * (1 + Math.sin(clock.elapsedTime * 3) * 0.12))
    if (alone.current) alone.current.opacity = vicino * 0.5
  })
  return (
    <group ref={o}>
      <mesh position-z={-0.5}>
        <planeGeometry args={[LARGO * 2.1, ALTO * 2.1]} />
        <meshBasicMaterial ref={alone} map={texAlone()} color={colore} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh geometry={CORNICE} position-z={-0.12}>
        <Legno color={t.cornice} asse="y" luce={1.2} />
      </mesh>
      <mesh geometry={FILO}><meshBasicMaterial ref={filo} toneMapped={false} /></mesh>
      <mesh geometry={FACCIA} position-z={0.18}>
        {tex ? <meshBasicMaterial key="t" ref={img} map={tex} toneMapped={false} /> : <meshBasicMaterial color="#3a2416" />}
      </mesh>
    </group>
  )
}

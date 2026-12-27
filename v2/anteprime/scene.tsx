import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { sfx, thump } from '../src/core/fx'
import { shake } from '../src/play/shake'
import { Tutte as Carte, type CartaSpec } from '../src/tre/carte'
import { onda, scintille } from '../src/tre/effetti'
import { Boccale } from '../src/tre/momenti/oggetti'
import { GIOCA, SOSPETTOSO } from '../src/tema/tipi'
import { usePittura, useTex } from '../src/tre/risorse'
import type { V3 } from '../src/tre/scena'
import { Camera, Didascalia, Fumetto, Scritta } from './attrezzi'
import { DON, liscia, occhi, PING, Sala, tra, useAlto, usePassi, useTempo, ZIO } from './base'
import { sottofondo, suono } from './suoni'

/* ================= 1. la carta che pesa ================= */
const taglio = (t: THREE.Texture | null, i: number, col: number, rig: number, specchia = false) => {
  if (!t) return null
  const c = t.clone()
  c.wrapS = THREE.RepeatWrapping
  c.repeat.set((specchia ? -1 : 1) / col, 1 / rig)
  c.offset.set(((i % col) + (specchia ? 1 : 0)) / col, 1 - (Math.floor(i / col) + 1) / rig)
  return c
}
/** quanto è alzato l'angolo, secondo per secondo: un'occhiata, un ripensamento, un'altra occhiata, poi si gira */
const sbircia = (t: number) => (t < 1.5 ? 0 : t < 2.3 ? liscia((t - 1.5) / 0.8) * 0.3 : t < 2.8 ? 0.3 : t < 3.2 ? 0.3 - liscia((t - 2.8) / 0.4) * 0.16 : t < 4 ? 0.14 + liscia((t - 3.2) / 0.8) * 0.42 : 0.56)
const GIRA = 4.5
export function CartaChePesa() {
  const alto = useAlto()
  const faccia = useTex('v2/carte/italiane.webp'), retri = useTex('v2/carte/retri.webp')
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(1, 1.6, 14, 46); g.userData.base = (g.attributes.position.array as Float32Array).slice(); return g }, [])
  const f = useMemo(() => taglio(faccia, 10, 8, 5, true), [faccia]), r = useMemo(() => taglio(retri, 2, 5, 2), [retri])
  const tondo = usePittura(200, 320, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(1, 1, W - 2, H - 2, 18); c.fill() }, [])
  const g = useRef<THREE.Group>(null), ferma: V3 = [0, 0, alto ? 0.9 : 0.5], S = alto ? 1.75 : 1.9
  const p = usePassi([250, 1100, 1500, 3200, GIRA * 1000, GIRA * 1000 + 260, 6900], (k) => {
    if (k === 1) sfx('card')
    if (k === 3 || k === 4) sfx('heart', 0.7)
    if (k === 5) sfx('flip')
    if (k === 6) { sfx('sette'); thump(0.7); scintille([ferma[0], 0.4, ferma[2]], '#ffc765', 22, 1) }
  })
  useTempo((t) => {
    const o = g.current
    if (!o) return
    // dal mazziere al centro del tavolo, poi l'angolo si alza e alla fine la carta si gira
    const via = liscia(tra(t, 0.25, 0.85)), giro = liscia(tra(t, GIRA, GIRA + 0.42)), trema = t > 1.6 && t < GIRA ? Math.sin(t * 27) * 0.008 : 0
    o.position.set(ferma[0] + trema, 0.05 + Math.sin(via * Math.PI) * 0.6 + Math.sin(giro * Math.PI) * 1.3, THREE.MathUtils.lerp(-3.4, ferma[2], via))
    o.rotation.set(-Math.PI / 2, giro * Math.PI, (1 - via) * 1.2)
    const q = giro > 0.05 ? sbircia(t) * (1 - giro * 1.6) : sbircia(t), R = 0.15, linea = -0.86 + Math.max(0, q) * 1.05
    const a = geo.attributes.position.array as Float32Array, b = geo.userData.base as Float32Array
    for (let i = 0; i < a.length; i += 3) {
      const x = b[i], y = b[i + 1], l = linea + x * 0.55 - 0.1, d = l - y
      if (d <= 0 || q <= 0.001) { a[i + 1] = y; a[i + 2] = 0 }
      else if (d < Math.PI * R) { a[i + 1] = l - Math.sin(d / R) * R; a[i + 2] = R - Math.cos(d / R) * R }
      else { a[i + 1] = l + (d - Math.PI * R); a[i + 2] = 2 * R }
    }
    geo.attributes.position.needsUpdate = true
  })
  const prime: CartaSpec[] = ['B4', 'C8', 'S2'].map((c, i) => ({ id: c, faccia: c, su: true, p: [(i - 1) * (alto ? 1.75 : 2.05), 0.02, alto ? 3.4 : 2.75], rot: (i - 1) * -4, s: alto ? 1.45 : 1.55 }))
  return (
    <>
      <Sala chi={[DON]} umori={[p >= 6 ? 'fiero' : undefined]} prove={[p >= 1 ? { key: 1, cosa: GIOCA } : null]} />
      {p >= 2 && p < 7 && <Camera pos={[0, alto ? 7.6 : 5.4, alto ? 7.4 : 5.8]} look={[0, 0.1, alto ? 1.5 : 1.1]} />}
      <Carte carte={prime} />
      <group ref={g} scale={S}>
        {r && <mesh geometry={geo}><meshBasicMaterial map={r} alphaMap={tondo} alphaTest={0.5} toneMapped={false} side={THREE.FrontSide} /></mesh>}
        {f && <mesh geometry={geo}><meshBasicMaterial map={f} alphaMap={tondo} alphaTest={0.5} toneMapped={false} side={THREE.BackSide} /></mesh>}
      </group>
    </>
  )
}
export const CartaTesti = () => <><Didascalia passi={[[300, 'Hai 6 e mezzo: la prossima ti salva o ti sballa'], [4700, '']]} /><Scritta testo="SETTE E MEZZO!" dopo={4900} /></>

/* ================= 2. il pugno vero ================= */
/** tre toni netti come nei personaggi disegnati: le lampade della sala non lo ricolorano */
function Tinta({ colore }: { colore: string }) {
  const m = useMemo(() => {
    const x = new THREE.MeshBasicMaterial({ color: colore, toneMapped: false })
    x.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvN = normalize(normalMatrix * normal);')
      sh.fragmentShader = 'varying vec3 vN;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float k = dot(normalize(vN), normalize(vec3(-0.5, 0.72, 0.48)));
        diffuseColor.rgb *= mix(vec3(0.5, 0.44, 0.46), mix(vec3(0.78, 0.74, 0.74), vec3(1.0), smoothstep(0.42, 0.46, k)), smoothstep(-0.02, 0.03, k));`)
    }
    x.customProgramCacheKey = () => 'tre-toni'
    return x
  }, [colore])
  return <primitive object={m} attach="material" />
}
/** il contorno nero dei disegni: lo stesso pezzo, un filo più grosso e girato al contrario */
function Tratto({ s = 0.032 }: { s?: number }) {
  const m = useMemo(() => {
    const x = new THREE.MeshBasicMaterial({ color: '#150c07', side: THREE.BackSide, toneMapped: false })
    x.onBeforeCompile = (sh) => void (sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${s.toFixed(3)};`))
    x.customProgramCacheKey = () => `tratto-${s}`
    return x
  }, [s])
  return <primitive object={m} attach="material" />
}
function Pezzo({ geo, colore, at = [0, 0, 0], rot = [0, 0, 0], s = 1 }: { geo: THREE.BufferGeometry; colore: string; at?: V3; rot?: V3; s?: number }) {
  return (
    <group position={at} rotation={rot} scale={s}>
      <mesh geometry={geo} castShadow><Tinta colore={colore} /></mesh>
      <mesh geometry={geo}><Tratto /></mesh>
    </group>
  )
}
const box = (x: number, y: number, z: number, r: number) => new RoundedBoxGeometry(x, y, z, 5, r)
/** un pugno chiuso visto di fronte: quattro dita una sopra l'altra, il pollice che le chiude, la manica della felpa */
export function PugnoVero({ pelle = '#d99a78', manica = '#b77c22', polsino = '#8a5813' }: { pelle?: string; manica?: string; polsino?: string }) {
  const G = useMemo(() => ({
    dita: [0.82, 0.93, 0.96, 0.9].map((l) => box(l, 0.36, 0.56, 0.17)), nocche: box(0.42, 0.33, 0.62, 0.16), palmo: box(0.86, 1.34, 0.8, 0.3),
    pollice: new THREE.CapsuleGeometry(0.2, 0.5, 8, 18), punta: new THREE.CapsuleGeometry(0.185, 0.3, 8, 18), unghia: box(0.17, 0.24, 0.06, 0.03),
    polso: new THREE.CylinderGeometry(0.36, 0.42, 0.7, 26), polsino: new THREE.CylinderGeometry(0.55, 0.53, 0.42, 30), braccio: new THREE.CylinderGeometry(0.92, 0.6, 4.6, 30),
  }), [])
  useEffect(() => () => Object.values(G).flat().forEach((g) => g.dispose()), [G])
  return (
    <group>
      <Pezzo geo={G.palmo} colore={pelle} at={[0.02, 0.7, -0.12]} />
      {G.dita.map((g, i) => <Pezzo key={i} geo={g} colore={pelle} at={[0.04 + [0, 0.05, 0.06, 0.03][i], 0.2 + i * 0.335, 0.34 + [0, 0.04, 0.05, 0.02][i]]} rot={[0, 0, (i - 1.5) * 0.03]} />)}
      {/* le seconde falangi, piegate verso il palmo */}
      {[0, 1, 2, 3].map((i) => <Pezzo key={i} geo={G.nocche} colore={pelle} at={[-0.42, 0.2 + i * 0.335, 0.2]} rot={[0, -0.5, 0]} s={0.97} />)}
      <Pezzo geo={G.pollice} colore={pelle} at={[0.2, 1.48, 0.14]} rot={[0.5, 0, 1.15]} />
      <Pezzo geo={G.punta} colore={pelle} at={[-0.24, 1.3, 0.5]} rot={[0.35, 0, 0.78]} />
      <mesh geometry={G.unghia} position={[-0.31, 1.24, 0.68]} rotation={[0.2, -0.15, 0.78]}><Tinta colore="#eec0a2" /></mesh>
      {/* il braccio torna indietro e in alto, verso chi ha battuto */}
      <group position={[0.06, 0.82, -0.4]} rotation={[-0.98, 0, -0.16]}>
        <Pezzo geo={G.polso} colore={pelle} at={[0, 0.3, 0]} />
        <Pezzo geo={G.polsino} colore={polsino} at={[0, 0.72, 0]} />
        <Pezzo geo={G.braccio} colore={manica} at={[0, 3.05, 0]} />
      </group>
    </group>
  )
}
const BOTTA = 1.32
export function Pugno() {
  const alto = useAlto(), g = useRef<THREE.Group>(null), birra = useRef<THREE.Group>(null)
  const p = usePassi([500, 1000, BOTTA * 1000, 2500, 3000], (k) => {
    if (k === 1) sfx('card')
    if (k === 2) sfx('whoosh')
    if (k === 3) { thump(1); sfx('cupSlam'); suono('vetro'); shake(1); onda([0, 0.05, 0.2], '#e8c48a', 2.6); scintille([0, 0.25, 0.4], '#e8d3a8', 26, 1.1) }
  })
  const primo = p >= 2 && p < 4
  useTempo((t) => {
    const cade = tra(t, 1.08, BOTTA), dopo = Math.max(0, t - BOTTA)
    if (g.current) {
      // carica, giù di botto, rimbalza un filo, resta lì premuto e trema di rabbia
      g.current.position.set(alto ? 0.05 : 0.1, (1 - cade * cade) * 4.6 + Math.abs(Math.sin(dopo * 16)) * 0.12 * Math.exp(-dopo * 9), 0.2)
      g.current.rotation.set((1 - cade) * -0.5, -0.24, Math.sin(t * 46) * 0.008 * Math.exp(-dopo * 1.4) * (dopo > 0 ? 1 : 0))
      const giu = dopo > 0 && dopo < 0.22 ? 1 - Math.sin((dopo / 0.22) * Math.PI) * 0.09 : 1
      g.current.scale.set(2 - giu, giu, 2 - giu)
    }
    if (birra.current) {
      const su = dopo > 0.03 && dopo < 0.42 ? Math.sin(((dopo - 0.03) / 0.39) * Math.PI) : 0
      birra.current.position.y = 0.03 + su * 0.55
      birra.current.rotation.z = su * 0.12 + Math.sin(dopo * 15) * 0.05 * Math.exp(-dopo * 4) * (dopo > 0.42 ? 1 : 0)
    }
  })
  const [salta, setSalta] = useState(0)
  useEffect(() => { const a = setTimeout(() => setSalta(1), BOTTA * 1000), b = setTimeout(() => setSalta(2), BOTTA * 1000 + 190); return () => { clearTimeout(a); clearTimeout(b) } }, [])
  const carte: CartaSpec[] = (alto ? [['D1', -1.75, 0.9], ['C10', 1.75, 0.6], ['S3', -1.5, -1.6], ['B7', 1.6, -1.8]] : [['D1', -2.1, 0.9], ['C10', 2.05, 0.5], ['S3', -3.9, 0.3], ['B7', 3.9, 0.9]]).map(([c, x, z], i) => ({
    id: c as string, faccia: c as string, su: true, s: 1.45,
    p: [(x as number) * (salta ? 1.08 : 1), 0.02 + (salta === 1 ? 0.7 + (i % 3) * 0.28 : 0), z as number], rot: (i * 9 - 12) + (salta ? (i % 2 ? 24 : -31) : 0),
  }))
  return (
    <>
      <Sala via={primo} umori={[p >= 4 ? 'triste' : undefined]} />
      {primo && <Camera pos={alto ? [0, 3.3, 9.4] : [0, 2.3, 6.4]} look={[0, alto ? 1.1 : 1, 0]} />}
      <Carte carte={carte} />
      <group ref={birra} position={alto ? [-2.35, 0.03, -0.6] : [-3.1, 0.03, -1.1]} scale={0.95}><Boccale urto={BOTTA} /></group>
      {primo && <group ref={g} position={[0, 5, 0]}><PugnoVero /></group>}
    </>
  )
}
export const PugnoTesti = () => { const alto = useAlto(); const p = usePassi([3100]); return p ? <Fumetto at={occhi(0, alto)} testo="Ancora l’asso?!" /> : null }

/* ================= 3. la figura che salta fuori, come nei libri di carta ================= */
/** il disegno ritagliato con le forbici: bordo di carta tutto intorno */
function useRitaglio(url: string, orlo = 13) {
  const t = useTex(url)
  return useMemo(() => {
    if (!t) return null
    const im = t.image as HTMLImageElement, W = im.width + orlo * 2, H = im.height + orlo
    const c = document.createElement('canvas'), g = c.getContext('2d')!
    c.width = W; c.height = H
    for (let i = 0; i < 28; i++) g.drawImage(im, orlo + Math.cos((i / 28) * 6.283) * orlo * 0.9, orlo + Math.sin((i / 28) * 6.283) * orlo * 0.9)
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#f6ead0'; g.fillRect(0, 0, W, H)
    g.globalCompositeOperation = 'source-over'; g.drawImage(im, orlo, orlo)
    const x = new THREE.CanvasTexture(c)
    x.colorSpace = THREE.SRGBColorSpace
    x.anisotropy = 4
    return { x, r: W / H }
  }, [t, orlo])
}
const SALTA = 1.15, GIU = 4.7
export function Figura() {
  const alto = useAlto(), re = useRitaglio('decks/negletti/art/D10.webp')
  const g = useRef<THREE.Group>(null), mon = useRef<(THREE.Group | null)[]>([]), z = alto ? 0.9 : 0.6
  const moneta = usePittura(200, 200, (c) => {
    c.clearRect(0, 0, 200, 200)
    for (const [r, k] of [[98, '#f6ead0'], [86, '#8a5a14'], [81, '#e0a52e'], [64, '#c58a1e'], [60, '#edbb4a']] as const) { c.fillStyle = k; c.beginPath(); c.arc(100, 100, r, 0, 7); c.fill() }
    c.fillStyle = '#8a5a14'; c.font = '86px "Lilita One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', 100, 106)
  }, [])
  const p = usePassi([350, SALTA * 1000, GIU * 1000], (k) => { if (k === 1) sfx('card'); if (k === 2) { sfx('king'); sfx('flip'); thump(0.6); shake(0.3); onda([0, 0.05, z], '#ffc765', 2.4) } if (k === 3) sfx('flip', 0.7) })
  /** da sdraiato a dritto, superando un filo e tornando: è cartoncino */
  const alza = (t: number, dopo: number) => { const k = Math.max(0, t - SALTA - dopo), su = k > 0 ? 1 - Math.exp(-k * 7) * Math.cos(k * 13) : 0; return su * (1 - liscia(tra(t, GIU - dopo * 0.6, GIU + 0.3 - dopo * 0.6))) }
  useTempo((t) => {
    const k = alza(t, 0)
    if (g.current) {
      g.current.visible = k > 0.015
      g.current.rotation.set(-Math.PI / 2 + k * (Math.PI / 2 - 0.16), 0, 0)
      // un inchino, e una dondolata da figurina
      if (t > 2.6 && t < 3.7) g.current.rotation.x += Math.sin(tra(t, 2.6, 3.7) * Math.PI) * 0.34
      g.current.rotation.z = Math.sin(t * 2.4) * 0.022 * k
    }
    mon.current.forEach((o, i) => { if (!o) return; const q = alza(t, 0.12 + i * 0.07); o.visible = q > 0.02; o.rotation.x = -Math.PI / 2 + q * (Math.PI / 2 - 0.1) })
  })
  const S = alto ? 2 : 1.9, H = alto ? 3.3 : 3.1
  return (
    <>
      <Sala chi={[PING]} mano={p >= 3 ? 0 : 1} umori={[p >= 2 ? 'triste' : undefined]} />
      {p >= 2 && p < 3 && <Camera pos={[0, alto ? 6.2 : 4.7, alto ? 12 : 8.4]} look={[0, alto ? 1.5 : 1.4, 0]} />}
      <Carte carte={[
        { id: 'S9', faccia: 'S9', su: true, p: [alto ? -1.9 : -2.6, 0.02, z - 0.5], rot: 9, s: S * 0.85 },
        { id: 'D10', faccia: 'D10', su: true, p: p >= 1 ? [0, 0.04, z] : [0, 1, 8], da: [0, 1, 8], s: S, peso: 0.7 },
      ]} />
      <group ref={g} position={[0, 0.09, z + 0.12]} visible={false}>
        {re && <mesh position-y={H / 2} renderOrder={7}><planeGeometry args={[H * re.r, H]} /><meshBasicMaterial map={re.x} transparent alphaTest={0.4} toneMapped={false} side={THREE.DoubleSide} /></mesh>}
        {/* la linguetta di cartone che lo tiene su */}
        <mesh position={[0, 0.7, -0.3]} rotation-x={-0.42}><planeGeometry args={[0.7, 1.5]} /><meshStandardMaterial color="#d8c39a" side={THREE.DoubleSide} roughness={0.9} /></mesh>
      </group>
      {[[-1.45, 0.75, 0.5, 0.95], [1.5, 0.8, 0.42, 0.85], [-1.9, 0.45, 0.02, 0.7], [1.95, 0.4, 0.06, 0.72]].map(([x, h, dz, s], i) => (
        <group key={i} ref={(o) => void (mon.current[i] = o)} position={[x * (alto ? 0.95 : 1.05), 0.07, z + dz]} visible={false}>
          <mesh position={[0, h * 0.5, -0.02]}><planeGeometry args={[0.1, h]} /><meshStandardMaterial color="#d8c39a" side={THREE.DoubleSide} roughness={0.9} /></mesh>
          <mesh position={[0, h + s * 0.35, 0]}><planeGeometry args={[s, s]} /><meshBasicMaterial map={moneta} transparent alphaTest={0.4} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
    </>
  )
}
export const FiguraTesti = () => <Scritta testo="PARTITA!" sotto="chiusa col Re di Denari" dopo={2700} />

/* ================= 4. il tic che non dice niente ================= */
export function Tic() {
  const alto = useAlto(), at = occhi(0, alto)
  // due giri uguali: stesso gesto, una volta dice il vero e una volta no
  const p = usePassi([300, 1300, 3000, 4300, 5300, 7000], (k) => { if (k === 1 || k === 4) sfx('card'); if (k === 3) sfx('flip'); if (k === 6) { sfx('flip'); sfx('take') } })
  const giro = p >= 4 ? 1 : 0, su = p === 3 || p >= 6
  return (
    <>
      <Sala chi={[ZIO]} umori={[p >= 6 ? 'triste' : p === 3 ? 'felice' : undefined]} prove={[p === 2 || p === 5 ? { key: p, cosa: SOSPETTOSO, per: 1.5 } : null]} />
      <Camera pos={[0, alto ? 9 : 6, at[2] + (alto ? 16 : 11.5)]} look={[0, alto ? 1.5 : 1, at[2] + 1.6]} />
      <Carte carte={[{ id: `x${giro}`, faccia: giro ? 'B4' : 'C10', su, p: p >= 1 ? [0, 0.02, alto ? -2.3 : -1.9] : [0, 0.8, -4], s: 1.75, luce: su ? (giro ? '#f07a55' : '#93d6b0') : null }]} />
    </>
  )
}
export function TicTesti() {
  const alto = useAlto()
  const p = usePassi([350, 1300, 3000, 4350, 5300, 7000])
  return (
    <>
      {(p === 1 || p === 4) && <Fumetto at={occhi(0, alto)} testo="È un Re, giuro." />}
      <Didascalia passi={[[1300, 'Guarda di lato…'], [3000, '…ed era vero'], [4350, ''], [5300, 'Guarda di lato…'], [7000, '…e stavolta era una bugia']]} />
    </>
  )
}

/* ================= 5. la finestra ================= */
export const ORE = ['Mattina', 'Tramonto', 'Notte di neve', 'Pioggia']
const CIELI: [string, string, string, number][] = [['#7db7d8', '#e2eef0', '#fff1cf', 0], ['#c9582f', '#f3bf80', '#ff9d52', 0.35], ['#0e1a33', '#2c3c66', '#8fb0ff', 1], ['#2c3646', '#5f6e82', '#9fb4c8', 0.75]]
export function Finestra({ ora }: { ora: number }) {
  const alto = useAlto(), Z = -9.3, W = alto ? 4.4 : 7.2, H = 4.2, y = alto ? 3.7 : 3.45
  const [su, giu, luce, buio] = CIELI[ora]
  const fuori = usePittura(768, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512)
    g.addColorStop(0, su); g.addColorStop(1, giu); c.fillStyle = g; c.fillRect(0, 0, 768, 512)
    if (ora === 1) { c.fillStyle = 'rgba(255,225,160,.9)'; c.beginPath(); c.arc(560, 300, 46, 0, 7); c.fill() }
    if (ora === 2) { c.fillStyle = '#f2ead2'; c.beginPath(); c.arc(610, 96, 34, 0, 7); c.fill() }
    // la piazza di fronte: case, tende dei negozi, lampione
    ;[[0, 270, 150, '#8d5a3c'], [146, 330, 130, '#a87850'], [272, 250, 168, '#7a4a34'], [436, 310, 120, '#9c6a48'], [552, 280, 216, '#85543a']].forEach(([x, h, w, k], n) => {
      c.fillStyle = k as string; c.fillRect(x as number, 512 - (h as number), w as number, h as number)
      c.fillStyle = `rgba(16,14,30,${0.12 + buio * 0.62})`; c.fillRect(x as number, 512 - (h as number), w as number, h as number)
      for (let q = 0; q < 9; q++) { const a = (q * 7 + n * 3) % 5 < 3 && buio > 0.3; c.fillStyle = a ? '#ffd27a' : `rgba(20,16,20,${0.35 + buio * 0.2})`; c.fillRect((x as number) + 16 + (q % 3) * ((w as number) / 3.3), 512 - (h as number) + 26 + Math.floor(q / 3) * 62, 20, 32) }
    })
    c.fillStyle = `rgba(30,24,24,${0.5 + buio * 0.3})`; c.fillRect(0, 474, 768, 38)
    if (ora === 2) { c.fillStyle = 'rgba(244,248,255,.92)'; c.fillRect(0, 470, 768, 42); [[0, 242, 150], [146, 182, 130], [272, 262, 168], [436, 202, 120], [552, 232, 216]].forEach(([x, yy, w]) => c.fillRect(x, yy - 9, w, 12)) }
    c.strokeStyle = '#1c1512'; c.lineWidth = 9; c.beginPath(); c.moveTo(92, 512); c.lineTo(92, 236); c.stroke()
    if (buio > 0.3) { const a = c.createRadialGradient(92, 226, 4, 92, 226, 90); a.addColorStop(0, 'rgba(255,214,130,.95)'); a.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = a; c.fillRect(0, 130, 190, 190) }
  }, [ora])
  const tenda = usePittura(512, 256, (c, w, h) => {
    c.fillStyle = '#7c2a22'; c.fillRect(0, 0, w, h)
    for (let i = 0; i < 26; i++) { const g = c.createLinearGradient((i * w) / 26, 0, ((i + 1) * w) / 26, 0); g.addColorStop(0, 'rgba(0,0,0,.4)'); g.addColorStop(0.5, 'rgba(255,190,150,.13)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = g; c.fillRect((i * w) / 26, 0, w / 26, h) }
    c.fillStyle = 'rgba(224,178,86,.75)'; c.fillRect(0, h - 22, w, 6)
  }, [])
  const vetro = usePittura(1024, 256, (c, w) => {
    // la scritta del locale, letta da dentro: al contrario
    c.clearRect(0, 0, w, 256); c.translate(w, 0); c.scale(-1, 1)
    c.font = '150px "Lilita One"'; c.textAlign = 'center'; c.fillStyle = '#6d4611'; c.fillText('B A R', w / 2 + 5, 176); c.fillStyle = '#e3b552'; c.fillText('B A R', w / 2, 170)
  }, [])
  const gocce = useRef<THREE.InstancedMesh>(null), chi = useRef<THREE.Mesh>(null), o = useMemo(() => new THREE.Object3D(), [])
  useEffect(() => { const s = sottofondo('pioggia'); if (ora === 3) s.a(0.3); return s.via }, [ora])
  useTempo((t) => {
    for (let n = 0; n < 110; n++) {
      const q = (t * (ora === 3 ? 2.4 : 0.22) * (0.8 + (n % 5) * 0.1) + ((n * 0.618) % 1)) % 1
      o.position.set((((n * 0.377) % 1) - 0.5) * W * 0.94 + (ora === 2 ? Math.sin(t * 0.9 + n) * 0.14 : 0), H * 0.47 - q * H * 0.94, 0.05)
      o.scale.set(ora === 3 ? 0.3 : 0.6 + (n % 4) * 0.25, ora === 3 ? 6 : 0.6 + (n % 4) * 0.25, 1)
      if (ora < 2) o.scale.setScalar(0)
      o.updateMatrix(); gocce.current?.setMatrixAt(n, o.matrix)
    }
    if (gocce.current) gocce.current.instanceMatrix.needsUpdate = true
    // ogni tanto passa qualcuno
    if (chi.current) { const x = ((t * 0.9 + 1) % 9) - 4.5; chi.current.position.set(Math.max(-W / 2 + 0.5, Math.min(W / 2 - 0.5, x)), -H / 2 + 1.55 + Math.abs(Math.sin(t * 5)) * 0.05, 0.03); chi.current.visible = Math.abs(x) < W / 2 - 0.5 }
  })
  const passante = usePittura(128, 256, (c) => {
    c.clearRect(0, 0, 128, 256); c.fillStyle = `rgba(20,15,18,${0.75 + buio * 0.15})`
    if (ora === 3) { c.beginPath(); c.arc(64, 74, 60, Math.PI, 0); c.fill(); c.fillRect(61, 70, 6, 90) }
    c.beginPath(); c.arc(64, 94, 21, 0, 7); c.fill(); c.beginPath(); c.roundRect(34, 114, 60, 142, 24); c.fill()
    if (ora < 3) { c.fillRect(34, 78, 60, 7); c.beginPath(); c.roundRect(46, 58, 36, 24, 8); c.fill() }
  }, [ora])
  return (
    <>
      <Sala chi={[ZIO]} mano={3} s={1.15} />
      <Camera pos={[0, alto ? 5.6 : 5, alto ? 13.5 : 8.4]} look={[0, alto ? 2.7 : 2.7, -8]} />
      {/* il colore di fuori arriva fin sul tavolo */}
      <pointLight position={[0, 4.6, -6.6]} intensity={ora === 2 ? 34 : 46} distance={13} color={luce} />
      <group position={[0, y, Z]}>
        <mesh><planeGeometry args={[W, H]} /><meshBasicMaterial map={fuori} toneMapped={false} fog={false} /></mesh>
        <mesh ref={chi}><planeGeometry args={[0.95, 1.9]} /><meshBasicMaterial map={passante} transparent toneMapped={false} fog={false} /></mesh>
        <instancedMesh ref={gocce} args={[undefined, undefined, 110]} frustumCulled={false} renderOrder={3}><circleGeometry args={[0.045, 8]} /><meshBasicMaterial color="#eef6ff" transparent opacity={ora === 3 ? 0.5 : 0.9} fog={false} toneMapped={false} /></instancedMesh>
        <mesh position={[0, H * 0.3, 0.09]} renderOrder={4}><planeGeometry args={[W * 0.62, W * 0.155]} /><meshBasicMaterial map={vetro} transparent fog={false} toneMapped={false} /></mesh>
        {/* tendina a mezza altezza col bastone d'ottone, come nei bar di paese */}
        <mesh position={[0, -H * 0.31, 0.14]}><planeGeometry args={[W - 0.2, H * 0.36]} /><meshStandardMaterial map={tenda} roughness={0.95} /></mesh>
        <mesh position={[0, -H * 0.12, 0.2]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.045, 0.045, W, 12]} /><meshStandardMaterial color="#c89a45" metalness={0.6} roughness={0.35} /></mesh>
        {[[0, H / 2 + 0.05, W + 0.6, 0.34], [0, -H / 2 - 0.05, W + 0.9, 0.38], [-W / 2, 0, 0.32, H], [W / 2, 0, 0.32, H], [-W * 0.24, H * 0.19, 0.12, H * 0.62], [W * 0.24, H * 0.19, 0.12, H * 0.62]].map(([x, yy, w, h], i) => <mesh key={i} position={[x, yy, 0.16]}><boxGeometry args={[w, h, 0.3]} /><meshStandardMaterial color="#6b3e20" roughness={0.55} /></mesh>)}
      </group>
    </>
  )
}

/* ================= 6. il bar che si zittisce ================= */
const CADE = 3.3
export function Silenzio() {
  const alto = useAlto(), voci = useRef<ReturnType<typeof sottofondo> | null>(null)
  useEffect(() => { const s = (voci.current = sottofondo('brusio')); s.a(0.9, 0.2); return s.via }, [])
  const p = usePassi([1500, CADE * 1000, CADE * 1000 + 420], (k) => {
    if (k === 1) voci.current?.a(0.0001, 0.35)
    if (k === 2) sfx('card')
    if (k === 3) { sfx('take'); thump(0.8); shake(0.4); voci.current?.a(1.1, 0.12) }
  })
  return (
    <>
      <Sala chi={[ZIO, PING]} mano={1} guarda={p === 1 || p === 2 ? [1, -1] : [0, 0]} umori={p >= 3 ? ['triste', 'triste'] : []} prove={p >= 3 ? [null, null] : []} />
      <Carte carte={[
        { id: 'B8', faccia: 'B8', su: true, p: [alto ? -1.4 : -2, 0.02, -0.2], rot: 7, s: 1.6 }, { id: 'S3', faccia: 'S3', su: true, p: [alto ? 1.4 : 2, 0.02, -0.2], rot: -6, s: 1.6 },
        { id: 'D1', faccia: 'D1', su: p >= 2, p: p >= 2 ? [0, 0.04, alto ? 0.7 : 0.6] : [0, 1.1, alto ? 3.9 : 3.3], tilt: p >= 2 ? 0 : 0.5, s: 1.75, peso: 1, luce: p >= 3 ? '#ffc765' : null } as CartaSpec,
      ]} />
    </>
  )
}
/** la sala in penombra, solo il tavolo illuminato: niente altro */
export function Penombra() {
  const p = usePassi([1500, CADE * 1000 + 420])
  return <div className="pointer-events-none absolute inset-0" style={{ opacity: p === 1 ? 1 : 0, transition: `opacity ${p === 1 ? 0.7 : 0.25}s`, background: 'radial-gradient(ellipse 62% 46% at 50% 44%, transparent 45%, rgb(8 4 2 / .72) 100%)' }} />
}

/* ================= 7. ricercato ================= */
const PRESO = 4.7
export function Ricercato() {
  const alto = useAlto(), g = useRef<THREE.Group>(null), birre = useRef<THREE.Group>(null), timbro = useRef<THREE.Group>(null), chiodi = useRef<(THREE.Mesh | null)[]>([])
  const faccia = useTex('v2/busti/bot-spericolato.webp')
  const foglio = usePittura(720, 1000, (c, W, H) => {
    c.fillStyle = '#e4cd9b'; c.fillRect(0, 0, W, H)
    for (let i = 0; i < 240; i++) { c.fillStyle = `rgba(${i % 2 ? '120,80,30' : '255,240,200'},.07)`; c.beginPath(); c.arc((i * 137) % W, (i * 211) % H, 6 + (i % 34), 0, 7); c.fill() }
    c.strokeStyle = '#4a2d1a'; c.lineWidth = 8; c.strokeRect(30, 30, W - 60, H - 60)
    c.fillStyle = '#3a2012'; c.textAlign = 'center'
    const r = (t: string, y: number, px: number) => { c.font = `${px}px "Lilita One", sans-serif`; c.fillText(t, W / 2, y, W - 110) }
    r('RICERCATO', 140, 110); r('Cugino All-In', 730, 76); r('ti ha battuto 3 volte di fila', 790, 40); r('TAGLIA: 3 BIRRE', 900, 72)
    c.fillStyle = '#c9ae76'; c.fillRect(140, 175, 440, 470); c.strokeRect(140, 175, 440, 470)
  }, [])
  const rosso = usePittura(640, 260, (c) => {
    c.clearRect(0, 0, 640, 260); c.strokeStyle = c.fillStyle = '#a32517'; c.lineWidth = 16; c.beginPath(); c.roundRect(14, 14, 612, 232, 26); c.stroke()
    c.font = '170px "Lilita One"'; c.textAlign = 'center'; c.fillText('PRESO!', 320, 190, 560)
    // l'inchiostro del timbro non prende dappertutto
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 260; i++) { c.globalAlpha = 0.35 + (i % 5) * 0.12; c.beginPath(); c.arc((i * 97) % 640, (i * 61) % 260, 1 + (i % 6), 0, 7); c.fill() }
  }, [])
  const p = usePassi([600, 1000, 1350, 3300, PRESO * 1000, PRESO * 1000 + 500], (k) => {
    if (k === 1) sfx('whoosh')
    if (k === 2 || k === 3) { suono('martello'); thump(0.5) }
    if (k === 4) { sfx('take'); sfx('coin', 0.5) }
    if (k === 5) { sfx('stamp'); thump(0.9); shake(0.5) }
    if (k === 6) { suono('scivola'); suono('vetro') }
  })
  const W = alto ? 3.9 : 3.2, H = W * (1000 / 720), y = alto ? 3.3 : 2.85, z = alto ? -2.6 : -1.8
  useTempo((t) => {
    const e = liscia(tra(t, 0.4, 0.8))
    if (g.current) { g.current.position.set((1 - e) * 5, y + (1 - e) * 3, z); g.current.rotation.z = (1 - e) * 0.9 + (t < 1.35 && t > 0.8 ? Math.sin(t * 8) * 0.05 - 0.04 : 0) }
    chiodi.current.forEach((o, i) => { if (!o) return; const q = tra(t, i ? 1.25 : 0.9, i ? 1.35 : 1); o.position.z = 2 - q * 1.86; o.visible = t > (i ? 1.2 : 0.85) })
    if (timbro.current) { const q = tra(t, PRESO - 0.18, PRESO); timbro.current.visible = q > 0; timbro.current.scale.setScalar(3 - 2 * q * q); (timbro.current.children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>).material.opacity = q }
    birre.current?.children.forEach((o, i) => { const q = liscia(tra(t, PRESO + 0.45 + i * 0.12, PRESO + 1.05 + i * 0.12)); o.position.x = 9 - q * (9 - (i - 1) * 1.35); o.visible = q > 0 })
  })
  return (
    <>
      <Sala via />
      <group ref={g} position={[5, y, z]}>
        <mesh position-z={-0.12}><boxGeometry args={[W + 0.7, H + 0.5, 0.16]} /><meshStandardMaterial color="#5b3a22" roughness={0.7} /></mesh>
        <mesh><planeGeometry args={[W, H]} /><meshBasicMaterial map={foglio} color="#efe3cf" toneMapped={false} /></mesh>
        {faccia && <mesh position={[0, H * 0.092, 0.02]}><planeGeometry args={[W * 0.58, W * 0.62]} /><meshBasicMaterial map={faccia} color={p >= 5 ? '#a89272' : '#d8b98a'} transparent toneMapped={false} /></mesh>}
        {[-1, 1].map((l, i) => <mesh key={l} ref={(o) => void (chiodi.current[i] = o)} position={[l * W * 0.43, H * 0.46, 2]} visible={false}><sphereGeometry args={[0.09, 14, 10]} /><meshStandardMaterial color="#d9a514" metalness={0.7} roughness={0.3} /></mesh>)}
        <group ref={timbro} position={[0, H * 0.02, 0.06]} rotation-z={0.26} visible={false}><mesh><planeGeometry args={[W * 0.98, W * 0.4]} /><meshBasicMaterial map={rosso} transparent toneMapped={false} /></mesh></group>
      </group>
      <group ref={birre} position={[0, 0.03, alto ? 2.2 : 1.7]} scale={0.8}>{[0, 1, 2].map((i) => <group key={i} visible={false}><Boccale urto={PRESO + 1.05 + i * 0.12} /></group>)}</group>
      {p === 4 && <Carte carte={[{ id: 'v', faccia: 'S7', su: true, p: [0, 0.03, alto ? 2 : 1.6], da: [0, 1, 8], s: 1.7, peso: 0.7, luce: '#93d6b0' }]} />}
    </>
  )
}
export const RicercatoTesti = () => <Didascalia passi={[[700, 'Un avversario ti batte 3 volte di fila: esce il suo manifesto'], [3200, 'Più avanti ci rigiochi e lo batti'], [4700, 'Taglia riscossa: offre lui da bere']]} />

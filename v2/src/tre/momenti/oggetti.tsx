import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { sfx } from '../../core/fx'
import { usePittura } from '../risorse'
import type { V3 } from '../scena'
import { liscia, useTempo } from './regia'

/** Gli oggetti di scena: scopa, boccale, corda, tappi e monete. Colori un po' spenti: sotto la lampada si scaldano da soli. */

/* ---------------- la scopa di saggina ---------------- */
export function Ramazza() {
  const setole = useMemo(() => Array.from({ length: 84 }, (_, i) => {
    const k = (i % 14) / 13 - 0.5, r = Math.floor(i / 14) / 5 - 0.5
    return { x: r * 0.34, z: k * 1.9, i, h: 0.86 + ((i * 37) % 10) / 90 }
  }), [])
  return (
    <group>
      <mesh position={[0, 3.1, 0]} castShadow><cylinderGeometry args={[0.075, 0.085, 4.4, 14]} /><meshStandardMaterial color="#b5793f" roughness={0.6} /></mesh>
      <mesh position={[0, 5.3, 0]}><sphereGeometry args={[0.11, 14, 10]} /><meshStandardMaterial color="#c43d2c" roughness={0.5} /></mesh>
      <mesh position={[0, 0.98, 0]} castShadow><boxGeometry args={[0.42, 0.26, 1.9]} /><meshStandardMaterial color="#7c5a3c" roughness={0.55} /></mesh>
      <mesh position={[0, 0.83, 0]}><boxGeometry args={[0.44, 0.07, 1.94]} /><meshStandardMaterial color="#c43d2c" roughness={0.6} /></mesh>
      {setole.map((s) => <mesh key={s.i} position={[s.x * 1.25, 0.42, s.z * 1.06]} rotation={[s.z * -0.16, 0, s.x * 0.5]}><cylinderGeometry args={[0.05, 0.028, s.h, 5]} /><meshStandardMaterial color={['#d8cd95', '#c9ba7c', '#e6dcab'][s.i % 3]} roughness={0.85} /></mesh>)}
    </group>
  )
}

/* ---------------- il boccale di birra ---------------- */
export function Boccale({ pieno = 1, urto = null }: { pieno?: number; /** a che secondo sbatte: la schiuma balla */ urto?: number | null }) {
  const fluido = useRef<THREE.Group>(null)
  useTempo((t) => {
    const o = fluido.current
    if (!o || urto === null) return
    const u = t > urto ? Math.exp(-(t - urto) * 2.4) : 0
    o.rotation.z = Math.sin(t * 13) * 0.16 * u
    o.position.y = u * 0.09 * Math.abs(Math.sin(t * 11))
  })
  const h = 1.3 * pieno
  return (
    <group>
      <mesh position={[0, 0.07 + h / 2, 0]}><cylinderGeometry args={[0.56, 0.52, h, 24]} /><meshStandardMaterial color="#d98a24" emissive="#a8570c" emissiveIntensity={0.45} roughness={0.25} /></mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <mesh key={i} position={[Math.cos(i * 0.785) * 0.57, 0.75, Math.sin(i * 0.785) * 0.57]}><capsuleGeometry args={[0.075, 0.95, 4, 8]} /><meshStandardMaterial color="#ffdca0" transparent opacity={0.45} roughness={0.1} /></mesh>)}
      <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.66, 0.62, 1.62, 24, 1, true]} /><meshStandardMaterial color="#fff6e0" transparent opacity={0.17} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.63, 0.6, 0.14, 24]} /><meshStandardMaterial color="#f7e3bd" transparent opacity={0.75} roughness={0.1} /></mesh>
      <group ref={fluido}>
        {Array.from({ length: 15 }, (_, i) => {
          const r = i ? (i < 6 ? 0.24 : 0.46) : 0, k = i < 6 ? i * 1.257 : i * 0.698
          return <mesh key={i} position={[Math.cos(k) * r, 0.16 + h + ((i * 7) % 5) * 0.03, Math.sin(k) * r]}><sphereGeometry args={[0.23, 12, 9]} /><meshStandardMaterial color="#fff6e2" emissive="#e8d9b8" emissiveIntensity={0.3} roughness={0.9} /></mesh>
        })}
      </group>
      <mesh position={[-0.78, 0.8, 0]}><torusGeometry args={[0.36, 0.09, 10, 24]} /><meshStandardMaterial color="#ffe9c0" transparent opacity={0.6} roughness={0.1} /></mesh>
    </group>
  )
}

/* ---------------- la corda ---------------- */
/** un tubo che segue i punti dati a ogni fotogramma, con la corda ritorta disegnata sopra */
export function Corda({ n, r = 0.06, segui, visibile }: { n: number; r?: number; /** riempie i punti, dal capo in mano al cappio */ segui: (p: THREE.Vector3[], t: number) => void; visibile?: (t: number) => boolean }) {
  const LATI = 7
  const tela = usePittura(64, 64, (g) => {
    g.fillStyle = '#b89a68'
    g.fillRect(0, 0, 64, 64)
    // tre trefoli in diagonale, con un filo chiaro e uno scuro per dare il tondo
    for (let i = -2; i < 5; i++) {
      const x = i * 21.33
      for (const [d, w, c] of [[0, 8, '#6f5530'], [8, 5, '#d9c08c'], [12, 3, '#efdcae']] as const) {
        g.strokeStyle = c
        g.lineWidth = w
        g.beginPath()
        g.moveTo(x + d, 0)
        g.lineTo(x + d + 42.66, 64)
        g.stroke()
      }
    }
  }, [])
  tela.wrapS = tela.wrapT = THREE.RepeatWrapping
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * (LATI + 1) * 3), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * (LATI + 1) * 3), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * (LATI + 1) * 2), 2))
    const idx: number[] = []
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < LATI; j++) {
      const a = i * (LATI + 1) + j, b = a + LATI + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
    g.setIndex(idx)
    return g
  }, [n])
  useEffect(() => () => geo.dispose(), [geo])
  const m = useRef<THREE.Mesh>(null)
  const v = useMemo(() => ({ p: Array.from({ length: n }, () => new THREE.Vector3()), d: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), su: new THREE.Vector3(0.13, 1, 0.21).normalize() }), [n])
  useTempo((t) => {
    if (!m.current) return
    m.current.visible = visibile?.(t) ?? true
    if (!m.current.visible) return
    segui(v.p, t)
    const pos = geo.attributes.position.array as Float32Array, nor = geo.attributes.normal.array as Float32Array, uv = geo.attributes.uv.array as Float32Array
    let lungo = 0
    for (let i = 0; i < n; i++) {
      v.d.subVectors(v.p[Math.min(n - 1, i + 1)], v.p[Math.max(0, i - 1)])
      if (v.d.lengthSq() < 1e-8) v.d.set(0, 0, 1)
      v.d.normalize()
      v.a.crossVectors(v.d, v.su).normalize()
      v.b.crossVectors(v.d, v.a)
      if (i) lungo += v.p[i].distanceTo(v.p[i - 1])
      for (let j = 0; j <= LATI; j++) {
        const g = (j / LATI) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), k = i * (LATI + 1) + j
        for (const [q, asse] of (['x', 'y', 'z'] as const).entries()) {
          const nn = v.a[asse] * c + v.b[asse] * s
          nor[k * 3 + q] = nn
          pos[k * 3 + q] = v.p[i][asse] + nn * r
        }
        uv[k * 2] = j / LATI
        uv[k * 2 + 1] = lungo * 3.2
      }
    }
    for (const a of ['position', 'normal', 'uv']) geo.attributes[a].needsUpdate = true
  })
  return <mesh ref={m} geometry={geo} frustumCulled={false} visible={false} castShadow><meshStandardMaterial map={tela} roughness={0.95} side={THREE.DoubleSide} /></mesh>
}

/* ---------------- monete, tappi, palline che rimbalzano ---------------- */
const TAPPI = ['#8e2418', '#c99a35', '#2f5f40', '#d8c8a0', '#b06a1c']
/** `cade` = piovono dall'alto (tappi di bottiglia), se no saltano fuori da un punto */
export function Pioggia({ n, da, colore, lato, r, su, largo, cade, palle, piano = 0.06, orlo, via }: {
  n: number; da: V3; colore: string; lato: string; r: number; su: number; largo: number; cade?: boolean; /** palline invece di monete */ palle?: boolean
  /** altezza del piano su cui rimbalzano */ piano?: number
  /** oltre questa distanza dal centro (x, z) cadono di sotto */ orlo?: [number, number]
  /** dopo quanti secondi si rimpiccioliscono e spariscono */ via?: number
}) {
  const m = useRef<THREE.InstancedMesh>(null)
  const { o, c } = useMemo(() => ({ o: new THREE.Object3D(), c: new THREE.Color() }), [])
  const l = useMemo(() => Array.from({ length: n }, (_, i) => {
    const a = i * 2.399, q = 0.35 + ((i * 41) % 60) / 60
    return cade
      ? { p: new THREE.Vector3(da[0] + (((i * 0.618) % 1) - 0.5) * largo * 2, da[1] + 6 + ((i * 37) % 50) / 7, da[2] - 2.6 + ((i * 53) % 60) / 11), v: new THREE.Vector3(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.4), w: 5 + (i % 5) * 2, g: 0, fermo: false, asse: a }
      : { p: new THREE.Vector3(...da), v: new THREE.Vector3(Math.cos(a) * q * largo * 1.6, su * (0.7 + ((i * 29) % 30) / 70), Math.sin(a) * q * largo * 1.25), w: 9 + (i % 5) * 2, g: 0, fermo: false, asse: a }
  }), [n]) // eslint-disable-line react-hooks/exhaustive-deps
  const suoni = useRef(0)
  useEffect(() => {
    const im = m.current
    if (!im || !cade) return
    l.forEach((_, i) => im.setColorAt(i, c.set(TAPPI[i % 5])))
    if (im.instanceColor) im.instanceColor.needsUpdate = true
  }, [l, c, cade])
  useTempo((t, dt) => {
    const k = via ? Math.max(0.0001, 1 - liscia((t - via) / 0.4)) : 1
    l.forEach((x, i) => {
      if (!x.fermo) {
        x.v.y -= 13 * dt
        x.p.addScaledVector(x.v, dt)
        x.g += x.w * dt
        const fuori = orlo && (Math.abs(x.p.x) > orlo[0] || Math.abs(x.p.z) > orlo[1])
        if (x.p.y < piano + (palle ? r : 0) && x.v.y < 0 && !fuori) {
          x.p.y = piano + (palle ? r : 0)
          x.v.set(x.v.x * 0.6, -x.v.y * 0.42, x.v.z * 0.6)
          x.w *= 0.6
          if (suoni.current++ % 6 === 0) sfx('hop', 0.25)
          if (x.v.y < 0.7) {
            x.fermo = true
            x.g = 0
          }
        }
        if (x.p.y < -12) x.fermo = true
      }
      o.position.copy(x.p)
      o.rotation.set(Math.sin(x.asse) * x.g, x.asse, Math.cos(x.asse) * x.g)
      o.scale.setScalar(k)
      o.updateMatrix()
      m.current?.setMatrixAt(i, o.matrix)
    })
    if (m.current) m.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={m} args={[undefined, undefined, n]} frustumCulled={false} castShadow>
      {palle ? <sphereGeometry args={[r, 18, 14]} /> : <cylinderGeometry args={cade ? [r * 0.8, r, r * 0.55, 21] : [r, r, r * 0.28, 24]} />}
      <meshStandardMaterial color={cade ? '#fff' : colore} emissive={cade ? '#000' : lato} emissiveIntensity={0.5} metalness={0.35} roughness={0.32} />
    </instancedMesh>
  )
}

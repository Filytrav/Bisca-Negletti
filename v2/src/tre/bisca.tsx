import { ORO } from '../core/tinta'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { create } from 'zustand'
import { useSettings } from '../core/settings'
import { SALA, TAVOLI, TAVOLO, type Sala } from '../tema'
import { isXmas } from '../core/natale'
import { Barista } from './bancone'
import { BarDaToccare } from './tocca'
import { Ambiente, Stanza } from './sala'
import { PAVIMENTO, fedele, formaTonda, texAlone, useTex, type Fedele } from './risorse'
import type { Qualita } from './scena'
import { Ottone, useVena } from './legno'

/** quanto è accesa la sala: in partita la luce si stringe sul tavolo */
export const useSala = create<{ modo: 'menu' | 'giochi' | 'tavolo' | 'pagina'; mare: boolean; /** si lancia la moneta: il tavolo c'è già, la partita no */ moneta?: boolean; /** all'apertura il logo sta sul muro tutto intero, qualunque cosa ci sia nel menu */ logo?: boolean }>(() => ({ modo: 'menu', mare: false }))

export { PAVIMENTO }
const MURO_Z = -17

export function Bisca({ q }: { q: Qualita }) {
  const t = SALA
  const modo = useSala((s) => s.modo)
  const lampada = useRef<THREE.SpotLight>(null)
  const sala = useRef<THREE.AmbientLight>(null)
  useFrame(({ camera, scene }, dt) => {
    const k = 1 - Math.exp(-dt * 3)
    // la nebbia parte dopo il tavolo, anche quando la camera sta lontana (telefoni in verticale)
    const f = scene.fog as THREE.Fog | null
    if (f) { f.near = Math.max(16, camera.position.length() * 1.05); f.far = f.near + 36 }
    const l = lampada.current
    if (l) l.intensity += ((modo === 'pagina' ? 90 : modo === 'giochi' ? 120 : 300) * t.forza - l.intensity) * k
    if (sala.current) sala.current.intensity += ((modo === 'pagina' ? 0.35 : modo === 'tavolo' ? 0.55 : 0.8) * t.forza - sala.current.intensity) * k
  })
  return (
    <>
      <color attach="background" args={[t.buio]} />
      <fog attach="fog" args={[t.buio, 16, 52]} />
      <ambientLight ref={sala} color={t.aria} intensity={0.8} />
      <hemisphereLight args={['#ffe9cf', t.legno, 0.7]} />
      <spotLight ref={lampada} position={[0, 11.5, 1.5]} angle={0.85} penumbra={0.75} decay={1.6} color={t.lampada} intensity={420} castShadow={q === 'alta'} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={5} />
      <pointLight position={[-10, 4, -7]} color={t.a} intensity={26 * t.forza} distance={26} decay={1.7} />
      <pointLight position={[10, 4, -7]} color={t.b} intensity={26 * t.forza} distance={26} decay={1.7} />
      <Ambiente />
      <Stanza q={q} />
      <Insegna t={t} />
      <Barista />
      <BarDaToccare />
      <Lampadario t={t} />
      {isXmas() && <Lucine q={q} />}
    </>
  )
}

/** insegna: la tavola di legno col nostro logo in ottone, sotto la sua lampada */
function Insegna({ t }: { t: Sala }) {
  const logo = useTex('v2/insegna.webp')
  const m = useRef<THREE.MeshBasicMaterial>(null)
  const al = useRef<THREE.MeshBasicMaterial>(null)
  const posto = useRef<THREE.Group>(null)
  const fascia = useRef({ ora: -1, c: false })
  useFrame(({ clock, size }, dt) => {
    // da PC, nel menu, si fa più piccola e più bassa: deve starci tutta. Con gli eventi resta, perché stanno alla sua destra:
    // se ne va solo se lo schermo è così stretto che le finirebbero sopra
    // davanti alle copertine se ne va: spunterebbe a pezzi dietro. Lo stesso col telefono dritto, dietro ai tasti in alto o alla testa di chi gioca
    const menu = useSala.getState().modo === 'menu', largo = menu && (size.width > size.height || !!useSala.getState().logo)
    if (clock.elapsedTime - fascia.current.ora > 0.4) fascia.current = { ora: clock.elapsedTime, c: size.width < 1000 && !!document.querySelector('[data-event-band] > *') }
    const via = !useSala.getState().logo && ((largo && fascia.current.c) || useSala.getState().modo === 'giochi' || size.width < size.height * 0.86)
    const g = posto.current, k = 1 - Math.exp(-dt * 4)
    if (g) {
      g.position.y += ((largo ? 5.75 : 6.6) - g.position.y) * k
      g.scale.setScalar(Math.max(0.001, g.scale.x + ((via ? 0 : largo ? 0.62 : 0.86) - g.scale.x) * k))
      g.visible = g.scale.x > 0.02
    }
    const v = 1 + Math.sin(clock.elapsedTime * 1.3) * 0.03
    m.current?.color.setScalar(v * 0.92)
    if (al.current) al.current.opacity = 0.3 * v
  })
  return (
    <group ref={posto} position={[0, 7, MURO_Z + 0.5]}>
      <mesh position={[0, 1.4, -0.3]}>
        <planeGeometry args={[19, 14]} />
        <meshBasicMaterial ref={al} map={texAlone()} color={t.lampada} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
      {/* l'ombra della tavola sui mattoni */}
      <mesh position={[0.35, -0.5, -0.2]}>
        <planeGeometry args={[11.4, 11.4]} />
        <meshBasicMaterial map={texAlone()} color="#000" transparent opacity={0.75} depthWrite={false} fog={false} />
      </mesh>
      {logo && (
        <mesh>
          <planeGeometry args={[7.8, 7.8]} />
          <meshBasicMaterial ref={m} map={logo} transparent toneMapped={false} fog={false} />
        </mesh>
      )}
      {/* la lampada da quadro: asta d'ottone e luce che scende sulla tavola */}
      <mesh position={[0, 4.35, 0.75]} rotation-z={Math.PI / 2}>
        <capsuleGeometry args={[0.17, 3.4, 6, 14]} />
        <Ottone color={t.ottone} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.1, 4.25, 0.35]} rotation-x={1.25}>
          <cylinderGeometry args={[0.05, 0.05, 0.9, 8]} />
          <Ottone color={t.ottone} />
        </mesh>
      ))}
      <mesh position={[0, 4.2, 0.8]} rotation-z={Math.PI / 2}>
        <capsuleGeometry args={[0.07, 3.1, 4, 8]} />
        <meshBasicMaterial color="#fff0d0" toneMapped={false} fog={false} />
      </mesh>
      <mesh position={[0, 2.1, 0.1]}>
        <planeGeometry args={[7.6, 5]} />
        <meshBasicMaterial map={texAlone()} color={t.lampada} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
      </mesh>
    </group>
  )
}

/** paralume sopra il tavolo: si vede dal menu, in partita sta sopra l'inquadratura */
function Lampadario({ t }: { t: Sala }) {
  const g = useRef<THREE.Group>(null)
  const modo = useSala((s) => s.modo)
  useFrame(({ clock }, dt) => {
    const o = g.current
    if (!o) return
    o.rotation.z = Math.sin(clock.elapsedTime * 0.7) * 0.025
    // dietro alle pagine e alla giostra si tira su: se no la lampadina finisce sotto ai titoli
    o.position.y += ((modo === 'menu' ? 16 : 30) - o.position.y) * (1 - Math.exp(-dt * 4))
    o.visible = modo !== 'tavolo' && o.position.y < 28
  })
  return (
    <group ref={g} position={[0, 16, -2]}>
      <mesh position-y={-3.6}>
        <cylinderGeometry args={[0.03, 0.03, 7, 5]} />
        <meshBasicMaterial color="#17110d" />
      </mesh>
      <mesh position-y={-7.5}>
        <cylinderGeometry args={[0.45, 2.3, 1.25, 36, 1, true]} />
        <meshStandardMaterial color="#1f5a41" side={THREE.DoubleSide} roughness={0.4} emissive={t.lampada} emissiveIntensity={0.12} />
      </mesh>
      <mesh position-y={-8.1} rotation-x={Math.PI / 2}>
        <torusGeometry args={[2.3, 0.05, 6, 48]} />
        <meshBasicMaterial color={ORO} toneMapped={false} />
      </mesh>
      <mesh position-y={-7.75}>
        <sphereGeometry args={[0.5, 16, 12]} />
        <meshBasicMaterial color="#fff2d8" toneMapped={false} />
      </mesh>
      <mesh position-y={-11}>
        <coneGeometry args={[5.4, 6.4, 40, 1, true]} />
        <meshBasicMaterial color={t.lampada} transparent opacity={0.035} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** dove passa il filo delle lucine, appeso alla cornice degli scaffali */
const festone = (k: number): [number, number, number] => {
  const x = -22 + k * 44
  // in mezzo non c'è lo scaffale: il filo torna al muro e passa dietro all'insegna
  return [x, 7.3 - Math.sin(((k * 6) % 1) * Math.PI) * 0.75, MURO_Z + 0.2 + 1.3 * THREE.MathUtils.smoothstep(Math.abs(x), 5, 6.6)]
}

/** a Natale: file di lucine appese al muro */
function Lucine({ q }: { q: Qualita }) {
  const N = q === 'alta' ? 90 : 48
  const m = useRef<THREE.InstancedMesh>(null)
  const C = useMemo(() => ['#e8452f', ORO, '#6fb35a', '#ffe6b0', '#e8853a'].map((c) => new THREE.Color(c)), [])
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    for (let i = 0; i < N; i++) {
      o.position.set(...festone(i / (N - 1)))
      o.updateMatrix()
      m.current!.setMatrixAt(i, o.matrix)
      m.current!.setColorAt(i, C[i % 5])
    }
    m.current!.instanceMatrix.needsUpdate = true
  }, [N, C])
  const c = useMemo(() => new THREE.Color(), [])
  const ult = useRef(-1)
  useFrame(({ clock }) => {
    const p = Math.floor(clock.elapsedTime * 1.6)
    if (p === ult.current || !m.current) return
    ult.current = p
    for (let i = 0; i < N; i++) m.current.setColorAt(i, c.copy(C[i % 5]).multiplyScalar((i + p) % 3 ? 1.3 : 0.25))
    m.current.instanceColor!.needsUpdate = true
  })
  const filo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 73 }, (_, i) => new THREE.Vector3(...festone(i / 72)).add(new THREE.Vector3(0, 0.1, 0)))), 144, 0.025, 4), [])
  useEffect(() => () => filo.dispose(), [filo])
  return (
    <group>
      <mesh geometry={filo}><meshBasicMaterial color="#14100c" fog={false} /></mesh>
      <instancedMesh ref={m} args={[undefined, undefined, N]} frustumCulled={false}>
        <sphereGeometry args={[0.09, 8, 6]} />
        <meshBasicMaterial toneMapped={false} fog={false} />
      </instancedMesh>
    </group>
  )
}

/* ---------------- Il tavolo ---------------- */
/** punti e direzione verso fuori lungo un rettangolo con gli angoli tondi */
function giro(w: number, d: number, r: number, passi = 12) {
  const out: { x: number; y: number; nx: number; ny: number; s: number }[] = []
  const A = [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 1], [-w / 2 + r, -d / 2 + r, 2], [w / 2 - r, -d / 2 + r, 3]]
  let s = 0
  const metti = (x: number, y: number, nx: number, ny: number) => {
    const p = out[out.length - 1]
    if (p) s += Math.hypot(x - p.x, y - p.y)
    out.push({ x, y, nx, ny, s })
  }
  for (const [cx, cy, q] of A)
    for (let i = 0; i <= passi; i++) {
      const a = ((q + i / passi) * Math.PI) / 2, c = Math.cos(a), n = Math.sin(a)
      metti(cx + c * r, cy + n * r, c, n)
    }
  metti(out[0].x, out[0].y, out[0].nx, out[0].ny)
  return out
}
/** fa scorrere un profilo (distanza dal panno, altezza) tutto intorno al tavolo */
function fascia(g: ReturnType<typeof giro>, prof: [number, number][], liscia = true) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  // due punti uguali di fila fanno uno spigolo vivo
  const N = prof.map((p, i) => {
    const vivo = (a: [number, number] | undefined, b: [number, number] | undefined) => a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-5
    const a = vivo(prof[i - 1], p) ? prof[i - 1] : p, b = vivo(p, prof[i + 1]) ? prof[i + 1] : p
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
  })
  let v = 0
  const V = prof.map((p, i) => (v += i ? Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) : 0))
  const n = prof.length, tot = g[g.length - 1].s, giri = Math.max(1, Math.round(tot / 5))
  for (const q of g)
    prof.forEach(([o, h], i) => {
      pos.push(q.x + q.nx * o, q.y + q.ny * o, h)
      nor.push(q.nx * N[i][0], q.ny * N[i][0], N[i][1])
      uv.push((q.s / tot) * giri, liscia ? V[i] / 1.1 : 0)
    })
  for (let k = 0; k < g.length - 1; k++)
    for (let i = 0; i < n - 1; i++) {
      const a = k * n + i, b = a + n
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const f = new THREE.BufferGeometry()
  f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  f.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  f.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  f.setIndex(idx)
  return f
}
/** sponda di mogano bombata, con un filo d'ottone incastrato e uno sotto */
const SPONDA: [number, number][] = [
  [-0.03, -0.03], [-0.03, 0.07], [-0.03, 0.07], [0.0, 0.12], [0.05, 0.145], [0.1, 0.15], [0.1, 0.15], [0.14, 0.15], [0.14, 0.15], [0.17, 0.19], [0.23, 0.222], [0.31, 0.232], [0.39, 0.222],
  [0.47, 0.185], [0.53, 0.12], [0.565, 0.03], [0.565, -0.07], [0.54, -0.17], [0.49, -0.25], [0.43, -0.3], [0.43, -0.3], [0.43, -0.4], [0.43, -0.4], [0.36, -0.43], [0.34, -0.5], [0.34, -0.5], [0.33, -0.98], [0.33, -0.98], [0.38, -1.0], [0.4, -1.06], [0.36, -1.14], [0.2, -1.16],
]
const INTARSIO: [number, number][] = [[0.098, 0.149], [0.104, 0.16], [0.12, 0.166], [0.136, 0.16], [0.142, 0.149], [0.142, 0.149], [0.4, -0.3], [0.4, -0.3], [0.44, -0.3], [0.468, -0.325], [0.472, -0.355], [0.455, -0.385], [0.43, -0.4]]
function cornice(w: number, d: number, r: number) {
  const g = giro(w, d, r)
  const sponda = fascia(g, SPONDA)
  // il pezzo che unirebbe i due fili sta dentro al legno
  const intarsio = fascia(g, INTARSIO)
  const ombra = fascia(g, [[-0.62, 0], [-0.3, 0], [-0.1, 0], [0, 0]])
  const c: number[] = []
  for (let k = 0; k < g.length; k++) for (const a of [0, 0.16, 0.42, 0.62]) c.push(0.01, 0.02, 0.01, a)
  ombra.setAttribute('color', new THREE.Float32BufferAttribute(c, 4))
  return { sponda, intarsio, ombra }
}
/** tavolo in uso: quello sbloccato e scelto, se no quello di tutti i giorni */
export function useTappeto() {
  const table = useSettings((s) => s.table)
  return TAVOLI[table ?? ''] ?? TAVOLO
}

export function Tavolo({ w, d, r = 0.7, liscio, senzaStemma }: { /** una pezza dello stesso panno copre lo stemma */ senzaStemma?: boolean; w: number; d: number; /** quanto sono tondi gli angoli: metà di d fa un tavolo ovale, da poker */ r?: number; /** senza tappeto illustrato (giochi col loro piano) */ liscio?: string }) {
  const tp = useTappeto()
  const { caldo } = SALA
  const alto = d > w
  // la venatura scurisce: il colore del bordo si schiarisce prima
  const tinto = useMemo(() => new THREE.Color(tp.bordo).multiply(new THREE.Color(1.5, 1.42, 1.7)), [tp.bordo])
  const img = alto && tp.alto ? tp.alto : tp.largo
  const tex = useTex(`art/tables/${img}.webp`)
  const gira = alto && !tp.alto
  const panno = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ map: tex, toneMapped: false })
    const f: Fedele = { ombra: { value: 0.3 }, forza: { value: 1.08 }, tinta: { value: 0.25 } }
    m.onBeforeCompile = (sh) => fedele(sh, f)
    m.customProgramCacheKey = () => 'panno-v3'
    return m
  }, [tex])
  useLayoutEffect(() => () => panno.dispose(), [panno])
  const piano = useMemo(() => {
    const [a, b] = gira ? [d, w] : [w, d]
    const g = new THREE.ShapeGeometry(formaTonda(a, b, r), r > 1 ? 32 : 12)
    const p = g.attributes.position, uv = g.attributes.uv
    // ovale: le righe disegnate lungo il bordo del panno sono dritte e resterebbero a pezzi, si tengono fuori. Lo stemma va un po' indietro, così le carte davanti non lo coprono
    const [kx, ky, giu] = r > 1 ? [0.76, 0.76, 0.44] : [0.976, 0.968, 0.5]
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (p.getX(i) / a) * kx, giu + (p.getY(i) / b) * ky)
    return g
  }, [w, d, r, gira])
  const pezza = useMemo(() => {
    if (!senzaStemma) return null
    const lungo = Math.max(w, d), corto = Math.min(w, d)
    // il panno sotto è fermo lungo il lato lungo: la pezza prende il colore da lì, di fianco allo stemma
    const g = new THREE.PlaneGeometry(lungo * 0.3, corto * 0.4), p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, alto && !gira ? 0.5 + p.getY(i) / corto : 0.5 + (p.getX(i) / lungo) * 0.3 + 0.24, alto && !gira ? 0.5 + (p.getX(i) / lungo) * 0.3 + 0.24 : 0.5 + p.getY(i) / corto)
    return g
  }, [senzaStemma, w, d, alto, gira])
  useLayoutEffect(() => () => pezza?.dispose(), [pezza])
  const legno = useVena()
  const { sponda, intarsio, ombra } = useMemo(() => cornice(w, d, r), [w, d, r])
  useLayoutEffect(() => () => [piano, sponda, intarsio, ombra].forEach((g) => g.dispose()), [piano, sponda, intarsio, ombra])
  return (
    <group rotation-x={-Math.PI / 2}>
      <mesh geometry={piano} rotation-z={gira ? Math.PI / 2 : 0} receiveShadow>
        {liscio || !tex ? <meshStandardMaterial color={liscio ?? '#17402f'} roughness={0.95} /> : <primitive object={panno} attach="material" />}
      </mesh>
      {pezza && tex && !liscio && <mesh geometry={pezza} position-z={0.002} rotation-z={alto ? Math.PI / 2 : 0} receiveShadow><primitive object={panno} attach="material" /></mesh>}
      {/* cerchio di luce calda della lampada: le carte si staccano dal panno */}
      {!liscio && (
        <mesh position-z={0.004}>
          <planeGeometry args={[w * 0.98, d * 0.98]} />
          <meshBasicMaterial map={texAlone()} color={caldo} transparent opacity={0.27} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      {/* la sponda butta un'ombra morbida sul panno */}
      <mesh geometry={ombra} position-z={0.006}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={sponda} castShadow receiveShadow>
        <meshStandardMaterial key={legno ? 'legno' : 'liscio'} map={legno} color={tinto} roughness={0.27} envMapIntensity={1.0} />
      </mesh>
      <mesh geometry={intarsio}>
        <Ottone color={tp.filo} />
      </mesh>
      <mesh position-z={-2.4} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[Math.min(w, d) * 0.16, Math.min(w, d) * 0.24, 2.6, 28]} />
        <meshStandardMaterial key={legno ? 'legno' : 'liscio'} map={legno} color={tinto} roughness={0.5} />
      </mesh>
      {/* l'ombra del tavolo sul tappeto */}
      <mesh position-z={PAVIMENTO + 0.12}>
        <planeGeometry args={[w * 1.75, d * 1.75]} />
        <meshBasicMaterial map={texAlone()} color="#000" transparent opacity={0.85} depthWrite={false} />
      </mesh>
    </group>
  )
}

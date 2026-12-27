import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { sfx, thump } from '../../core/fx'
import { shake } from '../../play/shake'
import { scintille } from '../effetti'
import { texAlone, usePittura } from '../risorse'
import { Camera, inquadraOra, liscia, momento, Scritta, tra, useAlto, usePassi, useTempo } from './regia'

/* ================= Navale: in groppa al siluro ================= */
/** al tramonto, in mare aperto: la camera corre dietro al siluro, botto, colonna d'acqua e la nave che va giù */
export const SILURO_MS = 3700
export function inGroppa(len: number, nome: string, fine: () => void) {
  return momento({
    ms: SILURO_MS, ribalta: true, fine,
    vista: { pos: [0.4, 1.5, 11], look: [0, 0.9, 2], fov: 34 },
    nodo: <InGroppa len={len} />,
    sopra: <Scritta testo={nome} dopo={2000} dura={1700} colore="suo" />,
  })
}
/** dove sta la nave, e quando il siluro la prende (secondi) */
const LEI = -3, BOTTO = 1.7
const TRATTO = '#1a120d'

type Pennello = CanvasRenderingContext2D
/** un pezzo di nave: colore pieno, ombra in basso e contorno scuro, come i personaggi */
function pezzo(g: Pennello, c: string, punti: [number, number][], ombra = 0.28) {
  g.beginPath()
  punti.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fillStyle = c
  g.fill()
  g.save()
  g.clip()
  const ys = punti.map((p) => p[1]), a = Math.min(...ys), b = Math.max(...ys)
  const l = g.createLinearGradient(0, a, 0, b)
  l.addColorStop(0.35, 'rgba(20,10,4,0)')
  l.addColorStop(1, `rgba(20,10,4,${ombra})`)
  g.fillStyle = l
  g.fillRect(-20, a, 1100, b - a)
  g.fillStyle = 'rgba(255,220,160,.35)'
  g.fillRect(-20, a, 1100, 5)
  g.restore()
  g.strokeStyle = TRATTO
  g.lineWidth = 7
  g.lineJoin = 'round'
  g.stroke()
}
const scatola = (g: Pennello, c: string, x: number, y: number, w: number, h: number, sbieco = 0) => pezzo(g, c, [[x + sbieco, y], [x + w - sbieco, y], [x + w, y + h], [x, y + h]])
function finestre(g: Pennello, x: number, y: number, n: number, passo: number, r = 6) {
  for (let i = 0; i < n; i++) {
    g.beginPath()
    g.arc(x + i * passo, y, r, 0, 7)
    g.fillStyle = i % 3 === 1 ? '#8a4a18' : '#ffd27a'
    g.fill()
    g.lineWidth = 4
    g.stroke()
  }
}
function torretta(g: Pennello, x: number, y: number, verso: 1 | -1, s = 1) {
  for (const d of [0, 13]) {
    g.lineCap = 'round'
    g.strokeStyle = TRATTO
    g.lineWidth = 17 * s
    g.beginPath()
    g.moveTo(x, y + d * s)
    g.lineTo(x + verso * 92 * s, y - (16 - d) * s)
    g.stroke()
    g.strokeStyle = '#8f8a78'
    g.lineWidth = 7 * s
    g.stroke()
  }
  pezzo(g, '#a39d88', [[x - 40 * s, y + 34 * s], [x - 32 * s, y - 12 * s], [x + 32 * s, y - 12 * s], [x + 40 * s, y + 34 * s]])
}
const fumaiolo = (g: Pennello, x: number, y: number, w: number, h: number) => {
  pezzo(g, '#b0402c', [[x + 6, y], [x + w + 6, y], [x + w, y + h], [x, y + h]])
  g.fillStyle = TRATTO
  g.fillRect(x + 5, y, w, h * 0.2)
  g.fillStyle = '#e9cf9c'
  g.fillRect(x + 4, y + h * 0.32, w - 3, h * 0.14)
}
/** le quattro navi di profilo: torpediniera, incrociatore, corazzata, portaerei. La linea d'acqua è a 330 */
function disegna(g: Pennello, len: number) {
  g.clearRect(0, 0, 1024, 420)
  const [a, b] = len === 2 ? [250, 780] : len === 3 ? [140, 890] : [50, 975]
  const ponte = len === 5 ? 210 : 236
  if (len === 5) {
    scatola(g, '#b9b199', 640, 92, 150, 118, 10)
    scatola(g, '#cfc6ab', 662, 56, 96, 40, 6)
    fumaiolo(g, 700, 6, 34, 52)
    finestre(g, 672, 128, 5, 24)
    // aerei in fila sul ponte
    for (const x of [170, 290, 410, 530]) pezzo(g, '#7d8a72', [[x, 204], [x + 14, 178], [x + 34, 188], [x + 78, 188], [x + 92, 198], [x + 78, 206]])
  } else {
    const c = (a + b) / 2
    scatola(g, '#b9b199', c - (len === 2 ? 95 : 135), 172, len === 2 ? 190 : 270, 66, 6)
    scatola(g, '#cfc6ab', c - 30, 116, len === 2 ? 92 : 132, 58, 8)
    if (len > 2) scatola(g, '#b9b199', c + 6, 76, 74, 42, 6)
    finestre(g, c - 10, 146, len === 2 ? 3 : 5, 24)
    finestre(g, c - (len === 2 ? 70 : 108), 206, len === 2 ? 6 : 9, 26, 5)
    fumaiolo(g, c - (len === 2 ? 74 : 92), len === 2 ? 98 : 76, 40, len === 2 ? 74 : 96)
    if (len === 4) fumaiolo(g, c - 142, 98, 36, 74)
    // albero
    g.strokeStyle = TRATTO
    g.lineWidth = 6
    g.beginPath()
    g.moveTo(c + 42, len === 2 ? 116 : 76)
    g.lineTo(c + 42, 14)
    g.moveTo(c + 18, 36)
    g.lineTo(c + 66, 36)
    g.stroke()
    pezzo(g, '#b0402c', [[c + 44, 14], [c + 86, 24], [c + 44, 38]], 0)
    torretta(g, b - (len === 2 ? 122 : 148), ponte - 34, 1, len === 2 ? 0.75 : 1)
    if (len > 2) torretta(g, a + 128, ponte - 34, -1)
    if (len === 4) torretta(g, b - 252, ponte - 52, 1, 0.9)
  }
  // scafo: prua a destra, fascia rossa sotto la linea d'acqua
  const scafo: [number, number][] = [[a, ponte], [b, ponte - 12], [b - 58, 372], [a + 40, 372]]
  pezzo(g, '#8b8672', scafo, 0.42)
  g.save()
  g.beginPath()
  scafo.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.clip()
  g.fillStyle = '#9c3423'
  g.fillRect(0, 334, 1024, 60)
  g.fillStyle = '#e9cf9c'
  g.fillRect(0, 326, 1024, 7)
  g.restore()
  g.strokeStyle = TRATTO
  finestre(g, a + 70, 280, Math.floor((b - a - 170) / 46), 46, 7)
}

/** quanto dista l'orizzonte: davanti al bancone del bar */
const ORIZZONTE = 9.5
function InGroppa({ len }: { len: number }) {
  const alto = useAlto()
  const siluro = useRef<THREE.Group>(null), nave = useRef<THREE.Group>(null), elica = useRef<THREE.Group>(null), colonna = useRef<THREE.Mesh>(null), lampo = useRef<THREE.Mesh>(null), fumo = useRef<THREE.Group>(null)
  const st = useRef({ botto: false, schiuma: 0 })
  const cielo = usePittura(512, 512, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 512)
    for (const [k, c] of [[0, '#141a1f'], [0.4, '#33424a'], [0.68, '#8a5a3a'], [0.86, '#d98a42'], [1, '#f2b765']] as const) l.addColorStop(k, c)
    g.fillStyle = l
    g.fillRect(0, 0, 512, 512)
    g.fillStyle = '#ffd98f'
    g.beginPath()
    g.ellipse(292, 484, 21, 30, 0, 0, 7)
    g.fill()
    // nuvole lunghe, controluce
    for (const [x, y, w, h, c] of [[90, 340, 150, 9, '#5b4234'], [150, 354, 110, 6, '#6d4c38'], [400, 300, 130, 8, '#4a3d38'], [330, 418, 180, 7, '#a4633a'], [60, 440, 120, 6, '#b06c3d'], [440, 452, 100, 5, '#c07a42']] as const) {
      g.fillStyle = c
      g.beginPath()
      g.ellipse(x, y, w / 2, h, 0, 0, 7)
      g.fill()
    }
  }, [])
  const mare = usePittura(512, 512, (g) => {
    g.fillStyle = '#17383d'
    g.fillRect(0, 0, 512, 512)
    // onde corte, chiare sopra e scure sotto
    for (let i = 0; i < 150; i++) {
      const x = (i * 197) % 512, y = (i * 83) % 512, w = 26 + ((i * 37) % 50)
      for (const [d, c] of [[0, 'rgba(176,206,190,.34)'], [5, 'rgba(8,22,26,.4)']] as const) {
        g.strokeStyle = c
        g.lineWidth = 3.4
        for (const k of [0, -512]) {
          g.beginPath()
          g.moveTo(x + k, y + d)
          g.quadraticCurveTo(x + k + w / 2, y + d - 9, x + k + w, y + d)
          g.stroke()
        }
      }
    }
  }, [])
  const acqua = useMemo(() => {
    const t = mare.clone()
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(9, 9)
    t.needsUpdate = true
    return t
  }, [mare])
  const profilo = usePittura(1024, 420, (g) => disegna(g, len), [len])
  const spruzzo = usePittura(256, 512, (g) => {
    g.clearRect(0, 0, 256, 512)
    // tante gocce: fitte e chiare in basso, sparse e piccole in cima
    const goccia = (x: number, y: number, r: number, c: string) => {
      g.fillStyle = c
      g.beginPath()
      g.ellipse(x, y, r * 0.8, r * 1.15, 0, 0, 7)
      g.fill()
    }
    for (const [c, giu, piu] of [['#7fa6a3', 6, 5], ['#c4dbd4', 0, 2], ['#f4faf4', -5, -3]] as const)
      for (let i = 0; i < 120; i++) {
        const k = i / 120, lato = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 * 2 - 1, y = 500 - k ** 0.85 * 470
        goccia(128 + lato * (34 + k * 62) + giu * 0.6, y + giu, Math.max(2, (1 - k) ** 0.7 * 24 + ((i * 13) % 7) - 1 + piu), c)
      }
  }, [])
  const L = len * 0.75 + 2.1
  usePassi([60, BOTTO * 1000, 2350], (k) => {
    if (k === 1) {
      sfx('torpedo')
      sfx('splash', 0.6)
    }
    if (k === 2) sfx('boom')
    if (k === 3) sfx('sink')
  })
  useTempo((t, dt) => {
    const c = st.current, k = Math.min(1, t / BOTTO), z = 7 + (LEI + 0.4 - 7) * k ** 1.5
    acqua.offset.y = t * 0.06
    acqua.offset.x = Math.sin(t * 0.7) * 0.01
    if (siluro.current) {
      siluro.current.position.set(Math.sin(t * 8) * 0.05, 0.1 + Math.sin(t * 9) * 0.03, z)
      siluro.current.rotation.z = Math.sin(t * 5) * 0.12
      siluro.current.visible = k < 1
    }
    if (elica.current) elica.current.rotation.z += dt * 42
    if (k < 1) {
      inquadraOra([0.5, 1.55, z + (alto ? 5.6 : 4)], [0, alto ? 1.1 : 0.75, z - 3])
      c.schiuma += dt
      if (c.schiuma > 0.03) {
        c.schiuma = 0
        for (const l of [-1, 1]) scintille([l * 0.16, 0.06, z + 0.7], '#dcefe6', 1, 0.22)
      }
    } else if (!c.botto) {
      c.botto = true
      thump(1)
      shake(0.8)
      for (const col of ['#ffb03a', '#e8622c']) scintille([0, 0.7, LEI + 0.3], col, 18, 1.3)
    }
    const q = t - BOTTO
    if (colonna.current) {
      const su = 1 - (1 - tra(q, 0, 0.42)) ** 3, giu = liscia((q - 0.5) / 0.8)
      colonna.current.visible = q > 0 && giu < 1
      // sale di colpo, poi si allarga, ricade e si dirada
      colonna.current.scale.set(0.7 + su * 0.4 + giu * 0.55, Math.max(0.01, su * (1 - giu * 0.35)), 1)
      colonna.current.position.y = -giu * 0.9
      ;(colonna.current.material as THREE.MeshBasicMaterial).opacity = 1 - giu
    }
    if (lampo.current) {
      const a = q > 0 ? Math.exp(-q * 7) : 0
      lampo.current.scale.setScalar(1 + q * 3)
      ;(lampo.current.material as THREE.MeshBasicMaterial).opacity = a
    }
    if (nave.current) {
      const g = liscia((q - 0.35) / 1.7), urto = q > 0 ? Math.exp(-q * 3) * Math.sin(q * 18) * 0.1 : Math.sin(t * 1.7) * 0.015
      nave.current.rotation.z = -g * 0.75 + urto
      nave.current.position.y = -0.36 - g * L * 0.33 + (q > 0 ? 0 : Math.sin(t * 2.1) * 0.04)
    }
    fumo.current?.children.forEach((o, i) => {
      const v = tra(q, 0.15 + i * 0.16, 1.5 + i * 0.16)
      o.visible = v > 0 && v < 1
      o.position.set(-0.3 + Math.sin(i * 2) * 0.35 + v * 0.7, 0.8 + v * (2.3 + (i % 3) * 0.3), LEI - 0.05 - i * 0.01)
      o.scale.setScalar(0.5 + v * 1.5)
      ;((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.75 * Math.sin(v * Math.PI)
    })
  })
  return (
    <>
      {/* in mare aperto: il bar non si vede */}
      <mesh position={[0, 11.9, -ORIZZONTE]}><planeGeometry args={[34, 24]} /><meshBasicMaterial map={cielo} toneMapped={false} fog={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, -4]}><planeGeometry args={[90, 60]} /><meshBasicMaterial map={acqua} toneMapped={false} fog={false} /></mesh>
      {/* il riflesso del sole */}
      <mesh rotation-x={-Math.PI / 2} position={[2.3, 0, -5]}><planeGeometry args={[2.6, 9]} /><meshBasicMaterial map={texAlone()} color="#f0a24a" transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></mesh>
      <Dopo ms={BOTTO * 1000 + 20}><Camera pos={[1.6, 2.1, LEI + (alto ? 13 : 8)]} look={[0, alto ? 1.6 : 1.3, LEI]} segui={3} /></Dopo>
      <group ref={nave} position={[0, -0.36, LEI]}><mesh position-y={(L * 420) / 1024 / 2 - 0.12}><planeGeometry args={[L, (L * 420) / 1024]} /><meshBasicMaterial map={profilo} transparent alphaTest={0.05} toneMapped={false} fog={false} /></mesh></group>
      <group ref={fumo}>{Array.from({ length: 7 }, (_, i) => <mesh key={i} visible={false}><planeGeometry args={[1.1, 1.1]} /><meshBasicMaterial map={texAlone()} color="#2a211c" transparent opacity={0} depthWrite={false} toneMapped={false} fog={false} /></mesh>)}</group>
      <mesh ref={colonna} visible={false} position={[0, 0, LEI + 0.25]}><planeGeometry args={[1.9, 3.1]} onUpdate={(g) => g.userData.su || (g.translate(0, 1.5, 0), (g.userData.su = true))} /><meshBasicMaterial map={spruzzo} transparent alphaTest={0.05} toneMapped={false} fog={false} /></mesh>
      <mesh ref={lampo} position={[0, 0.8, LEI + 0.35]}><planeGeometry args={[4, 4]} /><meshBasicMaterial map={texAlone()} color="#ffcf7a" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></mesh>
      <directionalLight position={[4, 5, 3]} intensity={1.2} color="#ffd9a0" />
      <group ref={siluro} scale={1.2}>
        <mesh rotation-x={Math.PI / 2}><capsuleGeometry args={[0.16, 0.95, 8, 22]} /><meshStandardMaterial color="#5a6a6c" metalness={0.45} roughness={0.4} /></mesh>
        <mesh position-z={-0.42} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.166, 0.166, 0.16, 22]} /><meshStandardMaterial color="#b0301f" roughness={0.5} /></mesh>
        {[0.05, 0.3].map((z) => <mesh key={z} position-z={z} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.168, 0.168, 0.035, 22]} /><meshStandardMaterial color="#c99a45" metalness={0.5} roughness={0.35} /></mesh>)}
        {[0.785, 2.356].map((r) => <mesh key={r} position-z={0.52} rotation-z={r}><boxGeometry args={[0.5, 0.025, 0.2]} /><meshStandardMaterial color="#3c4a4c" metalness={0.4} roughness={0.45} /></mesh>)}
        <group ref={elica} position-z={0.72}>{[0, 1.571].map((r) => <mesh key={r} rotation-z={r}><boxGeometry args={[0.34, 0.07, 0.03]} /><meshStandardMaterial color="#c99a45" metalness={0.5} roughness={0.35} /></mesh>)}</group>
      </group>
    </>
  )
}
function Dopo({ ms, children }: { ms: number; children: React.ReactNode }) {
  return usePassi([ms]) ? children : null
}

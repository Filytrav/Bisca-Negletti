import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { create } from 'zustand'
import { useSettings } from '../core/settings'
import { useSala } from './bisca'
import { liscia } from './curve'
import { scintille } from './effetti'
import { Pioggia } from './momenti/oggetti'
import { useTempo } from './momenti/regia'
import { suono } from './momenti/suoni'
import { texAlone } from './risorse'
import { useRibalta, useVista, type V3 } from './scena'

/**
 * Il bar si tocca: mentre aspetti il turno le lampade si spengono, la macchina del caffè sbuffa, la cassa si apre e al bancone
 * ti versano una birra (bancone.tsx). Solo su questo schermo; quando tocca a te non risponde, così non si sbaglia carta.
 * I posti sono quelli della sala fatta in Blender (strumenti/sala/sala.py): se si sposta qualcosa là, va spostato qui.
 */
export const useTocca = create<{ /** la partita c'è, e non tocca a me */ libero: boolean }>(() => ({ libero: false }))
export function useSiTocca() {
  const libero = useTocca((s) => s.libero)
  const tavolo = useSala((s) => s.modo === 'tavolo')
  const ribalta = useRibalta((s) => !!s.vista)
  const lite = useSettings((s) => s.lite)
  return libero && tavolo && !ribalta && !lite
}

const INVISIBILE = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
/** il riquadro che sente il dito, davanti all'oggetto disegnato nella sala */
export function DaToccare({ at, w, h, fai }: { at: V3; w: number; h: number; fai: () => void }) {
  const si = useSiTocca()
  useEffect(() => () => void (document.body.style.cursor = ''), [si])
  if (!si) return null
  return (
    <mesh
      position={at}
      material={INVISIBILE}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        // dopo un trascinamento non è un tocco
        if (e.delta > 10) return
        e.stopPropagation()
        fai()
      }}
    >
      <planeGeometry args={[w, h]} />
    </mesh>
  )
}

const LAMPADE = [-6.1, 6.1], CAFFE: V3 = [2.75, 1.5, -15.35], CASSA: V3 = [-2.9, 1, -15.4]

export function BarDaToccare() {
  const stretto = useVista((v) => v.aspect < 0.86)
  return (
    <>
      {LAMPADE.map((x) => <Lampada key={x} x={x} largo={stretto ? 2.2 : 1.5} />)}
      <Scena at={CAFFE} w={2.7} h={2.8} ms={2300} suona={() => suono('vapore')}>{() => <Vapore at={[CAFFE[0], CAFFE[1] - 1.1, CAFFE[2]]} />}</Scena>
      <Scena at={CASSA} w={1.8} h={2.1} ms={2300} suona={() => { suono('campanello'); scintille([CASSA[0], CASSA[1] + 0.3, CASSA[2]], '#ffc765', 12, 0.7) }}>
        {() => <Pioggia n={12} da={[CASSA[0], CASSA[1], CASSA[2] + 0.1]} colore="#c99a35" lato="#7a4f10" r={0.15} su={3} largo={0.9} piano={0.2} via={1.7} />}
      </Scena>
    </>
  )
}
/** si tocca, succede una cosa, e finché dura non si ripete */
function Scena({ at, w, h, ms, suona, children }: { at: V3; w: number; h: number; ms: number; suona: () => void; children: () => React.ReactNode }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!n) return
    const t = setTimeout(() => setN(0), ms)
    return () => clearTimeout(t)
  }, [n, ms])
  return (
    <>
      <DaToccare at={at} w={w} h={h} fai={() => { if (!n) { setN(1); suona() } }} />
      {n > 0 && children()}
    </>
  )
}

/** la lampada sul bancone è già accesa nell'immagine della sala: spegnerla vuol dire metterle davanti un'ombra */
function Lampada({ x, largo }: { x: number; largo: number }) {
  const at: V3 = [x, 0.05, -12.8]
  return (
    <Scena at={at} w={largo} h={largo} ms={1900} suona={() => { suono('clic'); setTimeout(() => suono('clic'), 1500) }}>
      {() => <Ombra at={at} />}
    </Scena>
  )
}
function Ombra({ at }: { at: V3 }) {
  const m = useRef<THREE.MeshBasicMaterial>(null)
  useTempo((t) => {
    // si spegne di colpo; quando torna tentenna un attimo, come una lampadina vecchia
    if (m.current) m.current.opacity = t < 1.5 ? 0.94 : t < 1.58 ? 0.25 : t < 1.68 ? 0.8 : 0
  })
  return (
    <mesh position={at} scale={2.5} raycast={() => null}>
      <planeGeometry />
      <meshBasicMaterial ref={m} map={texAlone()} color="#0b0503" transparent opacity={0.94} depthWrite={false} toneMapped={false} fog={false} />
    </mesh>
  )
}
function Vapore({ at }: { at: V3 }) {
  const l = useRef<(THREE.Mesh | null)[]>([])
  useTempo((t) => l.current.forEach((o, i) => {
    if (!o) return
    const k = (t - i * 0.09) / 1.1
    o.visible = k > 0 && k < 1
    o.position.set(at[0] + Math.sin(i * 2.3 + k * 3) * 0.5 * k + (i % 2 ? 1 : -1) * (0.35 + k * 0.7), at[1] + k * 1.7, at[2] + i * 0.01)
    o.scale.setScalar(0.6 + k * 1.9)
    ;(o.material as THREE.MeshBasicMaterial).opacity = 0.7 * Math.sin(Math.PI * liscia(k))
  }))
  return <>{Array.from({ length: 14 }, (_, i) => <mesh key={i} ref={(o) => void (l.current[i] = o)} visible={false} raycast={() => null}><planeGeometry /><meshBasicMaterial map={texAlone()} color="#f5efe6" transparent opacity={0} depthWrite={false} toneMapped={false} fog={false} /></mesh>)}</>
}

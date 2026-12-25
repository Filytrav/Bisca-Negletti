import { ORO } from '../core/tinta'
import { PEDINE } from '../tema'
import * as THREE from 'three'
import { disegnaPezzo, PEZZI } from '../core/pezzi'
import { pittura } from './risorse'
import { useQualita } from './scena'

/** Pedine e gettoni: un disco spesso con la nostra illustrazione sopra (e sotto). */
const zigrino = (() => {
  let t: THREE.Texture | null = null
  return () => {
    if (t) return t
    const c = document.createElement('canvas')
    c.width = 8
    c.height = 4
    const g = c.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 8, 4)
    g.fillStyle = '#777'
    g.fillRect(0, 0, 4, 4)
    t = new THREE.CanvasTexture(c)
    t.wrapS = THREE.RepeatWrapping
    t.repeat.set(26, 1)
    return t
  }
})()
export type TipoDisco = 'ciano' | 'magenta' | 'dama-ciano' | 'dama-magenta' | 'jolly' | 'muro'
const LATO: Record<TipoDisco, string> = { ciano: PEDINE.lati[0], magenta: PEDINE.lati[1], 'dama-ciano': PEDINE.lati[0], 'dama-magenta': PEDINE.lati[1], jolly: '#c9952a', muro: '#6b5f54' }

/** le misure sono poche: una forma sola per misura, condivisa da tutte le pedine e da tutte le partite */
const forme = new Map<string, { c: THREE.BufferGeometry; t: THREE.BufferGeometry }>()
function forma(r: number, h: number) {
  const k = `${r}|${h}`
  let g = forme.get(k)
  if (!g) forme.set(k, (g = { c: new THREE.CylinderGeometry(r * 0.99, r, h, 36), t: new THREE.CircleGeometry(r * 0.995, 36) }))
  return g
}

const facce = new Map<TipoDisco, THREE.Texture>()
function facciaDi(tipo: TipoDisco) {
  let t = facce.get(tipo)
  if (!t) facce.set(tipo, (t = pittura(256, 256, (g) => disegnaPezzo(g, 256, tipo.endsWith('magenta') ? 1 : 0, tipo.startsWith('dama')))))
  return t
}

/** disco appoggiato di piatto: il centro della base è l'origine */
export function Disco({ tipo, r = 0.42, h = 0.2, luce, spento }: { tipo: TipoDisco; r?: number; h?: number; luce?: string | null; spento?: boolean }) {
  const q = useQualita()
  const speciale = tipo === 'jolly' || tipo === 'muro'
  const { lati } = PEZZI
  const lato = speciale ? LATO[tipo] : lati[tipo.endsWith('magenta') ? 1 : 0]
  const img = speciale ? null : facciaDi(tipo)
  const geo = forma(r, h)
  const e = spento ? 0.02 : luce ? 0.3 : 0.12
  const faccia = (su: boolean) => (
    <mesh geometry={geo.t} position-y={su ? h + 0.002 : -0.002} rotation-x={su ? -Math.PI / 2 : Math.PI / 2}>
      {img ? (
        <meshStandardMaterial key="i" map={img} emissiveMap={img} emissive="#fff" emissiveIntensity={e} transparent alphaTest={0.4} roughness={0.35} color={spento ? '#777' : '#fff'} />
      ) : (
        <meshStandardMaterial key="c" color={tipo === 'jolly' ? ORO : '#8b94ab'} emissive={tipo === 'jolly' ? ORO : '#000'} emissiveIntensity={0.3} roughness={0.5} />
      )}
    </mesh>
  )
  return (
    <group>
      <mesh geometry={geo.c} position-y={h / 2} castShadow={q === 'alta'}>
        <meshStandardMaterial color={lato} map={zigrino()} roughness={0.4} metalness={0.25} emissive={luce ?? lato} emissiveIntensity={luce ? 0.6 : 0.2} />
      </mesh>
      {faccia(true)}
      {faccia(false)}
      {tipo === 'jolly' && (
        <mesh position-y={h + 0.01} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[r * 0.55, 5]} />
          <meshBasicMaterial color="#fff6d5" toneMapped={false} />
        </mesh>
      )}
      {tipo === 'muro' && [-0.3, 0.05, 0.4].map((z, i) => (
        <mesh key={z} position={[i % 2 ? r * 0.12 : -r * 0.12, h + 0.02, (z - 0.05) * r * 1.5]}>
          <boxGeometry args={[r * 1.05, 0.05, r * 0.34]} />
          <meshStandardMaterial color="#c26a4a" roughness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

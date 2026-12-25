import { ORO } from '../core/tinta'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { speedFactor } from '../core/settings'
import { onda, scintille } from './effetti'
import { pittura, texAlone, useTex } from './risorse'

/** misure vere: poco più grande di una fiche, come una moneta su un tavolo */
const R = 0.4
const H = 0.07
/** secondi: quando tocca il tavolo e quando si ferma (il suono in CoinToss usa gli stessi tempi) */
export const CADE = 1.25
export const FERMA = 2.05
/** dove si ferma sul tavolo */
export const POSTO_MONETA: [number, number, number] = [0, 0.02, 1.5]

const PROFILO = new THREE.LatheGeometry([[R - 0.03, -H / 2], [R - 0.008, -H / 2 - 0.004], [R, -H / 2 + 0.01], [R, H / 2 - 0.01], [R - 0.008, H / 2 + 0.004], [R - 0.03, H / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 64)
let zigrino: THREE.Texture | null = null
const texZigrino = () => {
  if (zigrino) return zigrino
  zigrino = pittura(8, 8, (g) => {
    g.fillStyle = '#f0c063'
    g.fillRect(0, 0, 8, 8)
    g.fillStyle = '#80500f'
    g.fillRect(0, 0, 3, 8)
  })
  zigrino.wrapS = THREE.RepeatWrapping
  zigrino.repeat.set(90, 1)
  return zigrino
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0)
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion()

/**
 * La moneta sul tavolo: sta in piedi e gira piano; si lancia con uno scatto, vola, rimbalza
 * e si ferma oscillando sempre più in fretta, come una vera. A leggerla pensa la camera, che si avvicina.
 */
export function Moneta({ lancia, faccia }: { lancia: boolean; faccia: 'testa' | 'croce' }) {
  const g = useRef<THREE.Group>(null)
  const m = useRef<THREE.Group>(null)
  const ombra = useRef<THREE.Mesh>(null)
  const testa = useTex('v2/moneta-testa.webp')
  const croce = useTex('v2/moneta-croce.webp')
  const t = useRef(0)
  const colpi = useRef(0)
  useFrame(({ clock }, dt) => {
    const o = g.current, k = m.current, s = ombra.current
    if (!o || !k || !s) return
    const giro = faccia === 'croce' ? Math.PI : 0
    const [x0, y0, z0] = POSTO_MONETA
    let y = R, z = z0
    if (!lancia) {
      // in piedi, si fa vedere davanti e dietro
      k.quaternion.setFromAxisAngle(Y, clock.elapsedTime * 1.5).multiply(qa.setFromAxisAngle(X, Math.PI / 2))
    } else {
      t.current += Math.min(dt, 0.1) / speedFactor()
      const a = t.current
      if (a < CADE) {
        const u = a / CADE
        y = R * (1 - u) + (H / 2) * u + 3.3 * 4 * u * (1 - u)
        z = z0 + Math.sin(u * Math.PI) * 0.7
        // parte in piedi e fa sei giri pieni
        k.quaternion.setFromAxisAngle(Y, Math.sin(u * 7) * 0.12).multiply(qa.setFromAxisAngle(X, Math.PI / 2 + u * (Math.PI * 11.5 + giro)))
      } else {
        if (!colpi.current) {
          colpi.current = 1
          onda([x0, 0.04, z0], ORO, 0.55)
          scintille([x0, 0.12, z0], ORO, 10, 0.45)
        }
        // un rimbalzo piccolo, poi l'orlo corre in tondo sempre più veloce e più basso
        const v = Math.min(1, (a - CADE) / (FERMA - CADE))
        const salto = v < 0.34 ? Math.sin((v / 0.34) * Math.PI) * 0.34 : 0
        const piega = 0.5 * (1 - v) ** 1.5 * Math.min(1, v / 0.1)
        const corre = 5 * v + 26 * v ** 2.4
        y = H / 2 + salto + Math.sin(piega) * R
        k.quaternion.setFromAxisAngle(Y, corre).multiply(qa.setFromAxisAngle(X, piega)).multiply(qb.setFromAxisAngle(Y, -corre)).multiply(qa.setFromAxisAngle(X, giro))
      }
    }
    o.position.set(x0, y0 + y, z)
    const su = Math.max(0, y - R) / 3.3
    s.position.set(x0 + 0.05, 0.026, z + 0.04)
    s.scale.setScalar(1 + su * 1.6)
    ;(s.material as THREE.MeshBasicMaterial).opacity = 0.7 - su * 0.55
  })
  return (
    <>
      <mesh ref={ombra} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[R * 3, R * 3]} />
        <meshBasicMaterial map={texAlone()} color="#000" transparent opacity={0.7} depthWrite={false} />
      </mesh>
      <group ref={g}>
        <group ref={m}>
          <mesh geometry={PROFILO} castShadow><meshStandardMaterial map={texZigrino()} metalness={0.35} roughness={0.35} emissive="#7a4c10" emissiveIntensity={0.45} /></mesh>
          <mesh position-y={H / 2 + 0.003} rotation-x={-Math.PI / 2}><circleGeometry args={[R - 0.004, 56]} />{testa ? <meshBasicMaterial key="t" map={testa} toneMapped={false} /> : <meshBasicMaterial color="#e6b450" />}</mesh>
          {/* da ferma e in piedi anche il rovescio si legge dritto */}
          <mesh position-y={-H / 2 - 0.003} rotation-x={Math.PI / 2} rotation-z={lancia ? 0 : Math.PI}><circleGeometry args={[R - 0.004, 56]} />{croce ? <meshBasicMaterial key="t" map={croce} toneMapped={false} /> : <meshBasicMaterial color="#e6b450" />}</mesh>
        </group>
      </group>
    </>
  )
}

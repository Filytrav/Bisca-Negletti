import * as THREE from 'three'
import { PAVIMENTO, texAlone, useTex } from './risorse'

/** quanto è alto e largo nel gioco il riquadro delle due immagini (strumenti/sala/poltrona.py) */
const LATO = 9
/**
 * La poltrona intera di chi nel menu siede ai lati del tavolo: a loro il tavolo non copre le gambe, e senza sembrano volare.
 * Due immagini: dietro al personaggio tutta la poltrona, davanti il bracciolo che gli copre la vita.
 */
export function PoltronaIntera({ x, z, destra }: { x: number; z: number; /** siede a destra: la poltrona si specchia */ destra: boolean }) {
  const tutta = useTex('v2/sala/poltrona-tutta.webp'), davanti = useTex('v2/sala/poltrona-davanti.webp')
  if (!tutta || !davanti) return null
  const v = destra ? -1 : 1
  return (
    <group position={[x, PAVIMENTO, z]}>
      <mesh position={[-v * 0.3, 0.06, 0.2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[7.4, 6]} />
        <meshBasicMaterial map={texAlone()} color="#000" transparent opacity={0.85} depthWrite={false} />
      </mesh>
      {([[tutta, -0.55], [davanti, 0.75]] as const).map(([t, dz]) => (
        <mesh key={dz} position={[0, LATO * 0.439, dz]} scale-x={v}>
          <planeGeometry args={[LATO, LATO]} />
          <meshBasicMaterial map={t} color="#d6cbc2" transparent alphaTest={0.02} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

import * as THREE from 'three'
import { MODO_DI } from '../tema'
import type { Modo } from '../tema/tipi'
import { conMomenti } from '../play/pausa'
import { onda, scintille } from './effetti'
import { liscia, smorza } from './curve'
import type { V3 } from './scena'

/**
 * Ognuno cala la carta a modo suo: qui c'è come si muove dalla mano al tavolo, chi fa cosa sta nel tema (MODO_DI).
 * Solo le carte degli altri, e solo con gli effetti accesi. Il posto d'arrivo è sempre lo stesso.
 */
interface Gesto {
  /** quanta strada ha fatto (0-1) */
  r: (x: number) => number
  /** quello che ci mette in più: altezza e giri */
  extra?: (o: THREE.Object3D, x: number) => void
  arriva?: (at: V3) => void
}

const Y = new THREE.Vector3(0, 1, 0), giro = new THREE.Quaternion()
const gira = (o: THREE.Object3D, angolo: number) => o.quaternion.premultiply(giro.setFromAxisAngle(Y, angolo))
const GESTI: Record<Modo, Gesto> = {
  scatti: { r: (x) => liscia(Math.floor(x * 4.999) / 4) },
  piano: { r: smorza, extra: (o, x) => void (o.position.y -= Math.sin(Math.PI * x) * 0.5) },
  gira: { r: smorza, extra: (o, x) => { o.position.y += Math.sin(Math.PI * x) * 0.5; gira(o, (1 - smorza(x)) * Math.PI * 6) } },
  sbatte: { r: (x) => x ** 1.5, extra: (o, x) => void (o.position.y += Math.sin(Math.PI * x ** 1.8) * 2.3), arriva: (at) => { onda(at, '#ffc765', 2.6); scintille([at[0], 0.2, at[2]], '#e0c79a', 14, 0.7) } },
  // ci ripensa a metà strada
  esita: { r: (x) => (x < 0.45 ? liscia(x / 0.45) * 0.72 : x < 0.68 ? 0.72 - liscia((x - 0.45) / 0.23) * 0.2 : 0.52 + liscia((x - 0.68) / 0.32) * 0.48) },
  // radente, con mezzo giro: come si buttano le carte a un amico
  lancia: { r: (x) => 1 - (1 - x) ** 4, extra: (o, x) => { o.position.y -= Math.sin(Math.PI * x) * 0.35; gira(o, (1 - smorza(x)) * Math.PI * 2) } },
  rimbalza: { r: (x) => liscia(x / 0.6), extra: (o, x) => void (o.position.y += x < 0.6 ? Math.sin((Math.PI * x) / 0.6) * 0.9 : Math.abs(Math.sin(((x - 0.6) / 0.4) * Math.PI * 2)) * 0.34 * (1 - x) * 2.2) },
}
export const gestoDi = (chi: string | undefined): Gesto | null => (chi && conMomenti() ? GESTI[MODO_DI[chi]] ?? null : null)

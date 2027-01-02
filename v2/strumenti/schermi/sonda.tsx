/* Entra solo nella copia di prova (costruisci.sh): dice dove stanno sullo schermo carte e dadi 3D, e fa parlare i bot. */
import { _roots } from '@react-three/fiber'
import * as THREE from 'three'
import { useBotTalk } from './play/BotTalk'
import { campanello } from './tre/momenti/tavolo'

const w = window as unknown as Record<string, unknown>
const q = new THREE.Vector3()

/** rettangolo sullo schermo di ogni oggetto che si chiama "pezzo:..." */
w.__pezzi = () => {
  const out: { t: string; r: number[] }[] = []
  for (const [cv, root] of _roots) {
    const { scene, camera } = root.store.getState()
    const R = (cv as HTMLCanvasElement).getBoundingClientRect()
    if (R.width < 200) continue
    scene.updateMatrixWorld()
    scene.traverse((o) => {
      if (!o.name.startsWith('pezzo:')) return
      for (let a: THREE.Object3D | null = o; a; a = a.parent) if (!a.visible) return
      const m = o.getObjectsByProperty('isMesh', true).find((x) => x.visible) as THREE.Mesh | undefined
      if (!m) return
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
      const b = m.geometry.boundingBox!
      const xs: number[] = [], ys: number[] = []
      for (let i = 0; i < 8; i++) {
        q.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld).project(camera)
        if (q.z > 1) return
        xs.push(R.left + ((q.x + 1) / 2) * R.width)
        ys.push(R.top + ((1 - q.y) / 2) * R.height)
      }
      out.push({ t: o.name.slice(6), r: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] })
    })
  }
  return out
}
w.__parla = (seat: number, text: string) => useBotTalk.setState({ seat, text, key: `p${seat}${Math.random()}` } as never)
/** momenti rari, da far partire a mano */
w.__campanello = campanello

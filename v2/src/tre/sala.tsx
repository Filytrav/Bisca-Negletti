import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useSala } from './bisca'
import { caricaForma, useTex } from './risorse'
import { useRibalta, type Qualita } from './scena'

/**
 * La stanza: costruita in Blender (strumenti/sala) con luci e ombre già calcolate e stese nelle immagini.
 * Al gioco resta da disegnarla e basta: niente luci da sommare, quindi pesa meno di quella di prima.
 * Bancone e pavimento sono metà: l'altra metà è lo specchio.
 */
const PEZZI = [
  { id: 'retro', doppio: false },
  { id: 'banco', doppio: true },
  { id: 'terra', doppio: true },
] as const
type Forma = Awaited<ReturnType<typeof caricaForma>>
const forme = new Map<string, Promise<Forma>>()

export function Stanza({ q }: { q: Qualita }) {
  return <>{PEZZI.map((p) => <Pezzo key={p.id} {...p} q={q} />)}</>
}
function Pezzo({ id, doppio, q }: { id: string; doppio: boolean; q: Qualita }) {
  const [f, setF] = useState<Forma | null>(null)
  const tex = useTex(`v2/sala/${id}${q === 'alta' ? '' : '-basso'}.webp`)
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false, side: THREE.DoubleSide }), [tex])
  useEffect(() => () => mat.dispose(), [mat])
  const luce = useRef(1)
  useEffect(() => {
    let vivo = true
    let p = forme.get(id)
    if (!p) forme.set(id, (p = caricaForma(`v2/sala/${id}.json`)))
    p.then((x) => vivo && setF(x)).catch(() => forme.delete(id))
    return () => void (vivo = false)
  }, [id])
  useFrame((_, dt) => {
    const modo = useSala.getState().modo
    // in partita la stanza si abbassa e resta la luce sul tavolo
    const meta = modo === 'tavolo' ? (id === 'terra' ? 0.62 : 0.78) : modo === 'menu' ? 1 : modo === 'giochi' ? 0.6 : useRibalta.getState().vista ? 0.58 : 0.42
    luce.current += (meta - luce.current) * (1 - Math.exp(-dt * 3))
    mat.color.setScalar(luce.current)
  })
  if (!f || !tex) return null
  return (doppio ? [1, -1] : [1]).map((v) => (
    <mesh key={v} geometry={f.g} material={mat} position={[f.da[0] * v, f.da[1], f.da[2]]} scale={[f.s[0] * v, f.s[1], f.s[2]]} frustumCulled={false} />
  ))
}

/** Riflessi veri: legno, ottone e fiche specchiano questa sala, non una generica. L'immagine tiene luci fino a 12 volte il bianco. */
export function Ambiente() {
  const { gl, scene } = useThree()
  const tex = useTex('v2/sala/riflessi.png')
  useEffect(() => {
    if (!tex) return
    const img = tex.image as HTMLImageElement, w = img.naturalWidth, h = img.naturalHeight
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(img, 0, 0)
    const p = g.getImageData(0, 0, w, h).data, a = new Float32Array(w * h * 4)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w * 4; x++) a[(h - 1 - y) * w * 4 + x] = x % 4 === 3 ? 1 : (p[y * w * 4 + x] / 255) ** 2.4 * 12
    const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.FloatType)
    t.mapping = THREE.EquirectangularReflectionMapping
    t.colorSpace = THREE.LinearSRGBColorSpace
    t.needsUpdate = true
    const pm = new THREE.PMREMGenerator(gl), r = pm.fromEquirectangular(t)
    scene.environment = r.texture
    t.dispose()
    pm.dispose()
    return () => {
      scene.environment = null
      r.dispose()
    }
  }, [tex, gl, scene])
  return null
}

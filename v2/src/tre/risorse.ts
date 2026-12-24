import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'

/** Immagini e forme condivise: ogni file si carica una volta sola. */
const BASE = import.meta.env.BASE_URL
const loader = new THREE.TextureLoader()
const cache = new Map<string, Promise<THREE.Texture>>()
const pronte = new Map<string, THREE.Texture>()

export function carica(url: string) {
  let p = cache.get(url)
  if (!p) {
    p = loader.loadAsync(BASE + url).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      pronte.set(url, t)
      return t
    })
    p.catch(() => cache.delete(url))
    cache.set(url, p)
  }
  return p
}
/** null finché non è arrivata: chi la usa mostra un colore pieno */
export function useTex(url: string | null) {
  const [, giro] = useState(0)
  useEffect(() => {
    if (!url || pronte.has(url)) return
    let vivo = true
    carica(url).then(() => vivo && giro((n) => n + 1)).catch(() => {})
    return () => {
      vivo = false
    }
  }, [url])
  return url ? (pronte.get(url) ?? null) : null
}

/** disegna una texture col canvas */
export function pittura(w: number, h: number, f: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  f(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export const usePittura = (w: number, h: number, f: (g: CanvasRenderingContext2D, w: number, h: number) => void, dip: unknown[]) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(() => pittura(w, h, f), dip)
  useEffect(() => () => t.dispose(), [t])
  return t
}

let alone: THREE.Texture | null = null
/** macchia di luce morbida (si somma a quello che c'è dietro) */
export const texAlone = () =>
  (alone ??= pittura(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, '#fff')
    r.addColorStop(0.35, 'rgba(255,255,255,.42)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  }))

export function formaTonda(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2, y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  s.lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}
/** lastra con gli angoli tondi e la texture stesa da un bordo all'altro (margine = quanto bordo tagliare) */
export function piastra(w: number, h: number, r: number, margine = 0) {
  const g = new THREE.ShapeGeometry(formaTonda(w, h, r), 10)
  const p = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, margine + (p.getX(i) / w + 0.5) * (1 - 2 * margine), margine + (p.getY(i) / h + 0.5) * (1 - 2 * margine))
  return g
}

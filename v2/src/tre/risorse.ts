import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { mazzoDi } from '../core/mazzi'
import { useSettings } from '../core/settings'

/** altezza del pavimento della sala (il piano del tavolo è a zero) */
export const PAVIMENTO = -3.4

/** Immagini e forme condivise: ogni file si carica una volta sola. */
const BASE = import.meta.env.BASE_URL
const loader = new THREE.TextureLoader()
const cache = new Map<string, Promise<THREE.Texture>>()
const pronte = new Map<string, THREE.Texture>()
let partite = 0, finite = 0, ultima = 0
const finita = () => {
  finite++
  ultima = performance.now()
}
/** la sala è pronta quando tutte le immagini chieste sono arrivate (al massimo dopo `max` ms) */
export const salaPronta = (max: number) =>
  new Promise<void>((ok) => {
    const da = performance.now()
    const t = setInterval(() => {
      const ora = performance.now()
      if (!(partite && finite >= partite && ora - ultima > 160) && ora - da < max) return
      clearInterval(t)
      ok()
    }, 60)
  })

export function carica(url: string) {
  let p = cache.get(url)
  if (!p) {
    p = loader.loadAsync(BASE + url).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      pronte.set(url, t)
      return t
    })
    partite++
    p.then(finita, finita)
    p.catch(() => cache.delete(url))
    cache.set(url, p)
  }
  return p
}
/** i mobili della sala, fatti da strumenti/sala: numeri interi in fila, scritti come testo perché certi siti non servono i file binari */
export function caricaForma(url: string) {
  partite++
  const p = fetch(BASE + url).then((r) => (r.ok ? (r.json() as Promise<{ b: string }>) : Promise.reject(new Error(url)))).then((r) => {
    const b = Uint8Array.from(atob(r.b), (c) => c.charCodeAt(0)).buffer
    const [n, m] = new Uint32Array(b, 0, 2), l = new Float32Array(b, 8, 6)
    const largo = n > 65535, uv = new Uint16Array(b, 32, n * 2), dopo = 32 + n * 4
    const idx = largo ? new Uint32Array(b, dopo, m) : new Uint16Array(b, dopo + n * 6, m)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Uint16Array(b, largo ? dopo + m * 4 : dopo, n * 3), 3, true))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    return { g, da: [l[0], l[1], l[2]] as const, s: [l[3], l[4], l[5]] as const }
  })
  p.then(finita, finita)
  return p
}
/**
 * Quanti stanno usando ogni immagine. Quelle che non usa più nessuno lasciano la scheda grafica: un personaggio intero
 * occupa più di 20 MB, e dopo una serata coi tavoli che cambiano un telefono restava senza memoria.
 * L'immagine scaricata resta: se torna in scena si rimanda alla scheda da sola.
 */
const usi = new Map<string, number>()
const RIPOSO_MS = 20_000
export const FOGLIO_RETRI = 'v2/carte/retri.webp'
/** le carte servono in quasi tutti i giochi, ma solo quelle del mazzo scelto: gli altri fogli pesano 60 MB l'uno nella scheda grafica */
const restaSempre = (url: string) => url === FOGLIO_RETRI || Object.values(mazzoDi(useSettings.getState().mazzo).fogli).includes(url)
function usa(url: string) {
  usi.set(url, (usi.get(url) ?? 0) + 1)
  return () => {
    usi.set(url, usi.get(url)! - 1)
    if (usi.get(url) || restaSempre(url)) return
    setTimeout(() => usi.get(url) || pronte.get(url)?.dispose(), RIPOSO_MS)
  }
}
/** null finché non è arrivata: chi la usa mostra un colore pieno */
export function useTex(url: string | null) {
  const [, giro] = useState(0)
  useEffect(() => (url ? usa(url) : undefined), [url])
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

/**
 * Colori fedeli per i disegni (carte, personaggi, tappeti): la luce della sala dà ombre e un filo di tinta,
 * ma non schiarisce mai il disegno oltre l'originale. Prima l'oro diventava bianco e i semi si confondevano.
 */
export interface Fedele {
  /** quanto resta acceso il disegno in ombra piena (0-1) */
  ombra: { value: number }
  /** luminosità con la luce piena (1 = il disegno com'è) */
  forza: { value: number }
  /** quanto si vede il colore della luce sul disegno (0-1) */
  tinta?: { value: number }
}
export function fedele(sh: { uniforms: Record<string, { value: unknown }>; fragmentShader: string }, f: Fedele) {
  sh.uniforms.uOmbra = f.ombra
  sh.uniforms.uForza = f.forza
  sh.uniforms.uTinta = f.tinta ?? { value: 0.12 }
  sh.fragmentShader =
    'uniform float uOmbra;\nuniform float uForza;\nuniform float uTinta;\n' +
    sh.fragmentShader
      .replace('#include <lights_lambert_fragment>', '#include <lights_lambert_fragment>\nmaterial.diffuseColor = vec3(1.0);')
      .replace(
        '#include <opaque_fragment>',
        `vec3 luceF = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        float chiaro = dot(luceF, vec3(0.2126, 0.7152, 0.0722));
        vec3 tintaF = mix(vec3(1.0), min(luceF / max(chiaro, 0.001), vec3(1.7)), uTinta);
        outgoingLight = diffuseColor.rgb * tintaF * mix(uOmbra, 1.0, smoothstep(0.05, 1.0, chiaro)) * uForza + totalEmissiveRadiance;
        #include <opaque_fragment>`,
      )
}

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

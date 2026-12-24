import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Component, memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { create } from 'zustand'
import { useSettings } from '../core/settings'
import { useShakeStore } from '../play/shake'
import { aggiornaAncore } from './ancore'
import { Bisca } from './bisca'
import { Scintille } from './effetti'

/**
 * Una scena sola, sempre accesa: la bisca. Le schermate ci mettono dentro i loro oggetti con <InScena>
 * e dicono alla camera dove andare con <Inquadra>. Le scritte e i tasti stanno sopra, in HTML.
 */

/* ---------------- Qualità ---------------- */
export type Qualita = 'alta' | 'bassa'
const LENTO = 'bisca-v2:lento'
const misurata = (): Qualita => {
  try {
    if (localStorage.getItem(LENTO)) return 'bassa'
  } catch {
    /* niente */
  }
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return (navigator.hardwareConcurrency ?? 8) < 4 || (mem !== undefined && mem <= 3) ? 'bassa' : 'alta'
}
export const useMisura = create<{ q: Qualita }>(() => ({ q: misurata() }))
/** qualità in uso: quella scelta nelle Impostazioni, o quella misurata sul dispositivo */
export function useQualita(): Qualita {
  const scelta = useSettings((s) => s.qualita)
  const auto = useMisura((s) => s.q)
  return scelta === 'auto' ? auto : scelta
}

/** se il gioco va a scatti per qualche secondo, da "automatica" si passa alla qualità bassa e ce lo si ricorda */
function Cronometro() {
  const t = useRef({ n: 0, da: 0, lenti: 0 })
  useFrame(() => {
    if (document.hidden) return void (t.current.da = 0)
    const ora = performance.now()
    const c = t.current
    if (!c.da || ora - c.da > 4000) return void ((c.da = ora), (c.n = 0))
    c.n++
    if (ora - c.da < 2000) return
    const fps = (c.n * 1000) / (ora - c.da)
    c.lenti = fps < 38 ? c.lenti + 1 : 0
    c.da = ora
    c.n = 0
    if (c.lenti >= 3 && useMisura.getState().q === 'alta') {
      useMisura.setState({ q: 'bassa' })
      try {
        localStorage.setItem(LENTO, '1')
      } catch {
        /* niente */
      }
    }
  })
  return null
}

/* ---------------- Oggetti messi dalle schermate ---------------- */
const usePezzi = create<{ m: Map<string, React.ReactNode> }>(() => ({ m: new Map() }))
export function InScena({ children }: { children: React.ReactNode }) {
  const id = useId()
  useLayoutEffect(() => {
    usePezzi.setState((s) => ({ m: new Map(s.m).set(id, children) }))
  }, [id, children])
  useLayoutEffect(
    () => () => {
      usePezzi.setState((s) => {
        const m = new Map(s.m)
        m.delete(id)
        return { m }
      })
    },
    [id],
  )
  return null
}
/** un pezzo che si rompe non spegne tutta la scena */
class Paracadute extends Component<{ children: React.ReactNode }, { rotto: boolean }> {
  state = { rotto: false }
  static getDerivedStateFromError() {
    return { rotto: true }
  }
  componentDidCatch(e: unknown) {
    console.error('scena 3D', e)
  }
  render() {
    return this.state.rotto ? null : this.props.children
  }
}
function Pezzi() {
  const m = usePezzi((s) => s.m)
  return [...m].map(([id, n]) => <Paracadute key={id}>{n}</Paracadute>)
}

/* ---------------- Camera ---------------- */
export type V3 = [number, number, number]
export interface Vista {
  pos: V3
  look: V3
  fov: number
}
export const FOV = 34
/** dove sta andando la camera (senza tremori): la mano del giocatore si aggancia qui */
export const useVista = create<Vista & { aspect: number; w: number; h: number; zoom: number }>(() => ({ pos: [0, 4.2, 15], look: [0, 3.4, 0], fov: FOV, aspect: 1.6, w: 1280, h: 800, zoom: 0 }))
/** avvicinamento breve nei momenti decisivi (0 = niente) */
export function avvicina(q: number, ms = 1500) {
  if (useSettings.getState().lite) return
  useVista.setState({ zoom: q })
  setTimeout(() => useVista.setState({ zoom: 0 }), ms)
}

const P = new THREE.PerspectiveCamera()
/** trova da dove guardare perché tutti i punti stiano nello schermo, tolti i margini (in pixel) per scritte e mano */
export function inquadra(punti: V3[], gradi: number, w: number, h: number, m: { su: number; giu: number; lati: number }): Vista {
  const a = (gradi * Math.PI) / 180
  const dir = new THREE.Vector3(0, Math.sin(a), Math.cos(a))
  const look = new THREE.Vector3(0, 0, 0)
  let d = 16
  P.fov = FOV
  P.aspect = w / h
  P.updateProjectionMatrix()
  const X = 1 - (2 * m.lati) / w
  const Y1 = 1 - (2 * m.su) / h
  const Y0 = -1 + (2 * m.giu) / h
  const v = new THREE.Vector3()
  for (let i = 0; i < 40; i++) {
    P.position.copy(look).addScaledVector(dir, d)
    P.lookAt(look)
    P.updateMatrixWorld()
    let x = 0, y0 = 9, y1 = -9
    for (const p of punti) {
      v.set(...p).project(P)
      x = Math.max(x, Math.abs(v.x))
      y0 = Math.min(y0, v.y)
      y1 = Math.max(y1, v.y)
    }
    const k = Math.max(x / X, (y1 - y0) / (Y1 - Y0))
    d *= 1 + (k - 1) * 0.7
    const mezza = Math.tan((FOV * Math.PI) / 360) * d
    // si sposta lungo il "su" della camera: con angoli bassi muoversi solo sul piano faceva scappare l'inquadratura
    const su = ((y0 + y1) / 2 - (Y0 + Y1) / 2) * mezza * 0.8
    look.y += Math.cos(a) * su
    look.z -= Math.sin(a) * su
  }
  return { pos: [look.x + dir.x * d, look.y + dir.y * d, look.z + dir.z * d], look: [look.x, look.y, look.z], fov: FOV }
}

export function Inquadra({ vista }: { vista: Vista }) {
  const k = JSON.stringify(vista)
  useLayoutEffect(() => {
    useVista.setState(JSON.parse(k) as Vista)
  }, [k])
  return null
}

function Regia() {
  const { camera, size } = useThree()
  const pos = useRef(new THREE.Vector3(0, 6, 20))
  const look = useRef(new THREE.Vector3(0, 3, 0))
  const scossa = useRef({ key: 0, t: 0, forza: 0 })
  const zoom = useRef(0)
  useLayoutEffect(() => {
    useVista.setState({ aspect: size.width / size.height, w: size.width, h: size.height })
  }, [size])
  const v = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3() }), [])
  useFrame((st, dt) => {
    const c = useVista.getState()
    const cam = camera as THREE.PerspectiveCamera
    const lite = useSettings.getState().lite
    const fermo = lite || matchMedia('(prefers-reduced-motion: reduce)').matches
    const k = fermo ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 3.4)
    pos.current.lerp(v.p.set(...c.pos), k)
    look.current.lerp(v.l.set(...c.look), k)
    zoom.current += (c.zoom - zoom.current) * k * 1.4
    cam.position.copy(pos.current)
    v.l.copy(look.current)
    if (zoom.current > 0.001) cam.position.lerp(look.current, zoom.current)
    const s = useShakeStore.getState()
    if (s.key !== scossa.current.key) scossa.current = { key: s.key, t: 0, forza: s.key && !fermo ? s.trauma : 0 }
    const sc = scossa.current
    if (sc.forza > 0) {
      sc.t += dt
      const vita = 0.25 + sc.forza * 0.4
      const cala = Math.max(0, 1 - sc.t / vita)
      const a = sc.forza * sc.forza * cala * cala * 0.35
      cam.position.x += Math.sin(sc.t * 61) * a
      cam.position.y += Math.sin(sc.t * 47 + 1) * a * 0.7
      if (!cala) sc.forza = 0
    }
    // respiro: la camera non è mai del tutto ferma
    if (!fermo) {
      const t = st.clock.elapsedTime
      cam.position.x += Math.sin(t * 0.31) * 0.05
      cam.position.y += Math.sin(t * 0.23) * 0.035
    }
    if (cam.fov !== c.fov) {
      cam.fov = c.fov
      cam.updateProjectionMatrix()
    }
    cam.lookAt(v.l)
    cam.updateMatrixWorld()
    aggiornaAncore(cam, size.width, size.height)
  }, -1)
  return null
}

/* ---------------- Bagliore (solo qualità alta) ---------------- */
function Bagliore() {
  const { gl, scene, camera, size } = useThree()
  const comp = useMemo(() => {
    const c = new EffectComposer(gl, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
    c.addPass(new RenderPass(scene, camera))
    c.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.7, 0.86))
    c.addPass(new OutputPass())
    return c
  }, [gl, scene, camera])
  useEffect(() => {
    comp.setPixelRatio(gl.getPixelRatio())
    comp.setSize(size.width, size.height)
  }, [comp, gl, size])
  useEffect(() => () => comp.dispose(), [comp])
  useFrame(() => comp.render(), 1)
  return null
}

const Contenuto = memo(function Contenuto({ q }: { q: Qualita }) {
  const lite = useSettings((s) => s.lite)
  return (
    <>
      <Regia />
      <Cronometro />
      <Bisca q={q} />
      <Pezzi />
      <Scintille />
      {q === 'alta' && !lite && <Bagliore />}
    </>
  )
})

const webgl = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

export function Scena() {
  const q = useQualita()
  const [ok] = useState(webgl)
  if (!ok) return <p className="fixed inset-x-0 top-0 z-[100] bg-night-950 p-2 text-center text-sm text-neon-gold">Questo dispositivo non ha la grafica 3D (WebGL 2): il tavolo non si può disegnare.</p>
  return (
    <div className="scena-3d" aria-hidden>
      <Canvas
        shadows={q === 'alta'}
        dpr={q === 'alta' ? [1, 2] : 1}
        camera={{ fov: FOV, near: 0.5, far: 90, position: [0, 6, 20] }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15 }}
        onCreated={(s) => {
          ;(window as unknown as { __tre?: unknown }).__tre = s
        }}
      >
        <Contenuto q={q} />
      </Canvas>
    </div>
  )
}

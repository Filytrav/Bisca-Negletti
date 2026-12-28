import { PRIMA_BISCA } from '../core/primaBisca'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Component, memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { create } from 'zustand'
import { useSettings } from '../core/settings'
import { useShakeStore } from '../play/shake'
import { aggiornaAncore } from './ancore'
import { Bisca, useSala } from './bisca'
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
    // durante l'apertura non si misura: passare alla qualità bassa rifà tutti i materiali, e il blocco cadrebbe proprio lì in mezzo
    if (document.hidden || carrello.vista || useSala.getState().modo === 'pagina') return void (t.current.da = 0)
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
  const ribalta = useRibalta((s) => s.nodo)
  return (
    <>
      <group visible={!ribalta}>{[...m].map(([id, n]) => <Paracadute key={id}>{n}</Paracadute>)}</group>
      {ribalta && <Paracadute>{ribalta}</Paracadute>}
    </>
  )
}
/** la premiazione: prende il posto del tavolo e ha la sua inquadratura. Finita quella, sotto c'è ancora la partita com'era */
export const useRibalta = create<{ nodo: React.ReactNode; vista: Vista | null; /** quando cambia si stacca sulla nuova inquadratura, senza carrellata */ taglio?: number; /** quanto in fretta la camera segue la vista (1.5 = piano) */ segui?: number }>(() => ({ nodo: null, vista: null }))

/* ---------------- Camera ---------------- */
export type V3 = [number, number, number]
export interface Vista {
  pos: V3
  look: V3
  fov: number
  /** sposta l'immagine di lato senza girare la camera (frazione della larghezza): la scena resta dritta, ma sta al centro dello spazio libero dai tasti */
  lato?: number
}
export const FOV = 34
/** telefono tenuto di traverso: poca altezza, tanto spazio ai lati */
export const basso = (w: number, h: number) => h < 480 && w > h
/**
 * Quanto si ingrandiscono barre e tasti (hud) e le scritte appese al tavolo. Le misure sono pensate per un telefono:
 * su tablet e PC crescono con lo schermo, sui telefoni piccoli le scritte sul tavolo si stringono un po'.
 */
export function scala(w: number, h: number) {
  const hud = Math.min(1.5, Math.max(1, w / h < 0.86 ? Math.min(w / 600, h / 900) : Math.min(h / 590, w / 1080)))
  return { hud, scritte: hud > 1 ? hud : basso(w, h) || w < 370 || (w < h && h < 600) ? 0.9 : 1 }
}
/** dove sta andando la camera (senza tremori): la mano del giocatore si aggancia qui */
export const useVista = create<Vista & { aspect: number; w: number; h: number }>(() => ({ pos: [0, 4.2, 15], look: [0, 3.4, 0], fov: FOV, aspect: 1.6, w: 1280, h: 800 }))
/**
 * Primo piano: la camera scende verso quello che è appena successo, lo inquadra e poi torna al suo posto.
 * punti = gli angoli di ciò che si deve vedere (le carte della presa, i quattro gettoni...), in coordinate del tavolo.
 * Intanto la mano di chi gioca si abbassa: la camera ci passerebbe attraverso.
 */
export const usePrimoPiano = create<{ punti: V3[] | null }>(() => ({ punti: null }))
/** quanto è vicina adesso la camera (0-1): la mano risale solo quando è tornata indietro */
export const vicino = { k: 0 }
let fine = 0
export function avvicina(punti: V3[], ms = 1500) {
  if (useSettings.getState().lite || !punti.length) return
  clearTimeout(fine)
  usePrimoPiano.setState({ punti })
  document.documentElement.classList.add('primo-piano')
  fine = window.setTimeout(basta, ms)
}
/** la camera torna al suo posto (anche se la partita si chiude a metà di un primo piano) */
export function basta() {
  clearTimeout(fine)
  usePrimoPiano.setState({ punti: null })
  document.documentElement.classList.remove('primo-piano')
}
/** gli angoli di un riquadro disteso sul tavolo, attorno a uno o più punti */
export function riquadro(at: V3[], largo = 1, lungo = largo): V3[] {
  const x = at.map((p) => p[0]), z = at.map((p) => p[2]), y = Math.max(...at.map((p) => p[1]))
  const [a, b, c, d] = [Math.min(...x) - largo, Math.max(...x) + largo, Math.min(...z) - lungo, Math.max(...z) + lungo]
  return [[a, y, c], [b, y, c], [a, y, d], [b, y, d]]
}
/** da dove si guarda un primo piano: quasi dalla stessa altezza di prima, sotto resta il posto per la scritta */
export const vistaPrimoPiano = (punti: V3[], w: number, h: number): Vista => {
  // la camera si sposta di lato fin davanti ai punti: se no, per tenere dentro una cosa sul bordo, resterebbe lontana
  const x = punti.map((p) => p[0]), cx = (Math.min(...x) + Math.max(...x)) / 2
  const v = inquadra(punti.map((p): V3 => [p[0] - cx, p[1], p[2]]), w < h ? 38 : 30, w, h, { su: h * 0.17, giu: h * 0.3, lati: w * 0.08 })
  return { ...v, pos: [v.pos[0] + cx, v.pos[1], v.pos[2]], look: [v.look[0] + cx, v.look[1], v.look[2]] }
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
    useVista.setState({ lato: 0, ...(JSON.parse(k) as Vista) })
  }, [k])
  return null
}

/** l'apertura guida la camera un fotogramma alla volta; quando lascia, si riparte da dov'era */
export const carrello: { vista: Vista | null } = { vista: null }

function Regia() {
  const { camera, size } = useThree()
  const pos = useRef(new THREE.Vector3(0, 6, 20))
  const look = useRef(new THREE.Vector3(0, 3, 0))
  const scossa = useRef({ key: 0, t: 0, forza: 0 })
  const primo = useRef<{ k: number; punti: V3[] | null; v: Vista | null }>({ k: 0, punti: null, v: null })
  const allaRibalta = useRef(false)
  const ultimoTaglio = useRef<number | undefined>(undefined)
  const lato = useRef(0)
  useLayoutEffect(() => {
    useVista.setState({ aspect: size.width / size.height, w: size.width, h: size.height })
    const k = scala(size.width, size.height), st = document.documentElement.style
    st.setProperty('--hud', k.hud.toFixed(3))
    st.setProperty('--scritte', k.scritte.toFixed(3))
  }, [size])
  const v = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3() }), [])
  useFrame((st, dt) => {
    const base = useVista.getState()
    const { vista: rib, taglio, segui } = useRibalta.getState()
    const guida = carrello.vista
    const c = guida ?? rib ?? base
    // dal tavolo al podio e ritorno si stacca, come al cinema (il buio copre il taglio)
    const stacco = !!rib !== allaRibalta.current || taglio !== ultimoTaglio.current
    allaRibalta.current = !!rib
    ultimoTaglio.current = taglio
    const cam = camera as THREE.PerspectiveCamera
    const lite = useSettings.getState().lite
    const fermo = lite || matchMedia('(prefers-reduced-motion: reduce)').matches
    const k = fermo || stacco || guida ? 1 : 1 - Math.exp(-Math.min(dt, 0.25) * (rib ? (segui ?? 1.5) : 3.4))
    pos.current.lerp(v.p.set(...c.pos), k)
    look.current.lerp(v.l.set(...c.look), k)
    const pp = primo.current
    const punti = rib ? null : usePrimoPiano.getState().punti
    if (punti && punti !== pp.punti) pp.v = vistaPrimoPiano(punti, size.width, size.height)
    pp.punti = punti
    pp.k += ((punti && !fermo ? 1 : 0) - pp.k) * (stacco ? 1 : 1 - Math.exp(-Math.min(dt, 0.25) * (punti ? 5.5 : 3)))
    cam.position.copy(pos.current)
    v.l.copy(look.current)
    vicino.k = pp.k
    if (pp.k > 0.001 && pp.v) {
      cam.position.lerp(v.p.set(...pp.v.pos), pp.k)
      v.l.lerp(v.p.set(...pp.v.look), pp.k)
    }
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
    const verso = c.lato ?? 0
    lato.current = Math.abs(verso - lato.current) < 0.0005 ? verso : lato.current + (verso - lato.current) * k
    if (lato.current) cam.setViewOffset(size.width, size.height, -lato.current * size.width, 0, size.width, size.height)
    else if (cam.view) cam.clearViewOffset()
    cam.lookAt(v.l)
    cam.updateMatrixWorld()
    aggiornaAncore(cam, size.width, size.height)
  }, -1)
  return null
}

/**
 * Il ritmo dei fotogrammi. Sugli schermi a 120 o 144 Hz se ne disegna uno su due: l'occhio non lo nota e la batteria sì.
 * Dietro alle pagine di testo la bisca è scura e quasi ferma: ne bastano pochi.
 */
function Ritmo() {
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    let id = 0, prima = performance.now(), t = 0
    const passo = (ora: number) => {
      id = requestAnimationFrame(passo)
      const dt = ora - prima
      if (dt < (useSala.getState().modo === 'pagina' ? 38 : 10.5)) return
      prima = ora
      t += Math.min(dt, 250) / 1000
      advance(t)
    }
    id = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(id)
  }, [advance])
  return null
}

/**
 * Quando l'ultimo oggetto fatto in un certo modo lascia la scena, three butta anche il suo programma, e alla volta dopo lo ricompila
 * nel mezzo dell'animazione. Sono poche decine e pesano niente: si tengono tutti.
 */
function Programmi() {
  const gl = useThree((s) => s.gl)
  const visti = useRef(new WeakSet<object>())
  useFrame(() => {
    for (const p of gl.info.programs ?? []) {
      if (visti.current.has(p)) continue
      visti.current.add(p)
      p.usedTimes++
    }
  })
  return null
}

const Contenuto = memo(function Contenuto({ q }: { q: Qualita }) {
  return (
    <>
      <Ritmo />
      <Regia />
      <Cronometro />
      <Programmi />
      <Bisca q={q} />
      <Pezzi />
      <Scintille />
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
  // il telefono può togliere la grafica a un gioco rimasto dietro: di solito torna da sola, se no si rifà la tela
  const [tela, setTela] = useState(0)
  const [persa, setPersa] = useState(false)
  useEffect(() => {
    if (!persa) return
    const t = setTimeout(() => {
      setTela((n) => n + 1)
      setPersa(false)
    }, 3000)
    return () => clearTimeout(t)
  }, [persa])
  if (!ok) return <p className="fixed inset-x-0 top-0 z-[100] bg-fondo-950 p-2 text-center text-sm text-oro">Questo dispositivo non ha la grafica 3D (WebGL 2): il tavolo non si può disegnare.{PRIMA_BISCA && <> <a href={PRIMA_BISCA} className="font-semibold underline">Gioca alla prima Bisca</a>, che funziona anche qui.</>}</p>
  return (
    <div className={`scena-3d${persa ? ' scena-persa' : ''}`} aria-hidden>
      {persa && <p className="consiglio absolute left-1/2 top-1/2 z-10 -translate-x-1/2">Riaccendo le luci…</p>}
      <Canvas
        key={tela}
        frameloop="never"
        shadows={q === 'alta'}
        dpr={q === 'alta' ? [1, 2] : [1, 1.5]}
        camera={{ fov: FOV, near: 0.5, far: 90, position: [0, 6, 20] }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1 }}
        onCreated={(s) => {
          s.gl.domElement.addEventListener('webglcontextlost', () => document.hidden || setPersa(true))
          s.gl.domElement.addEventListener('webglcontextrestored', () => setPersa(false))
          ;(window as unknown as { __tre?: unknown }).__tre = s
        }}
      >
        <Contenuto q={q} />
      </Canvas>
    </div>
  )
}

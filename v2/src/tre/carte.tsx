import { ORO } from '../core/tinta'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { cardName, type CardId } from '../core/cards'
import { cella, COLONNE, DORSI, righe } from '../core/fogli'
import { useMazzo } from '../core/mazzi'
import { speedFactor, useSettings, type CardBack } from '../core/settings'
import { sfx } from '../core/fx'
import { create } from 'zustand'
import { Ancora } from './ancore'
import { onda } from './effetti'
import { MODO_MS } from '../play/pausa'
import { gestoDi } from './modi'
import { IN_MANO, inMano, prese, type Presa, type Tenuta } from './mani'
import { fedele, FOGLIO_RETRI, useTex, type Fedele } from './risorse'
import { usePrimoPiano, vicino, basso, InScena, useQualita, useVista, scala, type V3 } from './scena'

/**
 * Le carte in 3D. Ogni gioco dice solo dove deve stare ogni carta (CartaSpec): il volo, il giro,
 * la piega e il peso li fa questo file, uguali per tutti.
 * Una carta è larga 1 e alta 1.6; sul tavolo sta distesa (y = 0 è il panno).
 */
export interface CartaSpec {
  /** resta lo stesso per tutta la partita: così la carta vola da un posto all'altro */
  id: string
  /** faccia: "C1" (italiane), "K-h" o "jolly" (francesi); assente = solo dorso */
  faccia?: string
  su: boolean
  p: V3
  /** giro sul tavolo, in gradi */
  rot?: number
  /** orientamento libero (mano, ventagli in piedi): vince su rot */
  q?: THREE.Quaternion
  s?: number
  luce?: string | null
  spenta?: boolean
  onTap?: () => void
  /** il tocco sceglie soltanto, non gioca la carta: niente conferma */
  subito?: boolean
  /** ms prima di partire */
  attesa?: number
  dorso?: CardBack
  /** da dove spunta la prima volta */
  da?: V3
  /** carta in mano: si alza e si inclina sotto il dito */
  mano?: boolean
  /** numero della carta nella mescolata al centro */
  mescola?: number
  /** colpo pesante quando tocca il tavolo (0-1) */
  peso?: number
  /** segno sopra la carta (lucchetto...) */
  segno?: string
  /** in mano a un personaggio: se è di quelli vivi, la carta sta tra le sue dita */
  tenuta?: Tenuta
  etichetta?: string
}


const speciale = (f?: string) => !!f && (/^[CDSB](1|10)$/.test(f) || f === 'D7' || /^(A|K)-/.test(f) || f === 'jolly')

/** carta scelta con le frecce o col controller: si alza come sotto il dito */
const useFuoco = create<{ id: string | null }>(() => ({ id: null }))
const FERMO = { x: 0, y: 0 }
/** carta alzata col primo tocco, che aspetta il secondo (Impostazioni, "Conferma prima di giocare"); o quella che consiglia chi aiuta */
export const useAlzata = create<{ id: string | null; consiglio: string | null }>(() => ({ id: null, consiglio: null }))
/** col primo tocco la carta si alza e basta: true = non si gioca ancora */
export function soloAlzata(c: Pick<CartaSpec, 'id' | 'mano' | 'subito'>) {
  if (!c.mano || c.subito || !useSettings.getState().conferma || useAlzata.getState().id === c.id) {
    if (useAlzata.getState().id) useAlzata.setState({ id: null })
    return false
  }
  useAlzata.setState({ id: c.id })
  sfx('tick')
  return true
}

/* ---- forma: foglio con angoli tondi, abbastanza fitto da potersi piegare ---- */
const NX = 8
const NY = 14
const R = 0.085
/** più spessa di una carta vera: sul tavolo si guarda da lontano, e il bordo si deve vedere */
const SPESS = 0.055
function foglio(z: number, dietro: boolean) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  // righe più fitte vicino agli angoli, così il tondo si vede
  const ys: number[] = []
  for (let i = 0; i <= 4; i++) ys.push(-0.8 + R * (1 - Math.cos((i / 4) * Math.PI * 0.5)))
  for (let i = 1; i < NY - 7; i++) ys.push(-0.8 + R + ((1.6 - 2 * R) * i) / (NY - 7))
  for (let i = 4; i >= 0; i--) ys.push(0.8 - R * (1 - Math.cos((i / 4) * Math.PI * 0.5)))
  for (const y of ys) {
    const da = Math.max(0, R - (0.8 - Math.abs(y)))
    const mw = 0.5 - R + Math.sqrt(Math.max(0, R * R - da * da))
    for (let c = 0; c <= NX; c++) {
      const x = -mw + (2 * mw * c) / NX
      pos.push(x, y, z)
      uv.push(dietro ? 0.5 - x : 0.5 + x, (y + 0.8) / 1.6)
    }
  }
  for (let r = 0; r < ys.length - 1; r++)
    for (let c = 0; c < NX; c++) {
      const a = r * (NX + 1) + c, b = a + 1, d = a + NX + 1, e = d + 1
      if (dietro) idx.push(a, d, b, b, d, e)
      else idx.push(a, b, d, b, e, d)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
function costa() {
  const pts: [number, number][] = []
  for (const [cx, cy, a0] of [[0.5 - R, 0.8 - R, 0], [-0.5 + R, 0.8 - R, 90], [-0.5 + R, -0.8 + R, 180], [0.5 - R, -0.8 + R, 270]])
    for (let i = 0; i <= 4; i++) {
      const a = ((a0 + (i / 4) * 90) * Math.PI) / 180
      pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R])
    }
  const pos: number[] = [], idx: number[] = []
  pts.forEach(([x, y]) => pos.push(x, y, SPESS / 2, x, y, -SPESS / 2))
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = ((i + 1) % n) * 2
    idx.push(a, a + 1, b, b, a + 1, b + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const DAVANTI = foglio(SPESS / 2, false)
const RETRO = foglio(-SPESS / 2, true)
const COSTA = costa()
const ALONE = new THREE.PlaneGeometry(1.75, 2.45)
const APPOGGIO = new THREE.PlaneGeometry(1.24, 1.84)

/** la piega sta nello shader: la carta si curva mentre vola e quando la prendi in mano */
interface Uni {
  piega: { value: number }
  /** riflesso che passa una volta sola quando si scopre una carta importante (0-1) */
  lampo: { value: number }
  /** in mano a un personaggio: quanto si disegna più vicina di dov'è. Il petto è curvo e le bucava, tagliandone via la parte alta */
  avanti: { value: number }
}
/** più del petto quando si sporge, meno delle dita, che stanno a 1 (giocatori.tsx): a 0.55 le ultime carte di un ventaglio grande le bucavano */
const DAVANTI_AL_PETTO = 0.38
function piegabile(m: THREE.MeshLambertMaterial, u: Uni, f?: Fedele) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = 'uniform float piega;\nuniform float avanti;\nvarying vec2 vCarta;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position);\n vCarta = position.xy;\n transformed.z += piega * (position.x * position.x * 1.1 + position.y * position.y * 0.35 - 0.12);').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      if (avanti > 0.0) {
        vec4 v = projectionMatrix * (mvPosition + vec4(0.0, 0.0, avanti, 0.0));
        gl_Position.z = v.z / v.w * gl_Position.w;
      }`,
    )
    sh.fragmentShader =
      'uniform float lampo;\nvarying vec2 vCarta;\n' +
      sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (lampo > 0.0 && lampo < 1.0) {
          float b = (vCarta.x + 0.5 + (vCarta.y + 0.8) * 0.4) / 1.64;
          float f = smoothstep(0.16, 0.0, abs(b - (lampo * 1.5 - 0.25)));
          totalEmissiveRadiance += vec3(1.0, 0.93, 0.74) * f * 0.3;
        }`,
      )
    if (f) fedele(sh, f)
  }
  m.customProgramCacheKey = () => (f ? 'carta-v5' : 'carta-costa-v2')
}

const useFogli = () => {
  const { fogli, costa } = useMazzo()
  return { it: useTex(fogli.it), fr: useTex(fogli.fr), retri: useTex(FOGLIO_RETRI), costa }
}

/**
 * Ogni carta usa un ritaglio del foglio, e quando l'ultima lascia il tavolo la scheda grafica butta via il foglio intero:
 * alla mano dopo andrebbe rimandato, con un blocco a ogni distribuzione. Finché il tavolo è aperto lo si tiene, poi si lascia andare.
 */
const tenuti = new Map<THREE.Texture, number>()
function useTieni(t: THREE.Texture | null) {
  const gl = useThree((s) => s.gl)
  const ce = useRef<THREE.Texture | null>(null)
  // tra una mano e l'altra il tavolo è vuoto: resta tenuto l'ultimo foglio
  if (t) ce.current = t
  const foglio = ce.current
  useLayoutEffect(() => {
    if (!foglio) return
    tenuti.set(foglio, (tenuti.get(foglio) ?? 0) + 1)
    gl.initTexture(foglio)
    return () => {
      tenuti.set(foglio, tenuti.get(foglio)! - 1)
      setTimeout(() => tenuti.get(foglio) || foglio.dispose(), 20_000)
    }
  }, [foglio, gl])
}

const ritaglio = (t: THREE.Texture, i: number, col: number, rig: number) => {
  // clonare segna il foglio come cambiato, e la scheda grafica lo riceverebbe da capo (40 MB) a ogni carta nuova: il disegno è lo stesso
  const fonte = t.source as { version: number }, versione = fonte.version
  const c = t.clone()
  fonte.version = versione
  // un filo dentro la cella, così non si vede il bordo di quella accanto
  const mx = 0.004 / col, my = 0.003 / rig
  c.repeat.set(1 / col - 2 * mx, 1 / rig - 2 * my)
  c.offset.set((i % col) / col + mx, 1 - (Math.floor(i / col) + 1) / rig + my)
  return c
}

const GIU = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
/** da moltiplicare a un orientamento per mostrare il dorso */
export const GIRATA = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
const Y = new THREE.Vector3(0, 1, 0)
/** carta distesa sul tavolo */
export function distesa(gradi: number, su: boolean, q = new THREE.Quaternion()) {
  q.setFromAxisAngle(Y, (gradi * Math.PI) / 180).multiply(GIU)
  if (!su) q.multiply(GIRATA)
  return q
}

/** quanto bisogna tirare su una carta per giocarla, in pixel */
const SOGLIA = 56

const tQ = new THREE.Quaternion()
const tP = new THREE.Vector3()
const tE = new THREE.Euler()
const daManoQ = new THREE.Quaternion()
const facile = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)

function Carta({ c, fogli }: { c: CartaSpec; fogli: ReturnType<typeof useFogli> }) {
  const g = useRef<THREE.Group>(null)
  const corpo = useRef<THREE.Group>(null)
  const luce = useRef<THREE.Mesh>(null)
  const appoggio = useRef<THREE.Mesh>(null)
  const setting = useSettings((s) => s.cardBack)
  const lite = useSettings((s) => s.lite)
  const q = useQualita()
  const spec = useRef(c)
  spec.current = c
  const lampo = useRef(9)
  // finito il turno la carta alzata torna giù
  const siTocca = !!c.onTap
  useEffect(() => {
    if (siTocca) return () => { if (useAlzata.getState().id === c.id) useAlzata.setState({ id: null }) }
  }, [siTocca, c.id])
  const dito = useRef<{ x: number; y: number; dx: number; dy: number; mosso: boolean } | null>(null)
  const sopra = useRef<{ x: number; y: number } | null>(null)
  const u = useMemo<Uni>(() => ({ piega: { value: 0 }, lampo: { value: 0 }, avanti: { value: 0 } }), [])
  // la faccia si ricorda: una carta che torna coperta mostra ancora il disegno mentre si gira
  const facciaRef = useRef(c.faccia)
  if (c.faccia) facciaRef.current = c.faccia
  const faccia = facciaRef.current
  const dorso = c.dorso ?? setting
  const mats = useMemo(() => {
    // colori fedeli: niente riflessi e niente correzione dell'immagine, la carta si vede com'è disegnata
    const f = new THREE.MeshLambertMaterial({ color: '#fff', toneMapped: false, fog: false })
    const b = new THREE.MeshLambertMaterial({ color: '#fff', toneMapped: false, fog: false })
    const k = new THREE.MeshLambertMaterial()
    const luci: Fedele = { ombra: { value: 0.55 }, forza: { value: 1 } }
    piegabile(f, u, luci)
    // i retri sono quasi tutti scuri: un filo più accesi, così si staccano dal panno
    const luciRetro: Fedele = { ombra: luci.ombra, forza: { value: 1.25 } }
    piegabile(b, { ...u, lampo: { value: 0 } }, luciRetro)
    piegabile(k, { ...u, lampo: { value: 0 } })
    return { f, b, k, luci, luciRetro }
  }, [u])
  useLayoutEffect(() => () => [mats.f, mats.b, mats.k].forEach((m) => m.dispose()), [mats])
  useLayoutEffect(() => void mats.k.color.set(fogli.costa), [fogli.costa, mats])
  useLayoutEffect(() => {
    if (!faccia) return
    const { fr, i } = cella(faccia)
    const t = fr ? fogli.fr : fogli.it
    if (!t) return void mats.f.color.set('#3a2416')
    const m = ritaglio(t, i, COLONNE, righe(fr))
    mats.f.map = m
    mats.f.color.set('#fff')
    mats.f.needsUpdate = true
    return () => m.dispose()
  }, [faccia, fogli.fr, fogli.it, mats])
  useLayoutEffect(() => {
    if (!fogli.retri) return void mats.b.color.set('#3a2416')
    const m = ritaglio(fogli.retri, Math.max(0, DORSI.indexOf(dorso)), 5, 3)
    mats.b.map = m
    mats.b.color.set('#fff')
    mats.b.needsUpdate = true
    return () => m.dispose()
  }, [dorso, fogli.retri, mats])
  useLayoutEffect(() => {
    // in mano si legge sempre piena; sul tavolo prende le ombre
    mats.luci.ombra.value = c.mano ? 0.96 : 0.55
    mats.luci.forza.value = c.spenta ? 0.34 : 1
    mats.luciRetro.forza.value = c.spenta ? 0.4 : 1.25
  }, [c.spenta, c.mano, mats])
  useLayoutEffect(() => {
    lampo.current = !lite && c.su && speciale(faccia) ? 0 : 9
  }, [c.su, faccia, lite])

  const volo = useRef({ da: new THREE.Vector3(...(c.da ?? c.p)), daQ: new THREE.Quaternion(), daS: c.s ?? 1, t0: 0, dur: 0, arco: 0, chiave: '', vivo: false, peso: 0, seme: Math.random() * 9, tenuta: undefined as Tenuta | undefined, mano: null as Presa | null, gesto: null as ReturnType<typeof gestoDi>, stacca: IN_MANO, sPalma: new THREE.Vector3(), qPalma: new THREE.Quaternion() })
  const chiave = `${c.p.map((x) => x.toFixed(2))}|${c.rot ?? 0}|${c.su}|${c.s ?? 1}|${c.mescola ?? ''}|${c.q ? c.q.toArray().map((x) => x.toFixed(2)) : ''}`

  useFrame((st, dt) => {
    const o = g.current
    const b = corpo.current
    if (!o || !b) return
    const k = spec.current
    const v = volo.current
    const ora = performance.now()
    const veloce = speedFactor()
    if (!v.vivo) {
      v.vivo = true
      o.position.copy(v.da)
      o.quaternion.copy(k.q && !k.da ? k.q : distesa(k.rot ?? 0, k.da ? false : k.su))
      o.scale.setScalar(k.s ?? 1)
      if (!k.da) v.chiave = chiave
      v.tenuta = k.tenuta
    }
    const presa = k.tenuta && prese.get(k.tenuta.posto)
    if (presa) {
      presa.n = k.tenuta!.n
      presa.vista = st.clock.elapsedTime
    }
    if (v.chiave !== chiave) {
      v.chiave = chiave
      v.da.copy(o.position)
      v.daQ.copy(o.quaternion)
      v.daS = o.scale.x
      const dist = v.da.distanceTo(tP.set(...k.p))
      v.t0 = ora + (k.attesa ?? 0) * veloce
      v.dur = (k.mano && dist < 0.8 ? 180 : 260 + Math.min(340, dist * 42)) * veloce
      v.arco = k.mano && dist < 0.8 ? 0 : Math.min(1.7, 0.14 + dist * 0.12)
      v.peso = k.peso ?? 0
      if (v.peso) ((v.arco += 0.9 * v.peso), (v.dur += 170 * veloce))
      // parte dalla mano di un personaggio vivo: per un tratto resta tra le sue dita mentre stende il braccio
      const era = v.tenuta && !k.tenuta && k.mescola === undefined ? prese.get(v.tenuta.posto) : undefined
      v.mano = era ?? null
      if (era) {
        v.dur = Math.max(v.dur, 520 * veloce)
        era.partite++
        era.durata = v.dur / 1000
        // la carta pesante che chiude la presa ha la sua scena coi tempi contati: cade come sempre
        v.gesto = v.peso > 0.01 ? null : gestoDi(era.chi)
        v.stacca = IN_MANO
        if (v.gesto) {
          // il braccio si stende svelto come prima, è il volo che dura di più
          v.stacca *= v.dur / (v.dur + MODO_MS * veloce)
          v.dur += MODO_MS * veloce
        }
      }
      v.tenuta = k.tenuta
    }
    u.avanti.value = presa ? DAVANTI_AL_PETTO * (1 - Math.min(1, presa.posa)) : 0
    let S = k.s ?? 1
    k.q ? tQ.copy(k.q) : distesa(k.rot ?? 0, k.su, tQ)
    tP.set(...k.p)
    if (presa) S = inMano(presa, k.tenuta!, tP, tQ)
    // il punto è dove la carta appoggia: se no metà dello spessore finirebbe sotto al panno
    else if (!k.q) tP.y += (SPESS * S) / 2
    // mescolata: due metà che si aprono, si intrecciano e si ricompattano
    if (k.mescola !== undefined) {
      const T = (((st.clock.elapsedTime * 1000) / (720 * veloce)) % 2) as number
      const lato = k.mescola % 2 ? 1 : -1
      const apri = T < 0.5 ? facile(T * 2) : T < 1.1 ? 1 : Math.max(0, 1 - facile(Math.min(1, (T - 1.1 - (k.mescola % 12) * 0.03) / 0.35)))
      tP.x += lato * apri * 0.95 * S
      tP.y += apri * 0.16 + (T > 1.1 && apri > 0 ? 0.25 : 0)
      tQ.premultiply(new THREE.Quaternion().setFromAxisAngle(Y, -lato * apri * 0.22))
      o.position.lerp(tP, 0.5)
      o.quaternion.slerp(tQ, 0.5)
      u.piega.value = apri * -0.25
      if (luce.current) luce.current.visible = false
      return
    }
    const e = v.dur ? Math.max(0, Math.min(1, (ora - v.t0) / v.dur)) : 1
    if (v.dur && e < 1 && v.mano) {
      const m = Math.min(1, e / v.stacca)
      if (e < v.stacca) {
        // in mano: segue il braccio e si corica
        const h = v.mano
        const a = m * m * (3 - 2 * m)
        distesa(k.rot ?? 0, false, daManoQ)
        o.position.lerpVectors(v.da, h.palma, a)
        o.position.y += Math.sin(Math.PI * a) * 0.16
        o.quaternion.slerpQuaternions(v.daQ, daManoQ, a * 0.72)
        o.scale.setScalar(v.daS)
        u.piega.value = -0.12 * a
        v.sPalma.copy(o.position)
        v.qPalma.copy(o.quaternion)
      } else {
        const x = (e - v.stacca) / (1 - v.stacca), r = v.gesto ? v.gesto.r(x) : facile(x)
        o.position.lerpVectors(v.sPalma, tP, r)
        o.position.y += Math.sin(Math.PI * r) * v.arco * 0.6
        o.quaternion.slerpQuaternions(v.qPalma, tQ, r)
        o.scale.setScalar(v.daS + (S - v.daS) * r)
        u.piega.value = Math.sin(Math.PI * r) * 0.3
        v.gesto?.extra?.(o, x)
      }
    } else if (v.dur && e < 1) {
      const m = facile(e)
      o.position.lerpVectors(v.da, tP, m)
      o.position.y += Math.sin(Math.PI * m) * v.arco
      o.quaternion.slerpQuaternions(v.daQ, tQ, m)
      o.scale.setScalar(v.daS + (S - v.daS) * m + Math.sin(Math.PI * m) * 0.06 * S)
      u.piega.value = Math.sin(Math.PI * m) * Math.min(0.42, v.arco * 0.3)
    } else {
      if (v.dur) {
        // arrivata: un'onda se il colpo era pesante
        if (v.peso > 0.01) onda([tP.x, tP.y, tP.z], ORO, 1.2 + v.peso * 1.6)
        if (v.mano) v.gesto?.arriva?.([tP.x, tP.y, tP.z])
        v.dur = 0
      }
      // tra le dita non deve restare indietro
      const a = presa ? 1 - Math.exp(-dt * 40) : 1 - Math.exp(-dt * 16)
      o.position.lerp(tP, a)
      o.quaternion.slerp(tQ, a)
      o.scale.setScalar(o.scale.x + (S - o.scale.x) * a)
      u.piega.value *= 1 - a
    }
    // sotto il dito: si alza, si inclina, riflette
    // giocata mentre era sotto al mouse: l'uscita non arriva più, e sul tavolo resterebbe storta con un angolo dentro al panno
    if (!k.mano && !k.onTap) sopra.current = null
    const h = sopra.current ?? (useFuoco.getState().id === k.id ? FERMO : null)
    const al = useAlzata.getState(), alzata = !!k.mano && (al.id === k.id || al.consiglio === k.id)
    const a = 1 - Math.exp(-dt * 14)
    // si alza di poco e le altre si abbassano: più su finirebbe sotto alla targhetta col nome
    const su = k.mano ? (alzata ? 0.1 : al.id || al.consiglio ? -0.3 : h ? 0.26 : 0) : h && k.onTap ? 0.12 : 0
    const t = st.clock.elapsedTime
    const onde = k.mano && !lite ? Math.sin(t * 1.5 + v.seme) * 0.014 : 0
    // carta della mano trascinata: segue il dito
    const tr = dito.current
    if (tr?.mosso) {
      const vi = useVista.getState()
      const larga = (o.scale.x * vi.h) / (12 * Math.tan((vi.fov * Math.PI) / 360))
      b.position.x += (tr.dx / larga - b.position.x) * 0.5
      b.position.y += (-tr.dy / larga - b.position.y) * 0.5
    } else {
      b.position.x -= b.position.x * a
      b.position.y += ((k.mano && (usePrimoPiano.getState().punti || vicino.k > 0.16) ? -2.6 : su * (k.mano ? 1 : 0) + onde) - b.position.y) * a
    }
    b.position.z += ((h ? (k.mano ? 0.22 : su) : 0) - b.position.z) * a
    tE.set(h && !lite ? -h.y * 0.42 : 0, h && !lite ? h.x * 0.6 : 0, k.mano && !lite ? Math.sin(t * 1.1 + v.seme) * 0.012 : 0)
    b.rotation.x += (tE.x - b.rotation.x) * a
    b.rotation.y += (tE.y - b.rotation.y) * a
    b.rotation.z += (tE.z - b.rotation.z) * a
    const sc = b.scale.x + ((h && k.onTap ? (k.mano ? 1.08 : 1.05) : 1) - b.scale.x) * a
    b.scale.setScalar(sc)
    // il riflesso aspetta che la carta sia arrivata
    if (lampo.current < 1.2 && !v.dur) {
      lampo.current += dt / 0.8
      u.lampo.value = Math.max(0, lampo.current - 0.2)
    }
    // l'ombra a contatto c'è solo quando la carta è ferma sul panno: in volo resterebbe attaccata sotto
    if (appoggio.current) {
      const m = appoggio.current.material as THREE.MeshBasicMaterial
      m.opacity += ((v.dur || k.mano || k.q || !k.su ? 0 : 0.62) - m.opacity) * a
      appoggio.current.visible = m.opacity > 0.02
    }
    if (luce.current) {
      luce.current.visible = !!k.luce || alzata
      if (k.luce || alzata) (luce.current.material as THREE.MeshBasicMaterial).opacity = (0.66 + Math.sin(t * 4 + v.seme) * 0.18) * (k.mano ? 0.62 : 1)
    }
  })
  const muovi = (e: ThreeEvent<PointerEvent>) => {
    if (!e.uv || (!c.onTap && !c.mano)) return
    e.stopPropagation()
    sopra.current = { x: e.uv.x - 0.5, y: e.uv.y - 0.5 }
    if (c.onTap) document.body.style.cursor = 'pointer'
  }
  // si può anche giocare come con le carte vere: la si prende e la si butta verso il tavolo
  const prendi = (e: ThreeEvent<PointerEvent>) => {
    if (!c.mano || !c.onTap || e.button > 0) return
    e.stopPropagation()
    const id = e.pointerId
    dito.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, mosso: false }
    const segui = (m: PointerEvent) => {
      const d = dito.current
      if (!d || m.pointerId !== id) return
      d.dx = m.clientX - d.x
      d.dy = m.clientY - d.y
      if (Math.hypot(d.dx, d.dy) > 12) d.mosso = true
    }
    const lascia = (m: PointerEvent) => {
      if (m.pointerId !== id) return
      window.removeEventListener('pointermove', segui)
      window.removeEventListener('pointerup', lascia)
      window.removeEventListener('pointercancel', lascia)
      const d = dito.current
      if (!d?.mosso) return void (dito.current = null)
      // il clic che arriva subito dopo non deve giocarla una seconda volta
      setTimeout(() => (dito.current = null), 0)
      via()
      if (m.type === 'pointerup' && d.dy < -SOGLIA) spec.current.onTap?.()
    }
    window.addEventListener('pointermove', segui)
    window.addEventListener('pointerup', lascia)
    window.addEventListener('pointercancel', lascia)
  }
  const via = () => {
    sopra.current = null
    document.body.style.cursor = ''
  }
  const tocca = c.onTap || c.mano
  return (
    // il nome serve al giro sugli schermi (strumenti/schermi.mjs), che cerca le scritte sopra alle carte
    <group ref={g} name={c.mano ? 'pezzo:mano' : 'pezzo:carta'}>
      <group ref={corpo}>
        {/* più grande della carta: sul telefono il dito prende meglio */}
        <group
          {...(tocca && {
            onPointerDown: prendi,
            onPointerMove: muovi,
            onPointerOut: via,
            onPointerUp: (e: ThreeEvent<PointerEvent>) => e.pointerType !== 'mouse' && via(),
            onClick: (e: ThreeEvent<MouseEvent>) => {
              if (!c.onTap) return
              e.stopPropagation()
              if (dito.current?.mosso) return
              via()
              if (!soloAlzata(c)) c.onTap()
            },
          })}
        >
          <mesh geometry={DAVANTI} material={mats.f} castShadow={q === 'alta' && !c.mano} receiveShadow={q === 'alta' && !c.mano} />
          <mesh geometry={RETRO} material={mats.b} castShadow={q === 'alta' && !c.mano} />
          <mesh geometry={COSTA} material={mats.k} />
        </group>
        <mesh ref={appoggio} geometry={APPOGGIO} position={[0.05, -0.07, -SPESS / 2 - 0.003]} visible={false}>
          <meshBasicMaterial map={macchia()} color="#000" transparent opacity={0} depthWrite={false} toneMapped={false} fog={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
        </mesh>
        <mesh ref={luce} geometry={ALONE} position-z={c.su ? -0.02 : 0.02} rotation-y={c.su ? 0 : Math.PI} visible={false}>
          <meshBasicMaterial map={cornice()} color={c.luce ?? ORO} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

/** l'ombra morbida che una carta lascia sul panno: le dà corpo anche quando si guarda il tavolo da lontano */
let tMacchia: THREE.Texture | null = null
function macchia() {
  if (tMacchia) return tMacchia
  const c = document.createElement('canvas')
  c.width = 144
  c.height = 204
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  for (let i = 0; i < 18; i++) {
    g.globalAlpha = 0.12
    g.beginPath()
    g.roundRect(4 + i, 4 + i, 136 - 2 * i, 196 - 2 * i, 24 - i * 0.7)
    g.fill()
  }
  tMacchia = new THREE.CanvasTexture(c)
  return tMacchia
}

/** bordo di luce sfumato attorno alla carta */
let tCornice: THREE.Texture | null = null
function cornice() {
  if (tCornice) return tCornice
  const c = document.createElement('canvas')
  c.width = 175
  c.height = 245
  const g = c.getContext('2d')!
  g.strokeStyle = '#fff'
  for (let i = 16; i > 0; i--) {
    g.globalAlpha = 0.075
    g.lineWidth = i * 4
    g.beginPath()
    g.roundRect(39, 44, 97, 157, 10)
    g.stroke()
  }
  g.globalAlpha = 1
  g.lineWidth = 5
  g.beginPath()
  g.roundRect(37, 42, 101, 161, 11)
  g.stroke()
  tCornice = new THREE.CanvasTexture(c)
  return tCornice
}

const nomeFr: Record<string, string> = { A: 'Asso', J: 'Fante', Q: 'Donna', K: 'Re', h: 'cuori', d: 'quadri', c: 'fiori', s: 'picche' }
export const nomeCarta = (f?: string) => {
  if (!f) return 'Carta coperta'
  if (f === 'jolly') return 'Jolly'
  if (f.includes('-')) {
    const [r, s] = f.split('-')
    return `${nomeFr[r] ?? r} di ${nomeFr[s]}`
  }
  return cardName(f as CardId)
}

/** solo i disegni, per chi è già dentro alla scena 3D */
export function Tutte({ carte }: { carte: CartaSpec[] }) {
  const fogli = useFogli()
  // italiane o francesi: solo il foglio che questo tavolo ha usato almeno una volta
  const usate = useRef({ it: false, fr: false })
  for (const c of carte) if (c.faccia) usate.current[cella(c.faccia).fr ? 'fr' : 'it'] = true
  useTieni(usate.current.it ? fogli.it : null)
  useTieni(usate.current.fr ? fogli.fr : null)
  useTieni(carte.length ? fogli.retri : null)
  return carte.map((c) => <Carta key={c.id} c={c} fogli={fogli} />)
}

/** Le carte sul tavolo, più un elenco invisibile di tasti per chi gioca da tastiera o con lo screen reader. */
export function Carte({ carte }: { carte: CartaSpec[] }) {
  // suono del panno quando più carte partono insieme (distribuzione) lo fa già il gioco
  return (
    <>
      <InScena>
        <Tutte carte={carte} />
      </InScena>
      {carte.filter((c) => c.onTap).map((c) => (
        <Ancora key={c.id} at={c.p} dentro={false} className="punto-tasto">
          <button
            data-punto
            data-carta={c.id}
            aria-label={c.etichetta ?? (c.su ? nomeCarta(c.faccia) : 'Carta coperta')}
            onClick={c.onTap}
            onFocus={(e) => useFuoco.setState({ id: e.currentTarget.matches(':focus-visible') ? c.id : null })}
            onBlur={() => useFuoco.setState({ id: null })}
          />
        </Ancora>
      ))}
    </>
  )
}

/* ---------------- Posti ---------------- */
const cam = new THREE.PerspectiveCamera()
/**
 * La mano di chi gioca: sta davanti alla camera, sempre dritta e della misura giusta per leggerla e toccarla.
 * y = altezza del centro delle carte dal basso, in pixel.
 */
export function useMano(n: number, { maxW = 120, sopra = 0, piega = 1 }: { maxW?: number; /** spazio occupato sotto (barra dei poteri) */ sopra?: number; piega?: number } = {}) {
  const v = useVista()
  return useMemo(() => {
    const D = 6
    cam.fov = v.fov
    cam.aspect = v.w / v.h
    cam.position.set(...v.pos)
    cam.lookAt(...v.look)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const px = (2 * D * Math.tan((v.fov * Math.PI) / 360)) / v.h
    const larga = Math.min(v.w - 20, v.h * 1.25)
    // larghezza delle carte: grandi se sono poche, sovrapposte se sono tante
    const giro90 = basso(v.w, v.h)
    // di traverso i tasti stanno a destra della mano, non sotto
    const K = scala(v.w, v.h).hud
    const sotto = giro90 ? 0 : sopra * K
    const W = Math.min(maxW * K, v.h * (giro90 ? 0.195 : 0.155), n > 0 ? larga / Math.max(3.1, n * 0.52 + 0.6) : maxW * K)
    const passo = n > 1 ? Math.min(W * 0.93, (larga - W * (n > 6 ? 1.45 : 1.1)) / (n - 1)) : 0
    const mid = (n - 1) / 2
    const giro = (n > 7 ? 2 : n > 4 ? 3 : 5) * piega
    const posto = (i: number, su = 0): { p: V3; q: THREE.Quaternion; s: number } => {
      const k = i - mid
      const x = k * passo
      const y = -v.h / 2 + sotto + W * 0.8 + 10 - Math.abs(k) ** 1.7 * W * 0.028 * piega + su
      const l = new THREE.Vector3(x * px, y * px, -D + i * 0.022).applyMatrix4(cam.matrixWorld)
      const q = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, 0, (-k * giro * Math.PI) / 180)))
      return { p: [l.x, l.y, l.z], q, s: W * px }
    }
    // l'altezza torna nelle misure delle barre, che poi il CSS ingrandisce
    return { posto, W, alta: (W * 1.6 + sotto + 14) / K }
  }, [v.pos, v.look, v.fov, v.w, v.h, n, maxW, sopra, piega])
}

/** ventaglio coperto in piedi davanti a un avversario (noi vediamo i dorsi) */
export function ventaglio(at: V3, yaw: number, i: number, n: number, s = 0.8, girate = false): { p: V3; q: THREE.Quaternion; s: number } {
  const k = i - (n - 1) / 2
  const passo = Math.min(0.34, 1.9 / Math.max(1, n)) * s
  const a = -k * Math.min(0.16, 1 / Math.max(1, n))
  const q = new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0, a)))
  if (!girate) q.multiply(GIRATA)
  const d = new THREE.Vector3(k * passo, -Math.abs(k) * 0.03, i * 0.016).applyAxisAngle(Y, yaw)
  return { p: [at[0] + d.x, at[1] + d.y, at[2] + d.z], q, s }
}

/** griglia di carte distese che riempie un'area del tavolo: dà centro e misura */
export function griglia(n: number, w: number, d: number, max = 1.45, gap = 0.14, minimo = 1) {
  const k = Math.max(n, minimo)
  let best = { s: 0, col: 1 }
  for (let col = 1; col <= k; col++) {
    const rig = Math.ceil(k / col)
    const s = Math.min((w - gap * (col - 1)) / col, (d - gap * (rig - 1)) / rig / 1.6, max)
    // a parità o quasi meglio una fila lunga: si legge prima
    if (s > best.s * 0.94) best = { s, col }
  }
  const { s, col } = best
  const rig = Math.ceil(n / col) || 1
  return {
    s,
    at: (i: number): [number, number] => {
      const r = Math.floor(i / col)
      const inR = r === rig - 1 ? n - r * col : col
      return [((i % col) - (inR - 1) / 2) * (s + gap), (r - (rig - 1) / 2) * (s * 1.6 + gap)]
    },
  }
}


/** carte in mano a un avversario: basse davanti al petto, così la faccia si vede */
export const manoDi = (o: { at: V3; yaw: number; s: number; p?: number }, i: number, n: number, girate = false, s = 0.72) => ({
  tenuta: o.p === undefined ? undefined : { posto: o.p, i, n, girata: girate },
  ...ventaglio([o.at[0] + Math.sin(o.yaw) * 0.55, 0.52, o.at[2] + Math.cos(o.yaw) * 0.62], o.yaw, i, n, s * Math.min(1, o.s), girate),
})

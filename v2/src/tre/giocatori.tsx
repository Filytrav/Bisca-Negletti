import clsx from 'clsx'
import { useFrame } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FRAMES, frameUrl } from '../core/art'
import { HAT } from '../core/natale'
import { useSettings } from '../core/settings'
import { ACCESSORIES } from '../core/themed'
import { ascoltaReazioni, useEndSeats } from '../play/common'
import { HotLabel, useHot } from '../play/hot'
import type { Seat } from '../play/useMatch'
import { avatarId, colorFor } from '../ui/Avatar'
import { Ancora } from './ancore'
import MISURE from './busti.json'
import { useTinte } from './bisca'
import { scintille } from './effetti'
import { fedele, formaTonda, texAlone, useTex, type Fedele } from './risorse'
import type { V3 } from './scena'

const SEDIA = new THREE.ExtrudeGeometry(formaTonda(1.9, 2.3, 0.62), { depth: 0.14, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 10 })
const FILO_SEDIA = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(formaTonda(1.9, 2.3, 0.62).getSpacedPoints(60).slice(0, -1).map((p) => new THREE.Vector3(p.x, p.y, 0.06)), true), 90, 0.028, 5, true)

/** I personaggi seduti attorno al tavolo: sagome illustrate che respirano, guardano chi gioca, esultano e si disperano. */
const BASE = import.meta.env.BASE_URL
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export function bustoDi(seat: Pick<Seat, 'name' | 'avatar' | 'kind' | 'level'>) {
  const [a, cornice, hat] = (seat.avatar ?? (seat.kind === 'bot' && seat.level ? `bot-${seat.level}` : '')).split('~')
  return { id: a in MISURE ? a : avatarId(hash(seat.name) % 12), cornice: cornice || null, hat: hat || null }
}

/** gesti: il gioco dice "questo posto ha appena giocato" e il personaggio si sporge */
const gesti = new Set<(posto: number, g: 'gioca' | 'pugno') => void>()
export const gesto = (posto: number, g: 'gioca' | 'pugno' = 'gioca') => gesti.forEach((f) => f(posto, g))

interface Uni {
  t: { value: number }
  sporge: { value: number }
  piega: { value: number }
  schiaccia: { value: number }
}
function burattino(m: THREE.MeshLambertMaterial, u: Uni, f: Fedele) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uT: u.t, uSporge: u.sporge, uPiega: u.piega, uSchiaccia: u.schiaccia })
    sh.vertexShader =
      'uniform float uT;\nuniform float uSporge;\nuniform float uPiega;\nuniform float uSchiaccia;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
        float h = uv.y;
        float testa = smoothstep(0.35, 0.8, h);
        // respiro: le spalle si alzano, il petto si allarga
        float r = sin(uT * 1.7);
        transformed.y += h * r * 0.035;
        transformed.x *= 1.0 + (1.0 - testa) * r * 0.012;
        // la testa si muove piu' del corpo
        transformed.x += testa * (uPiega * 0.5 + sin(uT * 0.8) * 0.03);
        transformed.y -= testa * abs(uPiega) * 0.12;
        transformed.z += h * h * uSporge * 1.1 + testa * cos((uv.x - 0.5) * 3.0) * 0.18;
        transformed.y *= 1.0 - uSchiaccia;
        transformed.x *= 1.0 + uSchiaccia * 0.6;`,
      ).replace(
        '#include <beginnormal_vertex>',
        `// il disegno prende la luce come se fosse tondo: i neon ai lati colorano le guance e le spalle
        vec3 objectNormal = normalize(vec3((uv.x - 0.5) * 3.4, (uv.y - 0.55) * 1.1, 0.75));`,
      )
    fedele(sh, f)
  }
  m.customProgramCacheKey = () => 'burattino-v3'
}

export interface PostoVero {
  at: V3
  yaw: number
  s: number
}

export function Personaggio({ seat, posto, at, yaw, s, active, guarda = 0, assente, umore }: PostoVero & { seat: Seat; posto?: number; active?: boolean; /** da che parte sta succedendo qualcosa (-1 sinistra, 1 destra) */ guarda?: number; assente?: boolean; umore?: 'felice' | 'triste' | null }) {
  const b = useMemo(() => bustoDi(seat), [seat])
  const { sedia } = useTinte()
  const tex = useTex(`v2/busti/${b.id}.webp`)
  const fr = b.cornice && b.cornice in FRAMES ? b.cornice : null
  const cornice = useTex(fr ? frameUrl(fr).replace(BASE, '') : null)
  const acc = b.hat && ACCESSORIES[b.hat]?.art ? ACCESSORIES[b.hat] : null
  const cappello = useTex(b.hat === HAT ? 'art/natale/cappello.webp' : acc ? `art/accessori/${acc.id}.webp` : null)
  const lite = useSettings((x) => x.lite)
  const g = useRef<THREE.Group>(null)
  const testa = useRef<THREE.Group>(null)
  const anello = useRef<THREE.Mesh>(null)
  const alone = useRef<THREE.MeshBasicMaterial>(null)
  const inFiamme = useHot((x) => x.seats.includes(posto ?? -1))
  const colore = useMemo(() => colorFor(seat.name), [seat.name])
  const u = useMemo<Uni>(() => ({ t: { value: 0 }, sporge: { value: 0 }, piega: { value: 0 }, schiaccia: { value: 0 } }), [])
  const luci = useMemo(() => ({ ombra: { value: 0.5 }, forza: { value: 0.86 }, tinta: { value: 0.36 } }), [])
  const mat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ transparent: true, alphaTest: 0.03, toneMapped: false })
    burattino(m, u, luci)
    return m
  }, [u, luci])
  useEffect(() => () => mat.dispose(), [mat])
  useEffect(() => {
    if (!tex) return
    mat.map = tex
    mat.needsUpdate = true
  }, [tex, mat])
  const st = useRef({ fase: hash(seat.name) % 7, salto: -1, scossa: -1, gioca: -1, sguardo: 0, prossimo: 0 })
  useEffect(() => {
    const f = (chi: Seat, tipo: 'good' | 'bad') => {
      if (chi !== seat && !(chi.uid && chi.uid === seat.uid) && !(chi.name === seat.name && chi.kind === seat.kind)) return
      if (tipo === 'good') {
        st.current.salto = 0
        scintille([at[0], at[1] + 2.4 * s, at[2] + 0.4], colore, 12, 0.8)
      } else st.current.scossa = 0
    }
    return ascoltaReazioni(f)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seat, colore, at[0], at[2]])
  useEffect(() => {
    const f = (p: number) => {
      if (p === posto) st.current.gioca = 0
    }
    gesti.add(f)
    return () => void gesti.delete(f)
  }, [posto])
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.05)
    const c = st.current
    const t = clock.elapsedTime
    u.t.value = lite ? 0 : t + c.fase
    // ogni tanto si guarda in giro; se tocca a un altro guarda lui
    if (t > c.prossimo) {
      c.prossimo = t + 2.5 + Math.random() * 4
      c.sguardo = lite ? 0 : active ? (Math.random() - 0.5) * 0.35 : guarda * 0.34 + (Math.random() - 0.5) * 0.2
    }
    let piega = c.sguardo
    let sporge = active ? 0.34 : 0
    let y = 0
    let sch = 0
    if (c.gioca >= 0) {
      c.gioca += dt / 0.55
      sporge += Math.sin(Math.min(1, c.gioca) * Math.PI) * 0.9
      if (c.gioca >= 1) c.gioca = -1
    }
    if (c.salto >= 0) {
      c.salto += dt / 0.8
      const k = Math.min(1, c.salto)
      y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.5 * (1 - k * 0.6)
      sch = Math.cos(k * Math.PI * 4) * -0.05 * (1 - k)
      piega += Math.sin(k * 14) * 0.18
      if (c.salto >= 1) c.salto = -1
    }
    if (c.scossa >= 0) {
      c.scossa += dt / 0.9
      const k = Math.min(1, c.scossa)
      piega += Math.sin(k * 26) * 0.32 * (1 - k)
      sch = Math.sin(k * Math.PI) * 0.07
      if (c.scossa >= 1) c.scossa = -1
    }
    if (umore === 'felice' && !lite) y = Math.abs(Math.sin(t * 4 + c.fase)) * 0.28
    if (umore === 'triste') ((sch = 0.07), (sporge = 0.25))
    const k = 1 - Math.exp(-dt * 9)
    u.piega.value += (piega - u.piega.value) * k * (c.scossa >= 0 || c.salto >= 0 ? 1 : 0.35)
    u.sporge.value += (sporge - u.sporge.value) * k
    u.schiaccia.value += (sch - u.schiaccia.value) * k
    if (g.current) g.current.position.y += (y - g.current.position.y) * Math.min(1, k * 2)
    if (testa.current) {
      const r = Math.sin(u.t.value * 1.7)
      testa.current.position.set(u.piega.value * 0.5 + Math.sin(u.t.value * 0.8) * 0.03, r * 0.03 - Math.abs(u.piega.value) * 0.12 - u.schiaccia.value * 2.4, u.sporge.value * 0.85 + 0.24)
    }
    if (anello.current) anello.current.rotation.z = -t * 1.4
    // chi è di turno sta in piena luce, gli altri un passo indietro
    const em = assente ? 0.25 : active ? 1.04 : 0.93
    luci.forza.value += (em - luci.forza.value) * k
    if (alone.current) {
      const o = inFiamme ? 0.95 + Math.sin(t * 17) * 0.12 : active ? 0.62 + Math.sin(t * 3) * 0.1 : 0.2
      alone.current.opacity += (o - alone.current.opacity) * k
      alone.current.color.set(inFiamme ? '#ff7a2b' : colore)
    }
  })
  const [k, x0, y0] = (MISURE as Record<string, number[]>)[b.id]
  const L = 3.1
  /** dal disegno rotondo dell'avatar (0-1) al piano del busto */
  const px = (v: number) => (x0 + v * k - 0.5) * L
  const py = (v: number) => (1 - (y0 + v * k)) * L
  const hat = b.hat === HAT ? { w: 0.82, x: 0.16, y: -0.27, r: 9 } : acc ? { w: acc.place.size, x: acc.place.left, y: acc.place.top, r: acc.place.rotate ?? 0 } : null
  const hr = cappello ? (cappello.image as { width: number; height: number }) : null
  return (
    <group position={at} rotation-y={yaw} scale={s}>
      <mesh position={[0, 1.5, -0.35]}>
        <planeGeometry args={[5.4, 5]} />
        <meshBasicMaterial ref={alone} map={texAlone()} color={colore} transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <group ref={g}>
        {/* schienale della sedia, col bordo acceso del colore di chi ci sta seduto */}
        <mesh position={[0, 0.72, -0.3]} geometry={SEDIA}>
          <meshStandardMaterial color={sedia} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.72, -0.24]} geometry={FILO_SEDIA}>
          <meshBasicMaterial color={colore} toneMapped={false} />
        </mesh>
        {fr && cornice && (
          <mesh position={[0, py(0.5), -0.12]}>
            <planeGeometry args={[k * L * Math.min(1.5, 1 / FRAMES[fr]), k * L * Math.min(1.5, 1 / FRAMES[fr])]} />
            <meshBasicMaterial map={cornice} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        )}
        {tex && (
          <mesh material={mat} position={[0, L / 2, 0]} castShadow={false}>
            <planeGeometry args={[L, L, 10, 14]} />
          </mesh>
        )}
        {hat && cappello && hr && (
          <group ref={testa}>
            <mesh position={[px(hat.x + hat.w / 2), py(hat.y + (hat.w * hr.height) / hr.width / 2), 0.02]} rotation-z={(-hat.r * Math.PI) / 180}>
              <planeGeometry args={[hat.w * k * L, (hat.w * k * L * hr.height) / hr.width]} />
              <meshBasicMaterial map={cappello} transparent depthWrite={false} color={assente ? '#555' : '#fff'} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  )
}

/** targhetta col nome, agganciata davanti al personaggio. Il primo riquadro invisibile sta sulla faccia: lì arrivano i lanci. */
export function Targa({ seat, posto, at, active, info, offline, extra, stretta }: PostoVero & { seat: Seat; posto: number; active: boolean; info?: React.ReactNode; offline?: boolean; extra?: React.ReactNode; stretta?: boolean }) {
  const index = useEndSeats((e) => e.seats.indexOf(seat))
  const c = colorFor(seat.name)
  return (
    <Ancora at={[at[0], Math.max(0.1, at[1] + 0.9), at[2] + 1.15]} className="z-20">
      <div data-player-tag data-seat={index >= 0 ? index : posto} data-uid={seat.uid} data-active={active ? 'true' : undefined} className="targa-wrap relative">
        <span className="absolute bottom-[calc(100%+1.6rem)] left-1/2 h-14 w-14 -translate-x-1/2" aria-hidden />
        <div className={clsx('targa', active && 'targa-on')} style={{ ['--tc' as string]: c }}>
          <p className={clsx('truncate font-display leading-tight', stretta ? 'max-w-[4.9rem] text-xs' : 'max-w-[8rem] text-sm')}>{seat.name}{offline && ' (via)'}</p>
          {info && <p className={clsx('text-center leading-tight text-text/80', stretta ? 'max-w-[5.6rem] text-xs' : 'max-w-[9rem] text-xs')}>{info}</p>}
          <AnimatePresence>
            {active && seat.kind !== 'human' && (
              <motion.span className="absolute -right-3 -top-3 flex gap-0.5 rounded-full border border-white/30 bg-night-950 px-1.5 py-1" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} aria-hidden>
                {[0, 1, 2].map((i) => <i key={i} className="pensa block h-1 w-1 rounded-full bg-neon-cyan" style={{ animationDelay: `${i * 0.12}s` }} />)}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <HotLabel seat={index} />
        {extra}
      </div>
    </Ancora>
  )
}


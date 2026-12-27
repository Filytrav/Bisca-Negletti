import { SALA } from '../../tema'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Colpo } from '../../core/moviola'
import { sfx, thump } from '../../core/fx'
import { shake } from '../../play/shake'
import type { Seat } from '../../play/useMatch'
import { Tavolo } from '../bisca'
import { distesa, Tutte, type CartaSpec } from '../carte'
import { onda, scintille } from '../effetti'
import { Personaggio } from '../giocatori'
import type { V3, Vista } from '../scena'
import { Bande, Camera, liscia, momento, useAlto, usePassi, useTempo } from './regia'
import { suono } from './suoni'

/* ================= La moviola: il colpo più bello, al rallentatore ================= */
/** quando comincia il nastro indietro, quando riparte piano, quando la carta tocca il tavolo, quando le carte se ne vanno */
const INDIETRO = 1250, PIANO = 1900, TOCCA = 4300, VIA = 5150
const MS = 6100
const ALTO = () => innerWidth / innerHeight < 0.86

/** la partita si rivede da un'altra parte: prima com'era, poi il nastro torna indietro e la carta cade piano */
export function moviola(c: Colpo, seats: Seat[], fine: () => void) {
  return momento({ ms: MS, ribalta: true, fine, vista: daSopra(ALTO()), nodo: <Colpone c={c} chi={seats[c.chi]} altri={seats.filter((_, i) => i !== c.chi)} />, sopra: <Pellicola titolo={c.titolo} chi={seats[c.chi].name} /> })
}
const daSopra = (alto: boolean): Vista => ({ pos: [0, alto ? 8.4 : 6, alto ? 9 : 7.4], look: [0, alto ? 1 : 0.7, -0.6], fov: 36 })
const diLato = (alto: boolean, k: number): Vista => ({ pos: [(alto ? -2.9 : -4.6) * k, 2.3 + (alto ? 1.1 : 0.5) * k, (alto ? 9.4 : 5.4) * k], look: [alto ? 0.3 : 0.25, alto ? 1.15 : 0.95, -0.7], fov: 36 })

function Colpone({ c, chi, altri }: { c: Colpo; chi: Seat; altri: Seat[] }) {
  const alto = useAlto(), { lampada } = SALA, [W, D] = alto ? [7, 8.6] : [11.5, 7]
  const S = alto ? 1.25 : 1.5, passoMax = alto ? 1.25 : 1.75
  const g = useRef<THREE.Group>(null), caduta = useRef(0)
  const steso = useMemo(() => distesa(-6, true), []), dritto = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.3, 0.32)), [])
  const pila = c.contro !== null && c.titolo.startsWith('Mazzetto') || c.sotto.length > 6
  const n = c.sotto.length, passo = pila ? 0 : Math.min(passoMax, (alto ? 3.4 : 6) / Math.max(1, n))
  const posti = useMemo<V3[]>(() => c.sotto.map((_, i) => pila ? [0, 0.02 + i * 0.03, 0] : [(i - (n - 1) / 2) * passo, 0.02 + i * 0.012, (i % 2 ? 0.14 : -0.1)]), [c, n, passo, pila])
  /** cade in parte sull'ultima carta, senza coprirne il disegno */
  const meta = useMemo<V3>(() => [pila ? 0.5 : Math.min(alto ? 1.1 : 3, ((n - 1) / 2) * passo + 0.55), 0.06 + (pila ? n * 0.03 : 0.02), 0.75], [n, passo, pila, alto])
  const p = usePassi([INDIETRO, PIANO, TOCCA - 900, TOCCA, VIA], (k) => {
    if (k === 1) suono('indietro')
    if (k === 2) sfx('whoosh', 0.5)
    if (k === 3) sfx('heart')
  })
  const botto = (piano: boolean) => {
    sfx('cupSlam')
    thump(piano ? 1 : 0.6)
    shake(piano ? 0.75 : 0.4)
    onda([meta[0], 0.05, meta[2]], lampada, piano ? 3 : 2)
    scintille([meta[0], 0.2, meta[2]], '#e9cf9c', piano ? 26 : 10, piano ? 0.8 : 0.6)
    if (piano) sfx('clutch')
  }
  useTempo((s) => {
    const t = s * 1000, o = g.current
    if (!o) return
    const prima = liscia((t - 420) / 330) ** 1.6, torna = liscia((t - INDIETRO) / (PIANO - INDIETRO - 80)), piano = Math.min(1, Math.max(0, (t - PIANO) / (TOCCA - PIANO)))
    // al rallentatore: sale piano, resta un attimo in aria, poi scende sempre più forte
    const e = t < INDIETRO ? prima : t < PIANO ? 1 - torna : piano ** 2.2
    const via = liscia((t - VIA) / 420)
    o.position.set(meta[0] + (1 - e) * 0.5, meta[1] + (1 - e) * 2.5 + Math.sin(e * Math.PI) * 0.7 * (1 - e * 0.4), meta[2] - (1 - e) * 2.6 - via * 7)
    o.quaternion.copy(dritto).slerp(steso, liscia(e * 1.15))
    o.scale.setScalar(S)
    if (caduta.current === 0 && t > 420 && prima >= 1) {
      caduta.current = 1
      botto(false)
    }
    if (caduta.current === 1 && piano >= 1) {
      caduta.current = 2
      botto(true)
    }
  })
  const carte: CartaSpec[] = c.sotto.map((id, i) => ({ id: `mv-${i}`, faccia: id, su: true, p: p >= 5 ? [meta[0], 0.05 + i * 0.02, -7] : posti[i], rot: pila ? (i % 3) * 2 - 2 : (i % 2 ? 5 : -6), s: S, attesa: i * 25 }))
  const v = p >= 2 ? diLato(alto, p >= 4 ? 0.8 : p >= 3 ? 0.9 : 1.04) : daSopra(alto)
  return (
    <>
      <Camera pos={v.pos} look={v.look} fov={v.fov} taglio={p === 2} segui={0.9} />
      {/* chi ha calato la carta, dall'altra parte del tavolo; ai lati chi l'ha subita */}
      <Tavolo w={W} d={D} />
      <Personaggio seat={chi} posto={93} at={[0, -0.35, -D / 2 - 0.55]} yaw={0} s={1.25} umore={p >= 4 ? 'felice' : undefined} prova={p >= 2 ? { key: 2, cosa: 5 } : undefined} />
      {altri.slice(0, 2).map((a, i) => <Personaggio key={i} seat={a} posto={94 + i} at={[(i ? -1 : 1) * (W / 2 + 0.5), -0.35, -0.9]} yaw={(i ? 1 : -1) * 0.5} s={1.1} umore={p >= 4 ? 'triste' : undefined} />)}
      <Tutte carte={carte} />
      <group ref={g}><Tutte carte={[{ id: 'mv-colpo', faccia: c.carta, su: true, p: [0, 0, 0], q: IDENTITA }]} /></group>
    </>
  )
}
const IDENTITA = new THREE.Quaternion()

function Pellicola({ titolo, chi }: { titolo: string; chi: string }) {
  const p = usePassi([INDIETRO, PIANO, TOCCA])
  return (
    <>
      <Bande da={INDIETRO - 60} a={MS - 200} alte="10%" />
      {p >= 1 && (
        <>
          <div className="moviola-nastro pointer-events-none absolute inset-0" data-svelto={p === 1 || undefined} />
          <p className="absolute left-4 top-[calc(10%+0.75rem)] flex items-center gap-2 font-display text-xl text-[#fff3d6] [text-shadow:0_2px_6px_#000] sm:text-2xl">
            <i className={p === 1 ? 'text-lg not-italic' : 'size-3 animate-pulse rounded-full bg-[#e0412c]'}>{p === 1 && '◀◀'}</i>Moviola
          </p>
        </>
      )}
      {p >= 3 && (
        <div className="absolute inset-x-0 bottom-[max(3%,0.9rem)] flex justify-center px-4">
          <p className="timbro scritta-momento rounded-2xl border-4 border-oro bg-fondo-950/90 px-5 py-1.5 text-center font-display text-2xl text-oro sm:text-4xl">{titolo}<small className="block font-sans text-sm text-text sm:text-base">{chi}</small></p>
        </div>
      )}
    </>
  )
}

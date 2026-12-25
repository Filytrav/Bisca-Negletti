import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import { create } from 'zustand'
import { speedFactor } from '../../core/settings'
import { conMomenti, useFermo } from '../../play/pausa'
import { Ancora } from '../ancore'
import { FOV, InScena, useRibalta, useVista, type V3, type Vista } from '../scena'

/**
 * I momenti forti: la scopa che spazza, il lazo, il siluro, l'ultima carta. Uno alla volta, tutti saltabili con un tocco
 * quando prendono lo schermo intero, tutti spenti con gli Effetti leggeri. Le regole e i tempi della partita non cambiano:
 * finché un momento è in scena le mosse nuove restano in coda (vedi useFermo).
 */
export interface Momento {
  /** oggetti 3D: sul tavolo della partita o, con `ribalta`, su un palco tutto loro */
  nodo?: React.ReactNode
  /** scritte sopra a tutto */
  sopra?: React.ReactNode
  /** quanto dura, in ms a velocità normale */
  ms: number
  /** prende il posto del tavolo, con la sua inquadratura: si salta con un tocco */
  ribalta?: boolean
  vista?: Vista
  /** le mosse aspettano (di base sì) */
  ferma?: boolean
  /** alla fine, anche se è stato saltato */
  fine?: () => void
}
export { conMomenti }
export const useMomento = create<{ m: (Momento & { id: number }) | null }>(() => ({ m: null }))


let conta = 0
let timer = 0
export function chiudiMomento(id?: number) {
  const { m } = useMomento.getState()
  if (!m || (id !== undefined && m.id !== id)) return
  clearTimeout(timer)
  useMomento.setState({ m: null })
  useFermo.setState({ fermo: false })
  m.fine?.()
}
/** mette in scena un momento; torna il modo di chiuderlo prima */
export function momento(x: Momento): () => void {
  if (!conMomenti()) {
    x.fine?.()
    return () => {}
  }
  chiudiMomento()
  const id = ++conta
  useMomento.setState({ m: { ...x, id } })
  useFermo.setState({ fermo: x.ferma !== false })
  timer = window.setTimeout(() => chiudiMomento(id), x.ms * speedFactor())
  return () => chiudiMomento(id)
}

/** dove si vedono: una volta sola, accanto alla partita */
export function Momenti() {
  const m = useMomento((s) => s.m)
  useEffect(() => () => chiudiMomento(), [])
  return m && <UnMomento key={m.id} m={m} />
}
function UnMomento({ m }: { m: Momento & { id: number } }) {
  useLayoutEffect(() => {
    if (!m.ribalta) return
    useRibalta.setState({ nodo: <group key={m.id}>{m.nodo}</group>, vista: m.vista ?? useVista.getState(), segui: 1.5 })
    document.documentElement.classList.add('ribalta')
    return () => {
      useRibalta.setState({ nodo: null, vista: null, segui: undefined })
      document.documentElement.classList.remove('ribalta')
    }
  }, [m])
  useEffect(() => {
    if (!m.ribalta) return
    const k = (e: KeyboardEvent) => {
      if (e.repeat || !['Enter', ' ', 'Escape'].includes(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      chiudiMomento(m.id)
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [m])
  return (
    <>
      {!m.ribalta && m.nodo && <InScena>{m.nodo}</InScena>}
      {createPortal(
        <div data-momento className={`fixed inset-0 z-[46] select-none overflow-hidden ${m.ribalta ? 'cursor-pointer' : 'pointer-events-none'}`} onClick={m.ribalta ? () => chiudiMomento(m.id) : undefined}>
          {m.ribalta && <div className="stacco pointer-events-none absolute inset-0 z-50 bg-black" />}
          {m.sopra}
        </div>,
        document.body,
      )}
    </>
  )
}

/* ---------------- Attrezzi per scrivere una scena ---------------- */

/** a che punto siamo: 0, 1, 2... quando passano i tempi (in ms, a velocità normale) dal montaggio */
export function usePassi(tempi: number[], fai?: (k: number) => void) {
  const [k, setK] = useState(0)
  useEffect(() => {
    const f = speedFactor()
    const t = tempi.map((ms, i) => setTimeout(() => {
      setK(i + 1)
      fai?.(i + 1)
    }, ms * f))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return k
}
/** secondi dal montaggio (a velocità normale), a ogni fotogramma */
export function useTempo(f: (t: number, dt: number) => void) {
  const t = useRef(0)
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.1) / speedFactor()
    t.current += d
    f(t.current, d)
  })
}
/** schermo in verticale */
export const useAlto = () => useVista((v) => v.aspect < 0.86)
export const liscia = (k: number) => {
  const x = Math.max(0, Math.min(1, k))
  return x * x * (3 - 2 * x)
}
/** da 0 a 1 tra due istanti */
export const tra = (t: number, da: number, a: number) => Math.max(0, Math.min(1, (t - da) / (a - da)))

/** dentro una ribalta: sposta la camera. Con `taglio` stacca, senza ci arriva con calma */
export function Camera({ pos, look, fov = FOV, taglio, segui = 1.5 }: { pos: V3; look: V3; fov?: number; taglio?: boolean; segui?: number }) {
  const k = JSON.stringify([pos, look, fov])
  useLayoutEffect(() => {
    useRibalta.setState((s) => ({ vista: { pos, look, fov }, segui, taglio: taglio ? (s.taglio ?? 0) + 1 : s.taglio }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  return null
}
/** camera che si muove a ogni fotogramma (dietro al siluro) */
export const inquadraOra = (pos: V3, look: V3) => useRibalta.setState({ vista: { pos, look, fov: FOV }, segui: 14 })

/** quello che dice un personaggio, accanto alla sua testa */
export function Fumetto({ at, testo, su = 0.9 }: { at: V3; testo: string; su?: number }) {
  return (
    <Ancora at={[at[0], at[1] + su, at[2]]} className="pointer-events-none z-[35]">
      <span key={testo} className="fumetto-bar">{testo}</span>
    </Ancora>
  )
}
/** targa grande in basso */
export function Scritta({ testo, sotto, colore = 'oro', dopo = 0, dura = 2000 }: { testo: string; sotto?: string; colore?: 'oro' | 'suo' | 'mio'; dopo?: number; dura?: number }) {
  const p = usePassi([dopo, dopo + dura])
  return p === 1 ? (
    <div className="absolute inset-x-0 bottom-[max(7%,56px)] flex justify-center px-3">
      <span className={`timbro scritta-momento rounded-2xl border-4 bg-fondo-950/90 px-5 py-1.5 text-center font-display text-3xl sm:text-5xl `} style={{ color: `var(--${colore})`, borderColor: `var(--${colore})` }}>{testo}{sotto && <small className="block font-sans text-sm font-semibold sm:text-base">{sotto}</small>}</span>
    </div>
  ) : null
}
/** bande nere sopra e sotto, come al cinema */
export function Bande({ da = 60, a, alte = '15%' }: { da?: number; a: number; alte?: string }) {
  const p = usePassi([da, a])
  return <>{['top-0', 'bottom-0'].map((c) => <div key={c} className={`absolute inset-x-0 ${c} bg-black transition-[height] duration-300`} style={{ height: p === 1 ? alte : 0 }} />)}</>
}
/** verso la camera, da un punto: serve a chi deve stare sempre di faccia */
export const versoCamera = (o: THREE.Object3D, cam: THREE.Camera) => o.quaternion.copy(cam.quaternion)

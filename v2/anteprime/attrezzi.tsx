import { useLayoutEffect } from 'react'
import { create } from 'zustand'
import { FOV, type V3, type Vista } from '../src/tre/scena'
import { usePassi } from './base'

/** quando un'idea muove la camera: la pagina usa questa vista al posto della solita */
export const useCamera = create<{ v: Vista | null }>(() => ({ v: null }))
export function Camera({ pos, look, fov = FOV }: { pos: V3; look: V3; fov?: number }) {
  const k = JSON.stringify([pos, look, fov])
  useLayoutEffect(() => {
    useCamera.setState({ v: { pos, look, fov } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  // subito, prima che l'idea nuova metta la sua
  useLayoutEffect(() => () => useCamera.setState({ v: null }), [])
  return null
}
export { Fumetto } from '../src/tre/momenti/regia'
/** quello che succede, raccontato in una riga sopra al riquadro. Testo vuoto = niente */
export function Didascalia({ passi }: { passi: [number, string][] }) {
  const p = usePassi(passi.map(([t]) => t))
  const testo = passi[p - 1]?.[1]
  return testo ? <p key={testo} className="consiglio pointer-events-none absolute left-1/2 z-20 w-max max-w-[92vw] -translate-x-1/2 text-center" style={{ bottom: 'calc(var(--sotto) + 8px)' }}>{testo}</p> : null
}
/** targa grande, come quelle del gioco */
export function Scritta({ testo, sotto, dopo = 0 }: { testo: string; sotto?: string; dopo?: number }) {
  const p = usePassi([dopo, dopo + 2000])
  return p === 1 ? (
    <div className="pointer-events-none absolute inset-x-0 z-20 flex justify-center" style={{ bottom: 'calc(var(--sotto) + 14px)' }}>
      <span className="timbro scritta-momento rounded-2xl border-4 bg-fondo-950/90 px-5 py-1.5 text-center font-display text-3xl" style={{ color: 'var(--oro)', borderColor: 'var(--oro)' }}>{testo}{sotto && <small className="block font-sans text-sm font-semibold">{sotto}</small>}</span>
    </div>
  ) : null
}

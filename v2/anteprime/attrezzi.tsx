import { useLayoutEffect } from 'react'
import { create } from 'zustand'
import { Ancora } from '../src/tre/ancore'
import { FOV, type V3, type Vista } from '../src/tre/scena'
import { usePassi } from './scene'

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
/** quello che dice un personaggio, accanto alla sua testa */
export function Fumetto({ at, testo, su = 0.9 }: { at: V3; testo: string; su?: number }) {
  return (
    <Ancora at={[at[0], at[1] + su, at[2]]} className="pointer-events-none z-[35]">
      <span key={testo} className="block w-max max-w-[50vw] rounded-2xl rounded-bl-sm border-2 px-3 py-1.5 text-center text-sm font-semibold leading-snug" style={{ background: '#fbf1d9', borderColor: '#7a4726', color: '#2b1a10', translate: '0 -50%', animation: 'posa .22s cubic-bezier(.2,.9,.3,1.5)' }}>{testo}</span>
    </Ancora>
  )
}
/** targa grande, come quelle del gioco */
export function Scritta({ testo, sotto, colore = 'gold', dopo = 0 }: { testo: string; sotto?: string; colore?: 'gold' | 'pink' | 'cyan'; dopo?: number }) {
  const p = usePassi([dopo, dopo + 2000])
  return p === 1 ? (
    <div className="pointer-events-none absolute inset-x-0 z-20 flex justify-center" style={{ bottom: 'calc(var(--sotto) + 14px)' }}>
      <span className={`timbro rounded-2xl border-4 px-5 py-1.5 text-center font-display text-3xl text-neon-${colore}`} style={{ animation: 'posa .25s cubic-bezier(.2,.9,.3,1.4)', rotate: '-3deg' }}>{testo}{sotto && <small className="block font-sans text-sm">{sotto}</small>}</span>
    </div>
  ) : null
}

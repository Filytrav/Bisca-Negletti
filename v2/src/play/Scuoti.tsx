import { useEffect, useRef } from 'react'
import { sfx, thump, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { onda, scintille } from '../tre/effetti'
import type { V3 } from '../tre/scena'
import { shake } from './shake'

/** se nessuno tocca il bicchiere, dopo un po' fa da solo (ms) */
const DA_SOLO = { online: 2600, offline: 4500 }

/** il bicchiere lo scuoti tu: si tiene premuto un tasto grande (o lo spazio) e, quando si lascia, il bicchiere sbatte sul tavolo */
export function Scuoti({ alto, online, premi, setPremi, fine, at }: { alto: number; online: boolean; premi: boolean; setPremi: (v: boolean) => void; fine: () => void; /** dove sbatte */ at: V3 }) {
  const f = speedFactor()
  const stato = useRef({ giu: 0, chiuso: false, minimo: 0 })
  useEffect(() => () => clearTimeout(stato.current.minimo), [])
  const tasto = useRef<HTMLButtonElement>(null)
  const lascia = () => {
    const s = stato.current
    if (!s.giu || s.chiuso) return
    s.chiuso = true
    // un tocco veloce vale lo stesso: una scossa la fa comunque
    window.setTimeout(() => {
      setPremi(false)
      sfx('cupSlam')
      thump(0.9)
      shake(0.5)
      vibrate(40)
      onda([at[0], 0.05, at[2]], '#ffc765', 2.2)
      s.minimo = window.setTimeout(() => {
        scintille([at[0], 0.3, at[2]], '#ffc765', 12, 0.7)
        fine()
      }, 420 * f)
    }, Math.max(0, 450 * f - (Date.now() - s.giu)))
  }
  const prendi = () => {
    if (stato.current.giu || stato.current.chiuso) return
    stato.current.giu = Date.now()
    setPremi(true)
  }
  useEffect(() => {
    tasto.current?.focus({ preventScroll: true })
    const t = window.setTimeout(() => {
      prendi()
      window.setTimeout(lascia, 800 * f)
    }, (online ? DA_SOLO.online : DA_SOLO.offline) * f)
    // non si può scuotere per sempre: gli altri aspettano
    const basta = window.setTimeout(lascia, (online ? 5000 : 12000) * f)
    return () => {
      clearTimeout(t)
      clearTimeout(basta)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!premi) return
    const giro = () => {
      sfx('diceShake', 0.9)
      shake(0.1)
      vibrate(18)
    }
    giro()
    const t = setInterval(giro, 270)
    return () => clearInterval(t)
  }, [premi])
  return (
    <button
      ref={tasto}
      type="button"
      data-mossa="scuoti"
      className="group absolute inset-x-0 bottom-0 z-[31] flex touch-none outline-none! select-none items-center justify-center"
      style={{ height: alto + 120, WebkitTouchCallout: 'none' }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        prendi()
      }}
      onPointerUp={lascia}
      onPointerCancel={lascia}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return
        e.preventDefault()
        prendi()
      }}
      onKeyUp={lascia}
      // tastiera, controller e lettori di schermo mandano un clic solo: vale come una scossa
      onClick={() => {
        prendi()
        lascia()
      }}
    >
      <span className="consiglio mt-[120px] !px-5 !py-2 text-center font-display text-lg text-oro group-focus-visible:border-oro!">{premi ? 'Lascia per sbattere!' : 'Tieni premuto e scuoti!'}</span>
    </button>
  )
}

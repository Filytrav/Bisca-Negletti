import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { sfx, vibrate } from '../core/fx'
import { createRng } from '../core/rng'
import { speedFactor } from '../core/settings'
import { Avatar } from '../ui/Avatar'
import { Tavolo, useSala } from '../tre/bisca'
import { Personaggio } from '../tre/giocatori'
import { CADE, FERMA, Moneta, POSTO_MONETA } from '../tre/moneta'
import { Inquadra, InScena, useVista, type Vista } from '../tre/scena'
import { Button } from '../ui/Button'
import type { MatchConfig } from './useMatch'

type Face = 'testa' | 'croce'
/** si guarda il tavolo con chi hai davanti; quando la moneta cade la camera ci va sopra per leggerla */
const vistaTavolo = (alto: boolean): Vista => (alto ? { pos: [0, 6.4, 11.6], look: [0, 1.5, -0.4], fov: 34 } : { pos: [0, 5.2, 9.2], look: [0, 1.35, -0.6], fov: 34 })
const vistaMoneta = (alto: boolean): Vista => ({ pos: [0, alto ? 4.6 : 3.5, POSTO_MONETA[2] + (alto ? 2.2 : 1.75)], look: [0, 0, POSTO_MONETA[2] + 0.05], fov: 34 })

/** faccia della moneta decisa dal seme (uguale su tutti i telefoni): testa = inizia il giocatore 1 */
export const tossFace = (seed: number): Face => (createRng(seed ^ 0xc017)() < 0.5 ? 'testa' : 'croce')
/** hash di un codice stanza, per avere un seme comune a tutti */
export const codeSeed = (code: string) => [...code].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)
/**
 * Lancio della moneta per decidere chi inizia (partite a due).
 * Contro un bot scegli tu testa o croce; tra due persone (online o passa il telefono) testa è il primo giocatore,
 * e la faccia viene dal seme della partita, così esce uguale su tutti i telefoni.
 */
export function CoinToss({ cfg, onDone, subtitle }: { cfg: MatchConfig; onDone: (first: number) => void; /** es. nel torneo: chi vince inizia la prima, poi si alterna */ subtitle?: string }) {
  const f = speedFactor()
  const humans = cfg.seats.filter((s) => s.kind !== 'bot').length
  const choose = humans === 1 && cfg.mode !== 'online'
  const me = cfg.mode === 'online' ? (cfg.mySeat ?? 0) : cfg.seats.findIndex((s) => s.kind !== 'bot')
  const [call, setCall] = useState<Face | null>(null)
  const [face] = useState<Face>(() => (choose ? (Math.random() < 0.5 ? 'testa' : 'croce') : tossFace(cfg.seed)))
  const [caduta, setCaduta] = useState(false)
  const [landed, setLanded] = useState(false)
  const alto = useVista((v) => v.aspect < 1)
  const flipping = !choose || call !== null
  const first = choose ? (face === call ? me : 1 - me) : face === 'testa' ? 0 : 1

  useEffect(() => {
    useSala.setState({ moneta: true })
    return () => useSala.setState({ moneta: false })
  }, [])
  useEffect(() => {
    if (!flipping) return
    sfx('coin')
    const t0 = setTimeout(() => {
      setCaduta(true)
      sfx('coinLand')
      vibrate(40)
    }, CADE * 1000 * f)
    const t1 = setTimeout(() => setLanded(true), FERMA * 1000 * f)
    const t2 = setTimeout(() => onDone(first), 3600 * f)
    return () => {
      clearTimeout(t0)
      clearTimeout(t1)
      clearTimeout(t2)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipping])

  const starter = cfg.seats[first]
  const label = (i: number) => (cfg.mode !== 'local' && i === me ? 'Tu' : cfg.seats[i].name)

  return (
    <motion.div className="moneta-in-aria fixed inset-0 z-50 flex flex-col items-center justify-between gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] landscape:flex-row landscape:px-[3vw] landscape:pt-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <Inquadra vista={caduta ? vistaMoneta(alto) : vistaTavolo(alto)} />
      <InScena>
        <Tavolo w={9} d={5.6} />
        <Personaggio seat={cfg.seats[me === 1 ? 0 : 1]} at={[0, -0.42, -3.75]} yaw={0} s={1.35} entra active={landed && first !== me} />
        <Moneta lancia={flipping} faccia={face} />
      </InScena>
      {/* per largo la scritta sta a sinistra e i tasti a destra: in mezzo ci sono la faccia di chi hai davanti e la moneta */}
      <div className="flex flex-col items-center gap-3 landscape:w-[27vw] landscape:text-center">
      <p className="font-display text-4xl insegna sm:text-5xl">Chi inizia?</p>
      {subtitle && <p className="-mt-1 text-center text-sm text-muted">{subtitle}</p>}

      {choose ? (
        <p className="consiglio">{call ? `Hai scelto ${call}…` : 'Scegli testa o croce, poi si lancia la moneta'}</p>
      ) : (
        <div className="flex items-center gap-6 text-sm landscape:flex-col landscape:items-start landscape:gap-2">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <Avatar name={cfg.seats[i].name} avatar={cfg.seats[i].avatar} bot={cfg.seats[i].kind === 'bot'} size={32} />
              <span>
                <b className={i === 0 ? 'text-oro' : 'text-mio'}>{i === 0 ? 'Testa' : 'Croce'}</b> · {label(i)}
              </span>
            </div>
          ))}
        </div>
      )}

      </div>

      <div className="flex min-h-[5.5rem] flex-col items-center gap-2 landscape:w-[27vw] landscape:justify-center">
        {choose && !call && (
          <div className="flex gap-3 landscape:flex-wrap landscape:justify-center">
            <Button size="lg" onClick={() => setCall('testa')}>Testa</Button>
            <Button size="lg" variant="outline" onClick={() => setCall('croce')}>Croce</Button>
          </div>
        )}
        {landed && (
          <motion.div className="flex flex-col items-center gap-1" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
            <span className="scritta font-display text-4xl uppercase">
              {face}!
            </span>
            <span className="font-display text-lg">{cfg.mode !== 'local' && first === me ? 'Inizi tu' : `Inizia ${starter.name}`}</span>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}

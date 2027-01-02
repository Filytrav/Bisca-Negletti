import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { GAME_NAMES } from '../core/brand'
import { SOLO_GAMES, teamOfIn } from '../core/engine'
import { sfx, thump } from '../core/fx'
import { speedFactor } from '../core/settings'
import { suono } from '../tre/momenti/suoni'
import { bustoDi } from '../tre/giocatori'
import { chiSiede, rivale, useConti } from '../core/conti'
import { TAGLIA } from '../core/dialoghi'
import { CONSIGLI, CORTO } from '../tema'
import { Conto } from './Conto'
import { conMomenti } from './pausa'
import type { MatchConfig, Seat } from './useMatch'

/** quando si spalancano le porte e quanto ci mettono a uscire di scena (ms) */
const APRE = 1650, ESCE = 1150

/**
 * L'ingresso nel locale: le due ante del saloon coi manifesti di chi gioca e l'insegna col nome del gioco.
 * Quando si aprono, dietro c'è già il tavolo: `onApri` lo monta, `onDone` toglie le porte.
 */
export function VsIntro({ cfg, onApri, onDone }: { cfg: MatchConfig; onApri: () => void; onDone: () => void }) {
  const f = speedFactor()
  const n = cfg.seats.length
  const me = cfg.mode === 'local' ? 0 : (cfg.mySeat ?? 0)
  const solo = SOLO_GAMES.includes(cfg.game) && n > 2
  const myTeam = teamOfIn(cfg.game, me, n)
  const idx = cfg.seats.map((_, i) => i)
  const left = solo ? [me] : idx.filter((i) => teamOfIn(cfg.game, i, n) === myTeam)
  const right = solo ? idx.filter((i) => i !== me) : idx.filter((i) => teamOfIn(cfg.game, i, n) !== myTeam)

  const [aperte, setAperte] = useState(false)
  const fatto = useRef(false)
  const apri = () => {
    if (fatto.current) return
    fatto.current = true
    onApri()
    if (!conMomenti()) return onDone()
    setAperte(true)
    suono('porte')
    thump(0.6)
    fine.current = window.setTimeout(onDone, ESCE * f)
  }
  const fine = useRef(0)
  const [conto] = useState(() => (cfg.mode === 'bot' ? rivale(cfg.game, cfg.seats, useConti.getState().c) : null))
  const [consiglio] = useState(() => {
    const corti = CONSIGLI[cfg.game].filter((x) => x.length <= CORTO)
    return corti[Math.floor(Math.random() * corti.length)]
  })
  const [ricercati] = useState(() => cfg.seats.map((x) => {
    const chi = cfg.mode === 'bot' ? chiSiede(cfg.game, x) : null
    return !!chi && !!useConti.getState().taglie[chi]
  }))
  useEffect(() => {
    fatto.current = false
    const t1 = setTimeout(() => {
      sfx('stamp')
      thump(0.4)
    }, 430 * f)
    const t2 = setTimeout(apri, APRE * f)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(fine.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const anta = (list: number[], lato: 'sx' | 'dx') => (
    <div className={clsx('anta', `anta-${lato}`)}>
      <div className="anta-legno">
        <i className="anta-stecche" />
        <i className="anta-pannello" />
        <i className="anta-cardine top-[13%]" />
        <i className="anta-cardine bottom-[13%]" />
        <i className="anta-maniglia" />
        <div className={clsx('manifesti', list.length > 4 ? 'grid-cols-3' : list.length > 1 ? 'grid-cols-2 max-sm:grid-cols-1' : 'grid-cols-1', list.length > 2 && 'max-sm:!grid-cols-2')}>
          {list.map((i, k) => (
            <Manifesto key={i} seat={cfg.seats[i]} tu={i === me && cfg.mode !== 'local'} ricercato={ricercati[i]} quanti={list.length} k={k + (lato === 'dx' ? 3 : 0)} />
          ))}
        </div>
      </div>
    </div>
  )

  return (
    <div className={clsx('saloon fixed inset-0 z-50 select-none overflow-hidden', aperte ? 'is-aperto pointer-events-none' : 'cursor-pointer')} style={{ ['--ff' as string]: f }} onClick={apri} role="presentation">
      <i className="saloon-buio" />
      {anta(left, 'sx')}
      {anta(right, 'dx')}
      <div className="saloon-insegna">
        <i className="saloon-catena left-[16%]" />
        <i className="saloon-catena right-[16%]" />
        <b>{GAME_NAMES[cfg.game].name}</b>
        {solo && <small>Tutti contro tutti</small>}
      </div>
      <div className="saloon-conto">
        {conto && <Conto chi={conto.chi} n={conto.n} className="lavagnetta-largo" />}
        <p className="consiglio saloon-consiglio"><b>Lo sapevi?</b> {consiglio}</p>
      </div>
      <motion.span
        className="saloon-vs"
        initial={{ scale: 3.4, opacity: 0, rotate: -24 }}
        animate={aperte ? { scale: 1.7, opacity: 0, rotate: 8, y: '-34dvh' } : { scale: [3.4, 0.92, 1.06, 1], opacity: [0, 1, 1, 1], rotate: [-24, 0, 0, 0] }}
        transition={aperte ? { duration: 0.38 * f } : { delay: 0.32 * f, duration: 0.32 * f }}
      >
        VS
      </motion.span>
    </div>
  )
}

/** il manifesto inchiodato all'anta, con la faccia di chi gioca */
function Manifesto({ seat, tu, quanti, k, ricercato }: { seat: Seat; tu: boolean; /** c'è una taglia su di lui */ ricercato?: boolean; quanti: number; k: number }) {
  const b = bustoDi(seat)
  return (
    <div className={clsx('manifesto', quanti > 2 ? 'manifesto-s' : quanti > 1 && 'manifesto-m')} style={{ rotate: `${[-1.6, 1.4, 0.8, 1.7, -1.3, 2, -2][k % 7]}deg` }}>
      <i className="manifesto-chiodo" />
      {ricercato && <b className="manifesto-ricercato">Ricercato</b>}
      <img src={`${import.meta.env.BASE_URL}v2/busti/${b.id}.webp`} alt="" />
      <span>{seat.name}</span>
      {tu && <small>tu</small>}
      {ricercato && <small>taglia: {TAGLIA}</small>}
    </div>
  )
}

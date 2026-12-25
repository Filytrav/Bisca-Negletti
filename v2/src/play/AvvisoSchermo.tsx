import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { avvisoSchermo, giaDetto, segnaDetto, type Avviso } from '../core/schermo'
import type { GameId } from '../core/engine'
import { Button } from '../ui/Button'
import { conMomenti } from './pausa'

const misura = () => ({ w: window.innerWidth, h: window.innerHeight })
const alTocco = () => !!window.matchMedia?.('(pointer: coarse)').matches

/** il consiglio per lo schermo di adesso, o null se va tutto bene (o se è già stato letto) */
export function useAvvisoSchermo(game: GameId, giocatori: number) {
  const [m, setM] = useState(misura)
  const [letto, setLetto] = useState<Avviso | null>(null)
  /** chi ha girato il telefono perché glielo abbiamo detto noi, da quel lato non si sente dire altro */
  const [seguito, setSeguito] = useState<Avviso | null>(null)
  const detto = useRef<Avviso | null>(null)
  useEffect(() => {
    let t = 0
    const cambia = () => {
      clearTimeout(t)
      // mentre il telefono gira le misure ballano. E la tastiera aperta accorcia lo schermo: quella non conta
      t = window.setTimeout(() => {
        if (document.activeElement instanceof HTMLInputElement) return
        const nuova = misura()
        if (detto.current === (nuova.w > nuova.h ? 'di-lato' : 'in-piedi')) setSeguito(detto.current)
        setM(nuova)
      }, 250)
    }
    window.addEventListener('resize', cambia)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', cambia)
    }
  }, [])
  const a = avvisoSchermo(m.w, m.h, alTocco(), game, giocatori)
  const comeConsigliato = seguito === (m.w > m.h ? 'di-lato' : 'in-piedi')
  const avviso = a && a !== letto && !comeConsigliato && !giaDetto(a, game) ? a : null
  useEffect(() => {
    detto.current = avviso
  }, [avviso])
  const chiudi = () => {
    if (!a) return
    segnaDetto(a, game)
    setLetto(a)
  }
  return { avviso, chiudi }
}

const TESTI: Record<Avviso, { titolo: string; consiglio: string; tasto: string }> = {
  'di-lato': { titolo: 'Gira il telefono', consiglio: 'A questo tavolo siamo in tanti: di lato ci stiamo tutti comodi.', tasto: 'Gioco così' },
  'in-piedi': { titolo: 'Tienilo in piedi', consiglio: 'Di lato il tavolo resta piccolo: col telefono in piedi si vede molto meglio.', tasto: 'Gioco così' },
  piccolo: { titolo: 'Schermo piccolino', consiglio: 'Si gioca lo stesso, ma il tavolo sta stretto. Da un telefono più grande o dal computer si vede meglio.', tasto: 'Ho capito' },
  finestra: { titolo: 'Allarga la finestra', consiglio: 'Così il tavolo sta stretto: con la finestra più grande si vede tutto.', tasto: 'Gioco così' },
}

/** Lo schermo è stretto per questo tavolo: si dice cosa fare e che non è un difetto del gioco. Se si segue il consiglio, si chiude da solo. */
export function AvvisoSchermo({ avviso, onChiudi }: { avviso: Avviso; onChiudi: () => void }) {
  const t = TESTI[avviso]
  const gira = avviso === 'di-lato' || avviso === 'in-piedi'
  return (
    <div className="avviso-schermo fixed inset-0 z-[80] flex items-center justify-center bg-fondo-950/85 p-3" role="dialog" aria-modal="true" aria-labelledby="avviso-schermo">
      <motion.div className="pannello avviso-foglio" initial={conMomenti() ? { scale: 0.9, y: 24 } : false} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }}>
        <div className="avviso-figura" aria-hidden>
          <span className={clsx('telefonino', avviso === 'di-lato' && 'va-di-lato', avviso === 'in-piedi' && 'va-in-piedi', avviso === 'finestra' && 'e-finestra')}>
            <i /><i /><i />
          </span>
        </div>
        <div className="min-w-0">
          <h2 id="avviso-schermo" className="insegna font-display text-2xl leading-tight">{t.titolo}</h2>
          <p className="mt-1.5 text-sm leading-snug text-text">{t.consiglio}</p>
          <p className="mt-1.5 text-xs leading-snug text-muted">
            {gira && 'Se non gira, togli il blocco rotazione del telefono. '}
            {gira ? 'Restando così, qualche' : 'Qualche'} scritta può finire sopra a carte o facce: dipende dalle misure dello schermo, non è un errore.
          </p>
          <Button size="sm" variant={gira ? 'outline' : 'pieno'} className="mt-3 w-full" onClick={onChiudi}>{t.tasto}</Button>
        </div>
      </motion.div>
    </div>
  )
}

import { AnimatePresence, motion } from 'motion/react'
import { Hourglass, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { sfx } from '../core/fx'
import { GIORNO_S } from '../online/calma'
import { useAttimo } from '../online/attimo'
import { serverNow } from '../online/clock'
import { useTempo } from '../online/tempo'
import { Button } from '../ui/Button'

/** secondi che mancano a un'ora, ricontati finché non scade */
function useMancano(fine: number | null, adesso: () => number) {
  const conta = () => (fine === null ? 0 : Math.max(0, Math.ceil((fine - adesso()) / 1000)))
  const [s, setS] = useState(conta)
  useEffect(() => {
    setS(conta())
    if (fine === null) return
    const t = setInterval(() => setS(conta()), 250)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fine])
  return s
}
const orologio = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** "Un attimo": la partita è ferma per tutti. Sta sopra al tavolo ma sotto al menu di pausa, così le regole si possono leggere. */
export function AttimoSulTavolo() {
  const { attivo, riprendi } = useAttimo()
  const mancano = useMancano(attivo?.fine ?? null, serverNow)
  const acceso = !!attivo
  useEffect(() => {
    if (acceso) sfx('chat')
  }, [acceso])
  return (
    <AnimatePresence>
      {attivo && (
        <motion.div role="status" className="fixed inset-0 z-[35] flex items-center justify-center bg-fondo-950/70 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="pannello pannello-acceso w-full max-w-xs rounded-3xl p-5 text-center" initial={{ scale: 0.9, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }}>
            <Hourglass size={26} className="mx-auto text-oro" aria-hidden />
            <h2 className="mt-2 break-words font-display text-2xl leading-tight insegna">{attivo.mio ? 'Ti aspettano' : `${attivo.nome} torna subito`}</h2>
            <p className="tabular my-2 font-cifre text-4xl text-oro">{orologio(mancano)}</p>
            <p className="text-sm text-muted">{attivo.mio ? 'La partita è ferma per tutti. Riparte da sola quando il tempo finisce.' : 'La partita è ferma per tutti, e nessuno perde tempo.'}</p>
            {riprendi && <Button className="mt-4 w-full" onClick={riprendi}>Eccomi, si riparte</Button>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Nella barra in alto: quanto resta a chi è di turno, se chi ospita ha messo un tempo. */
export function OrologioMossa() {
  const { fine, mio, scaduto, pieno } = useTempo()
  const mancano = Math.min(pieno ?? Infinity, useMancano(fine, Date.now))
  const poco = fine !== null && mancano <= 10
  useEffect(() => {
    if (poco && mio && mancano > 0) sfx(mancano <= 5 ? 'tickUrgent' : 'tick')
  }, [poco, mio, mancano])
  useEffect(() => {
    if (!scaduto) return
    const t = setTimeout(() => useTempo.setState({ scaduto: null }), 3500)
    return () => clearTimeout(t)
  }, [scaduto])
  return (
    <>
      {/* con calma ci sono giorni: qui non serve */}
      {fine !== null && (pieno ?? 0) < GIORNO_S && (
        <span role="timer" aria-label={`${mio ? 'Ti restano' : 'Gli restano'} ${mancano} secondi`} className={clsx('tabular flex items-center gap-1 rounded-full border px-1.5 py-1 font-cifre text-xs', poco ? 'border-suo text-suo' : 'border-white/20 text-muted')}>
          <Timer size={13} className="max-[389px]:hidden" /> {orologio(mancano)}
        </span>
      )}
      {scaduto && (
        <span role="status" className="pointer-events-none fixed inset-x-0 top-[calc(3.6rem*var(--hud,1))] z-40 flex justify-center px-3">
          <span className="rounded-full border border-suo/60 bg-fondo-950/95 px-4 py-1.5 text-sm text-text">Tempo finito: per {scaduto} gioca un bot</span>
        </span>
      )}
    </>
  )
}

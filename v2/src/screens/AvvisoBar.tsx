import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { avvisoVivo, CHIUSO, useBar } from '../core/bar'
import { sfx } from '../core/fx'
import { Biglietto } from '../ui/Biglietto'
import { useScenaLibera } from '../ui/useScenaLibera'

/** com'era il bar all'avvio. Sta qui fuori perché a ogni cambio di pagina il componente riparte da capo */
let allAvvio: number | null | undefined

/**
 * L'avviso di chi tiene il bar per chi ha già il gioco aperto e non è nel menu (lì c'è la fascia, vedi EventBand).
 * Aspetta la fine della partita, si vede una volta sola e se ne va anche da sé.
 */
export default function AvvisoBar() {
  const menu = useLocation().pathname === '/'
  const avviso = useBar((s) => avvisoVivo(s))
  const chiuso = useBar((s) => (s.capo ? null : s.chiuso))
  const usciti = useBar((s) => s.usciti)
  // chi ha aperto il gioco col bar già chiuso lo legge nel menu: qui si dice solo quando chiude mentre si è dentro
  if (allAvvio === undefined) allAvvio = chiuso
  const adesso = chiuso && chiuso !== allAvvio ? { id: `chiuso-${chiuso}`, testo: `${CHIUSO}. Chi sta giocando finisce con calma.` } : null
  const cosa = !menu ? [adesso, avviso?.aperto ? avviso : null].find((x) => x && !usciti.includes(x.id)) : undefined
  const id = cosa?.id
  const mostra = useScenaLibera(!!cosa)
  const via = () => id && useBar.setState((s) => ({ usciti: [...s.usciti, id].slice(-6) }))
  // chiuso con la X è letto: sparisce anche dal menu
  const chiudi = () => { via(); if (id && id === avviso?.id) useBar.setState({ visto: id }) }
  useEffect(() => {
    if (!mostra || !id) return
    sfx('chat')
    const t = setTimeout(via, 12_000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostra, id])
  return (
    <AnimatePresence>
      {mostra && cosa && (
        <motion.div key={cosa.id} role="status" className="fixed inset-x-6 top-[max(0.9rem,env(safe-area-inset-top))] z-[79] mx-auto max-w-sm" initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -90, opacity: 0 }}>
          <Biglietto onChiudi={chiudi}><p className="[overflow-wrap:anywhere]">{cosa.testo}</p></Biglietto>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

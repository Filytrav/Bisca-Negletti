import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { avvisoVivo, CHIUSO, useBar } from '../core/bar'
import { sfx } from '../core/fx'
import { Biglietto } from '../ui/Biglietto'
import { useScenaLibera } from '../ui/useScenaLibera'

/**
 * L'avviso di chi tiene il bar per chi ha già il gioco aperto e non è nel menu (lì c'è la fascia, vedi EventBand).
 * Aspetta la fine della partita, si vede una volta sola e se ne va anche da sé.
 */
export default function AvvisoBar() {
  const menu = useLocation().pathname === '/'
  const avviso = useBar((s) => avvisoVivo(s))
  const chiuso = useBar((s) => (s.capo ? null : s.chiuso))
  const [detti, setDetti] = useState<string[]>([])
  // chi ha aperto il gioco col bar già chiuso lo legge nel menu: qui si dice solo quando chiude mentre si è dentro
  const prima = useRef(chiuso)
  const adesso = chiuso && chiuso !== prima.current ? { id: `chiuso-${chiuso}`, testo: `${CHIUSO}. Chi sta giocando finisce con calma.` } : null
  const cosa = !menu ? [adesso, avviso?.aperto ? avviso : null].find((x) => x && !detti.includes(x.id)) : undefined
  const id = cosa?.id
  const mostra = useScenaLibera(!!cosa)
  const via = () => id && setDetti((l) => [...l, id])
  useEffect(() => {
    if (!mostra || !id) return
    sfx('chat')
    const t = setTimeout(() => setDetti((l) => [...l, id]), 12_000)
    return () => clearTimeout(t)
  }, [mostra, id])
  return (
    <AnimatePresence>
      {mostra && cosa && (
        <motion.div key={cosa.id} role="status" className="fixed inset-x-6 top-[max(0.9rem,env(safe-area-inset-top))] z-[79] mx-auto max-w-sm" initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -90, opacity: 0 }}>
          <Biglietto onChiudi={via}><p className="[overflow-wrap:anywhere]">{cosa.testo}</p></Biglietto>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

import { AnimatePresence, motion } from 'motion/react'
import { Megaphone, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { avvisoVivo, CHIUSO, useBar } from '../core/bar'
import { sfx } from '../core/fx'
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
        <motion.div key={cosa.id} role="status" className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[79] mx-auto flex max-w-md items-center gap-3 rounded-3xl border border-oro/60 bg-fondo-900/95 py-2 pl-4 pr-2 text-sm shadow-[0_6px_16px_rgb(0_0_0/0.45)]" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }}>
          <Megaphone size={20} className="shrink-0 text-oro" aria-hidden />
          <p className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">{cosa.testo}</p>
          <button aria-label="Chiudi l’avviso" onClick={via} className="flex h-10 w-10 shrink-0 items-center justify-center text-muted"><X size={18} /></button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

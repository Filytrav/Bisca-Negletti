import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Eye } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CardId } from '../core/cards'
import { sfx } from '../core/fx'
import { CardView } from '../ui/CardView'
import type { Seat } from './useMatch'

/** Il conto delle prese accanto al mazzetto. Su quello di chi ha preso per ultimo c'è un occhio: toccandolo si rivede l'ultima presa. */
export function Mazzetto({ mie, presa, seats, viewer, children }: { mie: boolean; /** l'ultima presa, se è di questo mazzetto */ presa?: { cards: { player: number; card: CardId }[]; winner: number } | null; seats: Seat[]; viewer: number; children: React.ReactNode }) {
  const [aperta, setAperta] = useState(false)
  // finché la si guarda la partita va avanti: se arriva una presa nuova questa si chiude
  const chiave = presa?.cards.map((c) => c.card).join()
  useEffect(() => setAperta(false), [chiave])
  useEffect(() => {
    if (!aperta) return
    const t = setTimeout(() => setAperta(false), 6000)
    return () => clearTimeout(t)
  }, [aperta])
  const colore = clsx('mazzetto', mie ? 'mazzetto-blu' : 'mazzetto-rosa')
  if (!presa) return <span className={colore}>{children}</span>
  const nome = (p: number) => (p === viewer ? 'Tu' : seats[p]?.name)
  return (
    <>
      <button
        data-ultima-presa
        aria-label="Rivedi l’ultima presa"
        className={clsx(colore, 'pointer-events-auto relative !flex items-center gap-1 after:absolute after:-inset-3')}
        onClick={() => {
          sfx('flip')
          setAperta(!aperta)
        }}
      >
        {children} <Eye size={13} aria-hidden />
      </button>
      {createPortal(
        <AnimatePresence>
          {aperta && (
            <motion.div className="fixed inset-0 z-[55] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={() => setAperta(false)}>
              <div role="dialog" aria-label="Ultima presa" className="pannello pannello-acceso rounded-3xl px-4 py-3 text-center">
                <p className="mb-2 font-display text-lg insegna">Ultima presa</p>
                <div className="flex justify-center gap-2">
                  {presa.cards.map((c) => (
                    <div key={c.card} className="flex w-[72px] flex-col items-center gap-1">
                      <CardView card={c.card} width={68} highlight={c.player === presa.winner ? 'gold' : null} />
                      <span className={clsx('w-full truncate text-xs', c.player === presa.winner ? 'font-semibold text-oro' : 'text-muted')}>{nome(c.player)}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-sm text-muted">{presa.winner === viewer ? 'L’hai presa tu' : `L’ha presa ${seats[presa.winner]?.name}`}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}

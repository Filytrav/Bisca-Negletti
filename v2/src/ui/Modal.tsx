import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  footer?: React.ReactNode
}

/** Finestra sopra a tutto. Sta in fondo alla pagina (portale): dentro un riquadro animato finirebbe sotto ai riquadri vicini. */
export function Modal({ open, onClose, title, children, footer }: ModalProps) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="ingrandita relative flex max-h-full w-full max-w-md flex-col"
            initial={{ y: 60, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 40, scale: 0.96, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
            {/* contenuto lungo: scorre dentro la finestra, titolo e X restano fermi */}
            <div className="pannello pannello-acceso flex max-h-full min-h-0 flex-col rounded-3xl p-5 [@media(max-height:620px)]:p-4">
              <div className="mb-4 [@media(max-height:620px)]:mb-2 flex shrink-0 items-center justify-between gap-4">
                <h2 id={titleId} className="min-w-0 break-words font-display text-2xl insegna [@media(max-height:620px)]:text-lg">
                  {title}
                </h2>
                <button onClick={onClose} aria-label="Chiudi" className="rounded-full p-1.5 text-muted hover:bg-white/10 hover:text-text">
                  <X size={20} />
                </button>
              </div>
              <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2 text-text/90">{children}</div>
              {footer && <div className="mt-5 flex shrink-0 justify-end gap-2">{footer}</div>}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

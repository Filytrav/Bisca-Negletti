import { Flag } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { flushReports, sendReport } from '../online/reports'

const TEXT = { mandata: 'Segnalato, grazie!', 'in attesa': 'Salvato: parte appena torna la rete', errore: 'Non sono riuscito a salvarla' }

/** Linguetta sul bordo sinistro, sopra a tutto (anche al riepilogo): un tocco e la segnalazione parte. */
export default function ReportButton() {
  const [msg, setMsg] = useState<keyof typeof TEXT | null>(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef(0)
  useEffect(() => {
    const go = () => void flushReports()
    go()
    window.addEventListener('online', go)
    return () => {
      window.removeEventListener('online', go)
      clearTimeout(timer.current)
    }
  }, [])
  const tap = async () => {
    if (busy) return
    setBusy(true)
    const r = await sendReport().catch(() => 'errore' as const)
    setBusy(false)
    setMsg(r)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 2200)
  }
  return createPortal(
    <div data-report className="pointer-events-none fixed left-0 top-[42%] z-[95] flex items-center gap-2">
      <button onClick={tap} disabled={busy} aria-label="Segnala un problema in questa schermata" className="pointer-events-auto flex h-12 w-10 items-center">
        <span className={`flex h-10 w-6 items-center justify-center rounded-r-xl border border-l-0 border-neon-gold/60 bg-night-950/80 text-neon-gold ${busy ? 'animate-pulse' : 'opacity-70'}`}>
          <Flag size={13} />
        </span>
      </button>
      <AnimatePresence>
        {msg && (
          <motion.p role="status" className="rounded-xl border border-neon-gold/50 bg-night-950 px-3 py-2 text-sm text-text" initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ opacity: 0 }}>
            {TEXT[msg]}
          </motion.p>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}

import { Flag, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { addNote, buildReport, flushReports, NOTE_MAX, sendReport, type ReportEntry } from '../online/reports'
import { Button } from './Button'

const TEXT = { mandata: 'Segnalato, grazie!', 'in attesa': 'Salvato: parte appena torna la rete', errore: 'Non sono riuscito a salvarla' }
/** se non si scrive niente il riquadro si chiude da solo */
const IDLE_MS = 9000

/**
 * Linguetta sul bordo sinistro, sopra a tutto (anche al riepilogo): un tocco e la segnalazione parte.
 * Poi, se si vuole, si scrive cosa non va: la descrizione si aggiunge alla stessa segnalazione.
 */
export default function ReportButton() {
  const [msg, setMsg] = useState<keyof typeof TEXT | null>(null)
  const [busy, setBusy] = useState(false)
  /** segnalazione appena fatta, a cui si può aggiungere la descrizione */
  const [entry, setEntry] = useState<ReportEntry | null>(null)
  const [note, setNote] = useState('')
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
  const later = (fn: () => void, ms: number) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(fn, ms)
  }
  const close = () => {
    clearTimeout(timer.current)
    setEntry(null)
    setMsg(null)
  }
  const tap = async () => {
    if (busy) return
    setBusy(true)
    try {
      // la schermata si legge adesso, prima che il riquadro la copra
      const e = buildReport()
      setNote('')
      setMsg(null)
      setEntry(e)
      later(close, IDLE_MS)
      setMsg(await sendReport(e))
    } catch {
      setEntry(null)
      setMsg('errore')
      later(close, 2500)
    }
    setBusy(false)
  }
  const send = async () => {
    if (!entry || !note.trim()) return close()
    const e = entry
    setEntry(null)
    setMsg(await addNote(e, note).catch(() => 'errore' as const))
    later(close, 2500)
  }
  return createPortal(
    <div data-report onKeyDown={(e) => e.stopPropagation()}>
      <button onClick={tap} disabled={busy} aria-label="Segnala un problema in questa schermata" className="fixed left-0 top-[42%] z-[95] flex h-12 w-10 items-center">
        <span className={`flex h-10 w-6 items-center justify-center rounded-r-xl border border-l-0 border-neon-gold/60 bg-night-950/80 text-neon-gold ${busy ? 'animate-pulse' : 'opacity-70'}`}>
          <Flag size={13} />
        </span>
      </button>
      <AnimatePresence>
        {(entry || msg) && (
          // in alto: sul telefono la tastiera copre la parte bassa
          <motion.div className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[96] mx-auto max-w-sm rounded-2xl border border-neon-gold/60 bg-night-950 p-3 text-text shadow-lg" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }}>
            <div className="flex items-start justify-between gap-2">
              <p role="status" className="text-sm font-semibold">{msg ? TEXT[msg] : 'Salvo la schermata…'}</p>
              <button onClick={close} aria-label="Chiudi" className="-m-1 p-1 text-muted">
                <X size={18} />
              </button>
            </div>
            {entry && (
              <form
                className="mt-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  void send()
                }}
              >
                <label className="block text-xs text-muted">
                  Cosa non va? Se vuoi, scrivilo in breve
                  <textarea
                    value={note}
                    maxLength={NOTE_MAX}
                    rows={2}
                    placeholder="Es. la carta è rimasta sul tavolo"
                    onFocus={() => clearTimeout(timer.current)}
                    onChange={(e) => {
                      clearTimeout(timer.current)
                      setNote(e.target.value)
                    }}
                    className="mt-1 block w-full resize-none rounded-xl border border-white/20 bg-night-900 px-3 py-2 text-base text-text placeholder:text-muted/50 focus:border-neon-gold focus:outline-none"
                  />
                </label>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] text-muted">{note.length}/{NOTE_MAX}</span>
                  <Button type="submit" size="sm" disabled={!note.trim()}>Invia</Button>
                </div>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}

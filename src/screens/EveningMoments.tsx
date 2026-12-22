import { motion } from 'motion/react'
import { Share2 } from 'lucide-react'
import { useState } from 'react'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import type { bestMoments } from '../core/moments'
import { MOMENTS } from '../core/moments'
import { Button } from '../ui/Button'
import { shareEvening } from './shareEvening'

/** Fine serata: i colpi migliori, con l'immagine da mandare agli amici. */
export function EveningMoments({ title, headline, moments, names, wins }: { title: string; headline: string; moments: ReturnType<typeof bestMoments>; /** nomi veri dei posti */ names: string[]; wins: number[] }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const share = async () => {
    setBusy(true)
    setNote(null)
    try {
      const how = await shareEvening({ title, headline, moments, names, wins })
      if (how === 'saved') setNote('Immagine salvata: la trovi nei download.')
    } catch {
      setNote('Non sono riuscito a creare l’immagine, riprova.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="mt-8" aria-label="Momenti della serata">
      {moments.length > 0 && (
        <>
          <h2 className="text-center font-display text-xl text-neon-gold">Momenti della serata</h2>
          <ol className="mt-3 space-y-2">
            {moments.map((m, i) => (
              <motion.li key={`${m.idx}-${m.k}-${m.s.join()}`} className="flex items-center gap-3 rounded-2xl border border-neon-gold/40 bg-neon-gold/5 px-3 py-2.5" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.15 }}>
                <img src={coverUrl(m.game)} alt={GAME_NAMES[m.game].classic} className="h-11 w-14 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{MOMENTS[m.k].title}</p>
                  <p className="text-xs text-muted">
                    <span className="text-text">{m.s.map((s) => names[s]).join(' e ')}</span>: {MOMENTS[m.k].text(m.v)}
                  </p>
                </div>
              </motion.li>
            ))}
          </ol>
        </>
      )}
      <div className="mt-4 flex flex-col items-center gap-2">
        <Button icon={<Share2 size={16} />} onClick={share} disabled={busy}>
          {busy ? 'Preparo l’immagine…' : 'Condividi la serata'}
        </Button>
        {note && <p role="status" className="text-xs text-muted">{note}</p>}
      </div>
    </section>
  )
}

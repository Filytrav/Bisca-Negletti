import clsx from 'clsx'
import { motion } from 'motion/react'
import { Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import type { bestMoments } from '../core/moments'
import { MOMENTS } from '../core/moments'
import { sfx } from '../core/fx'
import { useRicordi } from '../core/ricordi'
import { Button } from '../ui/Button'
import { shareEvening } from './shareEvening'

type Colpo = ReturnType<typeof bestMoments>[number]
export const chiaveColpo = (m: Colpo) => `${m.idx}-${m.k}-${m.s.join('.')}`
/** il più votato (a pari voti quello più in alto); senza voti non c'è */
export function piuVotato(moments: Colpo[], voti: string[]): Colpo | undefined {
  const n = (m: Colpo) => voti.filter((v) => v === chiaveColpo(m)).length
  return moments.reduce<Colpo | undefined>((a, m) => (n(m) > (a ? n(a) : 0) ? m : a), undefined)
}
/** il voto sul colpo più bello: uno a testa, si può cambiare. Passa dalla stanza (Room.tsx) */
export interface Voto {
  /** questa serata, per non appendere due foto */
  id: string
  /** i voti di chi è seduto, e il mio */
  voti: string[]
  mio?: string
  vota: (chiave: string) => void
  /** il mio posto: -1 se guardo */
  io: number
}

/** Fine serata: i colpi migliori, con l'immagine da mandare agli amici. */
export function EveningMoments({ title, headline, moments, names, wins, voto }: { title: string; headline: string; moments: ReturnType<typeof bestMoments>; /** nomi veri dei posti */ names: string[]; wins: number[]; voto?: Voto }) {
  const vinto = voto && moments.length > 1 ? piuVotato(moments, voto.voti) : undefined
  const primo = vinto && chiaveColpo(vinto)
  // il colpo della serata finisce sul muro dei ricordi di tutti: se i voti cambiano, cambia anche la foto
  useEffect(() => {
    if (!voto || !vinto || voto.io < 0) return
    const chi = vinto.s.map((s) => names[s]).join(' e ')
    useRicordi.getState().appendi({ id: voto.id, g: vinto.game, titolo: MOMENTS[vinto.k].title, testo: `Il colpo della serata: ${chi}, ${MOMENTS[vinto.k].text(vinto.v)}`, t: Date.now(), peso: 90, con: names.filter((_, i) => i !== voto.io) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primo])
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
          <h2 className="text-center font-display text-xl text-oro">Momenti della serata</h2>
          {voto && moments.length > 1 && <p className="mt-0.5 text-center text-sm text-muted">Vota il più bello: un tocco a testa</p>}
          <ol className="mt-3 space-y-2">
            {moments.map((m, i) => (
              <motion.li key={`${m.idx}-${m.k}-${m.s.join()}`} className="flex items-center gap-3 rounded-2xl border border-oro/40 bg-oro/5 px-3 py-2.5" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.15 }}>
                <img src={coverUrl(m.game)} alt={GAME_NAMES[m.game].classic} className="h-11 w-14 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{MOMENTS[m.k].title}</p>
                  <p className="text-xs text-muted">
                    <span className="text-text">{m.s.map((s) => names[s]).join(' e ')}</span>: {MOMENTS[m.k].text(m.v)}
                  </p>
                </div>
                {voto && moments.length > 1 && (() => {
                  const k = chiaveColpo(m), n = voto.voti.filter((v) => v === k).length, mio = voto.mio === k
                  return (
                    <button aria-pressed={mio} aria-label={`Vota ${MOMENTS[m.k].title}, adesso ${n === 1 ? '1 voto' : `${n} voti`}`} onClick={() => { sfx('tap'); voto.vota(k) }} className={clsx('min-h-11 shrink-0 rounded-2xl border px-3 text-sm font-semibold transition', mio ? 'border-oro bg-oro text-fondo-950' : 'border-oro/50 text-text')}>
                      {n === 1 ? '1 voto' : `${n} voti`}
                    </button>
                  )
                })()}
              </motion.li>
            ))}
          </ol>
          {vinto && <p className="mt-3 text-center text-sm" role="status">Il colpo della serata: <b className="text-oro">{MOMENTS[vinto.k].title}</b>. Va nel muro dei ricordi di tutti.</p>}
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

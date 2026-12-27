import clsx from 'clsx'
import { motion } from 'motion/react'
import { Coffee, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { useSettings } from '../core/settings'
import { quantoManca, useCalme, type Calma } from '../online/calma'
import { serverNow } from '../online/clock'
import { firebaseEnabled } from '../online/config'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

/** Partite con calma nel menu: a chi tocca, e quanto tempo resta. Senza partite non carica niente. */
export function useSegueCalme() {
  const codici = useSettings((s) => Object.keys(s.calme).sort().join())
  useEffect(() => {
    if (!firebaseEnabled || !codici) return useCalme.setState({ lista: null })
    let off = () => {}
    let via = false
    import('../online/segueCalme').then((m) => via || (off = m.segueCalme(codici.split(',')))).catch(console.error)
    return () => {
      via = true
      off()
    }
  }, [codici])
}

const nome = (c: Calma) => `${c.poteri ? '⚡ ' : ''}${GAME_NAMES[c.game].classic}`
const conChi = (c: Calma) => (c.con.length ? `con ${c.con.join(', ')}` : 'ancora da soli')

function dice(c: Calma) {
  const resta = c.scade ? c.scade - serverNow() : 0
  switch (c.stato) {
    case 'tua': return resta > 0 ? `Tocca a te, hai ${quantoManca(resta)}` : 'Tocca a te, il tempo è scaduto'
    case 'altri': return `Tocca a ${c.chi}, ha ${quantoManca(resta)}`
    case 'scaduta': return `Tempo scaduto per ${c.chi}: aprila e gioca un bot`
    case 'bot': return `Tocca a ${c.chi}: aprila e gioca`
    case 'attesa': return c.liberi ? (c.liberi === 1 ? 'Manca 1 posto' : `Mancano ${c.liberi} posti`) : 'Ci siete tutti: si può partire'
    case 'finita': return c.rivincita?.length ? `Finita. ${c.rivincita.join(' e ')} ${c.rivincita.length > 1 ? 'vogliono' : 'vuole'} la rivincita` : c.tocca ? 'Finita: guarda com’è andata' : 'Finita'
  }
}

/** La riga nel menu, solo quando c'è qualcosa da fare. */
export function CalmeRow() {
  const tocca = useCalme((s) => s.lista)?.filter((c) => c.tocca) ?? []
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  if (!tocca.length) return null
  const una = tocca.length === 1 ? tocca[0] : null
  return (
    <>
      <motion.div className="pannello pannello-acceso relative flex items-center gap-3 overflow-hidden rounded-3xl p-3" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
        <img src={coverUrl(tocca[0].game)} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover max-[359px]:hidden" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-cifre text-[11px] uppercase tracking-widest text-oro"><Coffee size={13} aria-hidden /> Con calma</p>
          <p className="line-clamp-2 font-display leading-tight">{una ? nome(una) : `${tocca.length} partite ti aspettano`}</p>
          <p className="line-clamp-2 text-xs text-muted">{una ? `${dice(una)} · ${conChi(una)}` : [...new Set(tocca.map((c) => GAME_NAMES[c.game].classic))].join(', ')}</p>
        </div>
        <Button size="sm" onClick={() => (una ? navigate(`/stanza/${una.code}`) : setOpen(true))}>{una ? 'Apri' : 'Vedi'}</Button>
      </motion.div>
      <CalmeModal open={open} onClose={() => setOpen(false)} />
    </>
  )
}

export function CalmeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const lista = useCalme((s) => s.lista)
  const navigate = useNavigate()
  const [lascio, setLascio] = useState<string | null>(null)
  const lascia = (code: string) => {
    setLascio(null)
    import('../online/segueCalme').then((m) => m.lasciaCalma(code)).catch(console.error)
  }
  return (
    <Modal open={open} onClose={onClose} title="Partite con calma">
      {!lista ? (
        <p className="text-muted">Cerco le tue partite…</p>
      ) : !lista.length ? (
        <p className="text-sm text-muted">Nessuna partita aperta.</p>
      ) : (
        <ul className="space-y-2">
          {lista.map((c) => (
            <li key={c.code} className={clsx('rounded-2xl border p-2', c.tocca ? 'border-oro/70 bg-oro/10' : 'border-filo/30 bg-fondo-900/60')}>
              <div className="flex items-center gap-3">
                <img src={coverUrl(c.game)} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-tight">{nome(c)}</p>
                  <p className="line-clamp-2 text-xs text-muted">{conChi(c)}</p>
                  <p className={clsx('text-xs', c.tocca ? 'text-oro' : 'text-muted')}>{dice(c)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <Button size="sm" variant={c.tocca ? undefined : 'outline'} onClick={() => navigate(`/stanza/${c.code}`)}>Apri</Button>
                  <button onClick={() => setLascio(c.code)} aria-label={`Lascia ${nome(c)} ${conChi(c)}`} className="flex min-h-8 items-center gap-1 px-2 text-xs text-muted hover:underline"><LogOut size={12} /> Lascia</button>
                </div>
              </div>
              {lascio === c.code && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-sm">
                  <span>{c.stato === 'attesa' || c.stato === 'finita' ? 'La togli dall’elenco?' : 'Al tuo posto continua un bot.'}</span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="danger" onClick={() => lascia(c.code)}>Lascia</Button>
                    <Button size="sm" onClick={() => setLascio(null)}>Resta</Button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

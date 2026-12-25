import { Play } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { loadReplays } from '../core/replays'
import { daAppendere, useRicordi, type Ricordo } from '../core/ricordi'
import { totalsOf, useStats } from '../core/stats'
import { Medal } from '../play/common'
import { conMomenti } from '../play/pausa'
import { suono } from '../tre/momenti/suoni'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { Modal } from '../ui/Modal'
import { TrophyCup, trophyKind } from '../ui/TrophyCup'
import { allItems } from './TrophyCabinet'

const POSTI = 6
const STORTE = [-5, 3.5, -2.5, 4.5, -3.5, 2.5]
const giorno = (t: number) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })

/** Il muro dei ricordi: le foto dei miei colpi migliori appese alla bacheca del bar, con la coppa più bella e le ultime medaglie. */
export function MuroRicordi() {
  const { l, scatta, stacca } = useRicordi()
  const t = totalsOf(useStats())
  const [aperta, setAperta] = useState<Ricordo | null>(null)
  const salvate = useMemo(loadReplays, [])
  // chi aveva già giocato trova subito le foto delle ultime partite
  useEffect(() => scatta(salvate), [salvate, scatta])
  const foto = useMemo(() => daAppendere(l, POSTI), [l])
  const coppa = allItems(t).flatMap((x) => (x.type === 'coppa' ? [x.t] : [])).sort((a, b) => a.place - b.place || b.date - a.date)[0]
  const medaglie = Object.entries(t.unlocked ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => id)
  const viva = useMemo(conMomenti, [])
  useEffect(() => {
    if (!viva) return
    const suoni = foto.map((_, i) => setTimeout(() => suono('scatto'), 180 + i * 170))
    return () => suoni.forEach(clearTimeout)
    // solo quando si entra: staccare una foto non rifà i suoni
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const rivedi = aperta && salvate.some((x) => x.id === aperta.id)
  return (
    <section className="muro mt-6" data-viva={viva || undefined} aria-label="Il muro dei ricordi">
      <h2 className="muro-targa">Il muro dei ricordi</h2>
      <div className="muro-foto">
        {foto.map((r, i) => (
          <button key={r.id} onClick={() => setAperta(r)} className="polaroid" style={{ '--g': `${STORTE[i]}deg`, '--i': i } as React.CSSProperties}>
            <Scatto r={r} />
            <span>{r.titolo}</span>
          </button>
        ))}
        {foto.length < 2 && (
          <p className="polaroid polaroid-vuota" style={{ '--g': `${foto.length ? 3 : -3}deg`, '--i': 1 } as React.CSSProperties}>
            <i>Qui c’è posto</i>
            <span>Fai un bel colpo e la foto la scatta il barista</span>
          </p>
        )}
      </div>
      {(coppa || medaglie.length > 0) && (
        <div className="muro-mensola">
          {coppa && <Link to="/profilo?scheda=trofei" aria-label={`Coppa: ${coppa.name}`}><TrophyCup kind={trophyKind(coppa)} color={coppa.color} emblem={coppa.emblem} place={coppa.place} size={84} /></Link>}
          {medaglie.map((id) => <Medal key={id} id={id} size={52} />)}
        </div>
      )}
      <Modal open={!!aperta} onClose={() => setAperta(null)} title={aperta?.titolo ?? ''}>
        {aperta && (
          <div className="flex flex-col items-center gap-4 pb-1">
            <div className="polaroid polaroid-grande" style={{ '--g': '-2deg' } as React.CSSProperties}>
              <Scatto r={aperta} grande />
              <span>{aperta.testo}</span>
            </div>
            <p className="text-center text-sm text-muted">{GAME_NAMES[aperta.g].classic} con {aperta.con.join(', ')}<br />{giorno(aperta.t)}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {rivedi && <Link to={`/replay/${encodeURIComponent(aperta.id)}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-neon-gold px-5 text-sm font-semibold text-neon-gold"><Play size={15} /> Rivedi la partita</Link>}
              <Button size="sm" variant="ghost" onClick={() => { stacca(aperta.id); setAperta(null) }}>Stacca la foto</Button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  )
}
/** quello che si vede nella foto: le carte del colpo sul tavolo, o la copertina del gioco */
function Scatto({ r, grande }: { r: Ricordo; grande?: boolean }) {
  const k = grande ? 1.7 : 1, n = r.carte?.length ?? 0
  return (
    <span className="scatto">
      <img src={coverUrl(r.g)} alt="" loading="lazy" className={n ? 'scatto-fondo' : undefined} />
      {r.carte?.map((c, i) => (
        <i key={i} style={{ left: `${50 + (i - (n - 1) / 2) * (n > 3 ? 19 : 24)}%`, top: i === n - 1 ? '56%' : '46%', rotate: `${(i - (n - 1) / 2) * 9}deg` }}>
          <CardView card={c} width={34 * k} />
        </i>
      ))}
    </span>
  )
}

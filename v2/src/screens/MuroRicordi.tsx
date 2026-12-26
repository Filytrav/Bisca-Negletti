import { Play, Share2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { loadReplays, type Replay } from '../core/replays'
import { useConti, type Taglia } from '../core/conti'
import { nomeDi, RICERCATI, TAGLIA, type Chi } from '../core/dialoghi'
import { daAppendere, useRicordi, type Ricordo } from '../core/ricordi'
import { totalsOf, useStats } from '../core/stats'
import { Medal } from '../play/common'
import { conMomenti } from '../play/pausa'
import { suono } from '../tre/momenti/suoni'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { Condividi } from '../ui/Condividi'
import { Modal } from '../ui/Modal'
import { TrophyCup, trophyKind } from '../ui/TrophyCup'
import { allItems } from './TrophyCabinet'

const POSTI = 6
const STORTE = [-5, 3.5, -2.5, 4.5, -3.5, 2.5]
const giorno = (t: number) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })

/** Il muro dei ricordi: le foto dei miei colpi migliori appese alla bacheca del bar, con la coppa più bella e le ultime medaglie. */
export function MuroRicordi() {
  const { l, scatta, stacca } = useRicordi()
  const { taglie, presi } = useConti()
  const cercati = (Object.entries(taglie) as [Chi, Taglia][]).sort((a, b) => a[1].t - b[1].t)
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
  const rivedi = aperta && salvate.find((x) => x.id === aperta.id)
  const [condivido, setCondivido] = useState<Replay | null>(null)
  return (
    <section className="muro mt-6" data-viva={viva || undefined} aria-label="Il muro dei ricordi">
      <h2 className="muro-targa">Il muro dei ricordi</h2>
      {(cercati.length > 0 || presi > 0) && (
        <div className="muro-ricercati">
          {cercati.map(([chi, x], i) => <Ricercato key={chi} chi={chi} x={x} i={i} />)}
          {presi > 0 && <p className="muro-presi">{presi === 1 ? 'Una taglia riscossa' : `${presi} taglie riscosse`}</p>}
        </div>
      )}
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
              {rivedi && <Link to={`/replay/${encodeURIComponent(aperta.id)}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-oro px-5 text-sm font-semibold text-oro"><Play size={15} /> Rivedi la partita</Link>}
              {rivedi && <Button size="sm" variant="ghost" icon={<Share2 size={15} />} onClick={() => { setAperta(null); setCondivido(rivedi) }}>Condividi</Button>}
              <Button size="sm" variant="ghost" onClick={() => { stacca(aperta.id); setAperta(null) }}>Stacca la foto</Button>
            </div>
          </div>
        )}
      </Modal>
      <Condividi r={condivido} onClose={() => setCondivido(null)} />
    </section>
  )
}
/** chi mi batte sempre: resta appeso finché non lo batto. Toccandolo si va a sfidarlo */
function Ricercato({ chi, x, i }: { chi: Chi; x: Taglia; i: number }) {
  const gioco = x.g === 'tombola' || x.g === 'intesa' ? 'briscola' : x.g
  return (
    <Link to={`/gioco/${gioco}`} state={{ sfida: chi }} className="ricercato" style={{ '--g': `${[-2, 1.6, -1.2][i % 3]}deg`, '--i': i } as React.CSSProperties} aria-label={`${nomeDi(chi)} è ricercato: sfidalo a ${GAME_NAMES[gioco].classic}`}>
      <b>Ricercato</b>
      <u><img src={`${import.meta.env.BASE_URL}v2/busti/bot-${chi}.webp`} alt="" loading="lazy" /></u>
      <strong>{nomeDi(chi)}</strong>
      <i>{RICERCATI[chi]}</i>
      <small>{x.n} vittorie di fila</small>
      <em>Taglia: {TAGLIA}</em>
      <span>Sfidalo</span>
    </Link>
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

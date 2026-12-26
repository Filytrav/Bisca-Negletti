import { ORO } from '../core/tinta'
import clsx from 'clsx'
import { Check, Lock } from 'lucide-react'
import { createPortal } from 'react-dom'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { achievementOf, GAME_ACHIEVEMENTS, PLATINUM, progressOf, progressRatio, totalsOf, useStats, type StatsSnapshot, type Tier } from '../core/stats'
import { Medal } from '../play/common'
import { Modal } from '../ui/Modal'
import { Showcase } from '../ui/Showcase'

const TIER_NAME: Record<Tier, string> = { bronzo: 'Bronzo', argento: 'Argento', oro: 'Oro', platino: 'Coppa d’oro' }
const TIER_COLOR: Record<Tier, string> = { bronzo: '#e3955a', argento: '#e6e9f0', oro: ORO, platino: '#f3ead8' }
const day = (t: number) => (t > 1 ? new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : null)

/**
 * Pop-up di una medaglia: grande, con la sua luce, come si ottiene, quando l'hai presa
 * e (se è di un gioco) le altre medaglie dello stesso gioco, toccabili.
 * Si apre sopra a tutto (anche sopra il riepilogo di fine partita).
 */
const ONE: Record<string, string> = { settimane: 'settimana', sfide: 'sfida', poteri: 'potere', pezzi: 'pezzo', vittorie: 'vittoria', medaglie: 'medaglia', scope: 'scopa', punti: 'punto', 'punti concessi': 'punto concesso', dame: 'dama', carte: 'carta', gettoni: 'gettone', bugiardi: 'bugiardo' }
/** Testo dell'avanzamento: "9 su 15 vittorie", "tuo record: 2 scope". */
export function progressText(id: string, t: StatsSnapshot, got: boolean) {
  const p = progressOf(id, t)
  if (!p) return null
  // con 1 il nome va al singolare: "0 su 1 settimana", "Tuo record: 1 scopa"
  const u = p.unit ? ` ${(p.record ? p.cur : p.goal) === 1 ? (ONE[p.unit] ?? p.unit) : p.unit}` : ''
  if (p.record) return p.cur === 0 && !p.lower ? (got ? null : 'Non ci sei ancora andato vicino') : `Tuo record: ${p.cur}${u}${got ? '' : p.lower ? ` (serve ${p.goal} o meno)` : ` su ${p.goal}`}`
  return got ? null : `${Math.min(p.cur, p.goal)} su ${p.goal}${u}`
}

/** Barra di avanzamento verso una medaglia (vuota se è già tua o non ha un conteggio). */
export function MedalProgress({ id, totals, got, className }: { id: string; totals: StatsSnapshot; got: boolean; className?: string }) {
  const p = progressOf(id, totals)
  const text = progressText(id, totals, got)
  if (!p || !text) return null
  const r = progressRatio(p)
  return (
    <div className={clsx('w-full', className)}>
      {!got && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-filo to-suo" style={{ width: `${Math.max(3, r * 100)}%` }} />
        </div>
      )}
      <p className="mt-1 text-[11px] text-muted">{text}</p>
    </div>
  )
}

export function MedalModal({ id, onClose, onPick, unlocked, totals }: { id: string | null; onClose: () => void; /** tocco su un'altra medaglia del gioco */ onPick?: (id: string) => void; /** medaglie di chi si guarda (default: le mie) */ unlocked?: Record<string, number>; /** statistiche di chi si guarda, per l'avanzamento (default: le mie) */ totals?: StatsSnapshot }) {
  const myTotals = totalsOf(useStats())
  const mine = myTotals.unlocked ?? {}
  const u = unlocked ?? mine
  const t = totals ?? (unlocked ? null : myTotals)
  const a = id ? achievementOf(id) : null
  const got = a ? u[a.id] : undefined
  const tier = a?.tier ?? 'oro'
  const color = a?.kind === 'impossibile' ? 'var(--suo)' : TIER_COLOR[tier]
  const siblings = a?.game ? [...GAME_ACHIEVEMENTS[a.game], PLATINUM[a.game]] : []
  const have = a?.game ? GAME_ACHIEVEMENTS[a.game].filter((m) => u[m.id]).length : 0

  return createPortal(
    // sopra a tutto, anche al riepilogo di fine partita
    <div className="relative z-[70]">
    <Modal open={!!a} onClose={onClose} title={a?.tier === 'platino' ? 'Coppa d’oro' : 'Medaglia'}>
      {a && (
        <div key={a.id} className="flex flex-col items-center text-center">
          <Showcase color={color} locked={!got} size={150}>
            <Medal id={a.id} size={150} locked={!got} />
          </Showcase>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
            {a.tier && (
              <span className="rounded-full border px-2 py-0.5 font-cifre text-[11px] uppercase tracking-widest" style={{ borderColor: `${color}99`, color }}>
                {TIER_NAME[a.tier]}
              </span>
            )}
            <span className="flex items-center gap-1 rounded-full border border-white/15 py-0.5 pl-0.5 pr-2 text-[11px] text-muted">
              {a.game ? <img src={coverUrl(a.game)} alt="" className="h-4 w-5 rounded-full object-cover" /> : null}
              {a.game ? GAME_NAMES[a.game].classic : a.limited === 'natale' ? 'Natale 2026' : a.kind === 'impossibile' ? 'Quasi impossibile' : a.limited ? 'Versione 1' : 'Generale'}
            </span>
          </div>
          <h3 className="mt-2 font-display text-2xl" style={{ color: got ? color : undefined }}>{a.title}</h3>
          <p className="mt-1 text-sm text-muted">{a.text}</p>
          <p className={clsx('mt-3 flex items-center gap-1.5 text-sm font-semibold', got ? 'text-mio' : 'text-muted')}>
            {got ? <Check size={16} /> : <Lock size={14} />}
            {got ? `Ottenuta${day(got) ? ` il ${day(got)}` : ''}` : 'Ancora da ottenere'}
          </p>
          {t && <MedalProgress id={a.id} totals={t} got={!!got} className="mt-2 max-w-[16rem] text-center" />}
          {a.tier === 'platino' && a.game && <p className="mt-1 text-xs text-suo">{got ? `Hai sbloccato la cornice ${GAME_NAMES[a.game].classic}: la trovi in Cornice.` : `Sblocca anche la cornice ${GAME_NAMES[a.game].classic}.`}</p>}

          {a.limited === 'uno' && got && <p className="mt-1 text-xs text-suo">C’è anche la sua cornice: la trovi in Cornice.</p>}

          {siblings.length > 0 && (
            <div className="mt-4 w-full rounded-2xl bg-fondo-950/50 p-3">
              <p className="mb-2 font-cifre text-[11px] uppercase tracking-widest text-muted">
                {GAME_NAMES[a.game!].classic} · {have}/{siblings.length - 1} verso la coppa d’oro
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {siblings.map((m) => (
                  <button key={m.id} onClick={() => onPick?.(m.id)} disabled={!onPick} aria-label={m.title} className={clsx('rounded-full p-0.5 transition', m.id === a.id && 'ring-2 ring-suo ring-offset-2 ring-offset-fondo-900')}>
                    <Medal id={m.id} size={m.tier === 'platino' ? 46 : 38} locked={!u[m.id]} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
    </div>,
    document.body,
  )
}

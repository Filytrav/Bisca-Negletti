import clsx from 'clsx'
import { PRONTE_MAX, sceglibili } from '../core/reazioni'
import { sfx } from '../core/fx'
import { ReactionIcon } from '../play/ReactionDock'

/** una reazione disegnata: lo sticker, o la frase nella sua nuvoletta */
function Una({ r, size }: { r: string; size: number }) {
  return r.startsWith('t:') ? <span className="text-balance text-center text-xs font-semibold leading-tight">{r.slice(2)}</span> : <ReactionIcon r={r} size={size} />
}

/** come le trovi in partita, nell'ordine in cui le hai scelte */
export function Pronte({ mie }: { mie: string[] }) {
  return (
    <div className="flex h-48 flex-col sm:max-lg:h-52 justify-center gap-2 rounded-3xl border-2 border-white/15 bg-fondo-900/80 px-3 lg:h-80 lg:gap-4">
      <p className="px-12 text-center text-xs sm:max-lg:pl-1 sm:max-lg:text-left text-muted">In partita le trovi per prime</p>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: PRONTE_MAX }, (_, i) => (
          <div key={i} className={clsx('flex h-16 items-center justify-center rounded-2xl px-1 lg:h-24', mie[i] ? 'bg-fondo-950/60' : 'border-2 border-dashed border-white/20')}>
            {mie[i] && <Una r={mie[i]} size={52} />}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Si toccano per metterle e toglierle. Quando sono già sei, la nuova prende il posto della più vecchia. */
export function ScegliReazioni({ mie, natale, onScelta }: { mie: string[]; natale: boolean; onScelta: (r: string[]) => void }) {
  const tocca = (r: string) => {
    if (mie.includes(r)) {
      // almeno una deve restare
      if (mie.length > 1) onScelta(mie.filter((x) => x !== r))
      return sfx('tap')
    }
    sfx('chips')
    onScelta([...mie, r].slice(-PRONTE_MAX))
  }
  const tutte = sceglibili(natale)
  const casella = (r: string, classe: string) => {
    const i = mie.indexOf(r)
    return (
      <button key={r} onClick={() => tocca(r)} aria-pressed={i >= 0} className={clsx('relative flex items-center justify-center rounded-2xl transition', classe, i >= 0 ? 'bg-oro/10 ring-2 ring-oro' : 'bg-fondo-950/40 hover:bg-fondo-950/70')}>
        <Una r={r} size={56} />
        {i >= 0 && <span className="tasto absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full font-display text-xs" aria-hidden>{i + 1}</span>}
      </button>
    )
  }
  return (
    <>
      <h2 className="font-display text-xl insegna">Le tue reazioni<span className="ml-2 font-cifre text-sm text-muted">{mie.length} su {PRONTE_MAX}</span></h2>
      <p className="mb-3 mt-1 text-xs text-muted">Scegli le sei che usi di più. Le altre restano sempre a un tocco.</p>
      <div className="grid grid-cols-4 gap-2.5 lg:grid-cols-6">{tutte.filter((r) => r.startsWith('s:')).map((r) => casella(r, 'min-h-[4.5rem] p-1.5'))}</div>
      <h3 className="mb-2 mt-5 font-display">Frasi</h3>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">{tutte.filter((r) => r.startsWith('t:')).map((r) => casella(r, 'min-h-12 px-3 py-2'))}</div>
    </>
  )
}

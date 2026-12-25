import clsx from 'clsx'
import { Check, Lock } from 'lucide-react'
import { GAME_NAMES } from '../core/brand'
import { cosmetic, isUnlocked } from '../core/cosmetics'
import type { GameId } from '../core/engine'
import { type CardBack } from '../core/settings'
import { UseCosmetic } from '../ui/UseCosmetic'
import { achievementOf, GAME_ACHIEVEMENTS, PLATINUM, totalsOf, useStats, type StatsSnapshot } from '../core/stats'
import { Medal } from '../play/common'
import { Avatar } from '../ui/Avatar'
import { CardView } from '../ui/CardView'
import { Modal } from '../ui/Modal'
import { Showcase } from '../ui/Showcase'
import { MedalModal } from './MedalModal'
import { useState } from 'react'

/** cosa si sta guardando: la cornice di un gioco, oppure un retro/tavolo sbloccabile */
export type UnlockTarget = { type: 'frame'; game: GameId } | { type: 'cosmetic'; id: string } | null

const day = (t?: number) => (t ? new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : null)

/** data in cui si è raggiunto il traguardo n-esimo (es. la decima medaglia), se si può sapere */
function nthDate(dates: number[], n: number) {
  const s = dates.filter((d) => typeof d === 'number' && d > 1).sort((a, b) => a - b)
  return s.length >= n ? s[n - 1] : undefined
}

/** cosa ha contribuito allo sblocco: medaglie o platini, con la data */
function contributions(id: string, t: StatsSnapshot) {
  const u = t.unlocked ?? {}
  if (['oro', 'velluto'].includes(id)) return Object.entries(u).map(([a, d]) => ({ id: a, date: d }))
  if (['galassia', 'leggenda', 'spazio'].includes(id))
    return Object.values(PLATINUM)
      .filter((p) => u[p.id])
      .map((p) => ({ id: p.id, date: u[p.id] }))
  return []
}

export function UnlockInfo({ target, onClose, nickname, avatar }: { target: UnlockTarget; onClose: () => void; nickname: string; avatar: string }) {
  const stats = useStats()
  const t = totalsOf(stats)
  const u = t.unlocked ?? {}
  if (!target) return <Modal open={false} onClose={onClose} title="">{null}</Modal>

  if (target.type === 'frame') {
    const g = target.game
    const plat = PLATINUM[g]
    const got = u[plat.id]
    const medals = GAME_ACHIEVEMENTS[g]
    const have = medals.filter((m) => u[m.id]).length
    return (
      <Modal open onClose={onClose} title={`Cornice ${GAME_NAMES[g].classic}`}>
        <div className="flex flex-col items-center gap-2 text-center">
          <Showcase color="var(--mio)" locked={!got} size={120}>
            <div className={clsx(!got && 'opacity-40 grayscale')}>
              <Avatar name={nickname || 'Ospite'} avatar={`${avatar}~${g}`} size={120} />
            </div>
          </Showcase>
          <div className="min-w-0">
            {got ? (
              <p className="flex items-center justify-center gap-1.5 font-semibold text-neon-cyan">
                <Check size={16} /> Sbloccata{day(got) ? ` il ${day(got)}` : ''}
              </p>
            ) : (
              <p className="flex items-center justify-center gap-1.5 font-semibold text-muted">
                <Lock size={14} /> Bloccata · {have}/{medals.length} medaglie
              </p>
            )}
            <p className="text-sm text-muted">Si ottiene con il platino di {GAME_NAMES[g].classic}: tutte e {medals.length} le sue medaglie.</p>
          </div>
        </div>
        <MedalList ids={medals.map((m) => m.id)} unlocked={u} />
      </Modal>
    )
  }

  const c = cosmetic(target.id)
  if (!c) return null
  const ok = isUnlocked(c, t)
  const cur = Math.min(c.need(t), c.target)
  const contrib = contributions(c.id, t)
  const when = ok ? nthDate(contrib.map((x) => x.date), c.target) : undefined
  return (
    <Modal open onClose={onClose} title={`${c.kind === 'back' ? 'Retro' : 'Tavolo'} ${c.name}`}>
      <div className="flex flex-col gap-2">
        <Showcase color={c.kind === 'back' ? 'var(--suo)' : 'var(--mio)'} locked={!ok} size={130}>
          <div className={clsx(!ok && 'opacity-40 grayscale')}>
            {c.kind === 'back' ? <CardView faceUp={false} back={c.id as CardBack} width={110} /> : <div data-table-preview={c.id} className="table-swatch neon-table felt h-32 w-52 rounded-2xl" />}
          </div>
        </Showcase>
        <div className="min-w-0">
          {ok ? (
            <p className="flex items-center gap-1.5 font-semibold text-neon-cyan">
              <Check size={16} /> Sbloccato{when ? ` il ${day(when)}` : ''}
            </p>
          ) : (
            <p className="flex items-center gap-1.5 font-semibold text-muted">
              <Lock size={14} /> Bloccato
            </p>
          )}
          <p className="text-sm">
            Sfida: <b>{c.text}</b>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-night-950">
            <div className={clsx('h-full rounded-full', ok ? 'bg-neon-cyan' : 'bg-neon-pink')} style={{ width: `${(cur / c.target) * 100}%` }} />
          </div>
          <p className="mt-1 text-right font-tech text-[11px] text-muted">
            {cur}/{c.target}
          </p>
          {ok && <UseCosmetic c={c} className="mt-2 w-full" />}
        </div>
      </div>
      {contrib.length > 0 && (
        <>
          <p className="mt-4 font-tech text-[10px] uppercase tracking-widest text-muted">{c.id === 'oro' || c.id === 'velluto' ? 'Le tue medaglie' : 'I tuoi platini'}</p>
          <MedalList ids={contrib.sort((a, b) => a.date - b.date).map((x) => x.id)} unlocked={u} />
        </>
      )}
    </Modal>
  )
}

function MedalList({ ids, unlocked }: { ids: string[]; unlocked: Record<string, number> }) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <>
    <MedalModal id={open} onClose={() => setOpen(null)} onPick={setOpen} />
    <ul className="mt-3 max-h-[35vh] space-y-2 overflow-y-auto pr-1">
      {ids.map((id) => {
        const a = achievementOf(id)
        if (!a) return null
        const got = unlocked[id]
        return (
          <li key={id} role="button" tabIndex={0} onClick={() => setOpen(id)} className={clsx('flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2', got ? 'border-neon-gold/50 bg-neon-gold/5' : 'border-white/10')}>
            <Medal id={id} size={36} locked={!got} />
            <div className="min-w-0 flex-1">
              <p className={clsx('text-sm font-semibold', got ? 'text-neon-gold' : 'text-text')}>{a.title}</p>
              <p className="text-xs text-muted">{a.text}</p>
            </div>
            {got ? <span className="shrink-0 text-right text-[10px] text-neon-cyan">{day(got) ?? <Check size={14} />}</span> : <Lock size={14} className="shrink-0 text-muted" />}
          </li>
        )
      })}
    </ul>
    </>
  )
}

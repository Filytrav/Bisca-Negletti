import clsx from 'clsx'
import { motion } from 'motion/react'
import { useState } from 'react'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { GAME_IDS, type GameId } from '../core/engine'
import { PLATINUM, totalsOf, useStats, type StatsSnapshot, type Trophy } from '../core/stats'
import { Medal } from '../play/common'
import { Modal } from '../ui/Modal'
import { TrophyCup } from '../ui/TrophyCup'

type Item = { type: 'platino'; game: GameId; date: number } | { type: 'coppa'; t: Trophy }

const day = (t: number) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const placeText = (p: number, of: number) => (p === 1 ? 'Vincitore' : p === 2 ? 'Finalista' : `${p}° posto`) + (of > 2 ? ` su ${of}` : '')

/** Bacheca trofei: platini dei giochi e coppe/targhe di tornei ed eventi, su mensole al neon. */
export function TrophyCabinet({ totals, title = 'Bacheca trofei', compact }: { totals?: StatsSnapshot; title?: string; compact?: boolean } = {}) {
  const mine = totalsOf(useStats())
  const t = totals ?? mine
  const [sel, setSel] = useState<Item | null>(null)
  const items: Item[] = [
    ...(t.trophies ?? []).map((x) => ({ type: 'coppa' as const, t: x })),
    ...GAME_IDS.filter((g) => t.unlocked?.[PLATINUM[g].id]).map((g) => ({ type: 'platino' as const, game: g, date: t.unlocked[PLATINUM[g].id] })),
  ].sort((a, b) => (b.type === 'coppa' ? b.t.date : b.date) - (a.type === 'coppa' ? a.t.date : a.date))
  const cups = (t.trophies ?? []).filter((x) => x.place === 1).length
  const plats = items.filter((i) => i.type === 'platino').length
  const shelves: Item[][] = []
  for (let i = 0; i < Math.max(items.length, 1); i += 4) shelves.push(items.slice(i, i + 4))

  return (
    <>
      <div className={clsx('mb-3 flex items-end justify-between gap-3', compact ? 'mt-4' : 'mt-8')}>
        <h2 className={clsx(compact ? 'text-xs font-semibold uppercase tracking-wider text-muted' : 'font-display text-xl neon-text')}>{title}</h2>
        <p className="text-sm text-muted">
          <span className="text-neon-gold">{cups} copp{cups === 1 ? 'a' : 'e'}</span> · {plats} platin{plats === 1 ? 'o' : 'i'}
        </p>
      </div>
      <div className="rounded-3xl border border-neon-gold/30 bg-night-950/60 p-3">
        {shelves.map((row, r) => (
          <div key={r} className="relative mb-3 last:mb-0">
            <div className="grid min-h-[110px] grid-cols-4 items-end gap-2 px-1 pb-2">
              {row.map((it, i) => (
                <motion.button
                  key={it.type === 'coppa' ? it.t.id : it.game}
                  onClick={() => setSel(it)}
                  className="flex flex-col items-center gap-1"
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: (r * 4 + i) * 0.05, type: 'spring', stiffness: 300, damping: 18 }}
                  whileHover={{ y: -4 }}
                >
                  {it.type === 'coppa' ? <TrophyCup color={it.t.color ?? 'oro'} emblem={it.t.emblem} emblemBg={it.t.emblemBg} size={62} kind={it.t.place === 1 ? (it.t.kind === 'evento' ? 'evento' : 'coppa') : 'targa'} /> : <Medal id={PLATINUM[it.game].id} size={62} />}
                  <span className="w-full truncate text-center text-[10px] text-muted">{it.type === 'coppa' ? it.t.name : GAME_NAMES[it.game].classic}</span>
                </motion.button>
              ))}
              {!items.length && <p className="col-span-4 self-center text-center text-sm text-muted">{totals ? 'Ancora nessun trofeo.' : 'Vinci un torneo, un evento o platina un gioco per riempire la bacheca.'}</p>}
            </div>
            {/* mensola */}
            <div className="h-2.5 rounded-full bg-gradient-to-b from-[#5b3a8c] to-[#241446] shadow-[0_4px_12px_rgb(155_48_255/0.35),0_-1px_0_rgb(255_209_102/0.4)_inset]" />
          </div>
        ))}
      </div>

      <Modal open={!!sel} onClose={() => setSel(null)} title={sel ? (sel.type === 'coppa' ? sel.t.name : `Platino: ${GAME_NAMES[sel.game].classic}`) : ''}>
        {sel?.type === 'coppa' && (
          <div className="flex flex-col items-center text-center">
            <TrophyCup color={sel.t.color ?? 'oro'} emblem={sel.t.emblem} emblemBg={sel.t.emblemBg} size={130} kind={sel.t.place === 1 ? (sel.t.kind === 'evento' ? 'evento' : 'coppa') : 'targa'} />
            <p className={clsx('mt-2 font-display text-xl', sel.t.place === 1 ? 'text-neon-gold' : 'text-text')}>{placeText(sel.t.place, sel.t.of)}</p>
            <p className="text-sm text-muted">
              {sel.t.kind === 'evento' ? 'Evento' : 'Torneo'} · {day(sel.t.date)}
              {sel.t.vs ? ` · contro ${sel.t.vs}` : ''}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {sel.t.games.map((g) => (
                <span key={g} className="flex items-center gap-1 rounded-full border border-white/15 py-0.5 pl-0.5 pr-2 text-[11px]">
                  <img src={coverUrl(g)} alt="" className="h-4 w-5 rounded-full object-cover" />
                  {GAME_NAMES[g].classic}
                </span>
              ))}
            </div>
            {sel.t.frame && <p className="mt-3 text-xs text-neon-cyan">Hai vinto anche la cornice dell’evento: la trovi in Cornice.</p>}
          </div>
        )}
        {sel?.type === 'platino' && (
          <div className="flex flex-col items-center text-center">
            <Medal id={PLATINUM[sel.game].id} size={130} />
            <p className="mt-2 font-display text-xl text-neon-cyan">Tutte le medaglie di {GAME_NAMES[sel.game].classic}</p>
            <p className="text-sm text-muted">{sel.date > 1 ? day(sel.date) : ''}</p>
          </div>
        )}
      </Modal>
    </>
  )
}

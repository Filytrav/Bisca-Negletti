import clsx from 'clsx'
import { motion } from 'motion/react'
import { useState } from 'react'
import { GAME_NAMES } from '../core/brand'
import { ACHIEVEMENTS, progressOf, progressRatio, totalsOf, useStats } from '../core/stats'
import { Medal } from '../play/common'
import { Modal } from '../ui/Modal'
import { MedalModal } from './MedalModal'

/** Medaglie quasi tue, in piccolo: nel Profilo (Trofei) e, dal PC, vicino al titolo della Home. Tocco = pop-up. */
export function NearMini() {
  const t = totalsOf(useStats())
  const [list, setList] = useState(false)
  const [medal, setMedal] = useState<string | null>(null)
  const near = ACHIEVEMENTS.filter((a) => !t.unlocked[a.id])
    .map((a) => {
      const p = progressOf(a.id, t)
      return { a, p, r: p ? progressRatio(p) : 0 }
    })
    .filter((x) => x.r > 0 && x.r < 1)
    .sort((x, y) => y.r - x.r)
    .slice(0, 10)
  if (!near.length) return null
  const bar = (r: number, cls: string) => (
    <span className={clsx('block overflow-hidden rounded-full bg-white/10', cls)}>
      <span className="block h-full rounded-full bg-gradient-to-r from-neon-blue to-neon-pink" style={{ width: `${Math.round(r * 100)}%` }} />
    </span>
  )
  return (
    <>
      {/* tutto il riquadro è un tasto: apre l'elenco, da lì si sceglie la medaglia */}
      <motion.button type="button" onClick={() => setList(true)} aria-haspopup="dialog" aria-label="Medaglie quasi tue: apri l’elenco" className="flex w-full items-center gap-2 rounded-full border border-neon-gold/30 bg-neon-gold/5 px-3 py-1.5 text-left transition-colors hover:border-neon-gold/70 hover:bg-neon-gold/10 sm:w-64 sm:shrink-0 sm:flex-col sm:items-stretch sm:gap-1.5 sm:rounded-2xl sm:py-2.5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
        <span className="shrink-0 font-tech text-[10px] uppercase tracking-widest text-neon-gold">🏅 Quasi tue</span>
        {near.slice(0, 3).map(({ a, p, r }) => (
          <span key={a.id} className="flex min-w-0 flex-1 items-center gap-1.5">
            <Medal id={a.id} size={26} locked />
            {bar(r, 'h-1 min-w-3 flex-1')}
            <span className="shrink-0 text-[10px] tabular-nums text-muted">{p ? `${p.cur}/${p.goal}` : ''}</span>
          </span>
        ))}
      </motion.button>
      <Modal open={list} onClose={() => !medal && setList(false)} title="Quasi tue">
        <p className="-mt-2 mb-3 text-sm text-muted">Le medaglie a cui sei più vicino. Toccane una per vedere come si vince.</p>
        <ul className="-mx-1 max-h-[60dvh] space-y-2 overflow-y-auto overscroll-contain px-1">
          {near.map(({ a, p, r }) => (
            <li key={a.id}>
              <button type="button" onClick={() => setMedal(a.id)} className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-night-950/50 px-3 py-2 text-left transition hover:border-neon-gold/60">
                <Medal id={a.id} size={44} locked />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display leading-tight">{a.title}</span>
                  <span className="line-clamp-2 text-xs text-muted">{a.game ? `${GAME_NAMES[a.game].classic} · ` : ''}{a.text}</span>
                  {bar(r, 'mt-1.5 h-1.5')}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-neon-gold">{p ? `${p.cur}/${p.goal}` : ''}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
      <MedalModal id={medal} onClose={() => setMedal(null)} onPick={setMedal} />
    </>
  )
}

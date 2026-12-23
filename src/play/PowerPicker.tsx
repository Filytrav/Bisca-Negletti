import clsx from 'clsx'
import { ArrowUpFromLine, Ban, Bomb, BrickWall, Check, Dices, Eye, FastForward, Flame, Layers, Lock, Magnet, Move, Radar, RefreshCw, Repeat, RotateCw, Shield, Shuffle, Snowflake, Sparkles, Star, Umbrella, Undo2, Waves, X, Zap, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { GAME_NAMES } from '../core/brand'
import type { GameId } from '../core/engine'
import { cleanPicks, myPicks, PICKS, saveMyPicks, togglePick } from '../core/picks'
import { powerEvery, POWER_CHARGE, POWER_INFO } from '../core/powers'
import { sfx } from '../core/fx'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

const ICONS: Partial<Record<GameId, Record<string, LucideIcon>>> = {
  navale: { radar: Radar, shield: Shield, bomb: Bomb, torpedo: Waves, move: Move },
  forza4: { block: Lock, bomb: Bomb, jolly: Sparkles, wall: BrickWall, under: ArrowUpFromLine },
  briscola: { peek: Eye, swap: Repeat, double: Flame, redraw: Undo2, insure: Shield },
  dama: { armor: Shield, swap: Repeat, double: FastForward, freeze: Snowflake, retreat: Undo2 },
  scopa: { peek: Eye, magnet: Magnet, gold: Star, redraw: Undo2, lock: Lock },
  dadi: { peek: Eye, reroll: RefreshCw, chute: Umbrella, nojoker: Ban, extra: Dices },
  memory: { peek: Eye, swap: Shuffle, bis: RotateCw, lock: Lock, third: Layers },
}
function PowerIcon({ game, id, size }: { game: GameId; id: string; size: number }) {
  const I = ICONS[game]?.[id] ?? Zap
  return <I size={size} />
}

/** Scelta dei poteri: in alto i 3 posti con quelli presi, sotto le schede. Un tocco mette, un altro toglie. */
export function PowerPicker({ game, value, onChange, sticky }: { game: GameId; /** nella finestra che scorre i 3 posti restano in vista */ sticky?: boolean; value: string[]; onChange: (v: string[]) => void }) {
  const info = POWER_INFO[game] ?? []
  const [full, setFull] = useState(0)
  const missing = PICKS - value.length
  const tap = (id: string) => {
    if (!value.includes(id) && !missing) return setFull((k) => k + 1)
    sfx('click')
    setFull(0)
    onChange(togglePick(value, id))
  }
  return (
    <div>
      <div className={clsx('mb-3 rounded-2xl border border-neon-gold/40 p-2.5', sticky ? 'sticky top-0 z-10 bg-night-950' : 'bg-night-950/60')}>
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: PICKS }, (_, i) => {
            const p = info.find((x) => x.id === value[i])
            return p ? (
              <button key={p.id} type="button" onClick={() => tap(p.id)} aria-label={`Togli ${p.name}`} className="relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-neon-gold bg-neon-gold/15 px-1 py-2 text-neon-gold">
                <PowerIcon game={game} id={p.id} size={20} />
                <span className="text-center text-xs font-semibold leading-tight text-text">{p.name}</span>
                <X size={12} className="absolute right-1.5 top-1.5 opacity-70" />
              </button>
            ) : (
              <span key={`vuoto-${i}`} className="flex min-h-16 items-center justify-center rounded-xl border-2 border-dashed border-white/20 text-xl text-muted">+</span>
            )
          })}
        </div>
        <motion.p key={full} animate={full ? { x: [0, -6, 6, -3, 0] } : undefined} transition={{ duration: 0.3 }} role="status" className={clsx('mt-2 text-center text-xs', full ? 'text-neon-pink' : 'text-muted')}>
          <b className="text-neon-gold">{value.length} su {PICKS}</b> · {full ? 'sei al completo: togline uno per cambiare' : missing ? `${missing === 1 ? 'scegline ancora 1' : `scegline ancora ${missing}`}, se no lo decidiamo noi` : 'tocca un potere scelto per toglierlo'}
        </motion.p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {info.map((p) => {
          const on = value.includes(p.id)
          return (
            <li key={p.id}>
              <button type="button" aria-pressed={on} onClick={() => tap(p.id)} className={clsx('flex h-full w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition', on ? 'border-neon-gold bg-neon-gold/10' : missing ? 'border-white/15 bg-night-950/60 hover:border-neon-cyan/60' : 'border-white/10 bg-night-950/60 opacity-60')}>
                <span className={clsx('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', on ? 'bg-neon-gold text-night-950' : 'bg-white/10 text-neon-cyan')}>
                  <PowerIcon game={game} id={p.id} size={24} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <b className={clsx('font-display text-sm', on && 'text-neon-gold')}>{p.name}</b>
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-night-950 px-2 py-0.5 font-tech text-[11px] text-neon-gold">{on && <Check size={12} strokeWidth={3} />}⚡{p.cost}</span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted">{p.text}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** scelta dei poteri che si ricorda da sola (guest: chi gioca con me sullo stesso telefono) */
export function useMyPicks(game: GameId, guest = false): [string[], (v: string[]) => void] {
  const [state, setState] = useState(() => ({ game, picks: myPicks(game, guest) }))
  // cambia il gioco: si rilegge la scelta di quel gioco
  const picks = state.game === game ? state.picks : myPicks(game, guest)
  return [
    picks,
    (v) => {
      saveMyPicks(game, v, guest)
      setState({ game, picks: v })
    },
  ]
}

/** I miei 3 poteri in una riga, con "Cambia" che apre la lista (stanza, tabellone del torneo, Serata). */
export function PicksCard({ game, guest, title, onSaved }: { game: GameId; guest?: boolean; title?: string; onSaved?: (picks: string[]) => void }) {
  const [picks, setPicks] = useMyPicks(game, guest)
  const [open, setOpen] = useState(false)
  const info = POWER_INFO[game] ?? []
  const close = () => {
    setOpen(false)
    // lasciata a metà: i posti vuoti si riempiono coi poteri di sempre
    const done = cleanPicks(game, picks)
    setPicks(done)
    onSaved?.(done)
  }
  return (
    <div className="power-panel flex items-center gap-3 rounded-2xl px-4 py-3 text-left">
      <div className="min-w-0 flex-1">
        <p className="font-tech text-[10px] uppercase tracking-widest text-neon-gold">⚡ {title ?? `I tuoi poteri · ${GAME_NAMES[game].classic}`}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {info.filter((p) => picks.includes(p.id)).map((p) => (
            <span key={p.id} className="flex items-center gap-1 rounded-full border border-neon-gold/50 bg-night-950/60 px-2 py-0.5 text-xs font-semibold text-neon-gold">
              <PowerIcon game={game} id={p.id} size={12} /> {p.name}
            </span>
          ))}
        </div>
      </div>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Cambia
      </Button>
      <Modal open={open} onClose={close} title={`Scegli ${PICKS} poteri`} footer={<Button onClick={close}>Fatto</Button>}>
        <p className="mb-3 text-sm text-muted">
          {GAME_NAMES[game].classic}: +1 energia {powerEvery(game)} e {POWER_CHARGE[game]}.
        </p>
        <PowerPicker game={game} value={picks} onChange={setPicks} sticky />
      </Modal>
    </div>
  )
}

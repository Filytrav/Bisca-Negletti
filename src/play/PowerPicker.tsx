import clsx from 'clsx'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { GAME_NAMES } from '../core/brand'
import type { GameId } from '../core/engine'
import { myPicks, PICKS, saveMyPicks, togglePick } from '../core/picks'
import { powerEvery, POWER_CHARGE, POWER_INFO } from '../core/powers'
import { sfx } from '../core/fx'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

/** Lista dei poteri di un gioco: se ne tengono 3, toccandone un altro esce quello scelto per primo. */
export function PowerPicker({ game, value, onChange }: { game: GameId; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {(POWER_INFO[game] ?? []).map((p) => {
        const on = value.includes(p.id)
        return (
          <li key={p.id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (on) return
                sfx('click')
                onChange(togglePick(value, p.id))
              }}
              className={clsx('flex h-full w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-sm transition', on ? 'border-neon-gold bg-neon-gold/10' : 'border-white/10 bg-night-950/60 opacity-75 hover:opacity-100')}
            >
              <span className={clsx('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border', on ? 'border-neon-gold bg-neon-gold text-night-950' : 'border-white/30')}>{on && <Check size={13} strokeWidth={3} />}</span>
              <span>
                <b className={on ? 'text-neon-gold' : 'text-neon-cyan'}>
                  {p.name} ⚡{p.cost}
                </b>{' '}
                <span className="text-muted">{p.text}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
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
    onSaved?.(picks)
  }
  return (
    <div className="power-panel flex items-center gap-3 rounded-2xl px-4 py-3 text-left">
      <div className="min-w-0 flex-1">
        <p className="font-tech text-[10px] uppercase tracking-widest text-neon-gold">⚡ {title ?? `I tuoi poteri · ${GAME_NAMES[game].classic}`}</p>
        <p className="mt-0.5 text-sm font-semibold">{info.filter((p) => picks.includes(p.id)).map((p) => p.name).join(' · ')}</p>
      </div>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Cambia
      </Button>
      <Modal open={open} onClose={close} title={`Scegli ${PICKS} poteri`} footer={<Button onClick={close}>Fatto</Button>}>
        <p className="mb-3 text-sm text-muted">
          {GAME_NAMES[game].classic}: +1 energia {powerEvery(game)} e {POWER_CHARGE[game]}. Tocca un potere per prenderlo: esce quello che hai scelto per primo.
        </p>
        <PowerPicker game={game} value={picks} onChange={setPicks} />
      </Modal>
    </div>
  )
}

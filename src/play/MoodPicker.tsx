import clsx from 'clsx'
import type { GameId } from '../core/engine'
import { GAME_MOODS, MOODS, type MoodChoice } from '../core/moods'

/** Carattere dei bot: facoltativo, si sceglie a parte dal livello. */
export function MoodPicker({ game, value, onChange }: { game: GameId; value: MoodChoice | undefined; onChange: (v: MoodChoice | undefined) => void }) {
  const list = GAME_MOODS[game] ?? []
  const options: { id: MoodChoice | undefined; label: string }[] = [
    { id: undefined, label: 'Normale' },
    ...list.map((x) => ({ id: x, label: `${MOODS[x].emoji} ${MOODS[x].label}` })),
    { id: 'sorpresa', label: '🎲 A sorpresa' },
  ]
  const text = !value ? 'Gioca come sempre, senza un carattere.' : value === 'sorpresa' ? 'Ogni partita uno diverso: scopri chi era alla fine.' : `${MOODS[value].name}: ${MOODS[value].text}`
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.label}
            onClick={() => onChange(o.id)}
            aria-pressed={value === o.id}
            className={clsx('rounded-xl border px-3 py-2 text-sm font-semibold transition', value === o.id ? 'border-neon-pink bg-neon-pink/10 text-text shadow-[var(--shadow-neon-pink)]' : 'border-white/15 bg-night-950/40 text-muted hover:border-neon-blue/60')}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{text}</p>
    </>
  )
}

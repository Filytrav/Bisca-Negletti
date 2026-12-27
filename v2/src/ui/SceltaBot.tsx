import clsx from 'clsx'
import { BOTS, type BotLevel } from '../core/brand'
import { Avatar } from './Avatar'

/** I tre livelli dei bot, con faccia e nome: uguali giocando da soli, nei tornei e nelle stanze. */
export function SceltaBot({ value, onChange }: { value: BotLevel; onChange: (l: BotLevel) => void }) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(BOTS) as BotLevel[]).map((l) => (
          <button
            key={l}
            onClick={() => onChange(l)}
            aria-pressed={value === l}
            className={clsx('flex items-center gap-2 rounded-2xl border px-3 py-2 text-left transition', value === l ? 'border-oro bg-oro/10 shadow-[var(--shadow-filo)]' : 'border-white/15 bg-fondo-950/40 hover:border-filo/60')}
          >
            <Avatar name={BOTS[l].name} avatar={`bot-${l}`} size={34} bot />
            <span>
              <span className="block text-sm font-semibold">{BOTS[l].name}</span>
              <span className="block text-[11px] capitalize text-muted">{l}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs italic text-muted">“{BOTS[value].quote}”</p>
    </>
  )
}

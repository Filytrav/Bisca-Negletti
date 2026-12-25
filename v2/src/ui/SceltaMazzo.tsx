import clsx from 'clsx'
import { useDecks } from '../core/decks'
import { useSettings } from '../core/settings'

/** I mazzi montati, uno per tasto. Chi non ha scelto un dorso suo si ritrova anche quello del mazzo. */
export function SceltaMazzo() {
  const s = useSettings()
  const decks = useDecks()
  return (
    <div className="flex flex-wrap gap-2">
      {decks.map((d) => (
        <button key={d.id} onClick={() => s.set({ deckId: d.id, ...(s.cardBack === 'negletti' || s.cardBack === 'deck' ? { cardBack: d.id === 'negletti' ? 'negletti' : 'deck' } : {}) })} aria-pressed={s.deckId === d.id} className={clsx('rounded-xl px-4 py-2 text-sm font-semibold transition', s.deckId === d.id ? 'tasto' : 'border border-filo/40 text-muted hover:text-text')}>
          {d.name}
        </button>
      ))}
    </div>
  )
}

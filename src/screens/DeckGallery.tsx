import { RANKS, SUITS, SUIT_NAMES, type CardId } from '../core/cards'
import { CardView } from '../ui/CardView'
import { Screen } from '../ui/Screen'

/** Tutte le 40 carte del mazzo attivo. */
export default function DeckGallery() {
  return (
    <Screen title="Il mazzo" back="/impostazioni" wide>
      <div className="space-y-6">
        {SUITS.map((s) => (
          <section key={s}>
            <h2 className="mb-2 font-display text-lg text-muted">{SUIT_NAMES[s]}</h2>
            <div className="grid grid-cols-5 gap-3 sm:grid-cols-10">
              {RANKS.map((r) => (
                <CardView key={r} card={`${s}${r}` as CardId} width={96} className="!w-full !h-auto aspect-[5/8]" />
              ))}
            </div>
          </section>
        ))}
      </div>
    </Screen>
  )
}

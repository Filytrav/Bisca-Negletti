import { RANKS, SUITS, SUIT_NAMES, type CardId } from '../core/cards'
import { CardView } from '../ui/CardView'
import { Screen } from '../ui/Screen'
import { FRENCH_SUITS, FrenchCard } from '../ui/FrenchCard'

/** Tutte le 40 carte del mazzo attivo, più le figure del mazzo francese (Carte bugiarde). */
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
        <section>
          <h2 className="mb-1 font-display text-lg text-muted">Mazzo francese</h2>
          <p className="mb-3 text-sm text-muted">Le figure delle Carte bugiarde: Fante, Donna e Re di cuori, quadri, fiori e picche.</p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {FRENCH_SUITS.flatMap((suit) => (['J', 'Q', 'K'] as const).map((f) => <FrenchCard key={f + suit} figure={f} suit={suit} width={84} />))}
          </div>
        </section>
      </div>
    </Screen>
  )
}

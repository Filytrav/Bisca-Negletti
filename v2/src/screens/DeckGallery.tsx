import clsx from 'clsx'
import { Link, useParams } from 'react-router-dom'
import { RANKS, SUITS, SUIT_NAMES, type CardId } from '../core/cards'
import { CardView } from '../ui/CardView'
import { FRENCH_SUITS, FrenchCard, FrenchPipCard, SUIT_NAME } from '../ui/FrenchCard'
import { SceltaMazzo } from '../ui/SceltaMazzo'
import { Screen } from '../ui/Screen'

/**
 * I mazzi, ognuno per conto suo: l'italiano (40 carte, quello scelto nell'Armadio)
 * e il francese (Blackjack e Carte bugiarde, cartella public/decks/francese).
 */
const DECKS = [
  { id: 'italiano', name: 'Mazzo italiano', text: '40 carte: Briscola, Scopa, Tressette e gli altri giochi di carte.' },
  { id: 'francese', name: 'Mazzo francese', text: 'Le 52 carte di Blackjack e Carte bugiarde.' },
] as const

export default function DeckGallery() {
  const { deckId } = useParams()
  const deck = DECKS.find((d) => d.id === deckId)
  if (!deck)
    return (
      <Screen title="I mazzi" back="/armadio?scheda=carte">
        <p className="mb-2 text-sm text-muted">Con che carte vuoi giocare?</p>
        <div className="mb-5"><SceltaMazzo /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          {DECKS.map((d) => (
            <Link key={d.id} to={`/mazzo/${d.id}`} className="pannello flex items-center gap-4 rounded-3xl p-4">
              <div className="relative h-24 w-24 shrink-0">
                {d.id === 'italiano'
                  ? (['D1', 'C7', 'S3'] as CardId[]).map((c, i) => <CardView key={c} card={c} width={52} className="!absolute" style={{ left: i * 18, top: i * 4, rotate: (i - 1) * 10 }} />)
                  : (['J', 'Q', 'K'] as const).map((f, i) => <FrenchCard key={f} figure={f} suit={FRENCH_SUITS[i]} width={52} className="!absolute" style={{ left: i * 18, top: i * 4, rotate: (i - 1) * 10 }} />)}
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg">{d.name}</h2>
                <p className="text-sm text-muted">{d.text}</p>
              </div>
            </Link>
          ))}
        </div>
      </Screen>
    )
  return (
    <Screen title={deck.name} back="/mazzo" wide>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {DECKS.map((d) => (
          <Link key={d.id} to={`/mazzo/${d.id}`} replace className={clsx('rounded-full px-4 py-2 text-sm font-semibold', d.id === deck.id ? 'tasto' : 'border border-filo/40 text-muted')}>
            {d.name}
          </Link>
        ))}
        <span className="mx-1 h-6 w-px bg-white/15 max-sm:hidden" />
        <SceltaMazzo />
      </div>
      {deck.id === 'italiano' ? (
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
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-muted">{deck.text}</p>
          {FRENCH_SUITS.map((suit) => (
            <section key={suit}>
              <h2 className="mb-2 font-display text-lg capitalize text-muted">{SUIT_NAME[suit]}</h2>
              <div className="flex flex-wrap gap-2">
                {(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const).map((r) => (
                  <FrenchPipCard key={r} rank={r} suit={suit} width={60} />
                ))}
                {(['J', 'Q', 'K'] as const).map((f) => (
                  <FrenchCard key={f} figure={f} suit={suit} width={60} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </Screen>
  )
}

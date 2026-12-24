import { useEffect, useState } from 'react'
import type { CardId } from './cards'

/**
 * Sistema "deck pack". Ogni mazzo è una cartella in public/decks/<id>/ con un manifest.json:
 *
 * {
 *   "id": "napoletane",
 *   "name": "Napoletane",
 *   "credits": "Scansioni in pubblico dominio da Wikimedia Commons (link)",
 *   "back": "back.png",                 // opzionale
 *   "faces": "{suit}{rank}.png"         // schema dei file: C1.png ... B10.png
 * }
 *
 * Suit: C Coppe, D Denari, S Spade, B Bastoni. Rank: 1-7, 8 Fante, 9 Cavallo, 10 Re.
 * "faces": "builtin" usa le carte Negletti disegnate dal codice, "builtin-neon" la versione neon.
 * L'elenco dei mazzi disponibili è in public/decks/index.json.
 */
export interface DeckManifest {
  id: string
  name: string
  credits?: string
  back?: string
  faces: string
  /** illustrazioni che sostituiscono figure e assi disegnati dal codice, es. { "C8": "art/C8.webp" } */
  art?: Record<string, string>
}

const BASE = `${import.meta.env.BASE_URL}decks/`
const BUILTIN: DeckManifest = { id: 'negletti', name: 'Negletti', faces: 'builtin', back: 'back-illustrato.webp', credits: 'Disegnato per la Bisca dei Negletti' }
// mazzo neon originale, non elencato al momento
export const BUILTIN_NEON: DeckManifest = { id: 'neon', name: 'Neon', faces: 'builtin-neon', credits: 'Disegnato per la Bisca dei Negletti' }

let cache: Promise<DeckManifest[]> | null = null

export function loadDecks(): Promise<DeckManifest[]> {
  if (!cache) {
    cache = fetch(`${BASE}index.json`)
      .then((r) => (r.ok ? r.json() : { decks: [] }))
      .then(async (idx: { decks: string[] }) => {
        const loaded = await Promise.all(
          idx.decks.map((id) =>
            fetch(`${BASE}${id}/manifest.json`)
              .then((r) => (r.ok ? (r.json() as Promise<DeckManifest>) : null))
              .then((m) => (m && validManifest(m) ? { ...m, id } : null))
              .catch(() => null),
          ),
        )
        const list = loaded.filter((m): m is DeckManifest => !!m)
        const rest = list.filter((d) => d.id !== BUILTIN.id && d.id !== BUILTIN_NEON.id)
        return [list.find((d) => d.id === BUILTIN.id) ?? BUILTIN, ...rest]
      })
      .catch(() => [BUILTIN])
  }
  return cache
}

export function validManifest(m: unknown): m is DeckManifest {
  const x = m as DeckManifest
  return !!x && typeof x.name === 'string' && typeof x.faces === 'string' && (x.faces.startsWith('builtin') || x.faces.includes('{suit}'))
}

export function useDecks() {
  const [decks, setDecks] = useState<DeckManifest[]>([BUILTIN])
  useEffect(() => {
    loadDecks().then(setDecks)
  }, [])
  return decks
}

export function faceUrl(deck: DeckManifest, card: CardId): string | null {
  if (deck.faces.startsWith('builtin')) return null
  return BASE + deck.id + '/' + deck.faces.replace('{suit}', card[0]).replace('{rank}', card.slice(1))
}

export function artUrl(deck: DeckManifest, card: CardId): string | undefined {
  const a = deck.art?.[card]
  return a ? `${BASE}${deck.id}/${a}` : undefined
}

export function backUrl(deck: DeckManifest): string | null {
  return deck.back ? `${BASE}${deck.id}/${deck.back}` : null
}

export const builtinDeck = BUILTIN

import type { GameId } from './engine'

/** Titolo che si mostra accanto al nome: viene dal gioco in cui hai vinto di più (almeno 10 vittorie). */
export const TITLES: Record<GameId, string> = {
  briscola: 'Re della Briscola',
  scopa: 'Re della Scopa',
  tressette: 'Maestro del Tressette',
  settemezzo: 'Banco umano',
  blackjack: 'Conta-carte',
  tombola: 'Re della Tombola',
  dama: 'Stratega della Dama',
  forza4: 'Signore dei gettoni',
  dadi: 'Re del bicchiere',
  bugie: 'Bugiardo seriale',
  rubamazzo: 'Ladro di mazzi',
  chiamata: 'Re della Chiamata',
  navale: 'Ammiraglio',
  memory: 'Memoria d’elefante',
  intesa: 'Telepate',
}
export const TITLE_MIN_WINS = 10

export function titleOf(won: Partial<Record<GameId, number>> | undefined): string | null {
  if (!won) return null
  let best: GameId | null = null
  for (const g of Object.keys(TITLES) as GameId[]) if ((won[g] ?? 0) >= TITLE_MIN_WINS && (!best || (won[g] ?? 0) > (won[best] ?? 0))) best = g
  return best ? TITLES[best] : null
}

/** Dal bilancio testa a testa: chi batti di più (vittima preferita) e chi ti batte di più (bestia nera). */
export function rivalsOf(h2h: Record<string, { name: string; w: number; l: number }> | undefined) {
  const list = Object.values(h2h ?? {})
  const vittima = list.filter((h) => h.w > 0).sort((a, b) => b.w - a.w || a.l - b.l)[0] ?? null
  const bestia = list.filter((h) => h.l > 0).sort((a, b) => b.l - a.l || a.w - b.w)[0] ?? null
  return { vittima, bestia }
}

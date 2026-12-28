import type { GameId } from './engine'

/** Titolo che si mostra accanto al nome: uno per gioco, con almeno 10 vittorie online. Lo sceglie chi gioca; se no è quello del gioco in cui ha vinto di più. */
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

/** i titoli che uno ha, dal gioco in cui ha vinto di più */
export const titoliDi = (won: Partial<Record<GameId, number>> | undefined) =>
  (Object.keys(TITLES) as GameId[]).filter((g) => (won?.[g] ?? 0) >= TITLE_MIN_WINS).sort((a, b) => (won?.[b] ?? 0) - (won?.[a] ?? 0))

/** `scelto`: il gioco del titolo che uno ha deciso di mostrare. Vale solo se quel titolo ce l'ha davvero */
export function titleOf(won: Partial<Record<GameId, number>> | undefined, scelto?: GameId | null): string | null {
  const miei = titoliDi(won)
  const g = scelto && miei.includes(scelto) ? scelto : miei[0]
  return g ? TITLES[g] : null
}

/** Dal bilancio testa a testa: chi batti di più (vittima preferita) e chi ti batte di più (bestia nera). */
export function rivalsOf(h2h: Record<string, { name: string; w: number; l: number }> | undefined) {
  const list = Object.values(h2h ?? {})
  const vittima = list.filter((h) => h.w > 0).sort((a, b) => b.w - a.w || a.l - b.l)[0] ?? null
  const bestia = list.filter((h) => h.l > 0).sort((a, b) => b.l - a.l || a.w - b.w)[0] ?? null
  return { vittima, bestia }
}

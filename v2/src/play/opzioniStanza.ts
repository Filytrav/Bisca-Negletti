import type { GameId } from '../core/engine'
import { withRules } from '../core/replays'
import type { Room } from '../online/rooms'
import { codeSeed, tossFace } from './CoinToss'

/** giochi dove non c'è il lancio della moneta */
const NO_COIN: GameId[] = ['settemezzo', 'blackjack', 'tombola', 'intesa']

/** Le regole della partita in corso in una stanza, uguali per tutti: poteri scelti, versione delle regole e chi comincia. */
export function opzioniStanza(room: Room) {
  const picks = room.picks ? { picks: room.picks } : {}
  // torneo: in due comincia chi ha vinto il lancio della moneta e poi si alterna; in più si gira il tavolo
  if (room.tour) return withRules({ opts: { ...room.opts, ...picks, first: room.n === 2 ? ((tossFace(codeSeed(room.code)) === 'testa' ? 0 : 1) + room.tour.idx) % 2 : room.tour.idx % room.n } }, room.rules).opts
  // partite a due: chi comincia lo dice la moneta della partita, uguale per tutti e anche nella rivincita
  const coin = room.coin && room.n === 2 && !room.playlist && !NO_COIN.includes(room.game) ? { first: tossFace(room.seed) === 'testa' ? 0 : 1 } : {}
  return withRules({ opts: { ...room.opts, ...coin, ...picks } }, room.rules).opts
}

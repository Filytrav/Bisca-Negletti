/// <reference lib="webworker" />
import type { BotLevel } from '../core/brand'
import type { BotMood } from '../core/moods'
import type { GameId } from '../core/engine'
import { briscolaBot } from '../games/briscola/bot'
import { damaBot } from '../games/dama/bot'
import { forza4Bot } from '../games/forza4/bot'
import { rubamazzoBot } from '../games/rubamazzo/bot'
import { chiamataBot } from '../games/chiamata/bot'
import { navaleBot } from '../games/navale/bot'
import { memoryBot } from '../games/memory/bot'
import { dadiBot } from '../games/dadi/bot'
import { bugieBot } from '../games/bugie/bot'
import { scopaBot } from '../games/scopa/bot'
import { setteMezzoBot } from '../games/settemezzo/bot'
import { blackjackBot } from '../games/blackjack/bot'
import { tombolaBot } from '../games/tombola/bot'
import { tressetteBot } from '../games/tressette/bot'

export interface BotRequest {
  id: number
  game: GameId
  level: BotLevel
  mood?: BotMood
  state: unknown
}

// I bot calcolano in un thread separato: la UI resta fluida anche col Professore Glitch.
self.onmessage = (e: MessageEvent<BotRequest>) => {
  const { id, game, level, mood, state } = e.data
  let move: unknown
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = state as any
  if (game === 'briscola') move = briscolaBot(s, level, Math.random, mood)
  else if (game === 'scopa') move = scopaBot(s, level, Math.random, mood)
  else if (game === 'tressette') move = tressetteBot(s, level, Math.random, mood)
  else if (game === 'settemezzo') move = setteMezzoBot(s, level, Math.random, mood)
  else if (game === 'blackjack') move = blackjackBot(s, level, Math.random, mood)
  else if (game === 'tombola') move = tombolaBot(s, level)
  else if (game === 'forza4') move = forza4Bot(s, level, Math.random, mood)
  else if (game === 'rubamazzo') move = rubamazzoBot(s, level, Math.random, mood)
  else if (game === 'chiamata') move = chiamataBot(s, level, Math.random, mood)
  else if (game === 'navale') move = navaleBot(s, level, Math.random, mood)
  else if (game === 'memory') move = memoryBot(s, level, Math.random, mood)
  else if (game === 'dadi') move = dadiBot(s, level, Math.random, mood)
  else if (game === 'bugie') move = bugieBot(s, level, Math.random, mood)
  else move = damaBot(s, level, Math.random, mood)
  ;(self as unknown as Worker).postMessage({ id, move })
}

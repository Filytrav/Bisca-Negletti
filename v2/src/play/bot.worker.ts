/// <reference lib="webworker" />
import { mossaBot, type BotRequest } from './mossaBot'

// I bot calcolano in un thread separato: la UI resta fluida anche col Professore Glitch.
self.onmessage = (e: MessageEvent<BotRequest>) => {
  ;(self as unknown as Worker).postMessage({ id: e.data.id, move: mossaBot(e.data) })
}

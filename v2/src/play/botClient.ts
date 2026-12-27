import type { BotLevel } from '../core/brand'
import type { BotMood } from '../core/moods'
import type { GameId } from '../core/engine'
import type { BotRequest } from './mossaBot'

let worker: Worker | null = null
/** il filo a parte non è partito (rete caduta a metà, browser che lo vieta): da qui in poi i bot pensano nella pagina */
let senzaFilo = false
let nextId = 1
const pending = new Map<number, { req: BotRequest; ok: (move: unknown) => void; no: (e: unknown) => void }>()

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ id: number; move: unknown }>) => {
      pending.get(e.data.id)?.ok(e.data.move)
      pending.delete(e.data.id)
    }
    // senza questo i bot restavano a pensare per sempre
    worker.onerror = (e) => {
      e.preventDefault()
      console.error('bot', e.message)
      rinuncia()
    }
  }
  return worker
}

function rinuncia() {
  senzaFilo = true
  worker?.terminate()
  worker = null
  const attesa = [...pending.values()]
  pending.clear()
  for (const { req, ok, no } of attesa) quiDentro(req).then(ok, no)
}

const quiDentro = (req: BotRequest) => import('./mossaBot').then((m) => m.mossaBot(req))

export function askBot<M>(game: GameId, level: BotLevel, state: unknown, mood?: BotMood): Promise<M> {
  const req: BotRequest = { id: nextId++, game, level, mood, state }
  if (senzaFilo) return quiDentro(req) as Promise<M>
  return new Promise((ok, no) => {
    pending.set(req.id, { req, ok: ok as (m: unknown) => void, no })
    try {
      getWorker().postMessage(req)
    } catch {
      rinuncia()
    }
  })
}

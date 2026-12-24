import type { BotLevel } from '../core/brand'
import type { BotMood } from '../core/moods'
import type { GameId } from '../core/engine'

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, (move: unknown) => void>()

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ id: number; move: unknown }>) => {
      pending.get(e.data.id)?.(e.data.move)
      pending.delete(e.data.id)
    }
  }
  return worker
}

export function askBot<M>(game: GameId, level: BotLevel, state: unknown, mood?: BotMood): Promise<M> {
  return new Promise((resolve) => {
    const id = nextId++
    pending.set(id, resolve as (m: unknown) => void)
    getWorker().postMessage({ id, game, level, mood, state })
  })
}

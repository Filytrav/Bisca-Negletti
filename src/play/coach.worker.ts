/// <reference lib="webworker" />
import { coachMatch, type CoachMatch } from '../core/coach'

// L'allenatore fa tanti conti: lavora in un thread a parte, così lo schermo resta fluido.
self.onmessage = (e: MessageEvent<CoachMatch>) => {
  const post = (x: unknown) => (self as unknown as Worker).postMessage(x)
  try {
    const report = coachMatch(e.data, (done) => post({ done }))
    post({ report })
  } catch (err) {
    post({ error: String(err) })
  }
}

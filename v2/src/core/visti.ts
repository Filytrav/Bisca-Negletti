import type { GameId } from './engine'
import type { H2H } from './stats'

/** una persona incontrata online: come si chiamava, quando e a cosa */
export interface Visto {
  name: string
  avatar?: string
  t: number
  g: GameId
}
/** quante se ne tengono */
export const VISTI_MAX = 12

/** di ognuno vale l'ultima volta; si tengono i più freschi */
export function unisciVisti(list: Record<string, Visto>[]): Record<string, Visto> {
  const out: Record<string, Visto> = {}
  for (const r of list) for (const [uid, v] of Object.entries(r)) if (!out[uid] || v.t > out[uid].t) out[uid] = v
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1].t - a[1].t).slice(0, VISTI_MAX))
}

/** "Giocati di recente", dal più nuovo. Le partite di prima si ritrovano nei testa a testa, che però hanno solo gli avversari. */
export function recenti(s: { visti?: Record<string, Visto>; h2h?: Record<string, H2H> }, io?: string | null): (Visto & { uid: string })[] {
  const vecchi = Object.fromEntries(Object.entries(s.h2h ?? {}).flatMap(([uid, h]) => (h.last?.[0] ? [[uid, { name: h.name, t: h.last[0].t, g: h.last[0].g }]] : [])))
  return Object.entries(unisciVisti([s.visti ?? {}, vecchi])).map(([uid, v]) => ({ uid, ...v })).filter((v) => v.uid !== io)
}

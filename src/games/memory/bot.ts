import type { BotLevel } from '../../core/brand'
import { MEMORY_COST, type MemoryMove, type MemoryState } from './engine'

/**
 * Bot del Memory: ricorda le carte già viste, ma con una memoria che dipende dal livello
 * (Zio Lag si scorda quasi tutto, il Professore ricorda tutto).
 */
const RECALL: Record<BotLevel, number> = { facile: 0.25, medio: 0.6, difficile: 1 }

export function memoryBot(s: MemoryState, level: BotLevel, rand = Math.random): MemoryMove {
  const free = s.cards.flatMap((_, i) => (s.taken[i] === null && i !== s.open ? [i] : []))
  // cosa ricorda il bot: ogni carta vista la ricorda con probabilità RECALL (stabile per carta e mossa)
  const spied = (i: number) => !!s.peeks?.some((p) => p.by === s.turn && p.i === i)
  const remembers = (i: number) => (s.seen[i] || spied(i)) && (RECALL[level] >= 1 || pseudo(i, s.moveCount >> 1) < RECALL[level])
  const known = free.filter(remembers)
  const unknown = free.filter((i) => !s.seen[i] && !spied(i))
  const usesPowers = !!s.powers && !(level === 'facile' && rand() < 0.6)
  const e = s.energy?.[s.turn] ?? 0
  const anyUnknown = () => (unknown.length ? unknown : free)[Math.floor(rand() * (unknown.length ? unknown.length : free.length))]

  if (s.open !== null) {
    // seconda carta: se ricorda la gemella la gira, altrimenti tenta una sconosciuta
    const twin = known.find((i) => s.cards[i] === s.cards[s.open!])
    if (twin !== undefined) return twin
    // non la conosce: guarda prima una carta da solo
    if (usesPowers && e >= MEMORY_COST.peek && unknown.length > 1) return { t: 'peek', i: anyUnknown() }
    return anyUnknown()
  }
  // prima carta: se conosce già una coppia intera la prende
  for (const i of known) {
    const j = known.find((k) => k !== i && s.cards[k] === s.cards[i])
    if (j !== undefined) return i
  }
  if (usesPowers && e >= MEMORY_COST.bis && !s.bis) return { t: 'bis' }
  return anyUnknown()
}

/** numero "casuale" ma ripetibile tra 0 e 1 */
function pseudo(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) >>> 0
  h = ((h ^ (h >>> 13)) * 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

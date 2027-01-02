import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { canUse } from '../../core/picks'
import { covered, MEMORY_COST, type MemoryMove, type MemoryPower, type MemoryState } from './engine'

/**
 * Bot del Memory: ricorda le carte già viste, ma con una memoria che dipende dal livello
 * (Zio Lag si scorda quasi tutto, il Professore ricorda tutto).
 */
const RECALL: Record<BotLevel, number> = { facile: 0.25, medio: 0.6, difficile: 1 }

export function memoryBot(s: MemoryState, level: BotLevel, rand = Math.random, mood?: BotMood): MemoryMove {
  const free = s.cards.flatMap((_, i) => (covered(s, i) ? [i] : []))
  // cosa ricorda il bot: ogni carta vista la ricorda con probabilità RECALL (stabile per carta e mossa)
  const spied = (i: number) => !!s.peeks?.some((p) => p.by === s.turn && p.i === i)
  // la carta appena guardata col Lampo non se la scorda nessuno
  const fresh = (i: number) => s.lastPower?.t === 'peek' && s.lastPower.by === s.turn && s.lastPower.at === s.moveCount && s.lastPower.cells.includes(i)
  const remembers = (i: number) => fresh(i) || ((s.seen[i] || spied(i)) && (RECALL[level] >= 1 || pseudo(i, s.moveCount >> 1) < RECALL[level]))
  const known = free.filter(remembers)
  const unknown = free.filter((i) => !s.seen[i] && !spied(i))
  const usesPowers = !!s.powers && !(level === 'facile' && rand() < 0.6)
  const can = (t: MemoryPower) => usesPowers && s.energy![s.turn] >= MEMORY_COST[t] && canUse('memory', s, s.turn, t)
  const anyUnknown = () => (unknown.length ? unknown : free)[Math.floor(rand() * (unknown.length ? unknown.length : free.length))]

  // con Bis o Terza carta pronti si cerca la coppia sul serio: il carattere aspetta
  if (s.bis || s.third) mood = undefined
  const w = MOOD_WEIGHT[level]

  if (s.open !== null) {
    // seconda carta: se ricorda la gemella la gira, altrimenti tenta una sconosciuta
    const twin = known.find((i) => s.cards[i] === s.cards[s.open!] || (s.open2 != null && s.cards[i] === s.cards[s.open2]))
    if (twin !== undefined) return twin
    // non la conosce: guarda prima una carta da solo
    if (can('peek') && unknown.length > 1) return { t: 'peek', i: anyUnknown() }
    // il prudente gira una carta già vista: così non scopre niente di nuovo agli altri
    const old = free.filter((i) => s.seen[i] && i !== s.open && i !== s.open2)
    if (mood === 'prudente' && old.length && unknown.length > 2 && rand() < 0.7 * w) return old[Math.floor(rand() * old.length)]
    return anyUnknown()
  }
  // lo spericolato ogni tanto tenta la fortuna anche se conosce già una coppia
  if (mood === 'spericolato' && unknown.length > 2 && rand() < 0.35 * w) return anyUnknown()
  // prima carta: se conosce già una coppia intera la prende
  for (const i of known) {
    const j = known.find((k) => k !== i && s.cards[k] === s.cards[i])
    if (j !== undefined) return i
  }
  if (can('bis') && !s.bis) return { t: 'bis' }
  if (can('third') && !s.third) return { t: 'third' }
  // lucchetto: tiene per sé una carta che ha già visto e di cui non sa la gemella
  if (can('lock') && !s.lock && known.length) return { t: 'lock', i: known[Math.floor(rand() * known.length)] }
  // il bugiardo riparte da una carta già vista, come se se la fosse scordata
  if (mood === 'bugiardo' && known.length && unknown.length > 2 && rand() < 0.6 * w) return known[Math.floor(rand() * known.length)]
  return anyUnknown()
}

/** numero "casuale" ma ripetibile tra 0 e 1 */
function pseudo(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) >>> 0
  h = ((h ^ (h >>> 13)) * 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

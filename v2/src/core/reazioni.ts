import { BRAND } from '../tema'
import { STICKERS } from './art'
import { XMAS_STICKERS } from './natale'
import { useSettings } from './settings'
import { tolto } from './vetrina'

/** Reazioni della chat: "s:" uno sticker, "t:" una frase. */
export const REACTIONS = Object.keys(STICKERS).map((k) => `s:${k}`)
export const REAZIONI_NATALE = Object.keys(XMAS_STICKERS).map((k) => `s:${k}`)

/** frasi pronte della chat veloce */
export const PHRASES = [
  'Bel colpo! 👏',
  'Sbrigati! ⏰',
  'Ma come hai fatto?! 😱',
  'Fortuna sfacciata 🍀',
  'Questa la vinco io 😎',
  'Che figuraccia 🙈',
  `Ciao ${BRAND.gruppo}! 👋`,
  'Rivincita? 🔁',
  'GG, bravi tutti 🤝',
  'Non ci credo… 😤',
  'Stai bluffando 🤨',
  'Pensaci bene 🤔',
]

/** quante se ne tengono pronte */
export const PRONTE_MAX = 6
export const DI_PARTENZA = ['s:ride', 's:gg', 's:shock', 's:occhiolino', `t:${PHRASES[0]}`, `t:${PHRASES[7]}`]

/** tutte quelle che si possono scegliere: gli sticker di Natale solo per chi ha aperto il regalo */
export const sceglibili = (natale: boolean) => [...REACTIONS, ...(natale ? REAZIONI_NATALE : []), ...PHRASES.map((f) => `t:${f}`)].filter((r) => !tolto('reazioni', r))

/** le mie, senza quelle che nel frattempo non ci sono più; mai scelte = quelle di partenza */
export function mieReazioni(scelte: string[] | undefined, natale: boolean) {
  const si = sceglibili(natale), mie = (scelte ?? []).filter((r) => si.includes(r)).slice(0, PRONTE_MAX)
  if (mie.length) return mie
  const pronte = DI_PARTENZA.filter((r) => si.includes(r))
  return pronte.length ? pronte : si.slice(0, PRONTE_MAX)
}
export const useMieReazioni = (natale: boolean) => mieReazioni(useSettings((s) => s.reazioni), natale)

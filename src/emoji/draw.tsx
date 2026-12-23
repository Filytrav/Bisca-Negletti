import { createElement, Fragment, type ReactNode } from 'react'

/**
 * Emoji nostre: al posto di quelle del telefono (diverse tra iPhone e Android) si vedono i disegni di public/art/emoji-*.webp,
 * tre misure dello stesso foglio 9×9 nello stesso ordine di SHEET. Nei testi si continuano a scrivere le emoji normali: le cambia il runtime JSX qui accanto.
 */
const SHEET = [...'⚡🛡🔥🎲👑🎯⭐✨⚔💥💣🚢🧠🔍🎓✅🎮👥📅🏅🎰📣🧹🧺💛🍀♟🔁⏰👏👋🤝🎉🪅🤡🐣🥚🌷☀🏖🍉🍦🌊🐚🎃👻🧛🕷🦇🌿🧦⛄❄😗😏🙄🤷😛😌🤥😎🙈🤔🤫🎩🎭🐰🕶🧙🎄🎁🦌🍗😱😉😤🔴🃏🂡🃎💰']
const SIDE = 9
/** emoji che usano il disegno di un'altra */
const SAME: Record<string, string> = { '✋': '👋', '🤨': '🤔', '🎊': '🎉' }

const at = new Map(SHEET.map((e, i) => [e, i]))
for (const [e, to] of Object.entries(SAME)) at.set(e, at.get(to)!)

/** \uFE0F: il segno invisibile che chiede la versione a colori */
const FIND = new RegExp(`(${[...at.keys()].join('|')})\\uFE0F?`, 'gu')
/** quasi tutti i testi non hanno emoji: si scartano subito */
const MAYBE = /[\u2300-\u2BFF\u{1F000}-\u{1FAFF}]/u

export const hasEmoji = (text: string) => MAYBE.test(text) && text.search(FIND) >= 0

/** il testo senza le nostre emoji, dove i disegni non possono stare (le voci dei menu a tendina) */
export const withoutEmoji = (text: string) => (hasEmoji(text) ? text.replace(FIND, '').trimStart() : text)

/** il testo con i disegni al posto delle emoji */
export function drawEmoji(text: string): ReactNode {
  if (!hasEmoji(text)) return text
  // split con un gruppo: i posti dispari sono le emoji
  const parts = text.split(FIND).map((part, k) => {
    if (k % 2 === 0) return part
    const i = at.get(part)!
    const pos = `${((i % SIDE) / (SIDE - 1)) * 100}% ${(Math.floor(i / SIDE) / (SIDE - 1)) * 100}%`
    return createElement('span', { key: k, role: 'img', 'aria-label': part, className: 'emoji', style: { backgroundPosition: pos } })
  })
  return createElement(Fragment, null, ...parts)
}

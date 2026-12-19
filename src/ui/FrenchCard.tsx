import clsx from 'clsx'
import { motion, type HTMLMotionProps } from 'motion/react'

/** Mazzo francese (Carte bugiarde, poi Blackjack): le 12 figure sono illustrate, il resto lo disegna il codice. */
export type FrenchSuit = 'h' | 'd' | 'c' | 's'
export type FrenchFigure = 'J' | 'Q' | 'K'

export const FRENCH_SUITS: FrenchSuit[] = ['h', 'd', 'c', 's']
export const SUIT_SYMBOL: Record<FrenchSuit, string> = { h: '♥', d: '♦', c: '♣', s: '♠' }
export const SUIT_NAME: Record<FrenchSuit, string> = { h: 'cuori', d: 'quadri', c: 'fiori', s: 'picche' }
/** colori delle figure illustrate: cuori rosa, quadri oro, fiori verde, picche azzurro */
export const FRENCH_COLOR: Record<FrenchSuit, string> = { h: '#ff3d7f', d: '#ffd166', c: '#3dff8a', s: '#3fb8ff' }
const FIGURE_NAME: Record<FrenchFigure, string> = { J: 'Fante', Q: 'Donna', K: 'Re' }

/**
 * Mazzo francese, separato da quello italiano: le figure stanno in public/decks/francese (J-h.webp, Q-d.webp...).
 * Per cambiarle basta sostituire i file e alzare questo numero, così i telefoni scaricano quelle nuove.
 */
export const FRENCH_DECK_VERSION = 1
export const frenchFaceUrl = (f: FrenchFigure, s: FrenchSuit) => `${import.meta.env.BASE_URL}decks/francese/${f}-${s}.webp?v=${FRENCH_DECK_VERSION}`

const HL = { blue: '#3ff0ff', pink: '#ff2bd6', gold: '#ffd166' }

interface Props extends Omit<HTMLMotionProps<'div'>, 'children'> {
  figure: FrenchFigure
  suit: FrenchSuit
  width?: number
  highlight?: 'blue' | 'pink' | 'gold' | null
}

/** Una figura del mazzo francese: illustrazione intera in alto, lettera e seme in basso. */
export function FrenchCard({ figure, suit, width = 72, highlight, className, style, ...rest }: Props) {
  const height = Math.round(width * 1.6)
  const color = FRENCH_COLOR[suit]
  const glow = highlight ? `0 0 0 2px ${HL[highlight]}, 0 0 18px ${HL[highlight]}, var(--shadow-card)` : 'var(--shadow-card)'
  return (
    <motion.div
      className={clsx(!className?.includes('absolute') && 'relative', 'shrink-0 select-none overflow-hidden rounded-[10%/6.25%] bg-night-950', className)}
      style={{ width, height, boxShadow: glow, ...style }}
      role="img"
      aria-label={`${FIGURE_NAME[figure]} di ${SUIT_NAME[suit]}`}
      {...rest}
    >
      <img src={frenchFaceUrl(figure, suit)} alt="" draggable={false} className="absolute inset-x-0 top-0 w-full" style={{ height: width * (4 / 3) }} />
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-[6%] font-display leading-none" style={{ height: height - width * (4 / 3), color, fontSize: width * 0.2, textShadow: `0 0 6px ${color}` }}>
        <span>{figure}</span>
        <span>{SUIT_SYMBOL[suit]}</span>
      </div>
      <span className="absolute left-[6%] top-[3%] font-display leading-none" style={{ color, fontSize: width * 0.17, textShadow: '0 1px 3px #000, 0 0 6px #000' }}>
        {figure}
        <span className="block text-center" style={{ fontSize: width * 0.14 }}>{SUIT_SYMBOL[suit]}</span>
      </span>
      <div className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ boxShadow: `inset 0 0 0 ${Math.max(1, width * 0.025)}px ${color}` }} />
    </motion.div>
  )
}

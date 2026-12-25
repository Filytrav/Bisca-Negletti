import { ORO } from '../core/tinta'
import clsx from 'clsx'
import { motion, type HTMLMotionProps } from 'motion/react'
import { useSettings } from '../core/settings'
import { BarFrancese } from './BarFace'

/** Mazzo francese (Carte bugiarde, poi Blackjack): le 12 figure sono illustrate, il resto lo disegna il codice. */
export type FrenchSuit = 'h' | 'd' | 'c' | 's'
export type FrenchFigure = 'J' | 'Q' | 'K'

export const FRENCH_SUITS: FrenchSuit[] = ['h', 'd', 'c', 's']
export const SUIT_SYMBOL: Record<FrenchSuit, string> = { h: '♥', d: '♦', c: '♣', s: '♠' }
export const SUIT_NAME: Record<FrenchSuit, string> = { h: 'cuori', d: 'quadri', c: 'fiori', s: 'picche' }
/** colori delle figure illustrate del mazzo Negletti: cuori rosa, quadri oro, fiori verde, picche azzurro */
export const FRENCH_COLOR: Record<FrenchSuit, string> = { h: '#ff3d7f', d: ORO, c: '#3dff8a', s: '#3fb8ff' }
const FIGURE_NAME: Record<FrenchFigure, string> = { J: 'Fante', Q: 'Donna', K: 'Re' }

/**
 * Mazzo francese, separato da quello italiano: le figure stanno in public/decks/francese (J-h.webp, Q-d.webp...).
 * Per cambiarle basta sostituire i file e alzare questo numero, così i telefoni scaricano quelle nuove.
 */
export const FRENCH_DECK_VERSION = 2
export const frenchFaceUrl = (f: FrenchFigure, s: FrenchSuit) => `${import.meta.env.BASE_URL}decks/francese/${f}-${s}.webp?v=${FRENCH_DECK_VERSION}`

const HL = { blue: 'var(--mio)', pink: 'var(--suo)', gold: ORO }

/** `mazzo` si passa solo per far vedere un mazzo diverso da quello scelto */
const useDaBar = (mazzo?: string) => useSettings((s) => (mazzo ?? s.deckId) === 'bar')

interface Props extends Omit<HTMLMotionProps<'div'>, 'children'> {
  figure: FrenchFigure
  suit: FrenchSuit
  width?: number
  highlight?: 'blue' | 'pink' | 'gold' | null
  mazzo?: string
}

/** Una figura del mazzo francese: illustrazione intera in alto, lettera e seme in basso. */
export function FrenchCard({ figure, suit, width = 72, highlight, mazzo, className, style, ...rest }: Props) {
  const bar = useDaBar(mazzo)
  const height = Math.round(width * 1.6)
  const color = FRENCH_COLOR[suit]
  const glow = highlight ? `0 0 0 3px ${HL[highlight]}, 0 0 0 5px rgb(20 10 4 / .45), var(--shadow-card)` : 'var(--shadow-card)'
  return (
    <motion.div
      className={clsx(!className?.includes('absolute') && 'relative', 'shrink-0 select-none overflow-hidden rounded-[10%/6.25%] bg-fondo-950', className)}
      style={{ width, height, boxShadow: glow, ...style }}
      role="img"
      aria-label={`${FIGURE_NAME[figure]} di ${SUIT_NAME[suit]}`}
      {...rest}
    >
      {bar ? <BarFrancese rank={figure} suit={suit} /> : <>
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
      </>}
    </motion.div>
  )
}

export type FrenchRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10'
const RANK_NAME: Record<FrenchRank, string> = { A: 'Asso', 2: 'Due', 3: 'Tre', 4: 'Quattro', 5: 'Cinque', 6: 'Sei', 7: 'Sette', 8: 'Otto', 9: 'Nove', 10: 'Dieci' }
/**
 * Carte numerate e assi illustrati: quando arrivano le immagini (public/decks/francese/7-h.webp, A-s.webp…)
 * si aggiungono qui e il gioco le usa al posto dei semi disegnati.
 */
export const FRENCH_PIP_ART = new Set<string>((['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const).flatMap((r) => ['h', 'd', 'c', 's'].map((s) => `${r}-${s}`)))

/** posizione dei semi sulla carta (x, y in percentuale del riquadro centrale) */
const L = 27, C = 50, R = 73
const PIPS: Record<string, [number, number][]> = {
  2: [[C, 18], [C, 82]],
  3: [[C, 18], [C, 50], [C, 82]],
  4: [[L, 18], [R, 18], [L, 82], [R, 82]],
  5: [[L, 18], [R, 18], [C, 50], [L, 82], [R, 82]],
  6: [[L, 18], [R, 18], [L, 50], [R, 50], [L, 82], [R, 82]],
  7: [[L, 18], [R, 18], [C, 34], [L, 50], [R, 50], [L, 82], [R, 82]],
  8: [[L, 18], [R, 18], [C, 34], [L, 50], [R, 50], [C, 66], [L, 82], [R, 82]],
  9: [[L, 16], [R, 16], [L, 39], [R, 39], [C, 50], [L, 61], [R, 61], [L, 84], [R, 84]],
  10: [[L, 16], [R, 16], [C, 28], [L, 39], [R, 39], [L, 61], [R, 61], [C, 72], [L, 84], [R, 84]],
}

/** Asso o carta numerata del mazzo francese: semi disegnati dal codice (o l'illustrazione, se c'è). */
export function FrenchPipCard({ rank, suit, width = 72, highlight, mazzo, className, style, ...rest }: Omit<Props, 'figure'> & { rank: FrenchRank }) {
  const bar = useDaBar(mazzo)
  const height = Math.round(width * 1.6)
  const color = FRENCH_COLOR[suit]
  const sym = SUIT_SYMBOL[suit]
  const glow = highlight ? `0 0 0 3px ${HL[highlight]}, 0 0 0 5px rgb(20 10 4 / .45), var(--shadow-card)` : 'var(--shadow-card)'
  const art = FRENCH_PIP_ART.has(`${rank}-${suit}`) ? `${import.meta.env.BASE_URL}decks/francese/${rank}-${suit}.webp?v=${FRENCH_DECK_VERSION}` : null
  const corner = (flip: boolean) => (
    <span className={clsx('absolute z-10 text-center font-display leading-none', flip ? 'bottom-[3%] right-[6%] rotate-180' : 'left-[6%] top-[3%]')} style={{ color, fontSize: width * 0.19, textShadow: `0 0 6px ${color}` }}>
      {rank}
      <span className="block" style={{ fontSize: width * 0.15 }}>{sym}</span>
    </span>
  )
  return (
    <motion.div
      className={clsx(!className?.includes('absolute') && 'relative', 'shrink-0 select-none overflow-hidden rounded-[10%/6.25%] bg-fondo-950', className)}
      style={{ width, height, boxShadow: glow, ...style }}
      role="img"
      aria-label={`${RANK_NAME[rank]} di ${SUIT_NAME[suit]}`}
      {...rest}
    >
      {bar ? <BarFrancese rank={rank} suit={suit} /> : <>
      <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 45%, ${color}22, transparent 70%)` }} />
      {art ? (
        <img src={art} alt="" draggable={false} className="absolute inset-x-[8%] top-[12%] h-[76%] w-[84%] object-contain" />
      ) : rank === 'A' ? (
        <span className="absolute inset-0 flex items-center justify-center" style={{ color, fontSize: width * 0.75, textShadow: `0 0 14px ${color}, 0 0 4px #fff8` }}>
          {sym}
        </span>
      ) : (
        <div className="absolute inset-x-[14%] inset-y-[12%]">
          {PIPS[rank].map(([x, y], i) => (
            <span key={i} className="absolute -translate-x-1/2 -translate-y-1/2 leading-none" style={{ left: `${x}%`, top: `${y}%`, color, fontSize: width * 0.22, textShadow: `0 0 6px ${color}`, rotate: y > 55 ? '180deg' : undefined }}>
              {sym}
            </span>
          ))}
        </div>
      )}
      {corner(false)}
      {corner(true)}
      <div className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ boxShadow: `inset 0 0 0 ${Math.max(1, width * 0.025)}px ${color}` }} />
      </>}
    </motion.div>
  )
}

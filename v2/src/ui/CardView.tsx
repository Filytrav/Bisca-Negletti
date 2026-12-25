import { BACK_ART } from '../core/cosmetics'
import clsx from 'clsx'
import { motion, type HTMLMotionProps } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { cardName, rankOf, type CardId, type Suit } from '../core/cards'
import { artUrl, backUrl, builtinDeck, faceUrl, useDecks } from '../core/decks'
import { useSettings, type CardBack } from '../core/settings'
import { BarFace } from './BarFace'
import { NegFace } from './NegFace'
import { useTilt } from './useTilt'

/** colori dei semi per scritte, icone e medaglioni: cambiano col tema (index.css) */
export const SUIT_COLOR: Record<Suit, string> = { C: 'var(--seme-c)', D: 'var(--seme-d)', S: 'var(--seme-s)', B: 'var(--seme-b)' }

interface CardViewProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  card?: CardId
  faceUp?: boolean
  width?: number
  back?: CardBack
  highlight?: 'blue' | 'pink' | 'gold' | null
  dim?: boolean
  /** la carta arriva coperta e si gira (es. carta appena pescata in mano) */
  flipIn?: boolean
  /** carta appena calata sul tavolo: un'onda di luce quando tocca il panno (un numero = dopo quanti secondi) */
  slam?: boolean | number
  /** si inclina sotto il dito anche se il tocco lo gestisce chi la contiene */
  alive?: boolean
}

/** carte speciali (assi, settebello, re): riflesso olografico */
export const isSpecialCard = (c: CardId) => rankOf(c) === 1 || rankOf(c) === 10 || c === 'D7'

/** Carta da gioco: fronte dal deck pack attivo (o disegnato dal gioco), retro dalle impostazioni. */
export function CardView({ card, faceUp = true, width = 72, back, highlight, dim, flipIn, slam, alive, className, style, ...rest }: CardViewProps) {
  const lite = useSettings((st) => st.lite)
  const height = Math.round(width * 1.6)
  const showFace = !!(faceUp && card)
  // si disegnano entrambi i lati solo se la carta ha cambiato lato almeno una volta (o deve girarsi arrivando)
  const sides = useRef({ face: showFace, back: !showFace || !!flipIn })
  if (showFace) sides.current.face = true
  else sides.current.back = true
  // carta viva: solo quelle che si possono toccare
  const touchable = !lite && showFace && (alive || !!rest.whileHover)
  const tilt = useTilt(touchable)
  const both = sides.current.face && sides.current.back && !!card
  return (
    <motion.div
      className={clsx(!className?.includes('absolute') && 'relative', 'shrink-0 select-none rounded-[10%/6.25%]', className)}
      style={{ width, height, ...style }}
      role="img"
      aria-label={showFace ? cardName(card) : 'Carta coperta'}
      {...(touchable ? tilt.on : null)}
      {...rest}
    >
      <div
        ref={tilt.body}
        className={clsx('card-tilt absolute inset-0 rounded-[inherit] shadow-[var(--shadow-card)]', dim && 'brightness-50 saturate-50')}
        style={
          highlight
            ? { boxShadow: `0 0 0 3px ${HL[highlight]}, 0 0 0 5px rgb(20 10 4 / .45), var(--shadow-card)` }
            : undefined
        }
      >
        {both ? (
          <motion.div
            className="relative h-full w-full rounded-[inherit]"
            style={{ transformStyle: 'preserve-3d', transformPerspective: 700 }}
            initial={flipIn && showFace ? { rotateY: 180 } : false}
            animate={{ rotateY: showFace ? 0 : 180 }}
            transition={{ duration: 0.55, ease: [0.3, 1.4, 0.5, 1] }}
          >
            <div className="absolute inset-0 rounded-[inherit]" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
              <Face card={card!} />
            </div>
            <div className="absolute inset-0 rounded-[inherit]" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
              <Back kind={back} />
            </div>
          </motion.div>
        ) : showFace ? (
          <Face card={card!} />
        ) : (
          <Back kind={back} />
        )}
        {showFace && !lite && isSpecialCard(card!) && <span aria-hidden className="card-holo pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" />}
        {touchable && <span ref={tilt.glare} aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 mix-blend-screen transition-opacity duration-200" />}
      </div>
      {slam && !lite && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] border-2 border-oro/80"
          style={{ boxShadow: 'inset 0 0 0 2px #ffd166' }}
          initial={{ scale: 1, opacity: 0 }}
          animate={{ scale: [1, 1.35, 1.6], opacity: [0, 0.9, 0] }}
          transition={{ duration: 0.6, delay: typeof slam === 'number' ? slam : 0.28, ease: 'easeOut' }}
        />
      )}
    </motion.div>
  )
}

const HL = { blue: 'var(--mio)', pink: 'var(--suo)', gold: 'var(--oro)' }

function Face({ card }: { card: CardId }) {
  const deckId = useSettings((s) => s.deckId)
  const cardStyle = useSettings((s) => s.cardStyle)
  const artLayout = useSettings((s) => s.artLayout)
  const decks = useDecks()
  const deck = decks.find((d) => d.id === deckId) ?? builtinDeck
  if (deck.faces === 'builtin-bar') return <BarFace card={card} />
  const url = faceUrl(deck, card)
  if (url) return <img src={url} alt="" draggable={false} decoding="async" className="h-full w-full rounded-[inherit] bg-white object-cover" />
  return <NegFace card={card} variant={cardStyle} art={artUrl(deck, card)} full={artLayout === 'full'} />
}

function Back({ kind }: { kind?: CardBack }) {
  const setting = useSettings((s) => s.cardBack)
  const deckId = useSettings((s) => s.deckId)
  const decks = useDecks()
  const k = kind ?? setting
  if (BACK_ART.has(k)) return <ImgBack url={`${import.meta.env.BASE_URL}art/backs/${k}.webp`} />
  if (k === 'logo') return <ImgBack url={`${import.meta.env.BASE_URL}decks/negletti/back.png`} />
  const deck = k === 'negletti' ? builtinDeck : (decks.find((d) => d.id === deckId) ?? builtinDeck)
  const url = backUrl(deck)
  if (!url) return <RetroSemplice />
  return <ImgBack url={url} />
}

/** url delle immagini che non si sono caricate: per quelle si usa il retro disegnato */
const brokenBacks = new Set<string>()

function ImgBack({ url }: { url: string }) {
  // il retro disegnato (SVG con filtri, costoso) si mostra solo se l'immagine manca
  const [broken, setBroken] = useState(() => brokenBacks.has(url))
  if (broken) return <RetroSemplice />
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[inherit] bg-fondo-900">
      <img
        src={url}
        alt=""
        draggable={false}
        decoding="async"
        className="absolute inset-0 h-full w-full rounded-[inherit] object-cover"
        onError={() => {
          brokenBacks.add(url)
          setBroken(true)
        }}
      />
    </div>
  )
}

/* ---------- I semi disegnati dal codice ---------- */

export function SuitIcon({ suit, size = 20, glow = true }: { suit: Suit; size?: number; glow?: boolean }) {
  const c = SUIT_COLOR[suit]
  return (
    <svg width={size} height={size} viewBox="-14 -14 28 28" aria-hidden style={glow ? { filter: `drop-shadow(0 2px 3px rgb(0 0 0 / .55))` } : undefined}>
      <SuitPath suit={suit} color={c} />
    </svg>
  )
}

function SuitPath({ suit, color }: { suit: Suit; color: string }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  switch (suit) {
    case 'C': // coppa
      return (
        <g {...p}>
          <path d="M-9 -10 H9 C9 -1 5 3 0 3 C-5 3 -9 -1 -9 -10 Z" fill={color} fillOpacity={0.2} />
          <path d="M0 3 V8 M-6 11 H6 M-4 8 H4" />
        </g>
      )
    case 'D': // denaro
      return (
        <g {...p}>
          <circle r="10.5" fill={color} fillOpacity={0.13} />
          <circle r="6" />
          <path d="M0 -3 L3 0 L0 3 L-3 0 Z" fill={color} stroke="none" />
        </g>
      )
    case 'S': // spada
      return (
        <g {...p}>
          <path d="M0 -12 L2.5 -8 V5 H-2.5 V-8 Z" fill={color} fillOpacity={0.2} />
          <path d="M-7 5 H7 M0 5 V11 M-2 12 H2" />
        </g>
      )
    case 'B': // bastone
      return (
        <g {...p} transform="rotate(-35)">
          <path d="M-2.6 -12 C1.5 -12 3 -10 3 -7 V11 C3 12.5 -3 12.5 -3 11 V-7 C-4 -9 -4.5 -12 -2.6 -12 Z" fill={color} fillOpacity={0.2} />
          <path d="M3 -3 h2.5 M-3 2 h-2.5 M3 6 h2" />
        </g>
      )
  }
}

/** retro di riserva, finché l'immagine non c'è: panno rosso, cornice d'ottone e la N */
export function RetroSemplice() {
  const pattern = `rs-${useId().replace(/:/g, '')}`
  return (
    <svg viewBox="0 0 100 160" className="h-full w-full rounded-[inherit]" aria-hidden>
      <defs>
        <pattern id={pattern} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill="#7a2018" />
          <path d="M0 7h14M7 0v14" stroke="#d9a441" strokeOpacity="0.35" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="1" y="1" width="98" height="158" rx="9" fill={`url(#${pattern})`} stroke="#f0deb4" strokeWidth="2.5" />
      <rect x="8" y="8" width="84" height="144" rx="6" fill="none" stroke="#d9a441" strokeWidth="1.5" />
      <circle cx="50" cy="80" r="17" fill="#4a120c" stroke="#d9a441" strokeWidth="2" />
      <text x="50" y="88" textAnchor="middle" fontSize="22" fontFamily="var(--font-display)" fill="#ffc765">N</text>
    </svg>
  )
}

import { BACK_ART } from '../core/cosmetics'
import clsx from 'clsx'
import { motion, type HTMLMotionProps } from 'motion/react'
import { memo, useId, useRef, useState } from 'react'
import { cardName, rankOf, suitOf, type CardId, type Rank, type Suit } from '../core/cards'
import { artUrl, backUrl, builtinDeck, faceUrl, useDecks } from '../core/decks'
import { useSettings, type CardBack } from '../core/settings'
import { NegFace } from './NegFace'
import { useTilt } from './useTilt'

/** colori dei semi per scritte, icone e medaglioni: cambiano col tema (index.css) */
export const SUIT_COLOR: Record<Suit, string> = { C: 'var(--seme-c)', D: 'var(--seme-d)', S: 'var(--seme-s)', B: 'var(--seme-b)' }
/** il mazzo al neon resta al neon: è un disegno scelto da chi gioca */
const NEON_SEME: Record<Suit, string> = { C: '#ff2bd6', D: '#ffd166', S: '#3ff0ff', B: '#9b30ff' }
const RANK_LABEL: Record<Rank, string> = { 1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10' }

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

/** Carta da gioco: fronte dal deck pack attivo (o neon disegnato), retro dalle impostazioni. */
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
            ? { boxShadow: `0 0 0 2px ${HL[highlight]}, 0 0 18px ${HL[highlight]}, var(--shadow-card)` }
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
          className="pointer-events-none absolute inset-0 rounded-[inherit] border-2 border-neon-gold/80"
          style={{ boxShadow: '0 0 18px #ffd166' }}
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
  const url = faceUrl(deck, card)
  if (url) return <img src={url} alt="" draggable={false} decoding="async" className="h-full w-full rounded-[inherit] bg-white object-cover" />
  return deck.faces === 'builtin-neon' ? <NeonFace card={card} /> : <NegFace card={card} variant={cardStyle} art={artUrl(deck, card)} full={artLayout === 'full'} />
}

function Back({ kind }: { kind?: CardBack }) {
  const setting = useSettings((s) => s.cardBack)
  const deckId = useSettings((s) => s.deckId)
  const decks = useDecks()
  const k = kind ?? setting
  if (k === 'neon') return <NeonBack />
  if (k === 'natale' || k === 'maglione' || k === 're-natale') return <ImgBack url={`${import.meta.env.BASE_URL}art/backs/${k}.webp`} />
  if (k === 'oro' || k === 'arcade' || k === 'galassia' || k === 'leggenda') return BACK_ART.has(k) ? <ImgBack url={`${import.meta.env.BASE_URL}art/backs/${k}.webp`} /> : <SpecialBack kind={k} />
  if (k === 'logo') return <ImgBack url={`${import.meta.env.BASE_URL}decks/negletti/back.png`} />
  const deck = k === 'negletti' ? builtinDeck : (decks.find((d) => d.id === deckId) ?? builtinDeck)
  const url = backUrl(deck)
  if (!url) return <NeonBack />
  return <ImgBack url={url} />
}

/** url delle immagini che non si sono caricate: per quelle si usa il retro disegnato */
const brokenBacks = new Set<string>()

function ImgBack({ url }: { url: string }) {
  // il retro disegnato (SVG con filtri, costoso) si mostra solo se l'immagine manca
  const [broken, setBroken] = useState(() => brokenBacks.has(url))
  if (broken) return <NeonBack />
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[inherit] bg-night-900">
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

/* ---------- Grafica neon disegnata dal codice ---------- */

export function SuitIcon({ suit, size = 20, glow = true }: { suit: Suit; size?: number; glow?: boolean }) {
  const c = SUIT_COLOR[suit]
  return (
    <svg width={size} height={size} viewBox="-14 -14 28 28" aria-hidden style={glow ? { filter: `drop-shadow(0 0 3px ${c})` } : undefined}>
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

/** posizioni dei semi (viewBox 100x160) per le carte numerali */
const PIPS: Record<number, [number, number][]> = {
  1: [[50, 80]],
  2: [[50, 50], [50, 110]],
  3: [[50, 42], [50, 80], [50, 118]],
  4: [[32, 52], [68, 52], [32, 108], [68, 108]],
  5: [[32, 48], [68, 48], [50, 80], [32, 112], [68, 112]],
  6: [[32, 44], [68, 44], [32, 80], [68, 80], [32, 116], [68, 116]],
  7: [[32, 40], [68, 40], [50, 62], [32, 86], [68, 86], [32, 120], [68, 120]],
}

export const NeonFace = memo(function NeonFace({ card }: { card: CardId }) {
  const suit = suitOf(card)
  const rank = rankOf(card)
  const c = NEON_SEME[suit]
  const id = `g-${card}`
  const pips = PIPS[rank]
  const pipSize = rank === 1 ? 46 : rank <= 3 ? 26 : 22

  return (
    <svg viewBox="0 0 100 160" className="h-full w-full rounded-[inherit]">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#16164a" />
          <stop offset="1" stopColor="#07071a" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect x="1" y="1" width="98" height="158" rx="9" fill={`url(#${id})`} stroke={c} strokeWidth="2" />
      <rect x="6" y="6" width="88" height="148" rx="6" fill="none" stroke={c} strokeOpacity="0.25" />
      {/* angoli */}
      <g filter={`url(#${id}-glow)`} fill={c} fontFamily="Russo One, Orbitron, sans-serif" textAnchor="middle">
        <text x="15" y="24" fontSize={rank === 10 ? 14 : 17}>{RANK_LABEL[rank]}</text>
        <text x="85" y="148" fontSize={rank === 10 ? 14 : 17} transform="rotate(180 85 142)">{RANK_LABEL[rank]}</text>
      </g>
      <g transform="translate(15 34) scale(0.45)"><SuitPath suit={suit} color={c} /></g>
      <g transform="translate(85 126) scale(0.45) rotate(180)"><SuitPath suit={suit} color={c} /></g>

      {pips ? (
        <g filter={`url(#${id}-glow)`}>
          {pips.map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y}) scale(${pipSize / 28})`}>
              <SuitPath suit={suit} color={c} />
            </g>
          ))}
          {card === 'D7' && (
            <text x="50" y="148" textAnchor="middle" fontSize="7" fill="#ffd166" fontFamily="Orbitron, sans-serif" letterSpacing="1">SETTEBELLO</text>
          )}
        </g>
      ) : (
        <Figure rank={rank} suit={suit} color={c} gid={id} />
      )}
    </svg>
  )
})

function Figure({ rank, suit, color, gid }: { rank: Rank; suit: Suit; color: string; gid: string }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const title = rank === 8 ? 'FANTE' : rank === 9 ? 'CAVALLO' : 'RE'
  return (
    <g filter={`url(#${gid}-glow)`}>
      {/* arco di cornice */}
      <path d="M22 118 V62 C22 40 78 40 78 62 V118 Z" fill={`${color}14`} stroke={color} strokeOpacity="0.5" strokeWidth="1.2" />
      {rank === 10 && (
        // Re: corona + busto
        <g {...p}>
          <path d="M34 62 L38 46 L45 56 L50 42 L55 56 L62 46 L66 62 Z" fill={`${color}33`} />
          <circle cx="50" cy="74" r="9" />
          <path d="M32 112 C32 94 40 86 50 86 C60 86 68 94 68 112" />
        </g>
      )}
      {rank === 9 && (
        // Cavallo: testa stilizzata
        <g {...p}>
          <path d="M40 110 C38 96 40 86 44 78 C38 76 33 72 33 66 L44 56 L48 46 L54 52 C64 54 70 64 68 80 C67 92 64 102 64 110 Z" fill={`${color}26`} />
          <circle cx="47" cy="62" r="1.8" fill={color} />
          <path d="M54 52 C58 60 60 70 58 82" strokeOpacity="0.6" />
        </g>
      )}
      {rank === 8 && (
        // Fante: elmo e scudo
        <g {...p}>
          <path d="M38 66 C38 52 62 52 62 66 V72 H38 Z" fill={`${color}26`} />
          <path d="M50 50 V44 M44 72 V78 H56 V72" />
          <path d="M36 86 H64 V98 C64 108 56 113 50 115 C44 113 36 108 36 98 Z" fill={`${color}1f`} />
        </g>
      )}
      <g transform={`translate(50 ${rank === 8 ? 100 : 128}) scale(${rank === 8 ? 0.42 : 0.5})`}>
        <SuitPath suit={suit} color={color} />
      </g>
      <text x="50" y="140" textAnchor="middle" fontSize="8" letterSpacing="1.5" fill={color} fontFamily="Orbitron, sans-serif">{title}</text>
    </g>
  )
}

export function NeonBack() {
  const pattern = `nb-${useId().replace(/:/g, '')}`
  return (
    <svg viewBox="0 0 100 160" className="h-full w-full rounded-[inherit]" aria-hidden>
      <defs>
        <pattern id={pattern} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill="#0a0a1f" />
          <path d="M0 7h14M7 0v14" stroke="#2f7bff" strokeOpacity="0.35" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="1" y="1" width="98" height="158" rx="9" fill={`url(#${pattern})`} stroke="#ff2bd6" strokeWidth="2.5" />
      <rect x="8" y="8" width="84" height="144" rx="6" fill="none" stroke="#2f7bff" strokeWidth="1.5" />
      <text x="50" y="88" textAnchor="middle" fontSize="22" fontFamily="Russo One, sans-serif" fill="#ff2bd6" style={{ filter: 'drop-shadow(0 0 4px #ff2bd6)' }}>N</text>
    </svg>
  )
}

/** retri sbloccabili, disegnati dal codice finché non c'è l'illustrazione */
export function SpecialBack({ kind }: { kind: 'oro' | 'arcade' | 'galassia' | 'leggenda' }) {
  const id = `sb-${useId().replace(/:/g, '')}`
  if (kind === 'oro')
    return (
      <svg viewBox="0 0 100 160" className="h-full w-full rounded-[inherit]" aria-hidden>
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3b0" />
            <stop offset=".45" stopColor="#d9a520" />
            <stop offset="1" stopColor="#7a5508" />
          </linearGradient>
          <pattern id={`${id}p`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 6h12M6 0v12" stroke="#5a3d05" strokeOpacity=".35" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x="1" y="1" width="98" height="158" rx="9" fill={`url(#${id}g)`} stroke="#5a3d05" strokeWidth="2" />
        <rect x="1" y="1" width="98" height="158" rx="9" fill={`url(#${id}p)`} />
        <rect x="8" y="8" width="84" height="144" rx="6" fill="none" stroke="#fff3b0" strokeWidth="1.5" />
        <circle cx="50" cy="80" r="20" fill="#7a5508" stroke="#fff3b0" strokeWidth="2" />
        <text x="50" y="88" textAnchor="middle" fontSize="22" fontFamily="Russo One, sans-serif" fill="#fff3b0">N</text>
      </svg>
    )
  if (kind === 'arcade')
    return (
      <svg viewBox="0 0 100 160" className="h-full w-full rounded-[inherit]" aria-hidden>
        <defs>
          <pattern id={`${id}p`} width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill="#07071a" />
            <path d="M6 5h2v2h-2zM12 5h2v2h-2zM5 7h10v2H5zM4 9h12v2H4zM5 11h2v2H5zM13 11h2v2h-2z" fill="#3ff0ff" opacity=".55" />
          </pattern>
        </defs>
        <rect x="1" y="1" width="98" height="158" rx="9" fill={`url(#${id}p)`} stroke="#4dff88" strokeWidth="2.5" />
        <rect x="8" y="8" width="84" height="144" rx="6" fill="none" stroke="#ff2bd6" strokeWidth="1.5" strokeDasharray="4 3" />
        <rect x="26" y="64" width="48" height="32" rx="4" fill="#07071a" stroke="#4dff88" strokeWidth="2" />
        <text x="50" y="86" textAnchor="middle" fontSize="18" fontFamily="Orbitron, sans-serif" fontWeight="800" fill="#4dff88">1UP</text>
      </svg>
    )
  if (kind === 'galassia')
    return (
      <svg viewBox="0 0 100 160" className="h-full w-full rounded-[inherit]" aria-hidden>
        <defs>
          <radialGradient id={`${id}g`} cx="50%" cy="45%" r="75%">
            <stop offset="0" stopColor="#7b3cff" />
            <stop offset=".45" stopColor="#2a0f5c" />
            <stop offset="1" stopColor="#05030f" />
          </radialGradient>
        </defs>
        <rect x="1" y="1" width="98" height="158" rx="9" fill={`url(#${id}g)`} stroke="#c9a8ff" strokeWidth="2" />
        {Array.from({ length: 40 }, (_, i) => (
          <circle key={i} cx={(i * 37) % 96 + 2} cy={(i * 53) % 154 + 3} r={i % 5 === 0 ? 1.4 : 0.7} fill="#fff" opacity={0.4 + ((i * 7) % 6) / 10} />
        ))}
        <ellipse cx="50" cy="80" rx="30" ry="9" fill="none" stroke="#ff2bd6" strokeOpacity=".7" strokeWidth="2" transform="rotate(-20 50 80)" />
        <circle cx="50" cy="80" r="12" fill="#3ff0ff" opacity=".85" />
      </svg>
    )
  return (
    <svg viewBox="0 0 100 160" className="h-full w-full rounded-[inherit]" aria-hidden>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e5f6ff" />
          <stop offset=".3" stopColor="#3ff0ff" />
          <stop offset=".55" stopColor="#ffffff" />
          <stop offset=".8" stopColor="#ff2bd6" />
          <stop offset="1" stopColor="#9fb4c7" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="98" height="158" rx="9" fill="#0a0a1f" stroke={`url(#${id}g)`} strokeWidth="4" />
      <rect x="9" y="9" width="82" height="142" rx="6" fill="none" stroke={`url(#${id}g)`} strokeWidth="1" />
      <path d="M32 92l6-20 12 12 12-12 6 20z" fill={`url(#${id}g)`} />
      <text x="50" y="114" textAnchor="middle" fontSize="11" fontFamily="Orbitron, sans-serif" fontWeight="800" fill={`url(#${id}g)`}>LEGGENDA</text>
    </svg>
  )
}

import { memo } from 'react'
import { rankOf, suitOf, type CardId, type Rank, type Suit } from '../core/cards'

/**
 * Mazzo "Negletti": fronte chiaro, semi illustrati, figure gamer.
 * viewBox 100x160. Tutto vettoriale: nitido a qualsiasi dimensione.
 */

interface Pal {
  main: string
  dark: string
  light: string
  tint: string
  ink: string
}

const PAL: Record<Suit, Pal> = {
  C: { main: '#d6286f', dark: '#8e1449', light: '#ff9cc6', tint: '#fde8f1', ink: '#b0185c' },
  D: { main: '#f0b429', dark: '#a8730a', light: '#ffe390', tint: '#fff5d9', ink: '#9a6a07' },
  S: { main: '#3b7cf0', dark: '#1e3f9a', light: '#b3d1ff', tint: '#e6efff', ink: '#1e4fc2' },
  B: { main: '#7b2fd6', dark: '#4a168f', light: '#cfb1ff', tint: '#f1e9ff', ink: '#5a20a8' },
}

const PAL_RETRO: Record<Suit, Pal> = {
  C: { main: '#b23a3a', dark: '#6e1f1f', light: '#e8a59a', tint: '#f3e2cf', ink: '#8a2626' },
  D: { main: '#c99a2e', dark: '#7d5c12', light: '#f0d58a', tint: '#f4e7c8', ink: '#7d5c12' },
  S: { main: '#2f5d8a', dark: '#1a3552', light: '#9fbfdc', tint: '#e4e3d6', ink: '#1f4166' },
  B: { main: '#4f7a3a', dark: '#2d4a20', light: '#a9c98f', tint: '#e8e6cf', ink: '#355225' },
}

export type CardStyle = 'flat' | 'neon' | 'pop' | 'retro'
const NEON_C: Record<Suit, string> = { C: '#ff2bd6', D: '#ffd166', S: '#3ff0ff', B: '#a66bff' }

const GOLD = '#f0b429'
const GOLD_D = '#a8730a'
const PURPLE = '#7b2fd6'
const WOOD = '#a0622d'
const WOOD_D = '#5e3514'
const WOOD_L = '#d9995a'

const LABEL: Record<Rank, string> = { 1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10' }

/* ---------------- Semi illustrati (centrati in 0,0, alti ~28) ---------------- */

export function SuitArt({ suit }: { suit: Suit }) {
  const p = PAL[suit]
  switch (suit) {
    case 'C':
      return (
        <g>
          <path d="M-10 -11 H10 L8.2 -3 C6.5 3 3.4 5.2 0 5.2 C-3.4 5.2 -6.5 3 -8.2 -3 Z" fill={p.main} stroke={p.dark} strokeWidth="1" />
          <path d="M-9.4 -8.6 H9.4 L8.6 -5 H-8.6 Z" fill={PURPLE} opacity="0.85" />
          <rect x="-11.2" y="-13.2" width="22.4" height="3" rx="1.5" fill={GOLD} stroke={GOLD_D} strokeWidth="0.6" />
          <rect x="-1.7" y="5" width="3.4" height="5" fill={GOLD} stroke={GOLD_D} strokeWidth="0.5" />
          <ellipse cy="11.4" rx="7" ry="2.3" fill={GOLD} stroke={GOLD_D} strokeWidth="0.7" />
          <path d="M-6 -4 C-5.5 0 -3.5 2.2 -1.5 2.8" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      )
    case 'D':
      return (
        <g>
          <circle r="12.4" fill={GOLD} stroke={GOLD_D} strokeWidth="1.2" />
          <circle r="9.4" fill="none" stroke={GOLD_D} strokeWidth="0.8" strokeDasharray="1.6 1.4" />
          <circle r="7.6" fill={p.light} opacity="0.55" />
          <text y="4.2" textAnchor="middle" fontSize="11.5" fontFamily="Russo One, sans-serif" fill={GOLD_D}>N</text>
          <path d="M-8.5 -6 A10 10 0 0 1 -2 -10" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )
    case 'S':
      return (
        <g>
          <path d="M0 -14.5 L3.2 -9.5 V5 H-3.2 V-9.5 Z" fill={p.main} stroke={p.dark} strokeWidth="0.8" />
          <path d="M0 -12 V3.5" stroke={p.light} strokeWidth="1" />
          <rect x="-7.5" y="4.6" width="15" height="2.8" rx="1.4" fill={GOLD} stroke={GOLD_D} strokeWidth="0.6" />
          <rect x="-1.7" y="7.4" width="3.4" height="5" rx="0.8" fill={PURPLE} />
          <circle cy="13.6" r="1.9" fill={GOLD} stroke={GOLD_D} strokeWidth="0.5" />
        </g>
      )
    case 'B':
      return (
        <g transform="rotate(-28)">
          <path d="M-2.6 13.5 C-3.2 5 -4.2 -2 -4.7 -8 C-5 -13 5 -13 4.7 -8 C4.2 -2 3.2 5 2.6 13.5 C1.5 14.6 -1.5 14.6 -2.6 13.5 Z" fill={WOOD} stroke={WOOD_D} strokeWidth="0.9" />
          <ellipse cx="-2.6" cy="-4" rx="1.3" ry="0.8" fill={WOOD_D} />
          <ellipse cx="2.4" cy="1.5" rx="1.2" ry="0.8" fill={WOOD_D} />
          <rect x="-3.6" y="5" width="7.2" height="2.6" fill={PURPLE} />
          <path d="M-2.5 -10 C-3 -5 -2.6 0 -1.8 4" fill="none" stroke={WOOD_L} strokeWidth="1" strokeLinecap="round" />
        </g>
      )
  }
}

/* ---------------- Disposizione dei semi sulle numerali ---------------- */

const PIPS: Record<number, [number, number][]> = {
  2: [[50, 52], [50, 108]],
  3: [[50, 44], [50, 80], [50, 116]],
  4: [[33, 54], [67, 54], [33, 106], [67, 106]],
  5: [[33, 50], [67, 50], [50, 80], [33, 110], [67, 110]],
  6: [[33, 46], [67, 46], [33, 80], [67, 80], [33, 114], [67, 114]],
  7: [[33, 42], [67, 42], [50, 63], [33, 86], [67, 86], [33, 118], [67, 118]],
}

/* ---------------- Personaggi ---------------- */

const SKIN: Record<Suit, string> = { C: '#f2c9a7', D: '#c98e62', S: '#e9b58d', B: '#8d5a3b' }
const HAIR: Record<Suit, string> = { C: '#2b1d16', D: '#141414', S: '#6b3e1f', B: '#0d0d12' }

function Face({ suit, x = 50, beard }: { suit: Suit; x?: number; beard?: boolean }) {
  const skin = SKIN[suit]
  return (
    <g>
      <rect x={x - 4} y="92" width="8" height="10" fill={skin} />
      <circle cx={x - 13} cy="83" r="3" fill={skin} />
      <circle cx={x + 13} cy="83" r="3" fill={skin} />
      <ellipse cx={x} cy="82" rx="13" ry="14" fill={skin} stroke="#00000022" strokeWidth="0.6" />
      {/* sopracciglia "da Negletto" */}
      <path d={`M${x - 8.5} ${78.3} L${x - 3} ${79.8} M${x + 8.5} ${78.3} L${x + 3} ${79.8}`} stroke="#1a1b33" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx={x - 5} cy="83.2" rx="1.8" ry="2.1" fill="#1a1b33" />
      <ellipse cx={x + 5} cy="83.2" rx="1.8" ry="2.1" fill="#1a1b33" />
      <circle cx={x - 4.4} cy="82.5" r="0.7" fill="#5fe6ff" />
      <circle cx={x + 5.6} cy="82.5" r="0.7" fill="#5fe6ff" />
      <path d={`M${x - 3} 90.5 Q${x} 92 ${x + 3.2} 90`} fill="none" stroke="#7a3b2e" strokeWidth="1.1" strokeLinecap="round" />
      {beard && <path d={`M${x - 11} 86 C${x - 9} 98 ${x + 9} 98 ${x + 11} 86 C${x + 7} 92 ${x - 7} 92 ${x - 11} 86 Z`} fill={HAIR[suit]} />}
    </g>
  )
}

function Hoodie({ p, x = 50, cape }: { p: Pal; x?: number; cape?: boolean }) {
  return (
    <g>
      <path d={`M${x - 30} 140 C${x - 30} 112 ${x - 17} 101 ${x} 101 C${x + 17} 101 ${x + 30} 112 ${x + 30} 140 Z`} fill={cape ? p.dark : p.main} stroke={p.dark} strokeWidth="1" />
      {!cape && (
        <>
          <path d={`M${x - 9} 102 C${x - 6} 110 ${x + 6} 110 ${x + 9} 102`} fill="none" stroke={p.dark} strokeWidth="1.2" />
          <path d={`M${x - 3.5} 108 V117 M${x + 3.5} 108 V116`} stroke="#fff" strokeWidth="1" strokeLinecap="round" />
        </>
      )}
    </g>
  )
}

function Fante({ suit }: { suit: Suit }) {
  const p = PAL[suit]
  return (
    <g>
      <Hoodie p={p} />
      <Face suit={suit} />
      {/* cappellino al contrario */}
      <path d="M36.5 79 C35.5 63 64.5 63 63.5 79 C58 74.5 42 74.5 36.5 79 Z" fill={p.dark} />
      <path d="M58 67.5 L71.5 63 L71 68.6 L61 72 Z" fill={p.dark} stroke="#00000033" strokeWidth="0.6" />
      <rect x="45" y="74.6" width="10" height="2.6" rx="1.3" fill={p.light} />
      {/* controller */}
      <path d="M36 118 C36 113 64 113 64 118 L66.5 127 C67 131 61.5 132 59.8 128.6 L57.6 124.6 H42.4 L40.2 128.6 C38.5 132 33 131 33.5 127 Z" fill="#26283f" stroke="#0e0f1c" strokeWidth="0.8" />
      <circle cx="58" cy="119.5" r="1.3" fill="#ff5fd9" />
      <circle cx="61" cy="121.6" r="1.3" fill="#5fe6ff" />
      <path d="M41 119 V123 M39 121 H43" stroke="#9aa0c8" strokeWidth="1.2" />
      <circle cx="36.5" cy="123" r="3.6" fill={SKIN[suit]} />
      <circle cx="63.5" cy="123" r="3.6" fill={SKIN[suit]} />
      {/* seme sulla felpa */}
      <g transform="translate(50 134) scale(0.3)"><SuitArt suit={suit} /></g>
    </g>
  )
}

function Cavallo({ suit }: { suit: Suit }) {
  const p = PAL[suit]
  const x = 58
  return (
    <g>
      <Hoodie p={p} x={x} />
      <Face suit={suit} x={x} />
      {/* capelli spettinati + cuffie */}
      <path d={`M${x - 13} 78 L${x - 11} 68 L${x - 6} 71 L${x - 4} 64 L${x + 1} 69 L${x + 5} 63 L${x + 8} 70 L${x + 12} 66 L${x + 13} 78 C${x + 8} 72 ${x - 8} 72 ${x - 13} 78 Z`} fill={HAIR[suit]} />
      <path d={`M${x - 15} 84 C${x - 15} 60 ${x + 15} 60 ${x + 15} 84`} fill="none" stroke="#26283f" strokeWidth="2.6" />
      <rect x={x - 18} y="79" width="6" height="10" rx="2.5" fill={p.main} stroke={p.dark} strokeWidth="0.8" />
      <rect x={x + 12} y="79" width="6" height="10" rx="2.5" fill={p.main} stroke={p.dark} strokeWidth="0.8" />
      {/* il cavallo */}
      <path d="M40 140 L40 116 C40 108 36 101 30 99 L22 97.4 C18.5 96.8 15.8 99 15.8 102 C15.8 105 18 107 21 107.4 L27.5 108.4 C29.5 113 30.5 126 28.5 140 Z" fill="#9b6a47" stroke="#4a2c18" strokeWidth="1" />
      <path d="M31.5 99.5 L33 90.5 L37.5 99.8 Z" fill="#9b6a47" stroke="#4a2c18" strokeWidth="0.8" />
      <path d="M33 99 C40 101 43 108 43 120 L43 140 L40.5 140 L40 116 C40 108 37 102 31 100 Z" fill={p.main} />
      <circle cx="28" cy="102" r="1.3" fill="#1a1b33" />
      <circle cx="18.5" cy="103.6" r="0.9" fill="#4a2c18" />
      {/* redini e seme alzato */}
      <path d={`M21 107 C30 114 ${x - 20} 116 ${x - 22} 121`} fill="none" stroke="#4a2c18" strokeWidth="0.9" />
      <circle cx={x - 22} cy="122" r="3.4" fill={SKIN[suit]} />
      <circle cx={x + 22} cy="106" r="3.4" fill={SKIN[suit]} />
      <g transform={`translate(${x + 22} 94) scale(0.52)`}><SuitArt suit={suit} /></g>
    </g>
  )
}

function Re({ suit }: { suit: Suit }) {
  const p = PAL[suit]
  return (
    <g>
      <Hoodie p={p} cape />
      {/* collo d'ermellino */}
      <path d="M22 114 C30 103 70 103 78 114 L78 120 C70 110 30 110 22 120 Z" fill="#fbf8f2" stroke="#c9c2b4" strokeWidth="0.6" />
      {[30, 40, 50, 60, 70].map((cx) => (
        <path key={cx} d={`M${cx} 112 l0.9 2.4 l-0.9 1 l-0.9 -1 Z`} fill="#1a1b33" />
      ))}
      <path d="M44 120 L50 140 L56 120" fill={p.main} />
      <Face suit={suit} beard />
      {/* cuffie sotto la corona */}
      <path d="M35 84 C35 62 65 62 65 84" fill="none" stroke="#26283f" strokeWidth="2.6" />
      <rect x="32" y="79" width="6" height="10" rx="2.5" fill={p.main} stroke={p.dark} strokeWidth="0.8" />
      <rect x="62" y="79" width="6" height="10" rx="2.5" fill={p.main} stroke={p.dark} strokeWidth="0.8" />
      <path d="M38.5 72 L40 58.5 L45 65.5 L50 55 L55 65.5 L60 58.5 L61.5 72 Z" fill={GOLD} stroke={GOLD_D} strokeWidth="0.9" strokeLinejoin="round" />
      <circle cx="50" cy="66" r="1.8" fill={p.main} />
      <circle cx="43" cy="68.4" r="1.1" fill="#5fe6ff" />
      <circle cx="57" cy="68.4" r="1.1" fill="#5fe6ff" />
      {/* scettro: il seme */}
      <rect x="69.4" y="104" width="2.2" height="28" rx="1" fill={GOLD} stroke={GOLD_D} strokeWidth="0.5" />
      <circle cx="70.5" cy="122" r="3.6" fill={SKIN[suit]} />
      <g transform="translate(70.5 96) scale(0.5)"><SuitArt suit={suit} /></g>
    </g>
  )
}

/* ---------------- Carta completa ---------------- */

export const NegFace = memo(function NegFace({ card, variant = 'flat', art, full }: { card: CardId; variant?: CardStyle; art?: string; full?: boolean }) {
  const suit = suitOf(card)
  const rank = rankOf(card)
  const p = variant === 'retro' ? PAL_RETRO[suit] : PAL[suit]
  if (art && full) return <FullArtFace card={card} art={art} variant={variant} p={p} />
  const dark = variant === 'neon'
  const paper = dark ? '#0c0e24' : variant === 'retro' ? '#f2e7cf' : variant === 'pop' ? '#ffffff' : '#faf6ec'
  const font = variant === 'retro' ? 'Georgia, serif' : 'Russo One, sans-serif'
  const ink = dark ? NEON_C[suit] : p.ink
  const clip = `arch-${card}`
  const isFigure = rank >= 8
  const title = rank === 8 ? 'FANTE' : rank === 9 ? 'CAVALLO' : rank === 10 ? 'RE' : null

  return (
    <svg viewBox="0 0 100 160" className={`h-full w-full rounded-[inherit] v-${variant}`} style={{ ['--c' as string]: NEON_C[suit] }}>
      <defs>
        <clipPath id={clip}>
          <path d="M20 140 V62 C20 41 80 41 80 62 V140 Z" />
        </clipPath>
        <pattern id={`dots-${card}`} width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.55" fill={p.main} opacity="0.16" />
        </pattern>
        <radialGradient id={`rg-${card}`} cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor={p.tint} />
          <stop offset="1" stopColor={paper} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="frame">
        <rect x="0.6" y="0.6" width="98.8" height="158.8" rx="9" fill={paper} stroke={dark ? NEON_C[suit] : '#d8d1c2'} strokeWidth="1.2" />
        {variant === 'pop' && <rect x="5" y="5" width="90" height="150" rx="6" fill={`url(#dots-${card})`} />}
        <rect x="5" y="5" width="90" height="150" rx="6" fill={dark ? 'none' : `url(#rg-${card})`} stroke={dark ? NEON_C[suit] : p.main} strokeOpacity={dark ? 0.35 : 0.45} strokeWidth="1" />
        {variant === 'retro' && <rect x="7.5" y="7.5" width="85" height="145" rx="4" fill="none" stroke={p.dark} strokeOpacity="0.6" strokeWidth="0.6" strokeDasharray="0.1 1.6" strokeLinecap="round" />}
      </g>

      {/* indici agli angoli */}
      <text x="13" y="22" textAnchor="middle" fontSize="15" fontFamily={font} fontWeight="700" fill={ink} {...(rank === 10 ? { textLength: 15, lengthAdjust: 'spacingAndGlyphs' } : {})}>{LABEL[rank]}</text>
      <g transform="translate(13 31) scale(0.32)"><SuitArt suit={suit} /></g>
      <g transform="rotate(180 50 80)">
        <text x="13" y="22" textAnchor="middle" fontSize="15" fontFamily={font} fontWeight="700" fill={ink} {...(rank === 10 ? { textLength: 15, lengthAdjust: 'spacingAndGlyphs' } : {})}>{LABEL[rank]}</text>
        <g transform="translate(13 31) scale(0.32)"><SuitArt suit={suit} /></g>
      </g>

      {rank === 1 && !art && <Ace suit={suit} p={p} />}
      {rank === 1 && art && (
        <g>
          <clipPath id={`ace-${card}`}><rect x="14" y="38" width="72" height="80" rx="8" /></clipPath>
          <rect x="14" y="38" width="72" height="80" rx="8" fill="#0A0A1F" stroke={p.main} strokeWidth="1.2" />
          <g className="art" clipPath={`url(#ace-${card})`}>
            <image href={art} x="10" y="38" width="80" height="80" preserveAspectRatio="xMidYMid slice" />
          </g>
          {suit === 'D' && <Ribbon y={128} text="NEGLETTI" p={p} />}
        </g>
      )}
      {rank >= 2 && rank <= 7 &&
        PIPS[rank].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${rank <= 3 ? 0.95 : 0.78})`}>
            <SuitArt suit={suit} />
          </g>
        ))}
      {card === 'D7' && <Ribbon y={140} text="SETTEBELLO" p={p} />}

      {isFigure && (
        <g>
          <path d="M20 140 V62 C20 41 80 41 80 62 V140 Z" fill={art ? '#0A0A1F' : p.tint} stroke={p.main} strokeOpacity="0.6" strokeWidth="1" />
          {art ? (
            <g clipPath={`url(#${clip})`} className="art">
              <image href={art} x="12" y="40" width="76" height="101.3" preserveAspectRatio="xMidYMin slice" />
            </g>
          ) : (
          <g clipPath={`url(#${clip})`}>
            {/* raggi di sfondo */}
            <g className="rays">{Array.from({ length: 10 }, (_, i) => (
              <path key={i} d={`M50 84 L${50 + 70 * Math.cos((i * Math.PI) / 5)} ${84 + 70 * Math.sin((i * Math.PI) / 5)} L${50 + 70 * Math.cos((i * Math.PI) / 5 + 0.2)} ${84 + 70 * Math.sin((i * Math.PI) / 5 + 0.2)} Z`} fill={p.main} opacity="0.07" />
            ))}</g>
            <g transform="translate(50 140) scale(0.88) translate(-50 -140)">
              {rank === 8 && <Fante suit={suit} />}
              {rank === 9 && <Cavallo suit={suit} />}
              {rank === 10 && <Re suit={suit} />}
            </g>
          </g>
          )}
          <path d="M20 140 V62 C20 41 80 41 80 62 V140 Z" fill="none" stroke={p.dark} strokeOpacity="0.5" strokeWidth="1" />
          <Ribbon y={147} text={title!} p={p} />
        </g>
      )}
    </svg>
  )
})

function Ace({ suit, p }: { suit: Suit; p: Pal }) {
  return (
    <g>
      <circle cx="50" cy="78" r="30" fill={p.tint} stroke={p.main} strokeOpacity="0.5" strokeWidth="1" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        return <circle key={i} cx={50 + 33.5 * Math.cos(a)} cy={78 + 33.5 * Math.sin(a)} r="1.4" fill={p.main} opacity="0.6" />
      })}
      <circle cx="50" cy="78" r="25" fill="none" stroke={p.main} strokeOpacity="0.35" strokeWidth="0.8" strokeDasharray="2 2" />
      <g transform="translate(50 78) scale(1.75)"><SuitArt suit={suit} /></g>
      {suit === 'D' ? <Ribbon y={124} text="NEGLETTI" p={p} /> : <Sparkles p={p} />}
    </g>
  )
}

function Sparkles({ p }: { p: Pal }) {
  const star = (x: number, y: number, s: number) => `M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z`
  return (
    <g fill={p.main} opacity="0.75">
      <path d={star(24, 50, 3.4)} />
      <path d={star(78, 108, 3)} />
      <path d={star(76, 48, 2)} />
      <path d={star(25, 110, 2)} />
    </g>
  )
}

function Ribbon({ y, text, p, cx = 50 }: { y: number; text: string; p: Pal; cx?: number }) {
  const w = Math.max(30, text.length * 5.6 + 10)
  return (
    <g>
      <path d={`M${cx - w / 2 - 5} ${y - 4} L${cx - w / 2} ${y - 4} L${cx - w / 2} ${y + 5} L${cx - w / 2 - 5} ${y + 5} L${cx - w / 2 - 2} ${y + 0.5} Z`} fill={p.dark} />
      <path d={`M${cx + w / 2 + 5} ${y - 4} L${cx + w / 2} ${y - 4} L${cx + w / 2} ${y + 5} L${cx + w / 2 + 5} ${y + 5} L${cx + w / 2 + 2} ${y + 0.5} Z`} fill={p.dark} />
      <rect x={cx - w / 2} y={y - 6} width={w} height="10" rx="1.5" fill={p.main} />
      <text x={cx} y={y + 1.7} textAnchor="middle" fontSize="6" letterSpacing="0.8" fontFamily="Orbitron, sans-serif" fontWeight="800" fill="#fff">{text}</text>
    </g>
  )
}

/** Illustrazione a tutta carta: l'immagine riempie la carta, indici e nome sopra. */
function FullArtFace({ card, art, variant, p }: { card: CardId; art: string; variant: CardStyle; p: Pal }) {
  const suit = suitOf(card)
  const rank = rankOf(card)
  const retro = variant === 'retro'
  const paper = retro ? '#f2e7cf' : '#faf6ec'
  const font = retro ? 'Georgia, serif' : 'Russo One, sans-serif'
  const title = rank === 8 ? 'FANTE' : rank === 9 ? 'CAVALLO' : rank === 10 ? 'RE' : null
  const id = `full-${card}`
  const Index = () => (
    <g>
      <rect x="5.5" y="5.5" width="15" height="29" rx="4" fill={paper} fillOpacity="0.92" stroke={p.main} strokeWidth="0.8" />
      <text x="13" y="19.5" textAnchor="middle" fontSize="12.5" fontFamily={font} fontWeight="700" fill={p.ink} {...(rank === 10 ? { textLength: 12, lengthAdjust: 'spacingAndGlyphs' } : {})}>{LABEL[rank]}</text>
      <g transform="translate(13 27.5) scale(0.27)"><SuitArt suit={suit} /></g>
    </g>
  )
  return (
    <svg viewBox="0 0 100 160" className={`h-full w-full rounded-[inherit] v-${variant}`}>
      <defs>
        <clipPath id={id}>
          <rect x="3" y="3" width="94" height="154" rx="7" />
        </clipPath>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.72" stopColor="#0A0A1F" stopOpacity="0" />
          <stop offset="1" stopColor="#0A0A1F" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <g className="frame">
        <rect x="0.6" y="0.6" width="98.8" height="158.8" rx="9" fill={paper} stroke="#d8d1c2" strokeWidth="1.2" />
        <rect x="3" y="3" width="94" height="154" rx="7" fill="#0A0A1F" />
      </g>
      <g className="art" clipPath={`url(#${id})`}>
        {card === 'D1' ? (
          <image href={art} x="3" y="33" width="94" height="94" preserveAspectRatio="xMidYMid meet" />
        ) : rank === 1 ? (
          // oggetti verticali (calice, spada, bastone): riempiono tutta l'altezza
          <image href={art} x="-27" y="3" width="154" height="154" preserveAspectRatio="xMidYMid meet" />
        ) : (
          <image href={art} x="3" y="3" width="94" height="154" preserveAspectRatio="xMidYMin slice" />
        )}
        <rect x="3" y="3" width="94" height="154" fill={`url(#${id}-fade)`} />
      </g>
      <g className="frame">
        <rect x="3" y="3" width="94" height="154" rx="7" fill="none" stroke={p.main} strokeWidth="1.6" />
      </g>
      <Index />
      <g transform="rotate(180 50 80)"><Index /></g>
      {title && <Ribbon y={146} text={title} p={p} />}
      {card === 'D1' && <Ribbon y={146} text="NEGLETTI" p={p} cx={45} />}
      {card === 'D7' && <Ribbon y={146} text="SETTEBELLO" p={p} cx={44} />}
    </svg>
  )
}

/* ---------------- Avatar (stessi personaggi del mazzo) ---------------- */

type Hat = 'cap' | 'headphones' | 'crown' | 'beanie' | 'hood'
interface AvatarSpec {
  suit: Suit
  hat: Hat
  beard?: boolean
}

export const AVATARS: AvatarSpec[] = [
  { suit: 'C', hat: 'cap' },
  { suit: 'S', hat: 'headphones' },
  { suit: 'B', hat: 'crown', beard: true },
  { suit: 'D', hat: 'cap' },
  { suit: 'C', hat: 'headphones' },
  { suit: 'S', hat: 'beanie' },
  { suit: 'B', hat: 'hood' },
  { suit: 'D', hat: 'crown', beard: true },
  { suit: 'D', hat: 'headphones' },
  { suit: 'S', hat: 'cap', beard: true },
  { suit: 'C', hat: 'beanie' },
  { suit: 'B', hat: 'headphones', beard: true },
]

function Headwear({ hat, p, suit }: { hat: Hat; p: Pal; suit: Suit }) {
  const x = 50
  const spiky = (
    <path d={`M${x - 13} 78 L${x - 11} 68 L${x - 6} 71 L${x - 4} 64 L${x + 1} 69 L${x + 5} 63 L${x + 8} 70 L${x + 12} 66 L${x + 13} 78 C${x + 8} 72 ${x - 8} 72 ${x - 13} 78 Z`} fill={HAIR[suit]} />
  )
  const phones = (
    <>
      <path d="M35 84 C35 62 65 62 65 84" fill="none" stroke="#26283f" strokeWidth="2.6" />
      <rect x="32" y="79" width="6" height="10" rx="2.5" fill={p.main} stroke={p.dark} strokeWidth="0.8" />
      <rect x="62" y="79" width="6" height="10" rx="2.5" fill={p.main} stroke={p.dark} strokeWidth="0.8" />
    </>
  )
  switch (hat) {
    case 'cap':
      return (
        <g>
          <path d="M36.5 79 C35.5 63 64.5 63 63.5 79 C58 74.5 42 74.5 36.5 79 Z" fill={p.dark} />
          <path d="M58 67.5 L71.5 63 L71 68.6 L61 72 Z" fill={p.dark} />
          <rect x="45" y="74.6" width="10" height="2.6" rx="1.3" fill={p.light} />
        </g>
      )
    case 'headphones':
      return (
        <g>
          {spiky}
          {phones}
        </g>
      )
    case 'crown':
      return (
        <g>
          {spiky}
          {phones}
          <path d="M38.5 72 L40 58.5 L45 65.5 L50 55 L55 65.5 L60 58.5 L61.5 72 Z" fill={GOLD} stroke={GOLD_D} strokeWidth="0.9" strokeLinejoin="round" />
          <circle cx="50" cy="66" r="1.8" fill={p.main} />
        </g>
      )
    case 'beanie':
      return (
        <g>
          <path d="M36 78 C35 60 65 60 64 78 Z" fill={p.main} stroke={p.dark} strokeWidth="0.8" />
          <rect x="35" y="74" width="30" height="5.5" rx="2.5" fill={p.dark} />
          <circle cx="50" cy="60" r="3.2" fill={p.light} />
        </g>
      )
    case 'hood':
      return (
        <path d="M32 96 C28 70 36 60 50 60 C64 60 72 70 68 96 C64 86 64 76 50 72 C36 76 36 86 32 96 Z" fill={p.main} stroke={p.dark} strokeWidth="0.9" />
      )
  }
}

/** Avatar dei bot: Zio Lag, Nonna Ping, Il Professore Glitch. */
function BotHead({ level }: { level: 'facile' | 'medio' | 'difficile' }) {
  const p = level === 'facile' ? PAL.D : level === 'medio' ? PAL.C : PAL.S
  const suit: Suit = level === 'facile' ? 'D' : level === 'medio' ? 'C' : 'S'
  const grey = '#c9ccd8'
  return (
    <g>
      <Hoodie p={p} />
      <Face suit={suit} beard={level === 'facile'} />
      {level === 'facile' && (
        // Zio Lag: barba grigia e cappellino, con la rotellina del caricamento
        <g>
          <path d="M39 86 C41 99 59 99 61 86 C57 92 43 92 39 86 Z" fill={grey} />
          <path d="M36.5 79 C35.5 63 64.5 63 63.5 79 C58 74.5 42 74.5 36.5 79 Z" fill={p.dark} />
          <rect x="33" y="76.5" width="34" height="3" rx="1.5" fill={p.dark} />
          <g transform="translate(66 64)">
            {Array.from({ length: 8 }, (_, i) => (
              <circle key={i} cx={4 * Math.cos((i * Math.PI) / 4)} cy={4 * Math.sin((i * Math.PI) / 4)} r="1" fill="#5fe6ff" opacity={0.25 + i * 0.1} />
            ))}
          </g>
        </g>
      )}
      {level === 'medio' && (
        // Nonna Ping: chignon grigio e occhiali tondi
        <g>
          <circle cx="50" cy="61" r="6" fill={grey} stroke="#9aa0b4" strokeWidth="0.8" />
          <path d="M36 82 C34 64 66 64 64 82 C60 74 40 74 36 82 Z" fill={grey} stroke="#9aa0b4" strokeWidth="0.8" />
          <circle cx="45" cy="83.2" r="3.6" fill="none" stroke="#1a1b33" strokeWidth="1.1" />
          <circle cx="55" cy="83.2" r="3.6" fill="none" stroke="#1a1b33" strokeWidth="1.1" />
          <path d="M48.6 83 H51.4" stroke="#1a1b33" strokeWidth="1" />
        </g>
      )}
      {level === 'difficile' && (
        // Il Professore Glitch: occhiali squadrati, tempie grigie, cuffie e un glitch
        <g>
          <path d="M36 80 C35 70 38 68 40 70 L40 76 Z M64 80 C65 70 62 68 60 70 L60 76 Z" fill={grey} />
          <rect x="40.5" y="80" width="8.5" height="6" rx="1.2" fill="#5fe6ff33" stroke="#1a1b33" strokeWidth="1.1" />
          <rect x="51" y="80" width="8.5" height="6" rx="1.2" fill="#5fe6ff33" stroke="#1a1b33" strokeWidth="1.1" />
          <path d="M49 82.5 H51" stroke="#1a1b33" strokeWidth="1" />
          <path d="M35 84 C35 62 65 62 65 84" fill="none" stroke="#26283f" strokeWidth="2.6" />
          <rect x="32" y="79" width="6" height="10" rx="2.5" fill={p.main} />
          <rect x="62" y="79" width="6" height="10" rx="2.5" fill={p.main} />
          <rect x="58" y="90" width="10" height="2" fill="#ff2bd6" opacity="0.8" />
          <rect x="33" y="72" width="8" height="1.6" fill="#3ff0ff" opacity="0.8" />
        </g>
      )}
    </g>
  )
}

/** Disegno dell'avatar: "a1"…"a12" oppure "bot-facile" / "bot-medio" / "bot-difficile". */
export function AvatarArt({ id }: { id: string }) {
  let body: React.ReactNode
  if (id.startsWith('bot-')) body = <BotHead level={id.slice(4) as 'facile' | 'medio' | 'difficile'} />
  else {
    const spec = AVATARS[(Number(id.slice(1)) - 1 + AVATARS.length) % AVATARS.length]
    const p = PAL[spec.suit]
    body = (
      <g>
        <Hoodie p={p} />
        <Face suit={spec.suit} beard={spec.beard} />
        <Headwear hat={spec.hat} p={p} suit={spec.suit} />
      </g>
    )
  }
  return (
    <svg viewBox="24 52 52 52" className="h-full w-full" aria-hidden>
      {body}
    </svg>
  )
}

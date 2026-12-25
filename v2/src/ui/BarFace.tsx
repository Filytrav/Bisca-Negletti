import { memo } from 'react'
import { BRAND } from '../core/brand'
import { rankOf, suitOf, type CardId, type Suit } from '../core/cards'
import type { FrenchFigure, FrenchRank, FrenchSuit } from './FrenchCard'
import { SuitArt, type Pal } from './NegFace'

/**
 * Mazzo da bar: carta color crema, doppio filo e i semi nei colori delle carte italiane di sempre.
 * Le figure sono quelle dei Negletti, ritagliate da strumenti/mazzo_bar.py. viewBox 100x160.
 */
const base = `${import.meta.env.BASE_URL}decks/bar/`
const PAL: Record<Suit, Pal> = {
  C: { main: '#b5322a', dark: '#5f130f', light: '#eda58f', tint: '#e3a184', ink: '#9d241c' },
  D: { main: '#d79a1f', dark: '#7c500a', light: '#f7dc8c', tint: '#e8bf62', ink: '#94630b' },
  S: { main: '#7f9db0', dark: '#23404f', light: '#dfeaf0', tint: '#8fb0bd', ink: '#1f4a60' },
  B: { main: '#7a4b24', dark: '#3a200d', light: '#c89560', tint: '#93b284', ink: '#2b6237' },
}
const LEGA: Record<Suit, string> = { C: '#d9a13a', D: '#a8730a', S: '#4a2a1a', B: '#2f6a3a' }
const TITOLO: Record<number, string> = { 8: 'FANTE', 9: 'CAVALLO', 10: 'RE' }
const ROSSO = '#ad281f', NERO = '#2a1d15'
const COL_FR: Record<FrenchSuit, string> = { h: ROSSO, d: ROSSO, c: NERO, s: NERO }
const FONT = "'Lilita One', 'Russo One', sans-serif"

/** la carta: crema ingiallita ai bordi, doppio filo, un sole leggero dietro al disegno */
function Carta({ id, ink, tint, children, sole }: { id: string; ink: string; tint: string; sole?: boolean; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 100 160" className="h-full w-full rounded-[inherit]">
      <defs>
        <radialGradient id={`c-${id}`} cx="50%" cy="46%" r="76%">
          <stop offset="0" stopColor="#fbf3de" />
          <stop offset="0.68" stopColor="#f3e6c8" />
          <stop offset="1" stopColor="#dcc492" />
        </radialGradient>
        <radialGradient id={`s-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={tint} stopOpacity="0.62" />
          <stop offset="0.7" stopColor={tint} stopOpacity="0.3" />
          <stop offset="1" stopColor={tint} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="0.5" y="0.5" width="99" height="159" rx="9" fill={`url(#c-${id})`} stroke="#b89a62" strokeWidth="1" />
      {sole && (
        <g>
          <circle cx="50" cy="78" r="46" fill={`url(#s-${id})`} />
          {Array.from({ length: 18 }, (_, i) => {
            const a = (i * Math.PI) / 9, b = a + 0.13
            return <path key={i} d={`M50 78 L${50 + 43 * Math.cos(a)} ${78 + 43 * Math.sin(a)} L${50 + 43 * Math.cos(b)} ${78 + 43 * Math.sin(b)} Z`} fill={ink} opacity="0.09" />
          })}
        </g>
      )}
      <rect x="5" y="5" width="90" height="150" rx="6" fill="none" stroke={ink} strokeWidth="1.5" />
      <rect x="7.4" y="7.4" width="85.2" height="145.2" rx="4.4" fill="none" stroke={ink} strokeWidth="0.5" opacity="0.75" />
      {children}
    </svg>
  )
}

/** numero e seme nell'angolo, su un quadratino di carta che interrompe il filo */
function Angoli({ testo, ink, seme }: { testo: string; ink: string; seme: React.ReactNode }) {
  const uno = (
    <g>
      <path d="M3 3 H21.5 V32 Q21.5 38 15.5 38 H3 Z" fill="#f8edd2" />
      <path d="M21.5 5 V32 Q21.5 38 15.5 38 H5" fill="none" stroke={ink} strokeWidth="0.9" />
      <text x="12.6" y="21.5" textAnchor="middle" fontSize="17.5" fontFamily={FONT} fill={ink} {...(testo.length > 1 ? { textLength: 14.5, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>{testo}</text>
      <g transform="translate(12.6 30)">{seme}</g>
    </g>
  )
  return (
    <>
      {uno}
      <g transform="rotate(180 50 80)">{uno}</g>
    </>
  )
}

function Nastro({ testo, p }: { testo: string; p: { ink: string; scuro: string } }) {
  const w = testo.length * 5.4 + 13
  return (
    <g>
      <path d={`M${50 - w / 2 - 5} 141 h8 v9.4 h-8 l2.8 -4.7 Z M${50 + w / 2 + 5} 141 h-8 v9.4 h8 l-2.8 -4.7 Z`} fill={p.scuro} />
      <rect x={50 - w / 2} y="138.6" width={w} height="10.6" rx="1.6" fill={p.ink} />
      <text x="50" y="146.6" textAnchor="middle" fontSize="7.4" letterSpacing="0.9" fontFamily={FONT} fill="#fbf0d4">{testo}</text>
    </g>
  )
}

/* ---- italiane ---- */
const POSTI: Record<number, [number, number][]> = {
  2: [[50, 47], [50, 113]],
  3: [[50, 38], [50, 80], [50, 122]],
  4: [[34, 51], [66, 51], [34, 109], [66, 109]],
  5: [[34, 46], [66, 46], [50, 80], [34, 114], [66, 114]],
  6: [[35, 44], [65, 44], [35, 80], [65, 80], [35, 116], [65, 116]],
  7: [[34, 44], [66, 44], [50, 62], [35, 81], [65, 81], [35, 117], [65, 117]],
}
/** spade e bastoni sono lunghi: in fila uno accanto all'altro, come sulle carte vere */
const POSTI_LUNGHI: Record<number, [number, number][]> = {
  2: [[36, 80], [64, 80]],
  3: [[28, 80], [50, 80], [72, 80]],
  4: [[35, 52], [65, 52], [35, 108], [65, 108]],
  5: [[36, 50], [66, 50], [50, 80], [34, 110], [64, 110]],
  6: [[32, 53], [53, 53], [74, 53], [26, 107], [47, 107], [68, 107]],
  7: [[35, 53], [55, 53], [75, 53], [21, 107], [37, 107], [53, 107], [69, 107]],
}
/** larghezza e altezza del seme, e quanto cresce o cala col numero */
const SEME: Record<Suit, [number, number]> = { C: [27, 38], D: [31, 31], S: [18, 52], B: [16, 52] }
const SCALA: Record<number, number> = { 2: 1.25, 3: 0.95, 4: 1, 5: 0.86, 6: 0.86, 7: 0.78 }
const SCALA_LUNGHI: Record<number, number> = { 2: 1.75, 3: 1.6, 4: 1, 5: 0.92, 6: 1, 7: 0.98 }

export const BarFace = memo(function BarFace({ card }: { card: CardId }) {
  const suit = suitOf(card), rank = rankOf(card), p = PAL[suit]
  const seme = <g transform="scale(0.35)"><SuitArt suit={suit} pal={p} lega={LEGA[suit]} /></g>
  const figura = rank >= 8
  const lungo = suit === 'S' || suit === 'B'
  const [w, h] = SEME[suit], k = (lungo ? SCALA_LUNGHI : SCALA)[rank] ?? 1
  return (
    <Carta id={card} ink={p.ink} tint={p.tint} sole={figura || rank === 1}>
      {figura && <image href={`${base}art/${card}.webp`} x="7.5" y="33" width="85" height="107" preserveAspectRatio="xMidYMax meet" />}
      {rank === 1 && (
        <>
          <image href={`${base}art/${card}.webp`} x="18" y={suit === 'D' ? 46 : 26} width="64" height={suit === 'D' ? 64 : 108} preserveAspectRatio="xMidYMid meet" />
          {suit === 'D' && <Nastro testo={BRAND.gruppo.toUpperCase()} p={{ ink: p.ink, scuro: p.dark }} />}
        </>
      )}
      {!figura && rank > 1 && (lungo ? POSTI_LUNGHI : POSTI)[rank].map(([x, y], i) => (
        <image key={i} href={`${base}art/${suit}1.webp`} x={x - (w * k) / 2} y={y - (h * k) / 2} width={w * k} height={h * k} preserveAspectRatio={suit === 'B' ? 'none' : 'xMidYMid meet'} />
      ))}
      {figura && <Nastro testo={TITOLO[rank]} p={{ ink: p.ink, scuro: p.dark }} />}
      {card === 'D7' && <Nastro testo="SETTEBELLO" p={{ ink: p.ink, scuro: p.dark }} />}
      <Angoli testo={rank === 1 ? 'A' : String(rank)} ink={p.ink} seme={seme} />
    </Carta>
  )
})

/* ---- francesi: rosso e nero, semi disegnati (centrati in 0,0, alti 20) ---- */
const FORMA: Record<FrenchSuit, string> = {
  h: 'M0 9.6 C-3.4 5.8 -9.8 1.6 -9.8 -3.9 C-9.8 -7.4 -7.2 -9.6 -4.6 -9.6 C-2.4 -9.6 -0.8 -8.3 0 -6.4 C0.8 -8.3 2.4 -9.6 4.6 -9.6 C7.2 -9.6 9.8 -7.4 9.8 -3.9 C9.8 1.6 3.4 5.8 0 9.6 Z',
  d: 'M0 -10.4 C1.9 -6.4 4.9 -2.8 8 0 C4.9 2.8 1.9 6.4 0 10.4 C-1.9 6.4 -4.9 2.8 -8 0 C-4.9 -2.8 -1.9 -6.4 0 -10.4 Z',
  s: 'M0 -10 C2.8 -5.4 9.8 -2.4 9.8 2.6 C9.8 5.6 7.6 7.2 5.4 7.2 C3.4 7.2 1.9 6.2 1.1 4.6 C1.3 7.2 2.2 9 4 10 H-4 C-2.2 9 -1.3 7.2 -1.1 4.6 C-1.9 6.2 -3.4 7.2 -5.4 7.2 C-7.6 7.2 -9.8 5.6 -9.8 2.6 C-9.8 -2.4 -2.8 -5.4 0 -10 Z',
  c: 'M0 -10 A4.9 4.9 0 0 1 3.5 -1.7 A4.9 4.9 0 1 1 1.2 4.9 C1.4 7.4 2.3 9 4 10 H-4 C-2.3 9 -1.4 7.4 -1.2 4.9 A4.9 4.9 0 1 1 -3.5 -1.7 A4.9 4.9 0 0 1 0 -10 Z',
}
const POSTI_FR: Record<string, [number, number][]> = {
  2: [[50, 44], [50, 116]],
  3: [[50, 40], [50, 80], [50, 120]],
  4: [[35, 46], [65, 46], [35, 114], [65, 114]],
  5: [[35, 46], [65, 46], [50, 80], [35, 114], [65, 114]],
  6: [[35, 46], [65, 46], [35, 80], [65, 80], [35, 114], [65, 114]],
  7: [[35, 46], [65, 46], [50, 63], [35, 80], [65, 80], [35, 114], [65, 114]],
  8: [[35, 46], [65, 46], [50, 63], [35, 80], [65, 80], [50, 97], [35, 114], [65, 114]],
  9: [[35, 42], [65, 42], [35, 67], [65, 67], [50, 80], [35, 93], [65, 93], [35, 118], [65, 118]],
  10: [[35, 42], [65, 42], [50, 54.5], [35, 67], [65, 67], [35, 93], [65, 93], [50, 105.5], [35, 118], [65, 118]],
}

export const BarFrancese = memo(function BarFrancese({ rank, suit }: { rank: FrenchRank | FrenchFigure; suit: FrenchSuit }) {
  const ink = COL_FR[suit], n = Number(rank)
  const figura = rank === 'J' || rank === 'Q' || rank === 'K'
  return (
    <Carta id={`${rank}-${suit}`} ink={ink} tint={ink === ROSSO ? '#e0987c' : '#c4ab7c'} sole={figura || rank === 'A'}>
      {figura && <image href={`${base}francese/${rank}-${suit}.webp`} x="7.5" y="30" width="85" height="116" preserveAspectRatio="xMidYMax meet" />}
      {rank === 'A' && (
        <g>
          <circle cx="50" cy="80" r="33" fill="none" stroke={ink} strokeWidth="0.7" opacity="0.7" />
          <circle cx="50" cy="80" r="30.6" fill="none" stroke={ink} strokeWidth="1.4" strokeDasharray="0.1 3.4" strokeLinecap="round" opacity="0.7" />
          <path d={FORMA[suit]} transform="translate(50 80) scale(2.15)" fill={ink} />
        </g>
      )}
      {n >= 2 && POSTI_FR[rank].map(([x, y], i) => <path key={i} d={FORMA[suit]} transform={`translate(${x} ${y}) ${y > 80 ? 'rotate(180)' : ''} scale(${n > 8 ? 0.96 : n < 4 ? 1.35 : 1.08})`} fill={ink} />)}
      <Angoli testo={rank} ink={ink} seme={<path d={FORMA[suit]} transform="scale(0.5)" fill={ink} />} />
    </Carta>
  )
})

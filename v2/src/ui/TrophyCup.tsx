import { useId } from 'react'
import { EmblemSvg } from './Emblem'
import type { Trophy, TrophyColor } from '../core/stats'

/** colori delle coppe: chiaro, medio, scuro */
export const TROPHY_COLORS: Record<TrophyColor, { name: string; c: [string, string, string] }> = {
  oro: { name: 'Oro', c: ['#fff2b8', '#ffc765', '#a8740c'] },
  argento: { name: 'Argento', c: ['#ffffff', '#dcd8cf', '#7d776d'] },
  bronzo: { name: 'Bronzo', c: ['#ffd9b8', '#e0955a', '#7a3f18'] },
  // si chiamava Neon: il nome salvato resta quello, così chi ce l'ha non la perde
  neon: { name: 'Rame', c: ['#ffd9b0', '#d97b4a', '#6e2a12'] },
  rubino: { name: 'Rubino', c: ['#ffc9bd', '#d8402e', '#6e1410'] },
  smeraldo: { name: 'Smeraldo', c: ['#c9ffe7', '#3ee6a0', '#0b6b47'] },
}

/** basi illustrate (argento neutro): dimensioni e posizione del medaglione dove va l'emblema */
const BASES = {
  coppa: { w: 256, h: 360, cx: 127.5, cy: 105.5, r: 31 },
  evento: { w: 260, h: 360, cx: 129.5, cy: 117.5, r: 29.5 },
  targa: { w: 277, h: 360, cx: 137.5, cy: 161.5, r: 78 },
} as const

export type CupKind = 'coppa' | 'targa' | 'evento' | 'natale' | 'targa-natale'
/** disegno giusto per un trofeo in bacheca */
export const trophyKind = (t: Trophy): CupKind => (t.natale ? (t.place === 1 ? 'natale' : 'targa-natale') : t.place === 1 ? (t.kind === 'evento' ? 'evento' : 'coppa') : 'targa')
/** disegno della coppa in palio in un evento */
export const eventCup = (p: { natale?: boolean }): CupKind => (p.natale ? 'natale' : 'evento')

/** stop della "gradient map" che trasforma l'argento nel colore scelto (scuri → chiari) */
export function tintTable(color: TrophyColor) {
  const [hi, mid, lo] = TROPHY_COLORS[color].c
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const stops = [[0.04, 0.04, 0.08], hex(lo), hex(mid), hex(hi), [1, 1, 1]]
  return [0, 1, 2].map((ch) => stops.map((s) => s[ch].toFixed(3)).join(' '))
}

/** filtro SVG che colora un'immagine argento (usato da coppe e cornice evento) */
export function TintFilter({ id, color }: { id: string; color: TrophyColor }) {
  const [r, g, b] = tintTable(color)
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feColorMatrix type="saturate" values="0" />
      <feComponentTransfer>
        <feFuncR type="table" tableValues={r} />
        <feFuncG type="table" tableValues={g} />
        <feFuncB type="table" tableValues={b} />
      </feComponentTransfer>
    </filter>
  )
}

/**
 * Coppa, coppa evento (con le ali) o targa: una sola illustrazione argento per tipo,
 * colorata dal codice e con l'emblema del gioco sul medaglione. Così ogni torneo ha la sua coppa.
 */
export function TrophyCup({ color = 'oro', emblem, emblemBg, size = 96, kind = 'coppa', place, shine = true }: { color?: TrophyColor; emblem?: string; emblemBg?: string; size?: number; kind?: CupKind; /** piazzamento scritto sulla targa di Natale */ place?: number; shine?: boolean }) {
  const id = useId().replace(/:/g, '')
  if (kind === 'natale' || kind === 'targa-natale') return <XmasCup plaque={kind === 'targa-natale'} place={place} size={size} shine={shine} id={id} />
  const b = BASES[kind]
  const H = size * 1.1
  const W = (H * b.w) / b.h
  const mid = TROPHY_COLORS[color].c[1]
  return (
    <svg viewBox={`0 0 ${b.w} ${b.h}`} width={W} height={H} aria-hidden className="shrink-0" style={shine ? { filter: `drop-shadow(0 2px 3px rgb(0 0 0 / .55))` } : undefined}>
      <defs>
        {color !== 'argento' && <TintFilter id={`t${id}`} color={color} />}
        <clipPath id={`c${id}`}>
          <circle cx={b.cx} cy={b.cy} r={b.r * 0.94} />
        </clipPath>
      </defs>
      <image href={`${import.meta.env.BASE_URL}art/trophies/${kind}.webp`} width={b.w} height={b.h} filter={color !== 'argento' ? `url(#t${id})` : undefined} />
      <g clipPath={`url(#c${id})`}>
        <EmblemSvg emblem={emblem} bg={emblemBg} cx={b.cx} cy={b.cy} r={b.r * 0.94} />
      </g>
      <circle cx={b.cx} cy={b.cy} r={b.r * 0.94} fill="none" stroke={mid} strokeWidth={b.r * 0.08} />
    </svg>
  )
}

/** Coppa di Natale (illustrata, a colori fissi) e targa dei piazzati: il codice ci scrive piazzamento e anno. */
function XmasCup({ plaque, place, size, shine, id }: { plaque: boolean; place?: number; size: number; shine: boolean; id: string }) {
  const [w, h] = plaque ? [381, 400] : [272, 400]
  const H = size * 1.1
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={(H * w) / h} height={H} aria-hidden className="shrink-0" style={shine ? { filter: `drop-shadow(0 2px 3px rgb(0 0 0 / .55))` } : undefined}>
      <image href={`${import.meta.env.BASE_URL}art/trophies/${plaque ? 'targa-natale' : 'natale'}.webp`} width={w} height={h} />
      {plaque && (
        <>
          {place ? (
            <text x={189} y={177} textAnchor="middle" dominantBaseline="central" fill="#7d1020" stroke="#fff" strokeWidth={3} paintOrder="stroke" fontFamily="Lilita One, system-ui, sans-serif" fontSize={place > 9 ? 62 : 76}>
              {place}°
            </text>
          ) : (
            <EmblemStar />
          )}
          <path id={`r${id}`} d="M 72 330 C 130 333 205 297 300 305" fill="none" />
          <text fill="#fff" fontFamily="Lilita One, system-ui, sans-serif" fontSize={27} letterSpacing={1}>
            <textPath href={`#r${id}`} startOffset="50%" textAnchor="middle">
              NATALE 2026
            </textPath>
          </text>
        </>
      )}
    </svg>
  )
}
const EmblemStar = () => <path transform="translate(189 178) scale(3.6)" d="M0-11 3.2-3.6 11-3 5 2.2 6.9 10 0 5.8-6.9 10-5 2.2-11-3-3.2-3.6Z" fill="#7d1020" stroke="#fff" strokeWidth={0.8} />

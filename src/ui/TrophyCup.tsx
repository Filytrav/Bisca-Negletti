import { useId } from 'react'
import { coverUrl } from '../core/art'
import type { GameId } from '../core/engine'
import type { TrophyColor } from '../core/stats'

/** colori delle coppe: chiaro, medio, scuro */
export const TROPHY_COLORS: Record<TrophyColor, { name: string; c: [string, string, string] }> = {
  oro: { name: 'Oro', c: ['#fff2b8', '#ffd166', '#a8740c'] },
  argento: { name: 'Argento', c: ['#ffffff', '#cfd8e6', '#6f7d95'] },
  bronzo: { name: 'Bronzo', c: ['#ffd9b8', '#e0955a', '#7a3f18'] },
  neon: { name: 'Neon', c: ['#b9fbff', '#3ff0ff', '#ff2bd6'] },
  rubino: { name: 'Rubino', c: ['#ffc2cf', '#ff4d74', '#7d0b28'] },
  smeraldo: { name: 'Smeraldo', c: ['#c9ffe7', '#3ee6a0', '#0b6b47'] },
}

/** basi illustrate (argento neutro): dimensioni e posizione del medaglione dove va l'emblema */
const BASES = {
  coppa: { w: 256, h: 360, cx: 127.5, cy: 105.5, r: 31 },
  evento: { w: 260, h: 360, cx: 129.5, cy: 117.5, r: 29.5 },
  targa: { w: 277, h: 360, cx: 137.5, cy: 161.5, r: 78 },
} as const

/** stop della "gradient map" che trasforma l'argento nel colore scelto (scuri → chiari) */
function tintTable(color: TrophyColor) {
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
export function TrophyCup({ color = 'oro', emblem, size = 96, kind = 'coppa', shine = true }: { color?: TrophyColor; emblem?: GameId; size?: number; kind?: 'coppa' | 'targa' | 'evento'; shine?: boolean }) {
  const id = useId().replace(/:/g, '')
  const b = BASES[kind]
  const H = size * 1.1
  const W = (H * b.w) / b.h
  const mid = TROPHY_COLORS[color].c[1]
  return (
    <svg viewBox={`0 0 ${b.w} ${b.h}`} width={W} height={H} aria-hidden className="shrink-0" style={shine ? { filter: `drop-shadow(0 0 ${size / 14}px ${mid}88)` } : undefined}>
      <defs>
        {color !== 'argento' && <TintFilter id={`t${id}`} color={color} />}
        <clipPath id={`c${id}`}>
          <circle cx={b.cx} cy={b.cy} r={b.r * 0.94} />
        </clipPath>
      </defs>
      <image href={`${import.meta.env.BASE_URL}art/trophies/${kind}.webp`} width={b.w} height={b.h} filter={color !== 'argento' ? `url(#t${id})` : undefined} />
      {emblem && (
        <>
          <image href={coverUrl(emblem)} x={b.cx - b.r * 1.35} y={b.cy - b.r} width={b.r * 2.7} height={b.r * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#c${id})`} />
          <circle cx={b.cx} cy={b.cy} r={b.r * 0.94} fill="none" stroke={mid} strokeWidth={b.r * 0.08} />
        </>
      )}
    </svg>
  )
}

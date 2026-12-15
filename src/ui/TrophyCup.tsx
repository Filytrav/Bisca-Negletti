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

/**
 * Coppa (o targa) disegnata dal codice: un solo disegno, colorato e personalizzato con
 * l'emblema del gioco sul medaglione. Così ogni torneo ha la sua coppa senza generare immagini.
 */
export function TrophyCup({ color = 'oro', emblem, size = 96, kind = 'coppa', shine = true }: { color?: TrophyColor; emblem?: GameId; size?: number; kind?: 'coppa' | 'targa' | 'evento'; shine?: boolean }) {
  const id = useId().replace(/:/g, '')
  const [hi, mid, lo] = TROPHY_COLORS[color].c
  const g = `g${id}`
  const clip = `c${id}`
  const medal = emblem ? (
    <>
      <clipPath id={clip}>
        <circle cx="50" cy={kind === 'targa' ? 48 : 40} r="13" />
      </clipPath>
      <circle cx="50" cy={kind === 'targa' ? 48 : 40} r="15.5" fill={lo} />
      <image href={coverUrl(emblem)} x="30" y={kind === 'targa' ? 33 : 25} width="40" height="30" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} />
      <circle cx="50" cy={kind === 'targa' ? 48 : 40} r="13" fill="none" stroke={hi} strokeWidth="1.6" />
    </>
  ) : (
    <circle cx="50" cy={kind === 'targa' ? 48 : 40} r="12" fill={lo} stroke={hi} strokeWidth="1.6" />
  )
  return (
    <svg viewBox="0 0 100 110" width={size} height={size * 1.1} aria-hidden className="shrink-0" style={shine ? { filter: `drop-shadow(0 0 ${size / 12}px ${mid}66)` } : undefined}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={hi} />
          <stop offset="0.45" stopColor={mid} />
          <stop offset="1" stopColor={lo} />
        </linearGradient>
      </defs>
      {kind === 'targa' ? (
        <>
          <path d="M50 8 L84 18 L84 52 C84 76 66 92 50 100 C34 92 16 76 16 52 L16 18 Z" fill={`url(#${g})`} stroke="#0b0b1f" strokeWidth="3" />
          <path d="M50 15 L77 23 L77 52 C77 71 63 84 50 91 C37 84 23 71 23 52 L23 23 Z" fill="none" stroke={hi} strokeOpacity="0.6" strokeWidth="1.5" />
          {medal}
          <rect x="26" y="70" width="48" height="10" rx="2" fill={lo} stroke="#0b0b1f" strokeWidth="1.5" />
        </>
      ) : (
        <>
          {kind === 'evento' && (
            <>
              <path d="M22 30 C6 26 2 12 10 6 C14 18 20 20 26 22 Z" fill={`url(#${g})`} stroke="#0b0b1f" strokeWidth="2" />
              <path d="M78 30 C94 26 98 12 90 6 C86 18 80 20 74 22 Z" fill={`url(#${g})`} stroke="#0b0b1f" strokeWidth="2" />
            </>
          )}
          {/* manici */}
          <path d="M26 22 C8 22 8 50 30 54" fill="none" stroke="#0b0b1f" strokeWidth="8" strokeLinecap="round" />
          <path d="M26 22 C8 22 8 50 30 54" fill="none" stroke={mid} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M74 22 C92 22 92 50 70 54" fill="none" stroke="#0b0b1f" strokeWidth="8" strokeLinecap="round" />
          <path d="M74 22 C92 22 92 50 70 54" fill="none" stroke={mid} strokeWidth="4.5" strokeLinecap="round" />
          {/* coppa */}
          <path d="M22 12 H78 V26 C78 48 66 62 50 64 C34 62 22 48 22 26 Z" fill={`url(#${g})`} stroke="#0b0b1f" strokeWidth="3" />
          <path d="M28 16 C28 36 34 50 44 56" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />
          <rect x="20" y="9" width="60" height="7" rx="2" fill={hi} stroke="#0b0b1f" strokeWidth="2.5" />
          {medal}
          {/* stelo e base */}
          <path d="M44 63 H56 L54 76 H46 Z" fill={mid} stroke="#0b0b1f" strokeWidth="2.5" />
          <rect x="34" y="75" width="32" height="7" rx="2" fill={`url(#${g})`} stroke="#0b0b1f" strokeWidth="2.5" />
          <rect x="26" y="82" width="48" height="18" rx="3" fill="#1b1b4a" stroke="#0b0b1f" strokeWidth="2.5" />
          <rect x="33" y="86" width="34" height="9" rx="1.5" fill={mid} />
          {kind === 'evento' && <path d="M30 70 C34 74 38 76 42 76 M70 70 C66 74 62 76 58 76" stroke={hi} strokeWidth="2" fill="none" />}
        </>
      )}
      {shine && (
        <g fill="#fff">
          <path d="M84 8 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" opacity="0.9" />
          <path d="M14 66 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1 Z" opacity="0.7" />
        </g>
      )}
    </svg>
  )
}

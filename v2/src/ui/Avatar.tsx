import clsx from 'clsx'
import { useUiScale } from './uiScale'
import { motion } from 'motion/react'
import { Bot } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AvatarArt } from './NegFace'
import { avatarId, myAvatarId, useSettings } from '../core/settings'
import { RITRATTI, TESTE } from '../tema'
import type { TrophyColor } from '../core/stats'
import { TintFilter, TROPHY_COLORS } from './TrophyCup'
import { coverUrl, FRAMES, frameUrl } from '../core/art'
import { GAME_IDS, type GameId } from '../core/engine'
import { HAT, XMAS_ART } from '../core/natale'
import { ACCESSORIES } from '../core/accessori'
import { accessoryUrl, type Accessory } from '../core/themed'


/**
 * Avatar illustrati: le immagini in public/avatars/<id>.webp elencate in public/avatars/index.json
 * sostituiscono quelli disegnati dal codice (stessi id: a1…a16, bot-facile, bot-medio, bot-difficile).
 */
let listPromise: Promise<Set<string>> | null = null
function loadAvatarList() {
  listPromise ??= fetch(`${import.meta.env.BASE_URL}avatars/index.json`)
    .then((r) => (r.ok ? r.json() : { avatars: [] }))
    .then((j: { avatars: string[] }) => new Set(j.avatars))
    .catch(() => new Set<string>())
  return listPromise
}
function useAvatarImages() {
  const [set, setSet] = useState<Set<string>>(new Set())
  useEffect(() => {
    loadAvatarList().then(setSet)
  }, [])
  return set
}

export { avatarId }
/** il mio avatar con l'eventuale cornice: "a3~dama" (la cornice viaggia con l'avatar ovunque) */
export const useMyAvatar = () => myAvatarId({ avatar: useSettings((s) => s.avatar), frame: useSettings((s) => s.frame), hat: useSettings((s) => s.hat) })

export function colorFor(name: string) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0
  return RITRATTI[Math.abs(h) % RITRATTI.length]
}

/** il cerchio d'ottone, uguale per tutti: più chiaro in alto a sinistra, dove batte la lampada */
const OTTONE = 'linear-gradient(135deg, #f0c873, #c08a42 55%, #8c5822)'

interface AvatarProps {
  name: string
  size?: number
  /** anello pulsante quando è il turno di questo giocatore */
  active?: boolean
  bot?: boolean
  offline?: boolean
  className?: string
  /** id avatar disegnato: a1…a16 o bot-<livello> */
  avatar?: string
}

export function Avatar({ name, size: baseSize = 56, active, bot, offline, className, avatar: full }: AvatarProps) {
  const size = Math.round(baseSize * useUiScale())
  const images = useAvatarImages()
  // "a3~dama" = avatar a3 con la cornice del platino di Dama
  // "a3~dama~natale26" = con il cappello di Natale (senza cornice: "a3~~natale26")
  // un quarto pezzo è la penitenza di chi ha perso: sta sopra al proprio accessorio (core/penitenza.ts)
  const [avatar, frame, suo, pena] = (full ?? '').split('~') as (string | undefined)[]
  const hat = pena || suo
  const img = avatar && images.has(avatar) ? `${import.meta.env.BASE_URL}avatars/${avatar}.webp` : null
  const initials = name
    .split(/\s+/)
    .filter((p) => p.length > 1 || name.length < 3)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  const c = colorFor(name)

  return (
    <div className={clsx('relative inline-flex shrink-0', className)} style={{ width: size, height: size, ...(frame && !offline ? { margin: size * 0.2 } : {}) }}>
      {active && (
        <>
          {/* anello del turno: luce che gira attorno all'avatar */}
          <motion.span
            className="absolute -inset-[5px] rounded-full"
            style={{ background: `conic-gradient(from 0deg, transparent 0deg, ${c} 90deg, #fff 120deg, ${c} 150deg, transparent 260deg)`, WebkitMask: 'radial-gradient(circle, transparent 62%, #000 64%)', mask: 'radial-gradient(circle, transparent 62%, #000 64%)' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
            aria-hidden
          />
          <motion.span
            className="absolute -inset-2 rounded-full"
            style={{ boxShadow: `0 0 0 3px ${c}66` }}
            animate={{ opacity: [0.9, 0.3, 0.9] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden
          />
        </>
      )}
      <div
        className={clsx('flex h-full w-full items-center justify-center overflow-hidden rounded-full font-display text-white', offline && 'opacity-40 grayscale', size >= 32 && !offline && 'avatar-alive')}
        style={{
          // ognuno respira e "lampeggia" con il suo ritmo
          ['--alive-dur' as string]: `${4 + (seedOf(name) % 5)}s`,
          ['--alive-delay' as string]: `-${seedOf(name) % 7}s`,
          background: `radial-gradient(circle at 35% 30%, ${c}66, transparent 75%) padding-box, linear-gradient(var(--color-fondo-950), var(--color-fondo-950)) padding-box, ${OTTONE} border-box`,
          border: `${Math.max(2, Math.round(size * 0.035))}px solid transparent`,
          boxShadow: '0 3px 8px rgb(0 0 0 / .45)',
          fontSize: size * 0.36,
        }}
        title={name}
      >
        {img ? <img src={img} alt="" className="h-full w-full object-cover" draggable={false} /> : avatar ? <AvatarArt id={avatar} /> : initials || '?'}
      </div>
      {frame && !offline && <AvatarFrame game={frame} size={size} />}
      {hat && ACCESSORIES[hat] && !offline && <AccessoryOn acc={ACCESSORIES[hat]} size={size} testa={TESTE[avatar ?? '']} />}
      {hat === HAT && !offline && <img src={XMAS_ART.hat} alt="" aria-hidden draggable={false} className="pointer-events-none absolute z-[1] max-w-none" style={{ width: size * 0.82, left: size * (0.16 + (TESTE[avatar ?? '']?.[0] ?? 0.5) - 0.5), top: size * (-0.37 + (TESTE[avatar ?? '']?.[1] ?? 0.1)), transform: 'rotate(9deg)', filter: 'drop-shadow(0 1px 2px rgb(0 0 0 / 0.5))' }} />}
      {bot && (
        <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-fondo-900 text-mio ring-2 ring-mio">
          <Bot size={12} />
        </span>
      )}
    </div>
  )
}

/** numero stabile dal nome, per dare a ogni avatar un ritmo diverso */
function seedOf(name: string) {
  let h = 7
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}

/** cornice del platino attorno all'avatar: illustrata se c'è, altrimenti anello di platino con la copertina del gioco */
export function AvatarFrame({ game, size }: { game: string; size: number }) {
  // cornice vinta a un evento: "ev-oro", "ev-neon"… cornice di legno col nastro del colore della coppa
  if (game.startsWith('ev-') && game.slice(3) in TROPHY_COLORS) {
    const color = game.slice(3) as TrophyColor
    // il buco della cornice copre appena il bordo dell'avatar
    const W = Math.min(size / FRAMES.evento, size * 1.6)
    const fid = `ev${color}`
    return (
      <svg aria-hidden viewBox="0 0 256 256" width={W} height={W} className="pointer-events-none absolute max-w-none" style={{ left: (size - W) / 2, top: (size - W) / 2, filter: `drop-shadow(0 2px 3px rgb(0 0 0 / .55))` }}>
        <defs><TintFilter id={fid} color={color} /></defs>
        <image href={frameUrl('evento')} width="256" height="256" />
        <image href={frameUrl('evento-nastro')} width="256" height="256" filter={`url(#${fid})`} />
      </svg>
    )
  }
  if (!(GAME_IDS as readonly string[]).includes(game) && !(game in FRAMES)) return null
  const ratio = FRAMES[game]
  if (ratio) {
    // il buco della cornice copre appena il bordo dell'avatar
    const W = Math.min(size / ratio, size * 1.5)
    return <img src={frameUrl(game)} alt="" aria-hidden className="pointer-events-none absolute max-w-none" style={{ left: (size - W) / 2, top: (size - W) / 2, width: W, height: W, filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / .55))' }} draggable={false} />
  }
  const t = Math.max(3, size * 0.09)
  return (
    <>
      <motion.span
        aria-hidden
        className="pointer-events-none absolute rounded-full"
        style={{ inset: -t, background: 'conic-gradient(from 0deg, #fbf4e6, #b9c4c9, #ffffff, #d9b878, #fbf4e6, #8d989d, #fbf4e6)', WebkitMask: `radial-gradient(circle, transparent ${size / 2 + 0.5}px, #000 ${size / 2 + 1.5}px)`, mask: `radial-gradient(circle, transparent ${size / 2 + 0.5}px, #000 ${size / 2 + 1.5}px)` }}
        animate={{ rotate: 360 }}
        transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
      />
      {size >= 36 && <img src={coverUrl(game as GameId)} alt="" aria-hidden className="pointer-events-none absolute rounded-full border-2 border-[#fbf4e6] object-cover" style={{ width: size * 0.36, height: size * 0.36, left: size * 0.32, bottom: -size * 0.2, boxShadow: '0 1px 5px rgb(18 11 8 / 0.7)' }} />}
    </>
  )
}

/** accessorio di un evento a tema sopra l'avatar: il disegno se c'è, altrimenti l'emoji */
/** la testa per cui sono scritte le misure degli accessori (Accessory.place) */
const TESTA = [0.5, 0.1, 0.5, 0.42]
function AccessoryOn({ acc, size, testa = TESTA }: { acc: Accessory; size: number; testa?: number[] }) {
  const k = acc.suOcchi ? 2 : 0
  const { size: w, rotate = 0 } = acc.place
  const left = acc.place.left + testa[k] - TESTA[k], top = acc.place.top + testa[k + 1] - TESTA[k + 1]
  const style = { left: size * left, top: size * top, width: size * w, transform: `rotate(${rotate}deg)`, filter: 'drop-shadow(0 1px 2px rgb(0 0 0 / 0.5))' }
  if (acc.art) return <img src={accessoryUrl(acc.id)} alt="" aria-hidden draggable={false} className="pointer-events-none absolute z-[1] max-w-none" style={style} />
  return (
    <span aria-hidden className="pointer-events-none absolute z-[1] text-center leading-none" style={{ ...style, fontSize: size * w * 0.85 }}>
      {acc.emoji}
    </span>
  )
}

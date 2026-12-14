import clsx from 'clsx'
import { useUiScale } from './uiScale'
import { motion } from 'motion/react'
import { Bot } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AvatarArt } from './NegFace'

const COLORS = ['#ff2bd6', '#2f7bff', '#9b30ff', '#3ff0ff', '#ffd166', '#ff6b3d', '#7dff9b', '#ff4f8b']

/**
 * Avatar illustrati: le immagini in public/avatars/<id>.webp elencate in public/avatars/index.json
 * sostituiscono quelli disegnati dal codice (stessi id: a1…a12, bot-facile, bot-medio, bot-difficile).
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

export const avatarId = (n: number) => `a${(((n % 12) + 12) % 12) + 1}`

export function colorFor(name: string) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0
  return COLORS[Math.abs(h) % COLORS.length]
}

interface AvatarProps {
  name: string
  size?: number
  /** anello pulsante quando è il turno di questo giocatore */
  active?: boolean
  bot?: boolean
  offline?: boolean
  className?: string
  /** id avatar disegnato: a1…a12 o bot-<livello> */
  avatar?: string
}

export function Avatar({ name, size: baseSize = 56, active, bot, offline, className, avatar }: AvatarProps) {
  const size = Math.round(baseSize * useUiScale())
  const images = useAvatarImages()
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
    <div className={clsx('relative inline-flex shrink-0', className)} style={{ width: size, height: size }}>
      {active && (
        <motion.span
          className="absolute -inset-1.5 rounded-full"
          style={{ border: `2px solid ${c}`, boxShadow: `0 0 14px ${c}` }}
          animate={{ scale: [1, 1.12, 1], opacity: [1, 0.35, 1] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          aria-hidden
        />
      )}
      <div
        className={clsx('flex h-full w-full items-center justify-center overflow-hidden rounded-full font-display text-white', offline && 'opacity-40 grayscale')}
        style={{
          background: `radial-gradient(circle at 35% 30%, ${c}66, #0a0a1f 75%)`,
          border: `2px solid ${c}`,
          boxShadow: `0 0 10px ${c}88, inset 0 0 10px ${c}55`,
          fontSize: size * 0.36,
        }}
        title={name}
      >
        {img ? <img src={img} alt="" className="h-full w-full object-cover" draggable={false} /> : avatar ? <AvatarArt id={avatar} /> : initials || '?'}
      </div>
      {bot && (
        <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-night-900 text-neon-cyan ring-2 ring-neon-cyan">
          <Bot size={12} />
        </span>
      )}
    </div>
  )
}

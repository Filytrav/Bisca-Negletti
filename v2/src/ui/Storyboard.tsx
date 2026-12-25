import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Crown, Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CardId } from '../core/cards'
import { useSettings, SPEED_FACTOR } from '../core/settings'
import { CardView } from './CardView'

/**
 * Mini-animazioni del regolamento: una sequenza di fotogrammi, ognuno con la posizione di carte o pedine.
 * Gli oggetti con lo stesso id si spostano da un fotogramma all'altro; quelli che spariscono svaniscono.
 */
export interface StoryItem {
  id: string
  /** posizione in px rispetto al centro */
  x: number
  y: number
  r?: number
  card?: CardId
  faceUp?: boolean
  piece?: 'cyan' | 'pink'
  king?: boolean
  hl?: 'blue' | 'pink' | 'gold' | null
  scale?: number
}

export interface StoryFrame {
  items: StoryItem[]
  caption: string
  badge?: string
}

interface Props {
  frames: StoryFrame[]
  height?: number
  /** damiera di sfondo: lato in caselle e dimensione della casella */
  board?: { size: number; cell: number }
  cardWidth?: number
  ms?: number
}

export function Storyboard({ frames, height = 260, board, cardWidth = 54, ms = 1700 }: Props) {
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(true)
  const speed = useSettings((s) => SPEED_FACTOR[s.animSpeed])

  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => setI((v) => (v + 1) % frames.length), ms * speed)
    return () => clearTimeout(t)
  }, [i, playing, frames.length, ms, speed])

  const f = frames[i]
  const cardH = cardWidth * 1.6

  return (
    <figure className="neon-table relative overflow-hidden rounded-2xl">
      <div className="relative" style={{ height }}>
        {board && <Board {...board} />}
        <AnimatePresence>
          {f.items.map((it) => (
            <motion.div
              key={it.id}
              className="absolute left-1/2 top-1/2"
              style={{ zIndex: it.hl ? 5 : 1 }}
              initial={{ opacity: 0, x: it.x, y: it.y, scale: 0.6 }}
              animate={{ opacity: 1, x: it.x, y: it.y, rotate: it.r ?? 0, scale: it.scale ?? 1 }}
              exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.35 } }}
              transition={{ type: 'spring', stiffness: 170, damping: 20 }}
            >
              {it.card ? (
                <div style={{ marginLeft: -cardWidth / 2, marginTop: -cardH / 2 }}>
                  <CardView card={it.card} faceUp={it.faceUp ?? true} width={cardWidth} highlight={it.hl ?? null} />
                </div>
              ) : (
                <Piece color={it.piece ?? 'cyan'} king={it.king} size={(board?.cell ?? 40) * 0.8} hl={!!it.hl} />
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        <AnimatePresence>
          {f.badge && (
            <motion.span
              key={f.badge + i}
              className="absolute right-3 top-3 z-10 rounded-full border-2 border-neon-gold bg-night-900/90 px-3 py-1 font-display text-sm text-neon-gold"
              initial={{ scale: 2, opacity: 0, rotate: -12 }}
              animate={{ scale: 1, opacity: 1, rotate: -6 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 14 }}
            >
              {f.badge}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <figcaption className="flex min-h-20 shrink-0 items-center gap-3 border-t border-white/10 px-3 py-2">
        <button onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pausa' : 'Riproduci'} className="shrink-0 rounded-full border border-neon-blue/50 p-1.5 text-neon-cyan">
          {playing ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <AnimatePresence mode="wait">
          <motion.p key={i} className="flex-1 text-sm leading-snug" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            {f.caption}
          </motion.p>
        </AnimatePresence>
        <div className="flex shrink-0 gap-1" aria-hidden>
          {frames.map((_, k) => (
            <button key={k} onClick={() => (setI(k), setPlaying(false))} className={clsx('h-1.5 rounded-full transition-all', k === i ? 'w-4 bg-neon-pink' : 'w-1.5 bg-white/25')} />
          ))}
        </div>
      </figcaption>
    </figure>
  )
}

function Board({ size, cell }: { size: number; cell: number }) {
  return (
    <div className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-md border-2 border-neon-purple" style={{ gridTemplateColumns: `repeat(${size}, ${cell}px)` }}>
      {Array.from({ length: size * size }, (_, k) => {
        const r = Math.floor(k / size)
        const c = k % size
        return <div key={k} style={{ width: cell, height: cell }} className={(r + c) % 2 === 0 ? 'board-dark' : 'board-light'} />
      })}
    </div>
  )
}

function Piece({ color, king, size, hl }: { color: 'cyan' | 'pink'; king?: boolean; size: number; hl: boolean }) {
  const c = color === 'cyan' ? 'var(--mio)' : 'var(--suo)'
  return (
    <div
      className="flex items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        marginLeft: -size / 2,
        marginTop: -size / 2,
        border: `3px solid ${c}`,
        background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${c} 33%, transparent), #0a0a1f 70%)`,
        boxShadow: `0 0 ${hl ? 18 : 8}px ${c}`,
      }}
    >
      {king && <Crown size={size * 0.5} style={{ color: '#ffd166' }} />}
    </div>
  )
}

/** Converte riga/colonna di una damiera size×size in coordinate dal centro. */
export const cellXY = (r: number, c: number, size: number, cell: number) => ({ x: (c - (size - 1) / 2) * cell, y: (r - (size - 1) / 2) * cell })

import { AnimatePresence, motion } from 'motion/react'
import { SmilePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { STICKERS, stickerUrl } from '../core/art'

export const REACTIONS = Object.keys(STICKERS).map((k) => `s:${k}`)

export function ReactionIcon({ r, size }: { r: string; size: number }) {
  if (r.startsWith('s:')) return <img src={stickerUrl(r.slice(2))} alt={STICKERS[r.slice(2)] ?? ''} width={size} height={size} />
  return <span style={{ fontSize: size * 0.7 }}>{r}</span>
}

/** pulsante delle reazioni attaccato al tuo avatar sul tavolo (se non c'è, in basso al centro) */
export function ReactionDock({ uid, open, setOpen, onSend }: { uid: string | null; open: boolean; setOpen: (v: boolean) => void; onSend: (e: string) => void }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    let raf = 0
    let last = ''
    const tick = () => {
      const tag = (uid && document.querySelector(`[data-player-tag][data-uid="${uid}"]`)) as HTMLElement | null
      const av = tag?.firstElementChild as HTMLElement | null
      let p: { x: number; y: number } | null = null
      if (tag && av) {
        const r = av.getBoundingClientRect()
        const t = tag.getBoundingClientRect()
        if (r.width > 0) {
          // accanto al tuo avatar: a destra del nome, se non c'è spazio a sinistra
          p = t.right + 64 < window.innerWidth ? { x: t.right + 30, y: r.top + r.height / 2 } : { x: Math.max(30, r.left - 30), y: r.top + r.height / 2 }
        }
      }
      if (!p) {
        // il tuo avatar non è sul tavolo (telefono, giochi di carte): angolo del tavolo appena sopra la tua mano
        const table = document.querySelector('.neon-table') as HTMLElement | null
        const r = table?.getBoundingClientRect()
        if (r && r.width > 0) p = { x: r.left + 34, y: r.bottom - 34 }
      }
      const k = p ? `${Math.round(p.x)},${Math.round(p.y)}` : ''
      if (k !== last) {
        last = k
        setPos(p)
      }
      raf = window.setTimeout(tick, 300) as unknown as number
    }
    tick()
    return () => clearTimeout(raf)
  }, [uid])
  const W = 4 * 56
  const x = pos ? pos.x : window.innerWidth / 2
  const y = pos ? pos.y : window.innerHeight - 40
  const left = Math.max(8, Math.min(window.innerWidth - W - 8, x - W / 2))
  const above = y > 170
  return (
    <>
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              className="fixed z-50 grid grid-cols-4 gap-1 rounded-3xl border border-neon-pink/50 bg-night-900/95 p-2 shadow-[var(--shadow-neon-pink)] backdrop-blur"
              style={{ left, width: W, ...(above ? { bottom: window.innerHeight - y + 30 } : { top: y + 30 }) }}
              initial={{ opacity: 0, scale: 0.6, y: above ? 20 : -20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.6, y: above ? 20 : -20 }}
              transition={{ type: 'spring', stiffness: 400, damping: 26 }}
            >
              {REACTIONS.map((e, i) => (
                <motion.button
                  key={e}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1, transition: { delay: i * 0.025 } }}
                  whileTap={{ scale: 0.85 }}
                  onClick={() => {
                    onSend(e)
                    setOpen(false)
                  }}
                  className="flex items-center justify-center rounded-2xl p-1 hover:bg-white/10"
                >
                  <ReactionIcon r={e} size={44} />
                </motion.button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <motion.button
        onClick={() => setOpen(!open)}
        aria-label="Reazioni"
        className="fixed z-50 flex h-12 w-12 items-center justify-center rounded-full border-2 border-neon-pink bg-night-900/95 text-neon-pink shadow-[var(--shadow-neon-pink)]"
        style={{ left: x - 24, top: y - 24 }}
        animate={open ? { rotate: 15, scale: 1.1 } : { rotate: 0, scale: [1, 1.08, 1] }}
        transition={open ? { duration: 0.2 } : { scale: { repeat: Infinity, duration: 2.4 } }}
      >
        <SmilePlus size={24} />
      </motion.button>
    </>
  )
}

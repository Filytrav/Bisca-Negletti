import { motion } from 'motion/react'
import { useEffect } from 'react'
import { GAME_NAMES } from '../core/brand'
import { SOLO_GAMES, teamOfIn } from '../core/engine'
import { sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { Avatar } from '../ui/Avatar'
import type { MatchConfig, Seat } from './useMatch'

export const VS_MS = 1900

/** Presentazione della sfida: i giocatori entrano dai lati, lampo "VS" al centro, poi si gioca. */
export function VsIntro({ cfg, onDone }: { cfg: MatchConfig; onDone: () => void }) {
  const f = speedFactor()
  const n = cfg.seats.length
  const me = cfg.mode === 'local' ? 0 : (cfg.mySeat ?? 0)
  const solo = SOLO_GAMES.includes(cfg.game) && n > 2
  const myTeam = teamOfIn(cfg.game, me, n)
  const idx = cfg.seats.map((_, i) => i)
  const left = solo ? [me] : idx.filter((i) => teamOfIn(cfg.game, i, n) === myTeam)
  const right = solo ? idx.filter((i) => i !== me) : idx.filter((i) => teamOfIn(cfg.game, i, n) !== myTeam)

  useEffect(() => {
    sfx('shuffle')
    const t1 = setTimeout(() => sfx('turn'), 450 * f)
    const t2 = setTimeout(onDone, VS_MS * f)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const side = (list: number[], from: -1 | 1, color: string) => (
    <motion.div
      className="flex flex-col items-center gap-3"
      initial={{ x: `${from * 60}vw`, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: `${from * 60}vw`, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 160, damping: 18, delay: 0.05 }}
    >
      <div className={list.length > 2 ? 'grid grid-cols-2 gap-3' : 'flex gap-3'}>
        {list.map((i) => (
          <Who key={i} seat={cfg.seats[i]} you={i === me && cfg.mode !== 'local'} big={list.length === 1} color={color} />
        ))}
      </div>
    </motion.div>
  )

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-night-950/95"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onDone}
    >
      {/* fasci di luce diagonali, ciano e magenta */}
      <motion.div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-neon-cyan/25 to-transparent" initial={{ x: '-100%' }} animate={{ x: 0 }} transition={{ duration: 0.5 }} style={{ clipPath: 'polygon(0 0, 100% 0, 80% 100%, 0 100%)' }} />
      <motion.div className="absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-neon-pink/25 to-transparent" initial={{ x: '100%' }} animate={{ x: 0 }} transition={{ duration: 0.5 }} style={{ clipPath: 'polygon(20% 0, 100% 0, 100% 100%, 0 100%)' }} />
      <motion.p className="relative mb-6 px-4 text-center font-display text-xl neon-text sm:text-3xl" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }}>
        {GAME_NAMES[cfg.game].name}
      </motion.p>
      <div className="relative flex w-full max-w-4xl flex-col items-center justify-around gap-6 px-4 sm:flex-row">
        {side(left, -1, '#3ff0ff')}
        <motion.span
          className="font-display text-6xl text-white sm:text-8xl"
          style={{ textShadow: '0 0 18px #ff2bd6, 0 0 36px #3ff0ff' }}
          initial={{ scale: 4, opacity: 0, rotate: -20 }}
          animate={{ scale: [4, 0.9, 1.1, 1], opacity: [0, 1, 1, 1], rotate: [-20, 0, 0, 0] }}
          transition={{ delay: 0.4 * f, duration: 0.5 }}
        >
          VS
        </motion.span>
        {side(right, 1, '#ff2bd6')}
      </div>
      {solo && (
        <motion.p className="relative mt-6 font-tech text-xs uppercase tracking-[0.3em] text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
          Tutti contro tutti
        </motion.p>
      )}
    </motion.div>
  )
}

function Who({ seat, you, big, color }: { seat: Seat; you: boolean; big: boolean; color: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="rounded-full p-1" style={{ boxShadow: `0 0 24px ${color}` }}>
        <Avatar name={seat.name} avatar={seat.avatar} bot={seat.kind === 'bot'} size={big ? 96 : 56} />
      </div>
      <span className="max-w-[8rem] truncate font-display text-sm sm:text-base" style={{ color }}>
        {seat.name}
      </span>
      {you && <span className="font-tech text-[10px] uppercase tracking-widest text-muted">tu</span>}
    </div>
  )
}

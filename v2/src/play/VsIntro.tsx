import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect } from 'react'
import { GAME_NAMES } from '../core/brand'
import { SOLO_GAMES, teamOfIn } from '../core/engine'
import { sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { bustoDi } from '../tre/giocatori'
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
    sfx('whoosh')
    const t1 = setTimeout(() => sfx('stamp'), 450 * f)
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
          <Who key={i} seat={cfg.seats[i]} you={i === me && cfg.mode !== 'local'} big={list.length === 1} color={color} verso={from} />
        ))}
      </div>
    </motion.div>
  )

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#0b0820]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onDone}
    >
      {/* fasci di luce diagonali, ciano e magenta */}
      <motion.div className="absolute inset-y-0 left-0 w-[58%] bg-gradient-to-r from-[#0fb6d8] to-[#1b2f8f]" initial={{ x: '-100%' }} animate={{ x: 0 }} transition={{ duration: 0.5 }} style={{ clipPath: 'polygon(0 0, 100% 0, 72% 100%, 0 100%)' }} />
      <motion.div className="absolute inset-y-0 right-0 w-[58%] bg-gradient-to-l from-[#ff3fb4] to-[#5a1a80]" initial={{ x: '100%' }} animate={{ x: 0 }} transition={{ duration: 0.5 }} style={{ clipPath: 'polygon(28% 0, 100% 0, 100% 100%, 0 100%)' }} />
      <motion.p className="relative mb-4 px-4 text-center font-display text-2xl neon-text sm:text-4xl" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }}>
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

/** mezzo busto con la targa: come nella presentazione di un picchiaduro */
function Who({ seat, you, big, color, verso }: { seat: Seat; you: boolean; big: boolean; color: string; verso: 1 | -1 }) {
  const b = bustoDi(seat)
  return (
    <div className="flex flex-col items-center">
      <img src={`${import.meta.env.BASE_URL}v2/busti/${b.id}.webp`} alt="" className={big ? 'h-[27dvh] sm:h-[42dvh]' : 'h-[14dvh] sm:h-[24dvh]'} style={{ filter: `drop-shadow(0 0 16px ${color})`, transform: verso < 0 ? 'scaleX(-1)' : undefined }} />
      <span className={clsx('vs-targa -mt-3', big ? 'text-lg sm:text-3xl' : 'text-xs sm:text-base')} style={{ background: color }}>
        <span className="block max-w-[11rem] truncate">{seat.name}{you ? ' (tu)' : ''}</span>
      </span>
    </div>
  )
}

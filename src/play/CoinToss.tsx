import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { sfx, vibrate } from '../core/fx'
import { createRng } from '../core/rng'
import { speedFactor } from '../core/settings'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import type { MatchConfig } from './useMatch'

type Face = 'testa' | 'croce'

/** faccia della moneta decisa dal seme (uguale su tutti i telefoni): testa = inizia il giocatore 1 */
export const tossFace = (seed: number): Face => (createRng(seed ^ 0xc017)() < 0.5 ? 'testa' : 'croce')
/** hash di un codice stanza, per avere un seme comune a tutti */
export const codeSeed = (code: string) => [...code].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)
const base = import.meta.env.BASE_URL

/** la moneta: testa = il gettone con i due gamer, croce = il logo */
function Coin({ size }: { size: number }) {
  const face = 'absolute inset-0 rounded-full [backface-visibility:hidden]'
  return (
    <>
      <div className={face}>
        <img src={`${base}art/gettone.webp`} alt="Testa" className="h-full w-full rounded-full" style={{ filter: 'drop-shadow(0 0 18px #ffd166)' }} />
      </div>
      <div className={clsx(face, 'flex items-center justify-center overflow-hidden border-[6px] border-[#d9a441] bg-gradient-to-br from-[#ffe08a] via-[#d9a441] to-[#8a5a1c]')} style={{ transform: 'rotateX(180deg)', boxShadow: '0 0 18px #ffd166, inset 0 0 18px rgb(0 0 0 / .45)' }}>
        <img src={`${base}brand/negletti-512.png`} alt="Croce" className="rounded-full" style={{ width: size * 0.72, height: size * 0.72, filter: 'sepia(.6) saturate(1.4) brightness(1.05)' }} />
      </div>
    </>
  )
}

/**
 * Lancio della moneta per decidere chi inizia (partite a due).
 * Contro un bot scegli tu testa o croce; tra due persone (online o passa il telefono) testa è il primo giocatore,
 * e la faccia viene dal seme della partita, così esce uguale su tutti i telefoni.
 */
export function CoinToss({ cfg, onDone, subtitle }: { cfg: MatchConfig; onDone: (first: number) => void; /** es. nel torneo: chi vince inizia la prima, poi si alterna */ subtitle?: string }) {
  const f = speedFactor()
  const humans = cfg.seats.filter((s) => s.kind !== 'bot').length
  const choose = humans === 1 && cfg.mode !== 'online'
  const me = cfg.mode === 'online' ? (cfg.mySeat ?? 0) : cfg.seats.findIndex((s) => s.kind !== 'bot')
  const [call, setCall] = useState<Face | null>(null)
  const [face] = useState<Face>(() => (choose ? (Math.random() < 0.5 ? 'testa' : 'croce') : tossFace(cfg.seed)))
  const [landed, setLanded] = useState(false)
  const flipping = !choose || call !== null
  const first = choose ? (face === call ? me : 1 - me) : face === 'testa' ? 0 : 1
  const size = 168

  useEffect(() => {
    if (!flipping) return
    sfx('shuffle')
    const t1 = setTimeout(() => {
      setLanded(true)
      sfx(first === me ? 'capture' : 'turn')
      vibrate(40)
    }, 1700 * f)
    const t2 = setTimeout(() => onDone(first), 3300 * f)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipping])

  const spins = 6
  const finalX = spins * 360 + (face === 'croce' ? 180 : 0)
  const starter = cfg.seats[first]
  const label = (i: number) => (cfg.mode !== 'local' && i === me ? 'Tu' : cfg.seats[i].name)

  return (
    <motion.div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-night-950/95 px-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <p className="font-display text-2xl neon-text sm:text-3xl">Chi inizia?</p>
      {subtitle && <p className="-mt-4 text-center text-sm text-muted">{subtitle}</p>}

      {choose ? (
        <p className="text-center text-muted">{call ? `Hai scelto ${call}…` : 'Scegli testa o croce, poi si lancia la moneta'}</p>
      ) : (
        <div className="flex items-center gap-6 text-sm">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <Avatar name={cfg.seats[i].name} avatar={cfg.seats[i].avatar} bot={cfg.seats[i].kind === 'bot'} size={32} />
              <span>
                <b className={i === 0 ? 'text-neon-gold' : 'text-neon-cyan'}>{i === 0 ? 'Testa' : 'Croce'}</b> · {label(i)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* la moneta vola, gira e ricade */}
      <div className="relative flex h-72 items-end justify-center" style={{ perspective: 900 }}>
        <motion.div
          className="absolute bottom-0 h-4 rounded-[50%] bg-black/50 blur-md"
          style={{ width: size * 0.8 }}
          animate={flipping ? { scaleX: [1, 0.4, 1], opacity: [0.6, 0.2, 0.6] } : {}}
          transition={{ duration: 1.6 * f, times: [0, 0.45, 1] }}
        />
        <motion.div
          className="relative mb-6"
          style={{ width: size, height: size, transformStyle: 'preserve-3d' }}
          initial={{ rotateX: 0, y: 0, scale: 1 }}
          animate={flipping ? { rotateX: finalX, y: [0, -150, 0, -14, 0], scale: [1, 1.25, 1, 1.03, 1] } : { rotateX: [0, 12, -12, 0], y: [0, -4, 0] }}
          transition={flipping ? { duration: 1.6 * f, ease: 'easeOut', y: { duration: 1.7 * f, times: [0, 0.45, 0.85, 0.93, 1] }, scale: { duration: 1.7 * f, times: [0, 0.45, 0.85, 0.93, 1] } } : { duration: 2.2, repeat: Infinity }}
        >
          <Coin size={size} />
        </motion.div>
      </div>

      <div className="flex min-h-[5.5rem] flex-col items-center gap-2">
        {choose && !call && (
          <div className="flex gap-3">
            <Button onClick={() => setCall('testa')}>Testa</Button>
            <Button variant="ghost" onClick={() => setCall('croce')}>Croce</Button>
          </div>
        )}
        {landed && (
          <motion.div className="flex flex-col items-center gap-1" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
            <span className="font-display text-4xl uppercase text-neon-gold" style={{ textShadow: '0 0 16px #ffd166' }}>
              {face}!
            </span>
            <span className="font-display text-lg">{cfg.mode !== 'local' && first === me ? 'Inizi tu' : `Inizia ${starter.name}`}</span>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}

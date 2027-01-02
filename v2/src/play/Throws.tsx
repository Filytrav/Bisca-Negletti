import { ORO } from '../core/tinta'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { rispondeAlLancio } from './BotTalk'
import { cheer, useEndSeats } from './common'
import { sfx, vibrate } from '../core/fx'
import { useSettings } from '../core/settings'
import type { Seat } from './useMatch'

/** Tiro al Negletto: cosa si può lanciare agli altri, online e coi bot */
export const THROWS = { pomodoro: 'Pomodoro', rosa: 'Rosa', ciabatta: 'Ciabatta' } as const
export type ThrowKind = keyof typeof THROWS
export interface Throw {
  key: number
  kind: ThrowKind
  /** posto di chi lo riceve */
  seat: number
  /** da dove parte (null = dal basso dello schermo) */
  from: string | null
}

/** "l:pomodoro:2" (viaggia come una reazione) */
export const throwCode = (kind: ThrowKind, seat: number) => `l:${kind}:${seat}`
export function parseThrow(e: string): { kind: ThrowKind; seat: number } | null {
  const [l, kind, seat] = e.split(':')
  return l === 'l' && kind in THROWS && /^\d$/.test(seat ?? '') ? { kind: kind as ThrowKind, seat: Number(seat) } : null
}

const faceOf = (sel: string) => {
  const r = document.querySelector(`[data-player-tag]${sel}`)?.firstElementChild?.getBoundingClientRect()
  return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } : null
}

export function ThrowIcon({ kind, size }: { kind: ThrowKind; size: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
      {kind === 'pomodoro' && (
        <>
          <circle cx="24" cy="27" r="17" fill="#e5322d" />
          <path d="M10 24a15 15 0 0 1 9-11" stroke="#ff8d7d" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M24 14l-3-9 5 5 7-4-3 6 8 2-8 3 1 6-7-5-7 5 1-6-8-3 8-2z" fill="#3fa34d" />
        </>
      )}
      {kind === 'rosa' && (
        <>
          <path d="M25 24C24 34 21 40 17 46" stroke="#3fa34d" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M23 36c5-6 11-5 14-3-3 5-9 6-14 3z" fill="#3fa34d" />
          <circle cx="26" cy="15" r="13" fill="#e0245e" />
          <path d="M26 3c8 3 12 9 10 17-3 6-12 9-18 4 9 1 13-4 12-9-1-4-7-4-8 0-1 3 2 5 4 3" fill="none" stroke="#ff9ab8" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {kind === 'ciabatta' && (
        <g transform="rotate(35 24 24)">
          <path d="M24 2c8 0 11 7 10 15-1 7-1 12 0 18s-3 11-10 11-11-5-10-11 1-11 0-18C13 9 16 2 24 2z" fill="#3f7f78" stroke="#1d3f3b" strokeWidth="2" />
          <path d="M24 9c5 0 7 5 6 11-1 6-1 11 0 15s-2 7-6 7-7-3-6-7 1-9 0-15c-1-6 1-11 6-11z" fill="#8fb8b0" />
          <path d="M13 24c2-8 7-11 11-13 4 2 9 5 11 13" fill="none" stroke={ORO} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}

const FLY = 0.75

/** un oggetto che vola da chi lo lancia alla faccia di chi lo riceve, e quello che succede quando arriva */
export function FlyingThrow({ t }: { t: Throw }) {
  const lite = useSettings((x) => x.lite)
  const [path] = useState(() => {
    const to = faceOf(`[data-seat="${t.seat}"]`)
    const from = (t.from && faceOf(`[data-uid="${t.from}"]`)) || { x: window.innerWidth / 2, y: window.innerHeight - 60, w: 40 }
    return to && { to, from }
  })
  useEffect(() => {
    if (!path) return
    sfx('whoosh')
    // il tempo di togliersi il pomodoro dagli occhi, poi risponde
    const r = setTimeout(() => {
      const { game, seats } = useEndSeats.getState()
      if (game) rispondeAlLancio(game, seats, t.seat, t.kind)
    }, FLY * 1000 + 500)
    const h = setTimeout(() => {
      sfx(t.kind === 'pomodoro' ? 'splat' : t.kind === 'rosa' ? 'rose' : 'slap')
      vibrate(t.kind === 'rosa' ? 15 : 40)
      const seat = useEndSeats.getState().seats[t.seat]
      cheer(seat, t.kind === 'rosa' ? 'good' : 'bad')
    }, FLY * 1000)
    return () => {
      clearTimeout(h)
      clearTimeout(r)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!path) return null
  const { from, to } = path
  const side = from.x <= to.x ? 1 : -1
  const mid = { x: (from.x + to.x) / 2 + side * 40, y: Math.min(from.y, to.y) + Math.abs(from.y - to.y) * 0.35 - 30 }
  const S = Math.max(38, to.w)
  return createPortal(
    <div className="pointer-events-none fixed left-0 top-0 z-40" aria-hidden>
      <motion.span
        className="absolute block"
        style={{ marginLeft: -S / 2, marginTop: -S / 2 }}
        initial={{ x: from.x, y: from.y, scale: 0.3, rotate: 0 }}
        animate={{ x: [from.x, mid.x, to.x], y: [from.y, mid.y, to.y], scale: [0.3, 1.5, 1], rotate: [0, 260 * side, (t.kind === 'rosa' ? 360 : 560) * side], opacity: [1, 1, 1] }}
        transition={{ duration: FLY, ease: 'linear', y: { duration: FLY, ease: ['easeOut', 'easeIn'] } }}
      >
        {/* arrivato: il pomodoro si spiaccica, la ciabatta rimbalza via, la rosa resta un attimo */}
        <motion.span className="block" initial={{ opacity: 1 }} animate={t.kind === 'pomodoro' ? { opacity: 0 } : t.kind === 'ciabatta' ? { y: [0, -30, 260], x: [0, side * 30, side * 70], rotate: [0, 160, 420], opacity: [1, 1, 0] } : { opacity: 0, scale: 1.3 }} transition={{ delay: FLY, duration: t.kind === 'pomodoro' ? 0.05 : t.kind === 'ciabatta' ? 0.8 : 0.5, ...(t.kind === 'rosa' && { delay: FLY + 0.7 }) }}>
          <ThrowIcon kind={t.kind} size={S} />
        </motion.span>
      </motion.span>
      <span className="absolute block" style={{ left: to.x, top: to.y }}>
        {t.kind === 'pomodoro' && (
          <motion.svg viewBox="0 0 150 170" className="absolute" style={{ width: S * 1.6, height: S * 1.8, left: -S * 0.8, top: -S * 0.85 }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.25, 1, 1, 1], opacity: [0, 0.95, 0.95, 0.9, 0], y: [0, 0, 0, 5, S * 0.6] }} transition={{ delay: FLY, duration: 2, times: [0, 0.06, 0.12, 0.65, 1] }}>
            <path fill="#e02a2a" d="M75 25C92 10 100 40 118 34C140 30 128 58 142 72C152 88 122 92 124 108C126 126 108 116 104 132C102 158 90 160 88 134C80 122 66 128 58 122C40 132 34 112 22 104C6 98 22 82 14 66C10 44 36 54 42 36C50 16 62 38 75 25Z" />
            <circle cx="60" cy="68" r="9" fill="#ff7a6a" />
            <circle cx="96" cy="90" r="6" fill="#ffd9a0" />
            <circle cx="72" cy="98" r="5" fill="#ffd9a0" />
          </motion.svg>
        )}
        {t.kind === 'ciabatta' &&
          [0, 1, 2, 3, 4].map((i) => <motion.span key={i} className="absolute text-lg" initial={{ opacity: 0, x: -9, y: -14 }} animate={{ x: -9 + Math.cos((i / 5) * 6.28) * S * 0.9, y: -14 + Math.sin((i / 5) * 6.28) * S * 0.7, opacity: [0, 1, 0], rotate: 180 }} transition={{ delay: FLY, duration: 0.8 }}>⭐</motion.span>)}
        {t.kind === 'rosa' &&
          Array.from({ length: lite ? 3 : 8 }, (_, i) => (
            <motion.svg key={i} viewBox="0 0 20 18" className="absolute h-4 w-4" initial={{ opacity: 0, scale: 0.2, x: -8, y: 0 }} animate={{ opacity: [0, 1, 0], scale: 1.1, x: -8 + (i - 3.5) * 11, y: -34 - (i % 3) * 16 }} transition={{ delay: FLY + i * 0.05, duration: 1.4, ease: 'easeOut' }}>
              <path fill="#ff4f8b" d="M10 17C4 12 1 9 1 5.5A4.5 4.5 0 0 1 10 4a4.5 4.5 0 0 1 9 1.5C19 9 16 12 10 17z" />
            </motion.svg>
          ))}
      </span>
    </div>,
    document.body,
  )
}

/** si tocca l'avatar di un altro giocatore e si sceglie cosa lanciargli */
export function ThrowPicker({ uid, onThrow, a }: { uid: string | null; onThrow: (code: string) => void; /** a chi si può tirare; senza, a tutti tranne me */ a?: (seat: number) => boolean }) {
  const [target, setTarget] = useState<{ seat: number; x: number; y: number } | null>(null)
  const [wait, setWait] = useState(false)
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const tag = (e.target as HTMLElement).closest?.('[data-player-tag]') as HTMLElement | null
      if (!tag || (uid && tag.dataset.uid === uid) || (a && !a(Number(tag.dataset.seat)))) return setTarget(null)
      const r = tag.firstElementChild!.getBoundingClientRect()
      setTarget({ seat: Number(tag.dataset.seat), x: r.left + r.width / 2, y: r.bottom })
    }
    document.addEventListener('click', click)
    return () => document.removeEventListener('click', click)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])
  if (!target || target.seat < 0) return null
  const W = 186
  return createPortal(
    <motion.div
      className="fixed z-50 flex justify-between rounded-2xl border border-suo/60 bg-fondo-900/95 p-1.5 shadow-[var(--shadow-suo)]"
      style={{ width: W, left: Math.max(8, Math.min(window.innerWidth - W - 8, target.x - W / 2)), top: Math.min(window.innerHeight - 90, target.y + 8) }}
      initial={{ scale: 0.5, opacity: 0, y: -10 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      onClick={(e) => e.stopPropagation()}
    >
      {(Object.keys(THROWS) as ThrowKind[]).map((k) => (
        <button
          key={k}
          disabled={wait}
          className="flex w-14 flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold text-text hover:bg-white/10 disabled:opacity-40"
          onClick={() => {
            onThrow(throwCode(k, target.seat))
            setTarget(null)
            // uno alla volta: niente raffiche
            setWait(true)
            setTimeout(() => setWait(false), 2500)
          }}
        >
          <ThrowIcon kind={k} size={34} />
          {THROWS[k]}
        </button>
      ))}
    </motion.div>,
    document.body,
  )
}

/** contro i bot non c'è la stanza: i lanci restano su questo schermo. Online ci pensa RoomChat */
export function LanciAiBot({ seats }: { seats: Seat[] }) {
  const [l, setL] = useState<Throw[]>([])
  const key = useRef(0)
  return (
    <>
      {l.map((t) => <FlyingThrow key={t.key} t={t} />)}
      <ThrowPicker
        uid={null}
        a={(p) => seats[p]?.kind === 'bot'}
        onThrow={(c) => {
          const k = ++key.current
          setL((x) => [...x.slice(-3), { key: k, ...parseThrow(c)!, from: null }])
          setTimeout(() => setL((x) => x.filter((y) => y.key !== k)), 3200)
        }}
      />
    </>
  )
}

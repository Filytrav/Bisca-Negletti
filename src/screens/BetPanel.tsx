import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Coins, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Bet } from '../core/bets'
import { sfx } from '../core/fx'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import type { ListPlayer } from './Playlist'

const QUICK = [5, 10, 25, 50]

interface Props {
  /** su chi si può puntare: un posto per squadra, con i compagni */
  targets: { on: number; seats: number[] }[]
  players: ListPlayer[]
  viewer: number
  /** scommesse già registrate per questo gioco */
  bets: Record<number, Bet>
  chips: number
  /** posso ancora puntare */
  open: boolean
  onBet: (on: number, amount: number) => Promise<void>
}

/** Serata: chi guarda punta fiches finte su chi vince. Le scommesse degli altri compaiono in alto a tutti. */
export function BetPanel({ targets, players, viewer, bets, chips, open, onBet }: Props) {
  const [on, setOn] = useState<number | null>(null)
  const [amount, setAmount] = useState(Math.min(10, chips))
  const [closed, setClosed] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(false)
  const mine = bets[viewer]
  const nameOf = (seats: number[]) => seats.map((i) => (i === viewer ? 'te' : (players[i]?.name ?? `Giocatore ${i + 1}`))).join(' e ')
  const targetName = (seat: number) => nameOf(targets.find((t) => t.on === seat)?.seats ?? [seat])

  const send = () => {
    if (on === null) return
    setSent(true)
    setError(false)
    onBet(on, amount).catch(() => {
      setSent(false)
      setError(true)
    })
  }

  return (
    <>
      <BetNews bets={bets} text={(seat, b) => `${seat === viewer ? 'Hai puntato' : `${players[seat]?.name ?? 'Qualcuno'} punta`} ${b.a} su ${targetName(b.on)}`} />
      <AnimatePresence>
        {open && !mine && !closed && (
          <motion.section
            aria-label="Scommessa"
            className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-3xl border border-neon-gold/60 bg-night-900/95 p-4 shadow-[0_0_18px_rgb(255_209_102/0.35)] backdrop-blur"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg text-neon-gold">Chi vince?</h2>
              <span className="flex items-center gap-1 text-sm text-muted">
                <Coins size={14} className="text-neon-gold" /> {chips} fiches
              </span>
              <button onClick={() => setClosed(true)} aria-label="Non scommetto" className="-m-2 p-3 text-muted">
                <X size={18} />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {targets.map((t) => (
                <button
                  key={t.on}
                  aria-pressed={on === t.on}
                  onClick={() => setOn(t.on)}
                  className={clsx('flex min-h-12 min-w-0 flex-1 basis-32 items-center gap-2 rounded-2xl border px-2 py-1.5 text-left text-sm font-semibold', on === t.on ? 'border-neon-gold bg-neon-gold/15' : 'border-white/15')}
                >
                  <span className="flex shrink-0 -space-x-3">
                    {t.seats.map((i) => (
                      <Avatar key={i} name={players[i]?.name ?? ''} avatar={players[i]?.avatar} size={32} bot={players[i]?.bot} />
                    ))}
                  </span>
                  <span className="min-w-0 truncate">{nameOf(t.seats)}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {[...QUICK.filter((q) => q < chips), chips].map((q) => (
                <button key={q} aria-pressed={amount === q} onClick={() => setAmount(q)} className={clsx('min-h-11 flex-1 whitespace-nowrap rounded-full border px-2 text-sm font-semibold', amount === q ? 'border-neon-gold bg-neon-gold/15 text-neon-gold' : 'border-white/15 text-muted')}>
                  {q === chips ? `Tutto ${q}` : q}
                </button>
              ))}
            </div>
            <Button className="mt-3 w-full" disabled={on === null || sent} onClick={send}>
              {sent ? 'Registro la puntata…' : on === null ? 'Scegli chi vince' : `Punta ${amount}, ne incassi ${amount * targets.length}`}
            </Button>
            {error && <p className="mt-2 text-center text-xs text-neon-pink">Puntata non arrivata, riprova.</p>}
          </motion.section>
        )}
      </AnimatePresence>
    </>
  )
}

/** avviso di pochi secondi per ogni scommessa nuova */
function BetNews({ bets, text }: { bets: Record<number, Bet>; text: (seat: number, b: Bet) => string }) {
  const seen = useRef(new Set<string>())
  const [news, setNews] = useState<{ seat: string; b: Bet }[]>([])
  const key = JSON.stringify(bets)
  useEffect(() => {
    const fresh = Object.entries(bets).filter(([s, b]) => b && !seen.current.has(s))
    if (!fresh.length) return
    fresh.forEach(([s]) => seen.current.add(s))
    sfx('chips')
    setNews((n) => [...n, ...fresh.map(([seat, b]) => ({ seat, b }))])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  useEffect(() => {
    if (!news.length) return
    const t = setTimeout(() => setNews((n) => n.slice(1)), 3500)
    return () => clearTimeout(t)
  }, [news])
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 top-16 z-40 flex flex-col items-center gap-1.5">
      <AnimatePresence>
        {news.map(({ seat, b }) => (
          <motion.p key={seat} layout className="flex max-w-full items-center gap-1.5 rounded-full border border-neon-gold/60 bg-night-900/95 px-3 py-1.5 text-sm text-neon-gold" initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>
            <Coins size={14} className="shrink-0" /> <span className="truncate">{text(Number(seat), b)}</span>
          </motion.p>
        ))}
      </AnimatePresence>
    </div>
  )
}

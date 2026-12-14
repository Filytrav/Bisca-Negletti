import clsx from 'clsx'
import { motion } from 'motion/react'
import { Coins, LogOut, Minus, Music, Plus } from 'lucide-react'
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useSettings } from '../core/settings'
import type { CardId } from '../core/cards'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'

/** Anteprime (non giocabili) di Dadi bugiardi e Carte bugiarde, per decidere la grafica prima di farli. */
export default function Preview() {
  const { which = 'dadi' } = useParams()
  const [reveal, setReveal] = useState(false)
  const [q] = useSearchParams()
  FACE1 = q.get('uno') === 'classico' ? 'classic' : 'logo'
  return which === 'carte' ? <LiarCards reveal={reveal} onToggle={() => setReveal(!reveal)} /> : <LiarDice reveal={reveal} onToggle={() => setReveal(!reveal)} />
}

/* ---------------- elementi comuni ---------------- */

function Bar({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="relative z-20 flex items-center gap-3 px-3 pt-[max(0.6rem,env(safe-area-inset-top))]">
      <span className="rounded-full border border-neon-pink/50 bg-night-900/70 p-2 text-neon-pink"><LogOut size={18} /></span>
      <h1 className="truncate font-display text-base neon-text sm:text-xl">{title}</h1>
      <div className="ml-auto flex items-center gap-2">
        {children}
        <span className="rounded-full border border-neon-blue/40 bg-night-900/70 p-2 text-neon-cyan"><Music size={16} /></span>
      </div>
    </div>
  )
}

function Seat({ name, avatar, active, children, out }: { name: string; avatar: string; active?: boolean; children?: React.ReactNode; out?: boolean }) {
  return (
    <div className={clsx('flex flex-col items-center gap-1 text-center', out && 'opacity-40 grayscale')}>
      <Avatar name={name} avatar={avatar} size={40} active={active} bot={avatar.startsWith('bot')} />
      <p className={clsx('max-w-[6.5rem] truncate text-sm font-semibold', active ? 'text-neon-cyan glow-blue' : 'text-text')}>{name}</p>
      {children}
    </div>
  )
}

/* ---------------- Dadi bugiardi ---------------- */

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
}

/** look dei dadi in base al tema: neon di sera, avorio e cuoio al bar */
function useLook() {
  const theme = useSettings((s) => s.theme)
  return theme === 'bar' ? 'bar' : 'neon'
}
let FACE1: 'logo' | 'classic' = 'logo'

export function Die({ v, size = 44, color = '#3ff0ff', hit, dim }: { v: number; size?: number; color?: string; hit?: boolean; dim?: boolean }) {
  const look = useLook()
  const bar = look === 'bar'
  const stroke = hit ? '#ffd166' : bar ? '#7a5236' : color
  const pip = bar ? (hit ? '#b5651d' : '#2b1f19') : hit ? '#ffd166' : color
  const id = `clip${size}`
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={clsx(dim && 'opacity-35')}
      animate={hit ? { y: [0, -6, 0] } : undefined}
      transition={{ repeat: hit ? Infinity : 0, duration: 1.2 }}
      style={{ filter: bar ? `drop-shadow(0 3px 3px rgb(0 0 0 / .5))${hit ? ' drop-shadow(0 0 8px #f2c85b)' : ''}` : `drop-shadow(0 0 ${hit ? 10 : 4}px ${stroke})` }}
    >
      <defs>
        <radialGradient id="ivory" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#fffaf0" /><stop offset="1" stopColor="#e6d6bd" /></radialGradient>
        <clipPath id={id}><rect x="14" y="14" width="72" height="72" rx="14" /></clipPath>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="20" fill={bar ? 'url(#ivory)' : '#0d1030'} stroke={stroke} strokeWidth={bar ? 3 : 5} />
      {!bar && <rect x="12" y="12" width="76" height="76" rx="14" fill="none" stroke={color} strokeOpacity="0.25" strokeWidth="2" />}
      {v === 1 && FACE1 === 'logo' ? (
        <image href={`${import.meta.env.BASE_URL}brand/negletti-512.png`} x="10" y="10" width="80" height="80" clipPath={`url(#${id})`} preserveAspectRatio="xMidYMid slice" />
      ) : v === 1 ? (
        <circle cx="50" cy="50" r="13" fill={bar ? '#a3262e' : '#ff2bd6'} />
      ) : (
        PIPS[v].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8.5" fill={pip} />)
      )}
    </motion.svg>
  )
}

/** bicchiere dei dadi (coperto o alzato): neon di sera, cuoio al bar */
function Cup({ color, lifted, n }: { color: string; lifted?: boolean; n: number }) {
  const bar = useLook() === 'bar'
  return (
    <div className="relative h-16 w-16">
      <motion.svg viewBox="0 0 100 100" className="absolute inset-0" animate={{ x: lifted ? 30 : 0, y: lifted ? 6 : 0, rotate: lifted ? 75 : 0, opacity: lifted ? 0.45 : 1, scale: lifted ? 0.7 : 1 }}>
        <defs>
          <linearGradient id="leather" x1="0" x2="1"><stop offset="0" stopColor="#3b2216" /><stop offset=".45" stopColor="#7a4a2c" /><stop offset="1" stopColor="#2e1a10" /></linearGradient>
        </defs>
        <path d="M18 12 H82 L72 92 H28 Z" fill={bar ? 'url(#leather)' : '#141a44'} stroke={bar ? color : color} strokeWidth={bar ? 3 : 5} strokeLinejoin="round" style={{ filter: bar ? 'drop-shadow(0 4px 4px rgb(0 0 0 / .6))' : `drop-shadow(0 0 6px ${color})` }} />
        <path d="M24 30 H76" stroke={color} strokeOpacity={bar ? 0.8 : 0.5} strokeWidth="3" strokeDasharray={bar ? '4 4' : undefined} />
        <path d="M27 70 H73" stroke={color} strokeOpacity={bar ? 0.8 : 0.35} strokeWidth="3" strokeDasharray={bar ? '4 4' : undefined} />
        {!lifted && <text x="50" y="58" textAnchor="middle" fontSize="22" fontFamily="Russo One, sans-serif" fill={bar ? '#f3e9dc' : color}>{n}</text>}
      </motion.svg>
    </div>
  )
}

const OPP = [
  { name: 'Zio Lag', avatar: 'bot-facile', color: '#ffd166', dice: [3, 3, 1, 6], n: 4 },
  { name: 'Nonna Ping', avatar: 'bot-medio', color: '#ff2bd6', dice: [5, 2, 3, 3, 4], n: 5 },
  { name: 'Il Professore', avatar: 'bot-difficile', color: '#9b30ff', dice: [6, 1], n: 2 },
]
const MINE = [3, 3, 5, 1, 2]

function LiarDice({ reveal, onToggle }: { reveal: boolean; onToggle: () => void }) {
  const bidQ = 7
  const bidV = 3
  const all = [...OPP.flatMap((o) => o.dice), ...MINE]
  const found = all.filter((d) => d === bidV || d === 1).length
  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <Bar title="Dadi dei Negletti">
        <span className="rounded-full border border-neon-blue/60 bg-night-900/70 px-3 py-1 text-xs text-muted">In gioco <b className="text-neon-cyan">16</b> dadi</span>
      </Bar>

      <div className="neon-table felt relative m-2 flex-1 overflow-hidden rounded-[2rem] sm:m-4">
        {/* avversari */}
        <div className="absolute inset-x-0 top-3 flex justify-around px-2">
          {OPP.map((o, i) => (
            <Seat key={o.name} name={o.name} avatar={o.avatar} active={!reveal && i === 1}>
              <div className="relative flex flex-col items-center">
                <Cup color={o.color} lifted={reveal} n={o.n} />
                {reveal && (
                  <div className="-mt-6 flex max-w-[7rem] flex-wrap justify-center gap-0.5">
                    {o.dice.map((d, k) => (
                      <Die key={k} v={d} size={24} color={o.color} hit={d === bidV || d === 1} dim={!(d === bidV || d === 1)} />
                    ))}
                  </div>
                )}
              </div>
            </Seat>
          ))}
        </div>

        {/* puntata */}
        <div className="absolute inset-x-0 top-[46%] flex -translate-y-1/2 flex-col items-center gap-2">
          <p className="font-tech text-[10px] uppercase tracking-[0.3em] text-muted">{reveal ? 'Si scoprono i bicchieri' : 'Puntata di Nonna Ping'}</p>
          <motion.div className="flex items-center gap-3 rounded-3xl border-2 border-neon-pink bg-night-950/80 px-5 py-3 shadow-[0_0_24px_rgb(255_43_214/0.45)]" initial={{ scale: 0.8 }} animate={{ scale: 1 }}>
            <span className="font-display text-5xl text-text">{bidQ}</span>
            <span className="font-display text-3xl text-muted">×</span>
            <Die v={bidV} size={56} color="#3ff0ff" />
          </motion.div>
          {reveal ? (
            <motion.p className="rounded-full bg-neon-gold px-4 py-1 font-display text-night-950" initial={{ scale: 0 }} animate={{ scale: 1 }}>
              Ce ne sono {found}: Tu avevi ragione!
            </motion.p>
          ) : (
            <p className="text-xs text-muted">L’occhio del Negletto (1) vale come jolly</p>
          )}
        </div>

        {/* i miei dadi */}
        <div className="absolute inset-x-0 bottom-4 flex flex-col items-center gap-2">
          <div className="flex gap-2">
            {MINE.map((d, i) => (
              <motion.div key={i} initial={{ y: 30, opacity: 0, rotate: -40 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay: i * 0.08, type: 'spring' }}>
                <Die v={d} size={46} hit={reveal && (d === bidV || d === 1)} />
              </motion.div>
            ))}
          </div>
          <p className="text-xs text-muted">I tuoi dadi · li vedi solo tu</p>
        </div>
      </div>

      {/* comandi */}
      <div className="flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-2xl border border-neon-blue/50 bg-night-900/70 p-1">
            <span className="rounded-xl p-2 text-neon-cyan"><Minus size={16} /></span>
            <span className="w-8 text-center font-display text-2xl">8</span>
            <span className="rounded-xl p-2 text-neon-cyan"><Plus size={16} /></span>
          </div>
          <span className="text-muted">×</span>
          <div className="flex gap-1">
            {[2, 3, 4, 5, 6].map((v) => (
              <span key={v} className={clsx('rounded-lg p-0.5', v === 3 && 'ring-2 ring-neon-pink')}>
                <Die v={v} size={30} dim={v === 2} />
              </span>
            ))}
          </div>
        </div>
        <div className="flex gap-3">
          <Button onClick={onToggle}>Rilancia</Button>
          <Button variant="danger" onClick={onToggle}>BUGIARDO!</Button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Carte bugiarde ---------------- */

const KIND_CARD: Record<string, CardId> = { Fante: 'C8', Cavallo: 'S9', Re: 'D10' }

function Joker({ width }: { width: number }) {
  return (
    <div className="relative flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-[10%/6.25%] border-2 border-neon-gold bg-night-900 shadow-[0_0_14px_rgb(255_209_102/0.5)]" style={{ width, height: width * 1.6 }}>
      <img src={`${import.meta.env.BASE_URL}brand/negletti-512.png`} alt="" className="w-[85%] rounded-lg" />
      <span className="mt-1 font-display text-[10px] tracking-widest text-neon-gold">JOLLY</span>
    </div>
  )
}

function Lives({ n, max = 3 }: { n: number; max?: number }) {
  return (
    <span className="flex gap-0.5">
      {Array.from({ length: max }, (_, i) => (
        <Coins key={i} size={13} className={i < n ? 'text-neon-gold drop-shadow-[0_0_4px_#ffd166]' : 'text-muted/30'} />
      ))}
    </span>
  )
}

function LiarCards({ reveal, onToggle }: { reveal: boolean; onToggle: () => void }) {
  const W = 62
  const hand = ['Re', 'Fante', 'Jolly', 'Re', 'Cavallo']
  const played = ['Re', 'Cavallo'] // l'ultima giocata del bot: una bugia!
  const [sel] = useState(new Set([0, 3]))
  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <Bar title="Bugie dei Negletti">
        <span className="flex items-center gap-1 rounded-full border border-neon-gold/60 bg-night-900/70 px-3 py-1 text-xs"><span className="text-muted">Tavolo dei</span><b className="text-neon-gold">Re</b></span>
      </Bar>

      <div className="neon-table felt relative m-2 flex-1 overflow-hidden rounded-[2rem] sm:m-4">
        <div className="absolute inset-x-0 top-3 flex justify-around px-2">
          <Seat name="Zio Lag" avatar="bot-facile">
            <Lives n={2} />
            <span className="text-[11px] text-muted">3 carte</span>
          </Seat>
          <Seat name="Nonna Ping" avatar="bot-medio" active={!reveal}>
            <Lives n={3} />
            <span className="text-[11px] text-muted">2 carte</span>
          </Seat>
          <Seat name="Il Professore" avatar="bot-difficile" out>
            <Lives n={0} />
            <span className="text-[11px] text-muted">eliminato</span>
          </Seat>
        </div>

        {/* carta del tavolo + mazzo delle giocate */}
        <div className="absolute inset-x-0 top-[38%] flex -translate-y-1/2 items-center justify-center gap-8">
          <div className="flex flex-col items-center gap-1">
            <CardView card="D10" width={56} style={{ rotate: -6 }} highlight="gold" />
            <span className="font-tech text-[10px] uppercase tracking-widest text-neon-gold">Si gioca il Re</span>
          </div>
          <div className="relative" style={{ width: W * 1.4, height: W * 1.6 + 20 }}>
            {[0, 1, 2, 3].map((i) => (
              <CardView key={i} faceUp={false} width={W * 0.9} className="absolute" style={{ left: i * 3, top: i * 2, rotate: (i - 2) * 7 }} />
            ))}
            {played.map((k, i) => (
              <CardView key={k + i} card={KIND_CARD[k]} faceUp={reveal} width={W * 0.9} className="absolute" style={{ left: 18 + i * 22, top: 12 + i * 4, rotate: 8 + i * 6 }} highlight={reveal ? (k === 'Re' ? 'gold' : 'pink') : 'pink'} />
            ))}
          </div>
        </div>

        <div className="absolute inset-x-0 top-[60%] flex flex-col items-center gap-2">
          {reveal ? (
            <motion.div className="flex flex-col items-center gap-1" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <span className="rounded-2xl border-4 border-neon-pink px-4 py-1 font-display text-3xl text-neon-pink glow-pink" style={{ rotate: '-6deg' }}>BUGIARDA!</span>
              <span className="text-sm text-muted">Nonna Ping aveva un Cavallo: perde un gettone</span>
            </motion.div>
          ) : (
            <div className="rounded-2xl bg-night-950/75 px-4 py-2 text-center">
              <p className="text-sm"><b className="text-neon-pink">Nonna Ping</b> gioca 2 carte coperte</p>
              <p className="font-display text-lg text-text">“Due Re!”</p>
            </div>
          )}
        </div>
      </div>

      {/* la mia mano */}
      <div className="flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center gap-2 text-xs text-muted">
          Tu <Lives n={2} /> · scegli da 1 a 3 carte da dire “Re”
        </div>
        <div className="flex justify-center" style={{ height: W * 1.6 + 16 }}>
          {hand.map((k, i) => {
            const s = sel.has(i)
            const mid = (hand.length - 1) / 2
            return (
              <motion.div key={i} className="mx-[-6px]" style={{ rotate: (i - mid) * 6, transformOrigin: 'bottom center' }} animate={{ y: s ? -16 : Math.abs(i - mid) * 5 }}>
                {k === 'Jolly' ? <Joker width={W} /> : <CardView card={KIND_CARD[k]} width={W} highlight={s ? 'pink' : 'blue'} />}
              </motion.div>
            )
          })}
        </div>
        <div className="flex gap-3">
          <Button onClick={onToggle}>Gioca 2 carte</Button>
          <Button variant="danger" onClick={onToggle}>BUGIARDA!</Button>
        </div>
      </div>
    </div>
  )
}

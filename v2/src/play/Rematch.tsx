import clsx from 'clsx'
import { motion } from 'motion/react'
import { Bot, Home, RotateCcw, Shuffle, Users } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import type { GameId } from '../core/engine'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { Screen } from '../ui/Screen'
import type { OnlineEnd } from './common'

/** nomi in fila: "Gino", "Gino e Pina", "Gino, Pina e Lollo" */
const names = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`)

/** Tasti della rivincita: Home, Cambia gioco (chi ospita), Rivincita. Sopra: chi manca, o il tasto per partire con un bot. */
export function RematchBar({ online }: { online: OnlineEnd }) {
  const navigate = useNavigate()
  const [swap, setSwap] = useState(false)
  const { wait, next } = online
  return (
    <div className="w-full space-y-2">
      {next && (
        <p className="flex items-center justify-center gap-2 text-sm">
          <img src={coverUrl(next)} alt="" className="h-6 w-8 shrink-0 rounded object-cover" />
          <span className="min-w-0 truncate">Prossimo: <b className="text-mio">{GAME_NAMES[next].classic}</b></span>
        </p>
      )}
      {wait &&
        (wait.run ? (
          <button onClick={wait.run} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-oro/70 bg-oro/10 px-3 py-1.5 text-sm font-semibold leading-tight text-oro">
            <Bot size={16} className="shrink-0" />
            <span className="min-w-0 break-words">Parti con un bot al posto di {names(wait.names)}</span>
          </button>
        ) : (
          <p className="text-xs text-muted">
            {wait.names.length === 1 && wait.names[0] === 'te' ? 'Aspettano ' : 'Aspetto '}<b className="break-words text-text">{names(wait.names)}</b>
            {wait.left > 0 ? ` · ${wait.left} s` : ''}
          </p>
        ))}
      <div className="flex items-stretch justify-center gap-2">
        <Button variant="ghost" className="shrink-0 !px-3.5" aria-label="Menu" icon={<Home size={18} />} onClick={() => navigate('/')} />
        {online.swap && (
          <Button variant="outline" className="flex-auto !px-2.5 !font-sans !text-[13px] !font-semibold !tracking-normal" icon={<Shuffle size={15} className="shrink-0 max-[359px]:hidden" />} onClick={() => setSwap(true)}>
            Cambia gioco
          </Button>
        )}
        <Button variant={online.mine ? 'ghost' : undefined} className="flex-auto !px-2.5 !text-sm" icon={<RotateCcw size={15} className="shrink-0" />} onClick={() => online.onVote(!online.mine)}>
          {online.mine ? 'Annulla' : next ? 'Ci sto' : 'Rivincita'}
        </Button>
      </div>
      {online.stanza && (
        <button onClick={online.stanza} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl voce-pausa px-3 font-display text-sm tracking-wide">
          <Users size={16} className="shrink-0" /> Torniamo in stanza
        </button>
      )}
      {online.swap && <SwapSheet open={swap} onClose={() => setSwap(false)} swap={online.swap} />}
    </div>
  )
}

function SwapSheet({ open, onClose, swap }: { open: boolean; onClose: () => void; swap: NonNullable<OnlineEnd['swap']> }) {
  return (
    <Modal open={open} onClose={onClose} title="Cambia gioco">
      <div className="grid grid-cols-3 gap-2">
        {swap.games.map((g: GameId) => (
          <button
            key={g}
            onClick={() => {
              swap.pick(g)
              onClose()
            }}
            aria-pressed={g === swap.now}
            className={clsx('min-w-0 overflow-hidden rounded-xl border bg-fondo-950/50 pb-1 text-center transition', g === swap.now ? 'border-suo' : 'border-white/15 hover:border-mio')}
          >
            <img src={coverUrl(g)} alt="" className="h-12 w-full object-cover [@media(max-height:620px)]:h-9" />
            <span className="mt-1 block px-0.5 text-[11px] font-semibold leading-tight max-[359px]:text-[11px] max-[359px]:tracking-tight">{swap.powers(g) ? '⚡ ' : ''}{GAME_NAMES[g].classic}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-center text-[11px] text-muted">Stesse persone, stessa stanza. Si parte quando dicono tutti di sì.</p>
    </Modal>
  )
}

/** Avatar di chi è al tavolo: pronto, assente o avvisato */
export function RematchReady({ online }: { online: OnlineEnd }) {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {online.ready.map((r, i) => (
        <motion.div key={i} className="flex flex-col items-center gap-1" animate={r.ok ? { y: [0, -6, 0] } : { y: 0 }} transition={{ duration: 0.4 }}>
          <div className={clsx('rounded-full transition', r.ok ? 'ring-2 ring-mio ring-offset-2 ring-offset-fondo-900' : 'opacity-50 grayscale')}>
            <Avatar name={r.name} avatar={r.avatar} size={36} />
          </div>
          <span className={clsx('max-w-20 truncate text-[11px]', r.ok ? 'text-mio' : 'text-muted')}>{r.ok ? 'pronto' : r.me ? 'tu' : r.name}</span>
          {r.note && <span className="-mt-1 text-[11px] text-oro">{r.note}</span>}
        </motion.div>
      ))}
    </div>
  )
}

/** Sono tornato a partita già finita: aspetto gli altri qui, senza rivedere tutte le mosse */
export function RematchWait({ online, game }: { online: OnlineEnd | null; game: GameId }) {
  return (
    <Screen title={GAME_NAMES[game].classic} back="/">
      <div className="pannello pannello-acceso mx-auto max-w-md rounded-3xl p-5 text-center">
        <h2 className="font-display text-2xl insegna">Rivincita?</h2>
        <p className="mb-4 mt-1 text-sm text-muted">{online?.mine ? 'Sei pronto: si parte quando ci siete tutti.' : 'La partita è finita. Se vuoi giocare ancora, tocca Rivincita.'}</p>
        {online && (
          <div className="space-y-4">
            <RematchReady online={online} />
            <RematchBar online={online} />
          </div>
        )}
      </div>
    </Screen>
  )
}

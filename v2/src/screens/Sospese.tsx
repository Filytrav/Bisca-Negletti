import { motion } from 'motion/react'
import { Play, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { todayKey } from '../core/daily'
import type { GameId } from '../core/engine'
import { clearSaved, partiteSospese, type SavedGame } from '../core/savedGame'
import { buttaTorneo, torneoSospeso } from '../core/torneoSospeso'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

/** Quello che si è lasciato a metà su questo dispositivo: una partita per gioco, la sfida del giorno e il torneo coi bot. */
export interface Sospesa {
  chiave: string
  t: number
  sopra: string
  titolo: string
  sotto: string
  game: GameId
  /** dove si riprende */
  a: string
  state: unknown
  /** assente = non si butta da qui: la sfida di oggi varrebbe come persa */
  butta?: () => void
}

function quando(t: number) {
  const min = Math.max(1, Math.round((Date.now() - t) / 60_000))
  return min < 60 ? `${min}\u00a0min\u00a0fa` : min < 1440 ? `${Math.round(min / 60)}\u00a0h\u00a0fa` : `${Math.round(min / 1440)}\u00a0g\u00a0fa`
}

function diPartita(s: SavedGame): Sospesa {
  const { game, mode, opts, seats, mySeat, seed } = s.cfg
  const oggi = opts?.daily === todayKey()
  const altri = seats.filter((_, i) => i !== (mySeat ?? 0)).map((x) => x.name)
  const chi = mode === 'local' ? 'passa il telefono' : altri.length ? `contro ${altri.join(', ')}` : 'contro il banco'
  return {
    chiave: String(seed),
    t: s.t,
    sopra: oggi ? 'Sfida del giorno' : opts?.guida ? 'Partita guidata' : opts?.batti ? 'La mano di un amico' : 'In sospeso',
    titolo: `${GAME_NAMES[game].classic}${opts?.poteri ? ' coi poteri' : ''}`,
    sotto: `${chi} · ${quando(s.t)}`,
    game,
    a: '/partita',
    state: { ...s.cfg, resume: s.moves },
    // la mano di un amico si prova una volta sola: non si butta da qui
    ...(oggi || opts?.batti ? {} : { butta: () => clearSaved(seed) }),
  }
}

/** dall'ultima toccata */
export function sospese(): Sospesa[] {
  const t = torneoSospeso()
  const torneo: Sospesa[] = t
    ? [{
        chiave: 'torneo',
        t: t.t,
        sopra: 'In sospeso',
        titolo: t.tour.name ?? 'Torneo',
        sotto: `${t.results.length >= t.tour.seq.length ? 'manca solo la premiazione' : `partita ${t.results.length + 1} di ${t.tour.seq.length}`} · ${quando(t.t)}`,
        game: (t.tour.seq[t.results.length] ?? t.tour.seq[0]).game,
        a: '/torneo/gioco',
        state: t.tour,
        butta: buttaTorneo,
      }]
    : []
  return [...partiteSospese().map(diPartita), ...torneo].sort((a, b) => b.t - a.t)
}

export function useSospese() {
  const [lista, setLista] = useState(sospese)
  return { lista, rileggi: useCallback(() => setLista(sospese()), []) }
}

export function RigaSospesa({ s, piccola, children }: { s: Sospesa; /** nell'elenco */ piccola?: boolean; /** sotto (o accanto) a Riprendi */ children?: React.ReactNode }) {
  const navigate = useNavigate()
  return (
    <motion.div className="pannello relative flex items-center gap-3 overflow-hidden rounded-3xl p-3" initial={piccola ? false : { opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
      <img src={coverUrl(s.game)} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover max-[359px]:hidden" />
      <div className="min-w-0 flex-1">
        <p className="font-cifre text-[11px] uppercase tracking-widest text-mio">{s.sopra}</p>
        <p className="line-clamp-2 font-display leading-tight">{s.titolo}</p>
        <p className="line-clamp-2 text-xs text-muted">{s.sotto}</p>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-1.5">
        <Button size="sm" icon={<Play size={14} />} aria-label={`Riprendi: ${s.titolo}`} onClick={() => navigate(s.a, { state: s.state })}>Riprendi</Button>
        {children}
      </div>
    </motion.div>
  )
}

/** In Home: l'ultima cosa lasciata a metà. Se ce ne sono altre, il tasto sotto apre l'elenco. */
export function RigaSospese({ lista, rileggi }: ReturnType<typeof useSospese>) {
  const [aperto, setAperto] = useState(false)
  const s = lista[0]
  if (!s) return null
  const sotto = 'text-xs text-muted underline-offset-2 hover:underline'
  return (
    <>
      <RigaSospesa s={s}>
        {lista.length > 1 ? (
          <button className={sotto} onClick={() => setAperto(true)}>{lista.length === 2 ? 'E un’altra' : `E altre ${lista.length - 1}`}</button>
        ) : (
          s.butta && <button className={sotto} onClick={() => { s.butta!(); rileggi() }}>Lascia perdere</button>
        )}
      </RigaSospesa>
      <Modal open={aperto} onClose={() => setAperto(false)} title="In sospeso">
        <div className="space-y-2">
          {lista.map((x) => (
            <RigaSospesa key={x.chiave} s={x} piccola>
              {x.butta && (
                <button className="flex min-h-8 items-center gap-1 text-xs text-muted" aria-label={`Lascia perdere: ${x.titolo}`} onClick={() => { x.butta!(); rileggi(); if (lista.length <= 2) setAperto(false) }}>
                  <Trash2 size={13} /> Lascia perdere
                </button>
              )}
            </RigaSospesa>
          ))}
        </div>
        <p className="mt-3 text-center text-xs text-muted">Una per gioco. Dopo 7 giorni spariscono da sole.</p>
      </Modal>
    </>
  )
}

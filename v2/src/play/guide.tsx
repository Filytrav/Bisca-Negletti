import { GraduationCap } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { sfx } from '../core/fx'
import type { GameId } from '../core/engine'
import { compagnia } from '../core/moods'
import { randomSeed } from '../core/rng'
import { myAvatarId, useSettings } from '../core/settings'
import { useAlzata } from '../tre/carte'
import { useVista } from '../tre/scena'
import { Button } from '../ui/Button'
import { askBot } from './botClient'
import { useTavoloGuida } from './tavoloGuida'
import { consiglio, lezione, type Consiglio, type Lezione } from './lezioni'
import type { MatchConfig, Seat } from './useMatch'

/**
 * Partita guidata (opts.guida): contro i bot facili, con una lezione breve quando serve e il tasto "Che faresti?".
 * Le frasi stanno in lezioni.ts. Il gioco è quello di sempre: qui si legge solo il tavolo.
 */
const POSTI: Partial<Record<GameId, number>> = { blackjack: 1, chiamata: 5, dadi: 3, bugie: 3 }
const REGOLE: Partial<Record<GameId, Record<string, unknown>>> = { scopa: { target: 11, variant: 'classica' }, tressette: { target: 11 }, settemezzo: { giri: 2 }, blackjack: { mani: 5 }, memory: { pairs: 8 } }

/** qui il consiglio è una carta della mano: si alza lei, senza il cerchio */
const DALLA_MANO: GameId[] = ['briscola', 'scopa', 'tressette', 'rubamazzo', 'chiamata']

export function guidedMatch(game: GameId = 'briscola'): MatchConfig {
  const s = useSettings.getState(), seed = randomSeed()
  const bot = compagnia('facile', undefined, (POSTI[game] ?? 2) - 1, seed)
  const seats: Seat[] = [{ name: s.nickname || 'Tu', kind: 'human', avatar: myAvatarId(s) }, ...bot.map((f) => ({ ...f, kind: 'bot' as const, level: 'facile' as const }))]
  return { game, mode: 'bot', mySeat: 0, seed, opts: { ...REGOLE[game], guida: true }, seats }
}

/** l'elemento da indicare: un tasto col suo testo, o una carta o casella del tavolo */
function trova(dove: string): HTMLElement | null {
  if (!dove.startsWith('=')) return document.querySelector(dove)
  const t = dove.slice(1).toLowerCase()
  return [...document.querySelectorAll<HTMLElement>('.hud button')].find((b) => (b.textContent ?? '').trim().toLowerCase().endsWith(t)) ?? null
}

/** Il cerchio che brilla dove toccare: segue l'oggetto, anche se il tavolo si muove. */
function Segni({ dove }: { dove: string[] }) {
  const [posti, setPosti] = useState<{ x: number; y: number; w: number; h: number }[]>([])
  const chiave = dove.join('|')
  useEffect(() => {
    const guarda = () =>
      setPosti(
        chiave.split('|').filter(Boolean).flatMap((d) => {
          const e = trova(d)
          if (!e) return []
          const r = e.getBoundingClientRect()
          // le carte e le caselle hanno un tasto invisibile al centro: il cerchio ha la sua misura
          const lato = e.dataset.punto !== undefined ? Math.max(46, r.width) : 0
          return [lato ? { x: r.left + r.width / 2 - lato / 2, y: r.top + r.height / 2 - lato / 2, w: lato, h: lato } : { x: r.left - 5, y: r.top - 5, w: r.width + 10, h: r.height + 10 }]
        }),
      )
    guarda()
    const t = setInterval(guarda, 150)
    return () => clearInterval(t)
  }, [chiave])
  return posti.map((p, i) => <span key={i} aria-hidden className="segno-guida" style={{ left: p.x, top: p.y, width: p.w, height: p.h, borderRadius: p.w === p.h ? 999 : 18 }} />)
}

export function Guida({ cfg }: { cfg: MatchConfig }) {
  const { stato, tocca, mosse } = useTavoloGuida()
  const viste = useRef(new Set<string>())
  const [aperta, setAperta] = useState<Lezione | null>(null)
  const [aiuto, setAiuto] = useState<Consiglio | 'pensa' | null>(null)
  const [spenta, setSpenta] = useState(false)
  const alto = useVista((v) => v.w / v.h < 0.86)
  // telefono di lato: una striscia sopra alla barra, sotto coprirebbe i tasti
  const basso = useVista((v) => v.h < 480 && v.w > v.h)
  const turno = useRef(0)
  const io = cfg.mySeat ?? 0
  const ultima = useRef<string | null>(null)
  const mossa = useRef(mosse)
  const letta = () => {
    if (ultima.current) viste.current.add(ultima.current)
    ultima.current = null
  }

  // tocca a me: una lezione nuova, se ce n'è una che c'entra. Appena si gioca se ne va da sola
  // (vale come letta solo quando si preme o si gioca: mentre si danno le carte il turno può andare e venire)
  useEffect(() => {
    turno.current++
    setAiuto(null)
    if (mossa.current !== mosse) letta()
    mossa.current = mosse
    if (!tocca) return setAperta(null)
    const l = lezione(cfg.game, stato, io, cfg.seats.map((x) => x.name), viste.current)
    ultima.current = l?.[0] ?? null
    setAperta(l)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tocca, mosse])

  // la carta consigliata si alza dalla mano, come se la prendesse il Prof
  const alzare = aiuto && aiuto !== 'pensa' && DALLA_MANO.includes(cfg.game) ? /data-carta="(.+)"/.exec(aiuto.dove[0] ?? '')?.[1] ?? null : null
  useEffect(() => {
    useAlzata.setState({ consiglio: alzare })
    return () => useAlzata.setState({ consiglio: null })
  }, [alzare])

  if (spenta) return null
  const chiedi = () => {
    sfx('tap')
    letta()
    setAperta(null)
    setAiuto('pensa')
    const t = turno.current
    void askBot(cfg.game, 'difficile', stato).then((m) => t === turno.current && setAiuto(consiglio(cfg.game, stato, m)))
  }
  const testo = aiuto === 'pensa' ? 'Fammi pensare…' : aiuto ? aiuto.testo : aperta?.[1]
  return (
    <>
      {aiuto && aiuto !== 'pensa' && !alzare && <Segni dove={aiuto.dove} />}
      <div className={basso && testo ? 'pointer-events-none fixed inset-x-14 top-1 z-40' : alto ? 'pointer-events-none fixed inset-x-2 top-[3.6rem] z-40' : 'pointer-events-none fixed left-3 top-[3.6rem] z-40 w-[min(19rem,34vw)]'}>
        <AnimatePresence mode="wait">
          {testo ? (
            <motion.div key={testo} role="status" className={`guida-foglio pointer-events-auto ${basso ? 'flex items-center gap-3' : ''}`} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
              <p className={`flex flex-1 items-start gap-2 leading-snug ${basso ? 'text-xs' : 'text-sm'}`}><GraduationCap size={18} className="mt-0.5 shrink-0 text-oro" aria-hidden /><span>{testo}</span></p>
              <div className={`flex shrink-0 items-center justify-between gap-2 ${basso ? '' : 'mt-2'}`}>
                <button onClick={() => setSpenta(true)} className="min-h-9 text-xs text-muted underline">Basta aiuti</button>
                <span className="flex gap-1.5">
                  {!aiuto && <Button size="sm" variant="ghost" onClick={chiedi}>Che faresti?</Button>}
                  {aiuto !== 'pensa' && <Button size="sm" onClick={() => (letta(), setAperta(null), setAiuto(null))}>Ho capito</Button>}
                </span>
              </div>
            </motion.div>
          ) : (
            tocca && (
              <motion.button key="tasto" onClick={chiedi} aria-label="Che faresti?" className="guida-tasto pointer-events-auto" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <GraduationCap size={20} />
                <span>Che faresti?</span>
              </motion.button>
            )
          )}
        </AnimatePresence>
      </div>
    </>
  )
}

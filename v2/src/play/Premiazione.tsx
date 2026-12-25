import clsx from 'clsx'
import { motion } from 'motion/react'
import { ChevronsRight, Home, ListOrdered, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { sfx, thump, vibrate, victoryConfetti } from '../core/fx'
import { speedFactor, useSettings } from '../core/settings'
import type { TrophyColor } from '../core/stats'
import { Ancora } from '../tre/ancore'
import { useSala } from '../tre/bisca'
import { Pioggia } from '../tre/momenti/oggetti'
import { Palchetto, scenaPartita, scenaPodio, sopraTesta, vistaPremi, type Gradino } from '../tre/premi'
import { basso, useRibalta, useVista } from '../tre/scena'
import { Button } from '../ui/Button'
import { TrophyCup, type CupKind } from '../ui/TrophyCup'
import { shake, SHAKE } from './shake'
import type { Seat } from './useMatch'

/**
 * Le premiazioni: il tavolo si spegne, si accendono i riflettori e i personaggi salgono sui gradini.
 * Una corta dopo ogni partita (prima del riepilogo) e quella vera a fine torneo. Un tocco le salta.
 */
const NERO = 260

/** si può fare? Non con gli effetti leggeri né per chi chiede meno movimento */
export const conPremi = () => !useSettings.getState().lite && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const accendi = (nodo: React.ReactNode, vista: ReturnType<typeof vistaPremi>) => {
  useRibalta.setState({ nodo, vista })
  document.documentElement.classList.add('ribalta')
}
/** si torna al tavolo */
export function spegniRibalta() {
  if (!useRibalta.getState().vista) return
  useRibalta.setState({ nodo: null, vista: null })
  document.documentElement.classList.remove('ribalta')
}

/** timer che si fermano da soli quando la schermata si chiude */
function useTempi() {
  const l = useRef<number[]>([])
  const ferma = useCallback(() => {
    l.current.forEach(clearTimeout)
    l.current = []
  }, [])
  useEffect(() => ferma, [ferma])
  const tra = useCallback((ms: number, f: () => void) => void l.current.push(window.setTimeout(f, ms * speedFactor())), [])
  return { tra, ferma }
}

/** un tocco o un tasto qualsiasi */
function useSalta(f: (() => void) | null) {
  const r = useRef(f)
  r.current = f
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!r.current || e.repeat || !['Enter', ' ', 'Escape'].includes(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      r.current()
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [])
}

function Sipario({ chiuso, subito }: { chiuso: boolean; /** già chiuso: dietro c'è il risultato e non si deve vedere */ subito?: boolean }) {
  return <motion.div className="pointer-events-none absolute inset-0 bg-black" initial={{ opacity: subito ? 1 : 0 }} animate={{ opacity: chiuso ? 1 : 0 }} transition={{ duration: chiuso ? NERO / 1000 - 0.03 : 0.45 }} />
}

const Lettere = ({ t }: { t: string }) => (
  <span aria-label={t}>
    {t.split(' ').map((parola, k) => (
      <span key={k} className="inline-block whitespace-nowrap">
        {[...parola].map((ch, i) => (
          <motion.span key={i} className="inline-block" initial={{ y: -46, opacity: 0, scale: 1.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: k * 0.09 + i * 0.028, type: 'spring', stiffness: 520, damping: 17 }}>
            {ch}
          </motion.span>
        ))}
        {'\u00a0'}
      </span>
    ))}
  </span>
)

/* ---------------- Fine partita ---------------- */
export function FinalePartita({ vince, perde, titolo, sotto, vinta, onSuono, onDone }: { vince: Seat[]; perde: Seat[]; titolo: string; sotto?: string; /** ha vinto chi guarda */ vinta: boolean; /** il momento in cui si scopre chi ha vinto: fanfara */ onSuono: () => void; onDone: () => void }) {
  const { w, h } = useVista()
  const [fase, setFase] = useState<'nero' | 'salgono' | 'ecco'>('nero')
  const { tra, ferma } = useTempi()
  const suonato = useRef(false)
  const suona = () => {
    if (suonato.current) return
    suonato.current = true
    onSuono()
  }
  const gradini = useMemo(() => scenaPartita(vince, perde, w / h < 0.86), [vince, perde, w, h])
  useEffect(() => {
    tra(NERO, () => {
      setFase('salgono')
      sfx('whoosh')
    })
    tra(NERO + 1150, () => {
      setFase('ecco')
      suona()
      sfx('stamp')
      shake(SHAKE.medio)
    })
    tra(NERO + 4300, onDone)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (fase === 'nero') return
    const m = { su: h < 480 ? 74 : 132, giu: 20, aria: 0.1 }
    const v = vistaPremi(gradini, w, h, m)
    const ecco = fase === 'ecco'
    // prima un po' più larga, poi stringe piano
    const k = ecco ? 1 : 1.22
    accendi(
      <>
      {/* ha vinto chi guarda: piovono tappi di birra, rimbalzano sul tavolo e restano lì */}
      {ecco && vinta && <Pioggia n={w / h < 0.86 ? 54 : 84} da={[0, 0, 1]} colore="#fff" lato="#000" r={0.2} su={0} largo={w / h < 0.86 ? 2.4 : 5} cade />}
      <Palchetto gradini={gradini} tempi={gradini.map((g, i) => (g.oro ? 0.45 : 0.05 + (i % 3) * 0.08))} fermo={ecco} spento={() => !ecco} />
      </>,
      { ...v, pos: v.pos.map((x, i) => v.look[i] + (x - v.look[i]) * k) as typeof v.pos },
    )
  }, [fase, gradini, w, h, vinta])
  const salta = () => {
    ferma()
    suona()
    onDone()
  }
  useSalta(salta)
  return createPortal(
    <div className="fixed inset-0 z-[48] cursor-pointer select-none overflow-hidden" onClick={salta} data-finale>
      <Sipario chiuso={fase === 'nero'} />
      {fase === 'ecco' && (
        <div className="pointer-events-none absolute inset-x-0 top-[max(1rem,env(safe-area-inset-top))] px-4 text-center">
          <h2 className={clsx('premi-titolo font-display leading-none', titolo.length > 18 ? 'text-3xl sm:text-5xl' : 'text-5xl sm:text-6xl [@media(max-height:480px)]:text-4xl', !vinta && 'is-persa')}><Lettere t={titolo} /></h2>
          {sotto && <motion.p className="mt-2 font-display text-xl text-white/90 [text-shadow:0_2px_6px_#000]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>{sotto}</motion.p>}
        </div>
      )}
    </div>,
    document.body,
  )
}

/* ---------------- Fine torneo ---------------- */
export interface InGara {
  seat: Seat
  /** 1 = primo; a pari merito lo stesso numero */
  posto: number
  /** scritto sotto il nome: "9 punti", "3 giochi vinti" */
  conto?: string
  io?: boolean
}
const POSTI = ['', 'Primo posto', 'Secondo posto', 'Terzo posto']

export function Cerimonia({ nome, gara, coppa, titolo, onChiudi, chiudi = 'Tabellone', onHome, onRifai, rifai }: { nome: string; gara: InGara[]; coppa?: { color?: TrophyColor; emblem?: string; emblemBg?: string; kind?: CupKind }; /** titolo quando si scopre chi ha vinto */ titolo: string; onChiudi: () => void; chiudi?: string; onHome?: () => void; onRifai?: () => void; rifai?: string }) {
  const { w, h } = useVista()
  const alto = w / h < 0.86
  /** telefono di traverso: titolo a sinistra e tasti a destra, il podio prende tutta l'altezza */
  const corto = basso(w, h)
  const { tra, ferma } = useTempi()
  const gradini = useMemo(() => scenaPodio(gara, alto), [gara, alto])
  const di = useCallback((g: Gradino) => gara.find((x) => x.seat === g.seat)!, [gara])
  /** 9 = sipario chiuso; poi il posto che si sta mostrando: 3, 2, 1.5 (tamburi), 1, 0 = finito */
  const [ora, setOra] = useState(9)
  const nato = useRef(0)
  /** a che secondo della scena è salito ogni posto */
  const [saliti, setSaliti] = useState<Record<number, number>>({})
  const vintaIo = gara.some((x) => x.io && x.posto === 1)
  const suonato = useRef(false)
  const sale = (posto: number) => setSaliti((s) => (posto in s ? s : { ...s, [posto]: Math.max(0, (performance.now() - nato.current) / 1000) }))
  const fanfara = () => {
    if (suonato.current) return
    suonato.current = true
    sfx(vintaIo ? 'win' : 'platinum')
    victoryConfetti()
    vibrate(vintaIo ? [60, 40, 120] : 40)
    shake(SHAKE.grande)
  }
  const primo = () => {
    setOra(1)
    sale(1)
    fanfara()
  }
  useEffect(() => {
    const prima = useSala.getState().modo
    useSala.setState({ modo: 'tavolo' })
    let t = NERO
    tra(t, () => {
      nato.current = performance.now()
      setOra(8)
      sfx('reveal')
    })
    t += 900
    for (const p of [3, 2]) {
      if (!gara.some((x) => x.posto === p)) continue
      tra(t, () => {
        setOra(p)
        sale(p)
        sfx('whoosh')
      })
      tra(t + 420, () => sfx('stamp'))
      t += 1900
    }
    // rullo di tamburi: colpi sempre più fitti
    tra(t, () => setOra(1.5))
    for (let q = 0, passo = 170; q < 1500; q += passo, passo = Math.max(58, passo * 0.9)) tra(t + q, () => thump(0.25 + (q / 1500) * 0.5))
    t += 1650
    tra(t, primo)
    tra(t + 950, () => sfx('medal'))
    tra(t + 2300, () => {
      setOra(0)
      sale(4)
    })
    return () => {
      useSala.setState({ modo: prima })
      spegniRibalta()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const chiaro = ora <= 1
  useEffect(() => {
    if (ora === 9) return
    const v = vistaPremi(gradini.filter((g) => di(g).posto <= 3), w, h, { su: corto ? 14 : 108, giu: corto ? 10 : alto ? 128 : 92, aria: corto ? 1.35 : alto ? 0.95 : 1.3 })
    // il rullo di tamburi stringe sul gradino vuoto, poi si riapre
    const re = gradini.find((g) => g.oro)!
    const meta = [re.x, re.y + 1.2, 0]
    const k = ora === 1.5 ? 0.38 : 0
    const mischia = (a: number[]) => a.map((x, i) => x + (meta[i] - x) * k) as typeof v.pos
    accendi(
      <Palchetto gradini={gradini} tempi={gradini.map((g) => saliti[Math.min(4, di(g).posto)] ?? null)} fermo={chiaro} spento={(i) => !chiaro && di(gradini[i]).posto <= 2 && ora === 1.5} />,
      { ...v, pos: mischia(v.pos), look: mischia(v.look) },
    )
  }, [ora, saliti, gradini, w, h, chiaro, di, alto, corto])
  const fino = () => {
    ferma()
    ;[3, 2, 4].forEach(sale)
    primo()
    setOra(0)
  }
  const finito = ora === 0
  useSalta(finito || ora === 9 ? null : fino)
  const re = gradini.filter((g) => g.oro)
  return createPortal(
    <div className={clsx('fixed inset-0 z-[48] select-none overflow-hidden', !finito && 'cursor-pointer')} onClick={() => !finito && ora !== 9 && fino()} data-cerimonia role="dialog" aria-label={`Premiazione: ${nome}`}>
      <Sipario chiuso={ora === 9} subito />
      {ora !== 9 && (
        <>
          <div className={clsx('pointer-events-none absolute top-[max(0.9rem,env(safe-area-inset-top))] z-20', corto ? 'left-5 w-[30%]' : 'inset-x-0 px-4 text-center')}>
            <p className="truncate font-cifre text-xs uppercase tracking-[0.25em] text-white/80 [text-shadow:0_1px_4px_#000]">{nome}</p>
            {chiaro
              ? <h1 className={clsx('premi-titolo mt-1 font-display leading-none', titolo.length > 18 ? 'text-3xl sm:text-5xl' : 'text-4xl sm:text-6xl', '[@media(max-height:480px)]:text-3xl')}><Lettere t={titolo} /></h1>
              : <motion.h1 key={ora} className="mt-1 font-display text-2xl text-white [text-shadow:0_2px_8px_#000] sm:text-4xl" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>{ora === 1.5 ? 'E vince…' : (POSTI[ora] ?? 'La premiazione')}</motion.h1>}
          </div>
          {/* la coppa scende tra le mani di chi ha vinto */}
          {chiaro && re.map((g, i) => (
            <Ancora key={i} at={sopraTesta(g, 1.15 * g.s)} dentro={false} className="pointer-events-none">
              <motion.div initial={{ y: -h * 0.6, rotate: -200, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 150, damping: 13 }}>
                <motion.div animate={{ y: [0, -5, 0], rotate: [-3, 3, -3] }} transition={{ delay: 1.6, duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}>
                  <TrophyCup {...coppa} kind={coppa?.kind ?? 'coppa'} size={corto ? 46 : alto ? 92 : 112} />
                </motion.div>
              </motion.div>
            </Ancora>
          ))}
          {gradini.map((g, i) => {
            const x = di(g)
            const su = x.posto > 3 ? finito : x.posto === 1 ? chiaro : x.posto in saliti
            return su && (
              <Ancora key={i} at={[g.x, g.y - (g.numero ? (corto ? 2.3 : 1.95) : 0.55), g.z + 0.95]} className="pointer-events-none">
                <motion.div className={clsx('premi-nome', x.posto === 1 && 'is-primo')} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.5, type: 'spring', stiffness: 380, damping: 20 }}>
                  <b className="block max-w-[7.2rem] truncate font-display text-sm sm:max-w-[10rem] sm:text-base">{x.seat.name}</b>
                  {x.conto && <span className="block text-xs text-white/85">{x.posto > 3 ? `${x.posto}° · ` : ''}{x.conto}</span>}
                </motion.div>
              </Ancora>
            )
          })}
          {finito ? (
            <motion.div className={clsx('absolute z-20 flex justify-center gap-2 px-3 sm:gap-3', corto ? 'right-0 top-0 flex-col pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))]' : 'inset-x-0 bottom-0 pb-[max(1.1rem,env(safe-area-inset-bottom))]')} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
              {onHome && <Button variant="ghost" icon={<Home size={18} />} aria-label="Home" className={alto ? '!px-3.5' : undefined} onClick={onHome}>{alto ? null : 'Home'}</Button>}
              <Button variant={onRifai ? 'outline' : undefined} className={alto ? '!px-3.5' : undefined} icon={<ListOrdered size={18} />} onClick={onChiudi}>{chiudi}</Button>
              {onRifai && <Button className={alto ? '!px-3.5' : undefined} icon={<RotateCcw size={18} />} onClick={onRifai}>{rifai ?? 'Nuovo torneo'}</Button>}
            </motion.div>
          ) : (
            <p className={clsx('pointer-events-none absolute bottom-5 z-20 flex items-center justify-center gap-1 text-sm text-white/70', corto ? 'right-5' : 'inset-x-0')}><ChevronsRight size={16} /> Tocca per saltare</p>
          )}
        </>
      )}
    </div>,
    document.body,
  )
}

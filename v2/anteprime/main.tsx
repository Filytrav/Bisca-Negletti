import '@fontsource/russo-one'
import '@fontsource/orbitron/600.css'
import '@fontsource-variable/inter'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useSettings } from '../src/core/settings'
import { initSounds, sfx } from '../src/core/fx'
import '../src/index.css'
import '../src/v2.css'
import './gesso.css'
import { useSala } from '../src/tre/bisca'
import { Inquadra, InScena, inquadra, Scena, useVista, type V3 } from '../src/tre/scena'
import { Brindisi, Gettoni, Lavagna, NOMI_SEMI, Porte, Pugno, Scopa, Spizzica, Tappi, Taglio } from './scene'

interface Idea { nome: string; quando: string; idea: string; cartello?: [string, number]; dura: number; nodo: (x: { tira: number | null; seme: number }) => React.ReactNode }
const IDEE: Idea[] = [
  { nome: 'La scopa vera', quando: 'A Scopa, quando svuoti il tavolo', idea: 'Arriva una scopa di saggina, dà due colpetti e spazza le carte nel tuo mazzetto.', cartello: ['SCOPA!', 2500], dura: 5200, nodo: () => <Scopa /> },
  { nome: 'La spizzicata', quando: 'A Sette e mezzo e Blackjack, sulla carta che decide', idea: 'La carta la scopri tu, piano piano, trascinando in su col dito. Prova!', cartello: ['', 0], dura: 7600, nodo: ({ tira }) => <Spizzica tira={tira} /> },
  { nome: 'Il brindisi', quando: 'Quando finisce in pareggio (oggi non succede niente)', idea: 'Due boccali si scontrano davanti al tavolo e la schiuma schizza.', cartello: ['CIN CIN!', 1600], dura: 4800, nodo: () => <Brindisi /> },
  { nome: 'La lavagna', quando: 'Alla fine di ogni smazzata, al posto del riquadro', idea: 'Dal soffitto scende la lavagna del bar e i punti si scrivono col gesso.', dura: 7600, nodo: () => <Lavagna /> },
  { nome: 'Il taglio di briscola', quando: 'Quando prendi un carico tagliando', idea: 'Ogni seme colpisce a modo suo. Guardali tutti e quattro coi tasti qui sotto.', dura: 4300, nodo: ({ seme }) => <Taglio seme={seme} /> },
  { nome: 'Il pugno sul tavolo', quando: 'Quando un avversario perde una presa grossa', idea: 'Batte il pugno e le carte saltano davvero, poi mette il muso.', dura: 5000, nodo: () => <Pugno /> },
  { nome: 'Le porte del locale', quando: 'Quando si entra in una partita', idea: 'Spingi le porte e ti trovi davanti al tavolo.', dura: 4600, nodo: () => <Porte /> },
  { nome: 'Tappi, non coriandoli', quando: 'A fine partita, quando vinci (mai nelle prese)', idea: 'Al posto dei coriandoli piovono tappi di bottiglia che rimbalzano sul tavolo.', dura: 5200, nodo: () => <Tappi /> },
  { nome: 'Gettoni da bar', quando: 'A Forza 4 e a Dama, solo nel tema Sera da bar', idea: 'A sinistra quelli di adesso, a destra avorio e rosso. Cambierebbero anche i nomi Ciano e Magenta.', dura: 9000, nodo: () => <Gettoni /> },
]

function Pagina() {
  const inizio = Math.max(0, Math.min(IDEE.length - 1, Number(/n=(\d+)/.exec(location.hash + location.search)?.[1] ?? 1) - 1))
  const [i, setI] = useState(inizio)
  const [giro, setGiro] = useState(0)
  const [seme, setSeme] = useState(Number(/s=(\d)/.exec(location.search)?.[1] ?? 0))
  const [tira, setTira] = useState<number | null>(null)
  const [scritta, setScritta] = useState(false)
  const x = IDEE[i]
  const { w, h } = useVista()
  const alto = w / h < 0.86
  useEffect(() => { useSala.setState({ modo: 'tavolo' }) }, [])
  // si ripete da sola, tranne la spizzicata quando la sta tirando il dito
  useEffect(() => {
    setScritta(false)
    const t = [x.cartello?.[0] ? setTimeout(() => setScritta(true), x.cartello[1]) : 0, x.cartello?.[0] ? setTimeout(() => setScritta(false), x.cartello[1] + 1500) : 0]
    if (tira === null) t.push(setTimeout(() => { if (x.nome.includes('taglio')) setSeme((s) => (s + 1) % 4); setGiro((g) => g + 1) }, x.dura))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, giro, tira === null])
  const vai = (d: number) => { sfx('card'); setTira(null); setI((i + d + IDEE.length) % IDEE.length); setGiro((g) => g + 1) }
  const vista = useMemo(() => {
    const [X, Z] = alto ? [3.75, 5.1] : [6.7, 4.2]
    const p: V3[] = [[X, 0, Z], [-X, 0, Z], [X, 0, -Z], [-X, 0, -Z], [0, alto ? 4.6 : 4.2, -Z - 0.5]]
    return inquadra(p, alto ? 38 : 29, w, h, { su: 56, giu: alto ? h * 0.27 : Math.max(h * 0.24, 172), lati: 2 })
  }, [w, h, alto])
  const nodo = useMemo(() => <group key={`${i}-${giro}-${seme}`}>{x.nodo({ tira, seme })}</group>, [i, giro, seme, tira, x])
  const spizzica = x.nome.includes('spizzicata')
  const muovi = (e: React.PointerEvent) => { if (!spizzica || !(e.buttons || e.pointerType === 'touch')) return; setTira(Math.max(0, Math.min(1, ((h * 0.72 - e.clientY) / (h * 0.42))))) }
  return (
    <div className="fixed inset-0 overflow-hidden text-text">
      <Scena />
      <Inquadra vista={vista} />
      <InScena>{nodo}</InScena>
      <div className="absolute inset-0 z-10" style={{ touchAction: 'none', cursor: spizzica ? 'grab' : undefined }} onPointerDown={muovi} onPointerMove={muovi} onPointerUp={() => spizzica && setTira((t) => (t !== null && t < 0.9 ? 0.02 : null))} />
      <p className="consiglio pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 whitespace-nowrap">Solo una prova: nel gioco non c’è</p>
      {scritta && x.cartello?.[0] && <div className="pointer-events-none absolute inset-x-0 bottom-[34%] z-20 flex justify-center"><span className="timbro rounded-2xl border-4 px-5 py-1.5 font-display text-4xl text-neon-gold" style={{ animation: 'posa .25s cubic-bezier(.2,.9,.3,1.4)', rotate: '-3deg' }}>{x.cartello[0]}</span></div>}
      <div className="neon-panel absolute inset-x-2 bottom-2 z-30 mx-auto max-w-2xl rounded-3xl p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2">
          <button className="tondo" aria-label="Precedente" onClick={() => vai(-1)}><ChevronLeft /></button>
          <div className="min-w-0 flex-1 text-center">
            <h1 className="font-display text-xl leading-tight neon-text">{i + 1}. {x.nome}</h1>
            <p className="mt-1 text-xs font-semibold text-neon-gold">{x.quando}</p>
          </div>
          <button className="tondo" aria-label="Successiva" onClick={() => vai(1)}><ChevronRight /></button>
        </div>
        <p className="mx-auto mt-1.5 max-w-lg text-center text-sm leading-snug">{x.idea}</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {x.nome.includes('taglio') && NOMI_SEMI.map((n, k) => <button key={n} className={`filtro !px-3 ${k === seme ? 'filtro-on' : ''}`} onClick={() => { setSeme(k); setGiro((g) => g + 1) }}>{n}</button>)}
          <button className="filtro flex items-center gap-1.5 !px-3" onClick={() => { setTira(null); setGiro((g) => g + 1) }}><RotateCcw size={15} /> Rivedi</button>
          <span className="font-tech text-xs text-muted">{i + 1} di {IDEE.length}</span>
        </div>
      </div>
    </div>
  )
}
useSettings.setState({ theme: 'bar', lite: false, table: undefined, deckId: 'negletti', cardStyle: 'pop', artLayout: 'full' } as never)
document.documentElement.dataset.theme = 'bar'
initSounds()
void document.fonts.load('80px Gesso')
createRoot(document.getElementById('root')!).render(<Pagina />)

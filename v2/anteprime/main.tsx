import '@fontsource/russo-one'
import '@fontsource/orbitron/600.css'
import '@fontsource-variable/inter'
import { ChevronLeft, ChevronRight, LayoutList, MessageSquare, RotateCcw, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { initSounds, sfx } from '../src/core/fx'
import { useSettings } from '../src/core/settings'
import '../src/index.css'
import '../src/v2.css'
import { useSala } from '../src/tre/bisca'
import { Inquadra, InScena, inquadra, Scena, useVista, type V3 } from '../src/tre/scena'
import { useCamera } from './attrezzi'
import './gesso.css'
import './pagina.css'
import { GRUPPI, IDEE } from './idee'
import { NOMI_SEMI } from './scene'
import { apriVoti, useVoti, vota, type Voto } from './voti'

const VOTI: [Voto, string][] = [['si', 'Sì'], ['forse', 'Forse'], ['no', 'No']]
const chiave = 'bisca:idea-aperta'
const partenza = () => {
  const n = Number(/n=(\d+)/.exec(location.hash)?.[1] ?? (() => { try { return localStorage.getItem(chiave) } catch { return 0 } })() ?? 1)
  return Math.max(0, Math.min(IDEE.length - 1, (n || 1) - 1))
}

function Elenco({ vai, chiudi }: { vai: (i: number) => void; chiudi: () => void }) {
  const { v, stato } = useVoti()
  const [copiato, setCopiato] = useState(false)
  const fatti = IDEE.filter((_, i) => v[i + 1]?.voto).length
  const testo = IDEE.map((x, i) => `${i + 1}. ${x.nome}: ${VOTI.find(([k]) => k === v[i + 1]?.voto)?.[1] ?? 'da votare'}${v[i + 1]?.nota ? ` (${v[i + 1].nota})` : ''}`).join('\n')
  return (
    <div className="elenco" role="dialog" aria-label="Elenco delle idee">
      <div className="elenco-testa">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl">{fatti === IDEE.length ? 'Votate tutte!' : `${fatti} votate su ${IDEE.length}`}</h2>
          <p className="text-sm text-muted">{stato === 'solo-qui' ? 'Qui non riesco a salvarle: copiale e incollale in chat.' : 'Quando hai finito scrivimi “fatto” in chat.'}</p>
        </div>
        <button className="tondo" aria-label="Chiudi l’elenco" onClick={chiudi}><X /></button>
      </div>
      <div className="elenco-corpo">
        {GRUPPI.map((g) => (
          <section key={g}>
            <h3>{g}</h3>
            {IDEE.map((x, i) => x.gruppo === g && (
              <button key={i} className="riga" onClick={() => vai(i)}>
                <span className="min-w-0 flex-1">{i + 1}. {x.nome}{v[i + 1]?.nota && <small>{v[i + 1].nota}</small>}</span>
                <b className={`esito esito-${v[i + 1]?.voto ?? 'nulla'}`}>{VOTI.find(([k]) => k === v[i + 1]?.voto)?.[1] ?? 'da votare'}</b>
              </button>
            ))}
          </section>
        ))}
        <button className="filtro mt-4 w-full" onClick={() => void navigator.clipboard.writeText(testo).then(() => setCopiato(true), () => {})}>{copiato ? 'Copiato' : 'Copia tutti i voti'}</button>
      </div>
    </div>
  )
}

function Pagina() {
  const [i, setI] = useState(partenza)
  const [giro, setGiro] = useState(0)
  const [seme, setSeme] = useState(0)
  const [tira, setTira] = useState<number | null>(null)
  const [premi, setPremi] = useState<boolean | null>(null)
  const [scrivi, setScrivi] = useState(false)
  const [elenco, setElenco] = useState(false)
  const x = IDEE[i]
  const mio = useVoti((s) => s.v[i + 1])
  const salvato = useVoti((s) => s.stato)
  const fatti = useVoti((s) => IDEE.filter((_, n) => s.v[n + 1]?.voto).length)
  const { w, h } = useVista()
  const alto = w / h < 0.86
  const pannello = useRef<HTMLDivElement>(null)
  const [sotto, setSotto] = useState(260)
  useLayoutEffect(() => {
    // il tavolo sta sempre tutto sopra al riquadro, anche quando cambia altezza
    const ro = new ResizeObserver(() => pannello.current && setSotto(pannello.current.offsetHeight + 14))
    ro.observe(pannello.current!)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { useSala.setState({ modo: 'tavolo' }); void apriVoti() }, [])
  const mani = tira !== null || premi !== null
  useEffect(() => {
    if (mani || elenco || scrivi) return
    const t = setTimeout(() => { if (x.semi) setSeme((s) => (s + 1) % 4); setGiro((g) => g + 1) }, x.dura)
    return () => clearTimeout(t)
  }, [i, giro, mani, elenco, scrivi, x])
  const apri = (n: number) => {
    sfx('card')
    setTira(null); setPremi(null); setScrivi(false); setElenco(false)
    setI(n); setGiro((g) => g + 1)
    try { localStorage.setItem(chiave, String(n + 1)) } catch { /* si riparte dalla prima */ }
  }
  const vai = (d: number) => apri((i + d + IDEE.length) % IDEE.length)
  const sua = useCamera((s) => s.v)
  const vista = useMemo(() => {
    const [X, Z] = alto ? [3.75, 5.1] : [6.7, 4.2]
    const p: V3[] = [[X, 0, Z], [-X, 0, Z], [X, 0, -Z], [-X, 0, -Z], [0, alto ? 4.4 : 4, -Z - 0.5]]
    return inquadra(p, alto ? 38 : 29, w, h, { su: 50, giu: sotto, lati: 2 })
  }, [w, h, alto, sotto])
  // le viste delle idee sono pensate per lo schermo intero: si guarda un po' più in basso, così il riquadro non le copre
  const spostata = useMemo(() => {
    if (!sua) return null
    const d = Math.hypot(sua.pos[0] - sua.look[0], sua.pos[1] - sua.look[1], sua.pos[2] - sua.look[2])
    const giu = ((sotto - 40) / h) * d * Math.tan((sua.fov * Math.PI) / 360)
    return { ...sua, pos: [sua.pos[0], sua.pos[1] - giu, sua.pos[2]] as V3, look: [sua.look[0], sua.look[1] - giu, sua.look[2]] as V3 }
  }, [sua, sotto, h])
  const nodo = useMemo(() => <group key={`${i}-${giro}-${seme}`}>{x.nodo({ tira, premi, seme })}</group>, [i, giro, seme, tira, premi, x])
  const muovi = (e: React.PointerEvent, giu = false) => {
    if (x.dito === 'tira' && (giu || e.buttons || e.pointerType === 'touch')) setTira(Math.max(0, Math.min(1, (h - sotto - e.clientY) / (h * 0.38))))
    if (x.dito === 'premi' && giu) setPremi(true)
  }
  const lascia = () => {
    if (x.dito === 'tira') setTira((t) => (t !== null && t < 0.9 ? 0.02 : null))
    if (x.dito === 'premi') setPremi((p) => (p ? false : p))
  }
  return (
    <div className="fixed inset-0 overflow-hidden text-text" style={{ '--sotto': `${sotto}px` } as React.CSSProperties}>
      <Scena />
      <Inquadra vista={spostata ?? vista} />
      <InScena>{nodo}</InScena>
      <div key={`s${i}-${giro}`}>{x.sopra?.()}</div>
      <div className="absolute inset-0 z-[15]" style={{ touchAction: 'none', cursor: x.dito ? 'grab' : undefined }} onPointerDown={(e) => muovi(e, true)} onPointerMove={(e) => muovi(e)} onPointerUp={lascia} onPointerCancel={lascia} />
      <button className="consiglio absolute left-1/2 top-2 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap" onClick={() => setElenco(true)}><LayoutList size={16} /> {fatti} votate su {IDEE.length}</button>
      <div ref={pannello} className="neon-panel absolute inset-x-2 bottom-2 z-30 mx-auto max-w-2xl rounded-3xl p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2">
          <button className="tondo" aria-label="Idea precedente" onClick={() => vai(-1)}><ChevronLeft /></button>
          <div className="min-w-0 flex-1 text-center">
            <h1 className="neon-text font-display text-lg leading-tight">{i + 1}. {x.nome}</h1>
            <p className="mt-0.5 text-xs font-semibold text-neon-gold">{x.quando}</p>
          </div>
          <button className={`tondo ${mio?.voto ? 'chiama' : ''}`} aria-label="Idea successiva" onClick={() => vai(1)}><ChevronRight /></button>
        </div>
        <p className="mx-auto mt-1.5 max-w-lg text-center text-sm leading-snug">{x.idea}</p>
        {x.semi && <div className="mt-2 flex flex-wrap justify-center gap-1.5">{NOMI_SEMI.map((n, k) => <button key={n} className={`filtro !px-3 ${k === seme ? 'filtro-on' : ''}`} onClick={() => { setSeme(k); setGiro((g) => g + 1) }}>{n}</button>)}</div>}
        <div className="mt-2.5 flex items-stretch gap-2">
          <button className="attrezzo" aria-label="Rivedi l’animazione" onClick={() => { setTira(null); setPremi(null); setGiro((g) => g + 1) }}><RotateCcw size={19} /></button>
          {VOTI.map(([k, t]) => <button key={k} className={`voto voto-${k}`} aria-pressed={mio?.voto === k} onClick={() => { sfx(k === 'si' ? 'coin' : k === 'no' ? 'drop' : 'tap', 0.6); vota(i + 1, x.nome, { voto: mio?.voto === k ? undefined : k }) }}>{t}</button>)}
          <button className={`attrezzo ${mio?.nota ? 'attrezzo-on' : ''}`} aria-label="Scrivi un commento" aria-expanded={scrivi} onClick={() => setScrivi((s) => !s)}><MessageSquare size={19} /></button>
        </div>
        {(scrivi || mio?.nota) && <textarea key={i} id="commento" aria-label="Commento" autoFocus={scrivi} rows={2} maxLength={500} defaultValue={mio?.nota ?? ''} placeholder="Cosa cambieresti?" className="mt-2 w-full resize-none rounded-xl p-2.5 text-base" onFocus={() => setScrivi(true)} onBlur={() => setScrivi(false)} onChange={(e) => vota(i + 1, x.nome, { nota: e.target.value })} />}
        {salvato === 'solo-qui' && <p className="mt-1.5 text-center text-xs text-neon-gold">I voti restano solo su questo telefono: alla fine copiali dall’elenco in alto.</p>}
      </div>
      {elenco && <Elenco vai={apri} chiudi={() => setElenco(false)} />}
    </div>
  )
}
useSettings.setState({ theme: 'bar', lite: false, table: undefined, deckId: 'negletti', cardStyle: 'pop', artLayout: 'full' } as never)
document.documentElement.dataset.theme = 'bar'
initSounds()
void document.fonts.load('80px Gesso').finally(() => createRoot(document.getElementById('root')!).render(<Pagina />))

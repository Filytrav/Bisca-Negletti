import clsx from 'clsx'
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useBar, type DateEvento } from '../core/bar'
import { altroMese, giorniTra, piuGiorni, giornoDi, prossimo, SETTIMANA, settimane, striscia } from '../core/calendario'
import { todayKey } from '../core/daily'
import { sfx } from '../core/fx'
import { XMAS, XMAS_ART, XMAS_ID } from '../core/natale'
import { accessoryUrl, eventiNuovi, THEMED_EVENTS } from '../core/themed'
import { cambiaEvento, salvaEvento } from '../online/bancone'
import { Button } from '../ui/Button'
import { CAMPO } from '../ui/FormAccount'
import { Panel } from '../ui/Screen'
import { Guaio, useMossa } from './Bancone'
import { EventoForm } from './BanconeEventoNuovo'

/** Natale, quelli del gioco e quelli fatti da qui */
const tutti = () => [{ ogni: undefined as number | undefined, id: XMAS_ID, name: 'Natale', from: XMAS.from as string, to: XMAS.to as string, img: XMAS_ART.gift }, ...[...THEMED_EVENTS, ...eventiNuovi()].map((e) => ({ id: e.id, name: e.name, from: e.from, to: e.to, img: accessoryUrl(e.accessory.id), ogni: e.ogni }))]
const COLORI = ['#c0392b', '#2f8f5b', '#c98a1b', '#8a78c2', '#2f8c99', '#cf6a2c']
type Voce = ReturnType<typeof tutti>[number] & { colore: string; da: string; a: string; x?: DateEvento; /** fatto da qui */ mio: boolean; /** si ripete ogni settimana: il prossimo giorno */ volta?: string; stato: 'corso' | 'dopo' | 'finito' | 'spento' }
interface Bozza { da: string; a: string }

const breve = (g: string) => new Date(`${g}T12:00:00Z`).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const periodo = (da: string, a: string) => `${breve(da)} – ${breve(a)}`
const tra = (n: number) => (n === 1 ? 'Domani' : `Tra ${n} giorni`)

/** Gli eventi: sul PC calendario a sinistra ed elenco a destra, sul telefono solo l'elenco. */
export function Eventi() {
  const cambiati = useBar((s) => s.eventi)
  const nuovi = useBar((s) => s.nuovi)
  const oggi = todayKey()
  /** 'nuovo', o l'evento fatto da qui che si sta cambiando */
  const [scrivo, setScrivo] = useState<string | null>(null)
  const [aperto, setAperto] = useState<string | null>(null)
  /** date toccate e non ancora salvate dell'evento aperto */
  const [bozza, setBozza] = useState<Bozza | null>(null)
  const [mese, setMese] = useState(oggi.slice(0, 7))
  /** sul calendario è stato toccato il primo giorno, manca l'ultimo */
  const [aMeta, setAMeta] = useState(false)
  const { occupato, guaio, fai } = useMossa()

  const voci = useMemo(
    () =>
      tutti().map((e, i): Voce => {
        const x = cambiati[e.id], da = x?.da ?? e.from, a = x?.a ?? e.to
        // quello che si ripete conta per la prossima volta
        const volta = e.ogni === undefined ? null : prossimo(e.ogni, da > oggi ? da : oggi)
        if (volta) return { ...e, x, mio: e.id in nuovi, da, a, volta, colore: COLORI[i % COLORI.length], stato: x?.spento ? 'spento' : volta === oggi ? 'corso' : 'dopo' }
        return { ...e, x, mio: e.id in nuovi, da, a, colore: COLORI[i % COLORI.length], stato: x?.spento ? 'spento' : oggi < da ? 'dopo' : oggi > a ? 'finito' : 'corso' }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `nuovi` lo legge tutti()
    [cambiati, nuovi, oggi],
  )
  // il Natale ha un posto suo; degli altri se ne vede uno alla volta
  const doppi = useMemo(() => {
    const l = voci.filter((e) => e.id !== XMAS_ID && !e.volta && (e.stato === 'corso' || e.stato === 'dopo'))
    return l.flatMap((p, i) => l.slice(i + 1).filter((q) => p.da <= q.a && q.da <= p.a).map((q) => [p.name, q.name] as const))
  }, [voci])

  const scelto = voci.find((v) => v.id === aperto)
  const giorno = (v: Voce) => v.volta ?? v.da
  const date = bozza ?? (scelto ? { da: scelto.da, a: scelto.a } : null)
  const apri = (id: string | null) => {
    sfx('tap')
    setAperto(id)
    setBozza(null)
    setAMeta(false)
    const v = voci.find((e) => e.id === id)
    if (v) setMese(v.stato === 'corso' ? oggi.slice(0, 7) : giorno(v).slice(0, 7))
  }
  const salva = async (e: Voce, da: string, a: string, spento: boolean) => {
    const sue = da === e.from && a === e.to
    const ok = await fai(() => cambiaEvento(e.id, sue && !spento ? null : { ...(sue ? {} : { da, a }), ...(spento ? { spento } : {}) }, e.name))
    if (ok) {
      setBozza(null)
      setAMeta(false)
    }
  }
  const tocca = (g: string) => {
    if (!scelto || scelto.stato === 'spento' || scelto.volta) {
      const qui = voci.find((v) => v.stato !== 'spento' && v.da <= g && g <= v.a && (v.ogni === undefined || giornoDi(g) === v.ogni))
      if (qui) apri(qui.id)
      return
    }
    sfx('tap')
    if (aMeta && bozza) setBozza(g < bozza.da ? { da: g, a: bozza.da } : { da: bozza.da, a: g })
    else setBozza({ da: g, a: g })
    setAMeta(!aMeta)
  }

  const gruppi = [
    ['Adesso', voci.filter((v) => v.stato === 'corso')],
    ['Più avanti', voci.filter((v) => v.stato === 'dopo').sort((p, q) => giorno(p).localeCompare(giorno(q)))],
    ['Spenti', voci.filter((v) => v.stato === 'spento')],
    ['Finiti', voci.filter((v) => v.stato === 'finito')],
  ] as const
  return (
    <div className="space-y-3">
      {doppi.map(([x, y]) => <Panel key={x + y} className="flex items-start gap-3"><AlertTriangle size={20} className="mt-0.5 shrink-0 text-suo" /><p className="text-sm">{x} e {y} hanno giorni in comune: in quei giorni si vede solo {x}.</p></Panel>)}
      <div className="grid items-start gap-5 min-[900px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Mese className="hidden min-[900px]:block" mese={mese} onMese={setMese} voci={voci} aperto={aperto} bozza={bozza} oggi={oggi} onGiorno={tocca} aiuto={!scelto || scelto.stato === 'spento' || scelto.volta ? 'Tocca un evento per aprirlo' : aMeta ? `Adesso tocca l’ultimo giorno di ${scelto.name}` : `Per cambiare le date di ${scelto.name} tocca il primo giorno e poi l’ultimo`} />
        <div className="space-y-4">
          <Button className="w-full" icon={<Plus size={18} />} onClick={() => { sfx('tap'); setScrivo('nuovo') }}>Evento nuovo</Button>
          {gruppi.map(([titolo, l]) => l.length > 0 && (
            <section key={titolo}>
              <h2 className="mb-2 font-display text-lg leading-none text-oro">{titolo}</h2>
              <div className="pannello divide-y divide-white/10 overflow-hidden rounded-2xl">
                {l.map((v) => (
                  <Riga key={v.id} v={v} oggi={oggi} aperto={v.id === aperto} date={v.id === aperto && date ? date : v} onApri={() => apri(v.id === aperto ? null : v.id)} onDate={(d) => { setBozza(d); setAMeta(false) }} onAnnulla={() => { setBozza(null); setAMeta(false) }} onSalva={(da, a, spento) => void salva(v, da, a, spento)} onCambia={v.mio && v.da > oggi && v.from > oggi ? () => setScrivo(v.id) : undefined} onButta={v.mio && v.da > oggi && v.from > oggi ? () => void fai(async () => { await cambiaEvento(v.id, null, v.name); await salvaEvento(v.id, null, v.name); setAperto(null) }) : undefined} occupato={occupato} guaio={v.id === aperto ? guaio : ''} />
                ))}
              </div>
            </section>
          ))}
          <p className="text-sm text-muted">Le date valgono subito per tutti quelli che aprono il gioco, senza aggiornarlo.</p>
        </div>
      </div>
      {scrivo && <EventoForm key={scrivo} id={scrivo === 'nuovo' ? undefined : scrivo} evento={nuovi[scrivo] && { ...nuovi[scrivo], da: voci.find((v) => v.id === scrivo)?.da ?? nuovi[scrivo].da, a: voci.find((v) => v.id === scrivo)?.a ?? nuovi[scrivo].a }} onClose={() => setScrivo(null)} />}
    </div>
  )
}

function Riga({ v, oggi, aperto, date, onApri, onDate, onAnnulla, onSalva, onCambia, onButta, occupato, guaio }: { /** solo per quelli fatti da qui e mai cominciati: dopo, i premi vinti devono restare */ onCambia?: () => void; onButta?: () => void; v: Voce; oggi: string; aperto: boolean; date: Bozza; onApri: () => void; onDate: (d: Bozza) => void; onAnnulla: () => void; onSalva: (da: string, a: string, spento: boolean) => void; occupato: boolean; guaio: string }) {
  const { da, a } = date
  const cambiate = da !== v.da || a !== v.a
  const buone = !!da && !!a && da <= a
  // il gioco della Tombola si apre da solo a Natale: fuori da lì le sfide non si potrebbero fare
  const tombola = v.id === 'tombola26' && buone && ((da.slice(5) < '12-16' && da.slice(5) > '01-06') || (a.slice(5) < '12-16' && a.slice(5) > '01-06'))
  const stato = v.stato === 'spento' ? 'Spento' : v.stato === 'finito' ? 'Finito' : v.stato === 'corso' ? 'In corso' : tra(giorniTra(oggi, v.volta ?? v.da))
  return (
    <div>
      <button onClick={onApri} aria-expanded={aperto} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <i className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: v.colore, opacity: v.stato === 'spento' ? 0.35 : 1 }} aria-hidden />
        <img src={v.img} alt="" className={clsx('h-10 w-10 shrink-0 object-contain', v.stato === 'spento' && 'opacity-50 grayscale')} />
        <span className="min-w-0 flex-1 leading-tight"><b className="block">{v.name}</b><span className="text-xs text-muted">{v.ogni === undefined ? periodo(v.da, v.a) : `Ogni ${SETTIMANA[v.ogni]}, dal ${breve(v.da)}`}</span></span>
        <span className={clsx('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', v.stato === 'corso' ? 'bg-mio/20 text-mio' : 'bg-white/10 text-muted')}>{stato}</span>
        <ChevronDown size={18} className={clsx('shrink-0 text-oro transition-transform', aperto && 'rotate-180')} aria-hidden />
      </button>
      {aperto && (
        <div className="bg-fondo-950/40 px-3 pb-3 pt-3">
          {v.stato === 'spento' ? (
            <Button size="sm" disabled={occupato} onClick={() => onSalva(v.da, v.a, false)}>Riaccendi l’evento</Button>
          ) : v.volta ? (
            <>
              <p className="text-sm text-muted">{v.stato === 'corso' ? 'Oggi si vede' : `La prossima volta è ${SETTIMANA[v.ogni!]} ${breve(v.volta)}`}. Torna da solo finché non lo spegni.</p>
              <Button size="sm" variant="outline" className="mt-3" disabled={occupato} onClick={() => onSalva(v.da, v.a, true)}>Spegni</Button>
            </>
          ) : (
            <>
              <div className="grid gap-2 min-[360px]:grid-cols-2">
                {([['Dal', da, (x: string) => onDate({ da: x, a })], ['Al', a, (x: string) => onDate({ da, a: x })]] as const).map(([nome, valore, cambia]) => (
                  <label key={nome} className="min-w-0 text-xs text-muted">{nome}<input type="date" value={valore} onChange={(ev) => cambia(ev.target.value)} className={`${CAMPO} mt-1 min-w-0 px-2.5! text-sm! [color-scheme:dark]`} /></label>
                ))}
              </div>
              {!buone && <p className="mt-2 text-sm text-suo">L’ultimo giorno viene prima del primo.</p>}
              {tombola && <p className="mt-2 text-sm text-oro">La Tombola si gioca solo dal 16 dicembre al 6 gennaio: fuori da quei giorni le sfide non si possono fare.</p>}
              {cambiate ? (
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={onAnnulla}>Annulla</Button>
                  <Button size="sm" disabled={occupato || !buone} onClick={() => onSalva(da, a, false)}>Salva le date</Button>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {v.stato === 'corso' && v.a > oggi && <Button size="sm" variant="outline" disabled={occupato} onClick={() => onSalva(v.da, oggi, false)}>Finisce oggi</Button>}
                  {v.stato === 'dopo' && <Button size="sm" variant="outline" disabled={occupato} onClick={() => onSalva(oggi, v.a, false)}>Comincia oggi</Button>}
                  {v.stato !== 'finito' && <Button size="sm" variant="outline" disabled={occupato} onClick={() => onSalva(v.da, piuGiorni(v.a, 7), false)}>+ 7 giorni</Button>}
                  {v.x?.da && <Button size="sm" variant="outline" disabled={occupato} onClick={() => onSalva(v.from, v.to, false)}>Rimetti le date di prima</Button>}
                  <Button size="sm" variant="outline" disabled={occupato} onClick={() => onSalva(v.da, v.a, true)}>Spegni</Button>
                </div>
              )}
            </>
          )}
          {(onCambia || onButta) && !cambiate && (
            <div className="mt-2 flex flex-wrap gap-2">
              {onCambia && <Button size="sm" variant="outline" disabled={occupato} onClick={onCambia}>Cambia sfide e premio</Button>}
              {onButta && <Button size="sm" variant="danger" disabled={occupato} onClick={onButta}>Butta l’evento</Button>}
            </div>
          )}
          <Guaio>{guaio}</Guaio>
        </div>
      )}
    </div>
  )
}

function Mese({ mese, onMese, voci, aperto, bozza, oggi, onGiorno, aiuto, className }: { mese: string; onMese: (m: string) => void; voci: Voce[]; aperto: string | null; bozza: Bozza | null; oggi: string; onGiorno: (g: string) => void; aiuto: string; className?: string }) {
  const righe = settimane(mese)
  const viste = voci
    .filter((v) => v.stato !== 'spento')
    .map((v) => (v.id === aperto && bozza ? { ...v, ...bozza } : v))
    .flatMap((v) => (v.ogni === undefined ? [v] : righe.map((s) => prossimo(v.ogni!, s[0])).filter((g) => g >= v.da && g <= v.a).map((g) => ({ ...v, da: g, a: g }))))
    .filter((v) => v.da <= righe.at(-1)![6] && v.a >= righe[0][0])
  /** ogni evento ha la sua riga; quello che si ripete ne ha una sola */
  const fila = [...new Set(viste.map((v) => v.id))]
  const nome = new Date(`${mese}-15T12:00:00Z`).toLocaleDateString('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return (
    <Panel className={clsx('sticky top-3', className)}>
      <div className="mb-2 flex items-center justify-between">
        <button className="tondo" aria-label="Mese prima" onClick={() => onMese(altroMese(mese, -1))}><ChevronLeft size={20} /></button>
        <h2 className="font-display text-2xl first-letter:uppercase" aria-live="polite">{nome}</h2>
        <button className="tondo" aria-label="Mese dopo" onClick={() => onMese(altroMese(mese, 1))}><ChevronRight size={20} /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-xs text-muted" aria-hidden>{['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map((x) => <span key={x} className="py-1.5">{x}</span>)}</div>
      {righe.map((s) => (
        <div key={s[0]} className="relative grid grid-cols-7 border-t border-white/10" style={{ height: 40 + Math.max(2, fila.length) * 15 }}>
          {s.map((g) => (
            <button key={g} onClick={() => onGiorno(g)} aria-label={breve(g)} aria-current={g === oggi ? 'date' : undefined} className={clsx('flex justify-center rounded-lg pt-1.5 text-sm hover:bg-white/5', !g.startsWith(mese) && 'opacity-35')}>
              <span className={clsx('h-6 min-w-7 rounded-full px-1.5 leading-6', g === oggi && 'bg-oro font-semibold text-fondo-950')}>{Number(g.slice(8))}</span>
            </button>
          ))}
          {viste.map((v) => {
            const i = fila.indexOf(v.id)
            const p = striscia(s, v.da, v.a)
            return p && (
              <i key={v.id + v.da} aria-hidden className={clsx('pointer-events-none absolute flex h-[13px] items-center overflow-hidden px-1.5 text-[10px] font-semibold not-italic leading-none text-white', p.inizio && 'rounded-l-full', p.fine && 'rounded-r-full')} style={{ left: `calc(${(p.col / 7) * 100}% + ${p.inizio ? 3 : 0}px)`, width: `calc(${(p.n / 7) * 100}% - ${(p.inizio ? 3 : 0) + (p.fine ? 3 : 0)}px)`, top: 34 + i * 15, background: v.colore, opacity: aperto && v.id !== aperto ? 0.4 : 1 }}>
                {(p.inizio || s === righe[0] || giorniTra(v.da, s[0]) === 1) && p.n > 1 && <span className="truncate">{v.name}</span>}
              </i>
            )
          })}
        </div>
      ))}
      <p className="mt-3 text-center text-sm text-muted">{aiuto}</p>
    </Panel>
  )
}

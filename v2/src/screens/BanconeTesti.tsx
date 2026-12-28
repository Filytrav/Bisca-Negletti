import clsx from 'clsx'
import { ArrowDown, ArrowUp, ChevronDown, Eye, PenLine, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CHANGELOG } from '../core/changelog'
import { sfx } from '../core/fx'
import { CREDITI, PRIVACY } from '../core/pagine'
import { AVATAR, avatarId } from '../core/settings'
import { benvenutoDi, blocchiDi, comprimi, creditiDi, novitaDi, privacyDi, useTesti, valoriDi, type Blocco, type CreditiSalvati, type Grazie, type PrivacySalvata, type Quale, type Testi as TuttiTesti, type Versione } from '../core/testi'
import { BRAND } from '../tema'
import { salvaTesto } from '../online/bancone'
import { stabile } from '../online/registro'
import { prendiTesti } from '../online/testi'
import { Button } from '../ui/Button'
import { CAMPO } from '../ui/FormAccount'
import { Modal } from '../ui/Modal'
import { Schede } from '../ui/Schede'
import { Panel } from '../ui/Screen'
import { Testo } from '../ui/Testo'
import { Attesa, Guaio, useMossa } from './Bancone'

const PARTI = [['novita', 'Novità'], ['benvenuto', 'Benvenuto'], ['crediti', 'Crediti'], ['privacy', 'Privacy']] as const
const NOMI: Record<Quale, string> = { novita: 'Novità', benvenuto: 'Benvenuto', crediti: 'Crediti', privacy: 'Privacy' }
/** lo stesso limite è nelle regole di Firebase */
const MASSIMO = 30_000
const AREA = `${CAMPO} h-auto! resize-y py-3 leading-relaxed`
type Bozze = Partial<TuttiTesti>

/** quello da salvare: niente blocchi vuoti; null = tutto come nel gioco */
function daSalvare(q: Quale, v: TuttiTesti[Quale]): TuttiTesti[Quale] {
  if (!v) return null
  if (q === 'novita') {
    const l = (v as Versione[]).map((c) => ({ ...c, items: c.items.map((i) => i.trim()).filter(Boolean) })).filter((c) => c.items.length)
    return l.length ? l : null
  }
  const x = { ...v } as CreditiSalvati & PrivacySalvata
  delete x.il
  if (x.blocchi) x.blocchi = x.blocchi.filter((b) => b.titolo === undefined || b.titolo.trim() || b.testo?.trim())
  if (x.grazie) x.grazie = x.grazie.filter((g) => g.nome.trim())
  return stabile(x) === 'null' && !x.grazie ? null : q === 'privacy' ? { ...x, il: Date.now() } : x
}
/** senza la data, che cambia a ogni salvataggio */
const confronta = (v: TuttiTesti[Quale]) => JSON.stringify(v, (k, y) => (k === 'il' ? undefined : y))

/** I testi del gioco che si cambiano da qui: si scrive, si guarda l'anteprima, si salva. Come sono fatti: core/testi.ts */
export function Testi() {
  const [parte, setParte] = useState<Quale>('novita')
  const [pronti, setPronti] = useState(false)
  const salvati = useTesti()
  const [bozze, setBozze] = useState<Bozze>({})
  const [rimetto, setRimetto] = useState(false)
  const [detto, setDetto] = useState('')
  const { occupato, guaio, fai } = useMossa()
  useEffect(() => void prendiTesti(PARTI.map(([q]) => q)).then(() => setPronti(true)), [])
  if (!pronti) return <Attesa />
  const ora = <Q extends Quale>(q: Q) => (q in bozze ? bozze[q] : salvati[q]) as TuttiTesti[Q]
  const cambia = <Q extends Quale>(q: Q) => (v: TuttiTesti[Q]) => {
    setDetto('')
    setBozze((b) => ({ ...b, [q]: v }))
  }
  const butta = () => setBozze((b) => Object.fromEntries(Object.entries(b).filter(([q]) => q !== parte)))
  const toccato = parte in bozze && confronta(bozze[parte]!) !== confronta(salvati[parte])
  const contatto = parte === 'crediti' ? creditiDi(ora('crediti')).contatto : ''
  const male = contatto && !/^\S+@\S+\.\S+$/.test(contatto) ? 'L’email non è scritta bene.' : (JSON.stringify(daSalvare(parte, ora(parte)))?.length ?? 0) > MASSIMO ? 'È troppo lungo: accorcia un po’.' : ''
  const salva = (v: TuttiTesti[Quale]) => fai(async () => {
    await salvaTesto(parte, v, v ? `Testi cambiati: ${NOMI[parte]}` : `Testi rimessi com’erano: ${NOMI[parte]}`)
    useTesti.setState({ [parte]: v })
    butta()
    setDetto('Salvato: chi apre la pagina lo vede già.')
  })
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Quello che scrivi qui esce subito per tutti, senza pubblicare una versione nuova. Il resto dei testi arriva col gioco.</p>
      <Schede piccole voci={PARTI} scelta={parte} onScelta={(p) => { sfx('tap'); setParte(p); setDetto('') }} nome="Testi" />
      {parte === 'novita' && <EditNovita mie={ora('novita')} onMie={cambia('novita')} />}
      {parte === 'benvenuto' && <EditBenvenuto v={ora('benvenuto')} onV={cambia('benvenuto')} />}
      {parte === 'crediti' && <EditCrediti v={ora('crediti')} onV={cambia('crediti')} />}
      {parte === 'privacy' && <EditPrivacy v={ora('privacy')} crediti={ora('crediti')} onV={cambia('privacy')} />}
      {(toccato || detto || salvati[parte]) && <div className="pannello sticky bottom-3 z-10 rounded-2xl p-3">
        {detto && !toccato && <p role="status" className="mb-2 text-sm">{detto}</p>}
        {male && <p className="mb-2 text-sm text-suo">{male}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {!toccato && salvati[parte] && <Button size="sm" variant="outline" icon={<RotateCcw size={14} />} onClick={() => setRimetto(true)}>Rimetti com’era nel gioco</Button>}
          {toccato && <Button size="sm" variant="outline" onClick={butta}>Lascia stare</Button>}
          {toccato && <Button size="sm" disabled={!!male || occupato} onClick={() => void salva(daSalvare(parte, ora(parte)))}>Salva</Button>}
        </div>
        <Guaio>{guaio}</Guaio>
      </div>}
      <Modal open={rimetto} onClose={() => setRimetto(false)} title="Rimetto i testi del gioco?" footer={<><Button variant="outline" onClick={() => setRimetto(false)}>Annulla</Button><Button disabled={occupato} onClick={() => void salva(null).then(() => setRimetto(false))}>Rimetti</Button></>}>
        <p className="text-sm">Tutto quello che hai scritto in «{NOMI[parte]}» va via. Se ci ripensi c’è «Annulla» nel Registro.</p>
      </Modal>
    </div>
  )
}

/* ---------------- novità ---------------- */
/** quante versioni si vedono, le altre sono storia */
const RECENTI = 8
function EditNovita({ mie, onMie }: { mie: Versione[] | null; onMie: (v: Versione[] | null) => void }) {
  const [aperta, setAperta] = useState<string | null>(null)
  const lista = novitaDi(mie)
  const metti = (c: Versione) => onMie([...(mie ?? []).filter((m) => m.v !== c.v), c])
  const togli = (v: string) => { const l = (mie ?? []).filter((m) => m.v !== v); onMie(l.length ? l : null) }
  const nuova = () => {
    sfx('tap')
    const [a, b, c] = lista[0].v.split('.').map(Number), v = [a, b || 0, (c || 0) + 1].join('.')
    metti({ v, date: new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }), items: [''] })
    setAperta(v)
  }
  return (
    <>
      <Button size="sm" icon={<Plus size={16} />} onClick={nuova}>Aggiungi una novità</Button>
      <div className="pannello divide-y divide-white/10 overflow-hidden rounded-2xl">
        {lista.slice(0, RECENTI).map((c) => {
          const delGioco = CHANGELOG.some((x) => String(x.v) === c.v), mia = !!mie?.some((m) => m.v === c.v)
          return (
            <Riga key={c.v} titolo={`Versione ${c.v}`} nota={`${c.date}${mia ? (delGioco ? ' · cambiata da te' : ' · scritta da te') : ''}`} aperta={aperta === c.v} onApri={() => setAperta(aperta === c.v ? null : c.v)}>
              <label className="block text-xs text-muted">Data<input value={c.date} maxLength={20} onChange={(e) => metti({ ...c, date: e.target.value })} className={`${CAMPO} mt-1`} /></label>
              <label className="mt-3 block text-xs text-muted">Una novità per riga<textarea value={c.items.join('\n')} rows={Math.min(14, c.items.length * 2 + 2)} onChange={(e) => metti({ ...c, items: e.target.value.split('\n') })} className={`${AREA} mt-1`} /></label>
              {mia && <Button size="sm" variant="outline" className="mt-2" icon={delGioco ? <RotateCcw size={14} /> : <Trash2 size={14} />} onClick={() => togli(c.v)}>{delGioco ? 'Rimetti quella del gioco' : 'Butta'}</Button>}
            </Riga>
          )
        })}
      </div>
    </>
  )
}

/* ---------------- benvenuto ---------------- */
function EditBenvenuto({ v, onV }: { v: TuttiTesti['benvenuto']; onV: (v: TuttiTesti['benvenuto']) => void }) {
  const cambia = (x: { titolo?: string; testo?: string }) => {
    const n = { ...v, ...x }
    if (!n.titolo) delete n.titolo
    if (!n.testo) delete n.testo
    onV(Object.keys(n).length ? n : null)
  }
  const { titolo, testo } = benvenutoDi(v)
  return (
    <>
      <Panel className="space-y-3">
        <p className="text-sm text-muted">È la finestra che vede chi apre il gioco la prima volta, prima di scegliere il nick.</p>
        <label className="block text-sm">Titolo<input value={v?.titolo ?? ''} maxLength={40} placeholder={`Benvenuto, ${BRAND.uno}`} onChange={(e) => cambia({ titolo: e.target.value })} className={`${CAMPO} mt-1`} /></label>
        <label className="block text-sm">Due righe, se vuoi<textarea value={v?.testo ?? ''} maxLength={600} rows={4} placeholder="Siediti, il primo caffè lo offre la casa." onChange={(e) => cambia({ testo: e.target.value })} className={`${AREA} mt-1`} /></label>
      </Panel>
      <Panel><p className="mb-2 text-xs text-muted">Si vede così</p><h3 className="font-display text-xl">{titolo}</h3>{testo && <div className="mt-2"><Testo>{testo}</Testo></div>}</Panel>
    </>
  )
}

/* ---------------- crediti e privacy ---------------- */
/** i campi lasciati uguali a quelli del gioco non si salvano: così seguono il gioco quando cambia */
function conCampo<T extends object>(v: T | null, base: Record<string, unknown>, x: Partial<T>): T | null {
  const n = { ...v, ...x } as Record<string, unknown>
  for (const k of Object.keys(x)) if (JSON.stringify(n[k]) === JSON.stringify(base[k])) delete n[k]
  return Object.keys(n).length ? (n as T) : null
}
/** i blocchi cambiati, al posto di quelli di prima */
function conBlocchi<T extends { blocchi?: unknown; tolti?: unknown }>(v: T | null, base: Blocco[], blocchi: Blocco[]): T | null {
  const { blocchi: _b, tolti: _t, ...resto } = v ?? ({} as T)
  const n = { ...resto, ...comprimi(base, blocchi) }
  return Object.keys(n).length ? (n as T) : null
}

function EditCrediti({ v, onV }: { v: CreditiSalvati | null; onV: (v: CreditiSalvati | null) => void }) {
  const c = creditiDi(v), base = creditiDi(null)
  const campo = (x: Partial<CreditiSalvati>) => onV(conCampo(v, base, x))
  const chi = (i: number, x: Partial<Grazie> | null) => campo({ grazie: x ? c.grazie.map((g, j) => (j === i ? { ...g, ...x } : g)) : c.grazie.filter((_, j) => j !== i) })
  return (
    <>
      <Panel className="space-y-3">
        <h2 className="font-display text-xl">Chi fa il gioco</h2>
        <label className="block text-sm">Nome e cognome<input value={c.autore} maxLength={60} onChange={(e) => campo({ autore: e.target.value })} className={`${CAMPO} mt-1`} /></label>
        <label className="block text-sm">Email per chi vuole scrivere<input type="email" value={c.contatto} maxLength={80} onChange={(e) => campo({ contatto: e.target.value.trim() })} className={`${CAMPO} mt-1`} /></label>
        <p className="text-xs text-muted">Escono anche nella Privacy.</p>
      </Panel>
      <Panel className="space-y-3">
        <h2 className="font-display text-xl">Manifesti dei ringraziamenti</h2>
        {c.grazie.map((g, i) => (
          <div key={i} className="space-y-2 rounded-xl bg-fondo-950/40 p-3">
            <div className="flex items-center gap-2">
              <input value={g.nome} maxLength={60} placeholder="Nome e cognome" aria-label={`Manifesto ${i + 1}: nome`} onChange={(e) => chi(i, { nome: e.target.value })} className={`${CAMPO} min-w-0`} />
              <button aria-label={`Togli ${g.nome || 'il manifesto'}`} onClick={() => chi(i, null)} className="flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-suo"><Trash2 size={18} /></button>
            </div>
            <input value={g.per ?? ''} maxLength={120} placeholder="Per cosa (si può lasciare vuoto)" aria-label={`Manifesto ${i + 1}: per cosa`} onChange={(e) => chi(i, { per: e.target.value || undefined })} className={CAMPO} />
            <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label={`Manifesto ${i + 1}: ritratto`}>
              {[undefined, ...Array.from({ length: AVATAR }, (_, n) => avatarId(n))].map((r) => (
                <button key={r ?? 'logo'} aria-pressed={g.ritratto === r} aria-label={r ? `Ritratto ${r.slice(1)}` : 'Il logo'} onClick={() => chi(i, { ritratto: r })} className={clsx('h-12 w-12 shrink-0 overflow-hidden rounded-lg', g.ritratto === r ? 'ring-2 ring-mio' : 'opacity-60')}>
                  <img src={`${import.meta.env.BASE_URL}${r ? `v2/busti/${r}.webp` : BRAND.logo}`} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                </button>
              ))}
            </div>
          </div>
        ))}
        <Button size="sm" variant="outline" icon={<Plus size={16} />} onClick={() => campo({ grazie: [...c.grazie, { nome: '' }] })}>Aggiungi una persona</Button>
        <label className="block text-sm">Ricompensa scritta sui manifesti<input value={c.ricompensa} maxLength={60} onChange={(e) => campo({ ricompensa: e.target.value })} className={`${CAMPO} mt-1`} /></label>
        <label className="block text-sm">Riga per tutti gli altri<textarea value={c.coda} maxLength={300} rows={2} onChange={(e) => campo({ coda: e.target.value })} className={`${AREA} mt-1`} /></label>
        <label className="block text-sm">Com’è nato il gioco<textarea value={c.nata} maxLength={1200} rows={4} placeholder="Vuoto: il foglio non c’è" onChange={(e) => campo({ nata: e.target.value })} className={`${AREA} mt-1`} /></label>
      </Panel>
      <Blocchi base={CREDITI} blocchi={blocchiDi(CREDITI, v)} valori={valoriDi(c)} onBlocchi={(b) => onV(conBlocchi(v, CREDITI, b))} />
    </>
  )
}

function EditPrivacy({ v, crediti, onV }: { v: PrivacySalvata | null; crediti: CreditiSalvati | null; onV: (v: PrivacySalvata | null) => void }) {
  const p = privacyDi(v)
  return (
    <>
      <Panel>
        <p className="text-sm text-oro">Questa pagina dice cosa salva davvero il gioco: cambiala solo se resta vera. La data in fondo si aggiorna da sola.</p>
        <label className="mt-3 block text-sm">In breve, in cima<textarea value={p.breve} maxLength={600} rows={4} onChange={(e) => onV(conCampo(v, privacyDi(null), { breve: e.target.value }))} className={`${AREA} mt-1`} /></label>
      </Panel>
      <Blocchi base={PRIVACY} blocchi={p.blocchi} valori={valoriDi(creditiDi(crediti))} onBlocchi={(b) => onV(conBlocchi(v, PRIVACY, b))} />
    </>
  )
}

/** L'elenco dei blocchi di una pagina: si aprono, si cambiano, si spostano, si aggiungono e si tolgono. */
function Blocchi({ base, blocchi, valori, onBlocchi }: { base: Blocco[]; blocchi: Blocco[]; valori: Record<string, string>; onBlocchi: (b: Blocco[]) => void }) {
  const [aperto, setAperto] = useState<string | null>(null)
  const [guarda, setGuarda] = useState(false)
  const cambia = (id: string, x: Partial<Blocco>) => onBlocchi(blocchi.map((b) => (b.id === id ? { ...b, ...x } : b)))
  const sposta = (i: number, di: number) => {
    sfx('tap')
    const n = [...blocchi]
    n.splice(i + di, 0, ...n.splice(i, 1))
    onBlocchi(n)
  }
  const nuovo = () => {
    const id = `mio${Date.now().toString(36)}`
    onBlocchi([...blocchi, { id, titolo: 'Titolo nuovo', testo: '' }])
    setAperto(id)
    setGuarda(false)
  }
  const tolti = base.filter((b) => !blocchi.some((x) => x.id === b.id))
  return (
    <>
      <div className="pannello divide-y divide-white/10 overflow-hidden rounded-2xl">
        {blocchi.map((b, i) => {
          const suo = base.find((x) => x.id === b.id), toccato = !!suo && (suo.titolo !== b.titolo || suo.testo !== b.testo)
          return (
            <Riga key={b.id} titolo={b.titolo || 'Senza titolo'} nota={!suo ? 'aggiunto da te' : toccato ? 'cambiato da te' : ''} aperta={aperto === b.id} onApri={() => { setAperto(aperto === b.id ? null : b.id); setGuarda(false) }}>
              {guarda ? <div className="rounded-xl border border-filo/30 p-3"><h3 className="mb-2 font-display text-xl">{b.titolo}</h3><Testo valori={valori}>{b.testo}</Testo></div> : (
                <>
                  <input value={b.titolo} maxLength={80} aria-label="Titolo del blocco" onChange={(e) => cambia(b.id, { titolo: e.target.value })} className={CAMPO} />
                  <textarea value={b.testo} maxLength={6000} rows={Math.min(16, Math.max(4, Math.ceil(b.testo.length / 45)))} aria-label="Testo del blocco" onChange={(e) => cambia(b.id, { testo: e.target.value })} className={`${AREA} mt-2`} />
                  <p className="mt-1 text-xs text-muted">Riga che comincia con - per un elenco, **così** per il grassetto, [scritta](https://…) per un link. {'{autore}'}, {'{contatto}'} e {'{gioco}'} si riempiono da soli.</p>
                </>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" icon={guarda ? <PenLine size={14} /> : <Eye size={14} />} onClick={() => setGuarda(!guarda)}>{guarda ? 'Torna a scrivere' : 'Guarda com’è'}</Button>
                <Button size="sm" variant="outline" disabled={!i} aria-label="Sposta su" onClick={() => sposta(i, -1)}><ArrowUp size={16} /></Button>
                <Button size="sm" variant="outline" disabled={i === blocchi.length - 1} aria-label="Sposta giù" onClick={() => sposta(i, 1)}><ArrowDown size={16} /></Button>
                {toccato && <Button size="sm" variant="outline" icon={<RotateCcw size={14} />} onClick={() => cambia(b.id, { titolo: suo.titolo, testo: suo.testo })}>Rimetti il testo del gioco</Button>}
                {!b.licenza && <Button size="sm" variant="outline" icon={<Trash2 size={14} />} onClick={() => { onBlocchi(blocchi.filter((x) => x.id !== b.id)); setAperto(null) }}>Togli</Button>}
              </div>
              {b.licenza && <p className="mt-2 text-xs text-muted">Questo si cambia ma non si toglie: la licenza dev’essere sempre leggibile.</p>}
            </Riga>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" icon={<Plus size={16} />} onClick={nuovo}>Aggiungi un blocco</Button>
        {tolti.map((b) => <Button key={b.id} size="sm" variant="outline" icon={<RotateCcw size={14} />} onClick={() => onBlocchi([...blocchi, b])}>Rimetti «{b.titolo}»</Button>)}
      </div>
    </>
  )
}

function Riga({ titolo, nota, aperta, onApri, children }: { titolo: string; nota?: string; aperta: boolean; onApri: () => void; children: React.ReactNode }) {
  return (
    <div>
      <button onClick={() => { sfx('tap'); onApri() }} aria-expanded={aperta} className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left">
        <span className="min-w-0 flex-1 leading-tight"><b className="block truncate">{titolo}</b>{nota && <span className="text-xs text-muted">{nota}</span>}</span>
        <ChevronDown size={18} className={clsx('shrink-0 text-oro transition-transform', aperta && 'rotate-180')} aria-hidden />
      </button>
      {aperta && <div className="bg-fondo-950/40 px-4 pb-4 pt-3">{children}</div>}
    </div>
  )
}

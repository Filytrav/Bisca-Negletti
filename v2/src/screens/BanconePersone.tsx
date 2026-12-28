import { ChevronRight, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { GAME_NAMES } from '../core/brand'
import { DA_DARE, MAZZI, type Mazzo } from '../core/mazzi'
import { ACHIEVEMENTS, achievementOf, type Achievement } from '../core/stats'
import { invita, invitati, mazziDi, MAZZO, medaglia, registro, togliInvito, vistoIl, type Invitato, type Riga } from '../online/bancone'
import { SOLO } from '../online/config'
import { chiaveInvito } from '../online/firebase'
import { overall, profileTotals, type Profile } from '../online/profiles'
import { Medal } from '../play/common'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CartaDalFoglio } from '../ui/CartaDalFoglio'
import { CAMPO } from '../ui/FormAccount'
import { Modal } from '../ui/Modal'
import { Schede } from '../ui/Schede'
import { Panel } from '../ui/Screen'
import { Attesa, fa, Guaio, useMossa } from './Bancone'

const contiene = (testo: string, cerca: string) => testo.toLowerCase().includes(cerca.trim().toLowerCase())
/** quanti giocatori si vedono prima di cercare */
const PRIMI = 20

export function Persone({ profili, onProfilo }: { profili: Profile[] | null; onProfilo: (p: Profile) => void }) {
  const [cerca, setCerca] = useState('')
  const [chi, setChi] = useState<string | null>(null)
  const [righe, setRighe] = useState<Riga[] | null>(null)
  const { guaio, fai } = useMossa()
  const rileggi = () => void fai(async () => setRighe(await registro()))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(rileggi, [])
  const trovati = useMemo(() => (profili ?? []).filter((p) => contiene(p.name, cerca)).map((p) => ({ p, visto: vistoIl(p) })).sort((a, b) => b.visto - a.visto), [profili, cerca])
  if (!profili) return <Attesa />
  const nome = (uid: string) => profili.find((p) => p.uid === uid)?.name ?? 'Giocatore cancellato'
  return (
    <div className="space-y-4">
      {SOLO && <Inviti profili={profili} />}
      <Panel>
        <h2 className="mb-3 font-display text-xl">Giocatori <span className="font-cifre text-base text-muted">{profili.length}</span></h2>
        <input type="search" value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="Cerca un nick" aria-label="Cerca un giocatore" className={CAMPO} />
        <ul className="mt-3 space-y-1.5">
          {trovati.slice(0, PRIMI).map(({ p, visto }) => (
            <li key={p.uid}>
              <button onClick={() => setChi(p.uid)} className="voce-pausa flex min-h-13 w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left">
                <Avatar name={p.name} avatar={p.avatar} size={38} />
                <span className="min-w-0 flex-1 leading-tight"><b className="block truncate">{p.name}</b><span className="text-xs text-muted">{overall(p).played} partite in classifica · {fa(visto)}</span></span>
                <ChevronRight size={18} className="shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
        {!trovati.length && <p className="mt-3 text-sm text-muted">Nessuno con questo nick.</p>}
        {trovati.length > PRIMI && <p className="mt-3 text-center text-xs text-muted">Altri {trovati.length - PRIMI}: cercali per nick.</p>}
      </Panel>
      <Panel>
        <h2 className="mb-1 font-display text-xl">Registro di medaglie e mazzi</h2>
        <p className="mb-3 text-sm text-muted">Ogni medaglia e ogni mazzo dati o tolti a mano. Non si può cancellare.</p>
        {righe?.map((r) => (
          <div key={r.id} className="flex items-center gap-3 border-t border-filo/20 py-2">
            {mazzoDelRegistro(r.medaglia) ? <FaccePiccole m={mazzoDelRegistro(r.medaglia)!} spento={r.che === 'tolta'} solo /> : <Medal id={r.medaglia} size={32} locked={r.che === 'tolta'} />}
            <p className="min-w-0 flex-1 text-sm leading-snug"><b>{nome(r.uid)}</b>: {mazzoDelRegistro(r.medaglia) ? `mazzo ${r.che === 'data' ? 'dato' : 'tolto'}` : r.che} «{mazzoDelRegistro(r.medaglia)?.nome ?? achievementOf(r.medaglia)?.title ?? r.medaglia}»<span className="block text-xs text-muted">{new Date(r.at).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></p>
          </div>
        ))}
        {righe && !righe.length && <p className="text-sm">Ancora niente.</p>}
        <Guaio>{guaio}</Guaio>
      </Panel>
      <Giocatore p={profili.find((p) => p.uid === chi) ?? null} onClose={() => setChi(null)} onProfilo={(p) => { onProfilo(p); rileggi() }} />
    </div>
  )
}

/** solo per una versione aperta ai soli invitati (uscita.json) */
function Inviti({ profili }: { profili: Profile[] }) {
  const [lista, setLista] = useState<Invitato[] | null>(null)
  const [nick, setNick] = useState('')
  const [fatto, setFatto] = useState('')
  const { occupato, guaio, fai } = useMossa()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void fai(async () => setLista(await invitati())), [])
  const aggiungi = () => fai(async () => {
    const n = nick.trim()
    await invita(n)
    setLista(await invitati())
    setNick('')
    setFatto(profili.some((p) => chiaveInvito(p.name) === chiaveInvito(n)) ? `${n} può entrare da adesso.` : `${n} è nell’elenco, ma non trovo nessun profilo con questo nick. Da qui non ci si può registrare: l’account va creato prima sul gioco normale.`)
  })
  return (
    <Panel>
      <h2 className="font-display text-xl">Chi entra nella prova</h2>
      <p className="mb-3 mt-1 text-sm text-muted">Scrivi il nick dell’account: entra subito.</p>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (chiaveInvito(nick) && !occupato) void aggiungi() }}>
        <input value={nick} onChange={(e) => { setNick(e.target.value); setFatto('') }} maxLength={16} autoComplete="off" placeholder="Nick" aria-label="Nick da invitare" className={`${CAMPO} min-w-0`} />
        <Button type="submit" className="h-12! shrink-0" disabled={!chiaveInvito(nick) || occupato}>Fai entrare</Button>
      </form>
      {fatto && <p role="status" className="mt-2 text-sm">{fatto}</p>}
      <ul className="mt-3">
        {lista?.map((x) => (
          <li key={x.chiave} className="flex min-h-11 items-center gap-3 border-t border-filo/20">
            <span className="min-w-0 flex-1 truncate">{x.nome}</span>
            <button aria-label={`Togli ${x.nome}`} disabled={occupato} onClick={() => void fai(async () => { await togliInvito(x.chiave); setLista(await invitati()) })} className="flex h-10 w-10 items-center justify-center text-muted hover:text-text"><X size={18} /></button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Tu e quelli scritti dentro al gioco entrate sempre, e qui non ci siete. Chi togli resta fuori dalla prossima volta che apre il gioco.</p>
      <Guaio>{guaio}</Guaio>
    </Panel>
  )
}

const mazzoDelRegistro = (id: string) => (id.startsWith(MAZZO) ? MAZZI.find((m) => MAZZO + m.id === id) : undefined)
/** tre carte del mazzo, o una sola */
const FaccePiccole = ({ m, spento, solo }: { m: Mazzo; spento?: boolean; solo?: boolean }) => (
  <span className={`flex shrink-0 justify-center ${solo ? 'w-8' : ''} ${spento ? 'opacity-45' : ''}`}>
    {(solo ? ['D10'] : ['D10', 'C8', 'Q-h']).map((f, i) => <span key={f} className={solo ? 'h-8 w-5' : 'h-16 w-10'} style={{ marginLeft: i ? -12 : 0 }}><CartaDalFoglio mazzo={m} faccia={f} /></span>)}
  </span>
)

const dove = (a: Achievement) => (a.game ? GAME_NAMES[a.game].classic : 'Generale')
function Giocatore({ p, onClose, onProfilo }: { p: Profile | null; onClose: () => void; onProfilo: (p: Profile) => void }) {
  const [quali, setQuali] = useState<'sue' | 'altre' | 'mazzi'>('sue')
  const [cerca, setCerca] = useState('')
  const [scelta, setScelta] = useState<{ id: string; title: string } | null>(null)
  const { occupato, guaio, fai } = useMossa()
  useEffect(() => { setQuali('sue'); setCerca(''); setScelta(null) }, [p?.uid])
  const totali = useMemo(() => p && profileTotals(p), [p])
  if (!p) return <Modal open={false} onClose={onClose} title="">{null}</Modal>
  const ha = totali?.unlocked ?? {}
  const partite = Object.values(totali?.games ?? {}).reduce((t, g) => ({ n: t.n + (g?.played ?? 0), v: t.v + (g?.won ?? 0) }), { n: 0, v: 0 })
  const lista = ACHIEVEMENTS.filter((a) => !!ha[a.id] === (quali === 'sue') && (contiene(a.title, cerca) || contiene(dove(a), cerca)))
  const suoi = mazziDi(p)
  const mazzo = scelta?.id.startsWith(MAZZO)
  const dai = mazzo ? !suoi[scelta!.id.slice(MAZZO.length)] : quali === 'altre'
  const conferma = () => fai(async () => {
    onProfilo(await medaglia(p.uid, scelta!.id, dai))
    setScelta(null)
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={p.name}
      footer={scelta ? (
        <div className="w-full">
          <p className="mb-3 text-sm">{mazzo ? (dai ? `Dai il mazzo ${scelta.title} a ${p.name}? Lo trova nell’Armadio la prossima volta che apre il gioco.` : `Togli il mazzo ${scelta.title} a ${p.name}? Se lo sta usando torna al ${MAZZI[0].nome}.`) : dai ? `Dai «${scelta.title}» a ${p.name}?` : `Togli «${scelta.title}» a ${p.name}? Se l’aveva vinta giocando non torna da sola: gliela devi ridare tu.`} Resta scritto nel registro.</p>
          <Guaio>{guaio}</Guaio>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setScelta(null)}>Annulla</Button><Button variant={dai ? 'pieno' : 'danger'} disabled={occupato} onClick={conferma}>{dai ? 'Dai' : 'Togli'}</Button></div>
        </div>
      ) : undefined}
    >
      <div className="flex items-center gap-3">
        <Avatar name={p.name} avatar={p.avatar} size={52} />
        <p className="min-w-0 text-sm leading-snug">{partite.n} partite, {partite.v} vinte<span className="block text-muted">{Object.keys(ha).length} medaglie · visto {fa(vistoIl(p))}</span></p>
      </div>
      <Schede piccole voci={[['sue', 'Le ha'], ['altre', 'Non le ha'], ['mazzi', 'Mazzi']]} scelta={quali} onScelta={(q) => { setQuali(q); setScelta(null) }} nome="Medaglie e mazzi" className="mt-3" />
      {quali === 'mazzi' ? (
        <>
          <p className="mb-2 mt-3 text-sm text-muted">Tutti hanno il {MAZZI[0].nome}. Questi li vede solo chi li riceve da te.</p>
          <div className="grid grid-cols-3 gap-2">
            {DA_DARE.map((m) => (
              <button key={m.id} aria-pressed={scelta?.id === MAZZO + m.id} onClick={() => setScelta({ id: MAZZO + m.id, title: m.nome })} className={`flex flex-col items-center gap-2 rounded-xl px-1 py-3 text-center text-sm leading-tight ${scelta?.id === MAZZO + m.id ? 'bg-mio/20 ring-2 ring-mio' : 'bg-fondo-950/40 hover:bg-white/5'}`}>
                <FaccePiccole m={m} spento={!suoi[m.id]} />
                <b>{m.nome}</b>
                <span className={`text-xs ${suoi[m.id] ? 'text-mio' : 'text-muted'}`}>{suoi[m.id] ? 'Ce l’ha' : 'Non ce l’ha'}</span>
              </button>
            ))}
          </div>
        </>
      ) : <>
      <input type="search" value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="Cerca una medaglia o un gioco" aria-label="Cerca una medaglia" className={`${CAMPO} my-2`} />
      <ul>
        {lista.map((a) => (
          <li key={a.id}>
            <button aria-pressed={scelta?.id === a.id} onClick={() => setScelta(a)} className={`flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left ${scelta?.id === a.id ? 'bg-mio/20' : 'hover:bg-white/5'}`}>
              <Medal id={a.id} size={40} locked={dai} />
              <span className="min-w-0 flex-1 leading-tight"><b className="block text-sm">{a.title}</b><span className="block text-xs text-muted">{dove(a)} · {a.text}</span></span>
            </button>
          </li>
        ))}
      </ul>
      {!lista.length && <p className="py-6 text-center text-sm text-muted">{cerca ? 'Nessuna con questo nome.' : dai ? 'Le ha tutte.' : 'Non ne ha ancora.'}</p>}
      </>}
    </Modal>
  )
}

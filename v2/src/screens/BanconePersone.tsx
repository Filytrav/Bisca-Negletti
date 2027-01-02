import { ChevronRight, KeyRound, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useBar } from '../core/bar'
import { GAME_NAMES } from '../core/brand'
import { DA_DARE, MAZZI, type Mazzo } from '../core/mazzi'
import { NICK_OGNI } from '../core/vetrina'
import { ACHIEVEMENTS, type Achievement } from '../core/stats'
import { blocca, bloccato, cancellaProfilo, imponiNick, invita, invitati, mazziDi, MAZZO, medaglia, nickImposto, nickLibero, togliInvito, ultimoNick, vistoIl, type Invitato } from '../online/bancone'
import { CAPO, PROTETTI } from '../online/capo'
import { conChiavi, creaAdmin, daiChiavi, spegniBancone, togliChiavi, type ConChiavi } from '../online/chiavi'
import { SOLO } from '../online/config'
import { chiaveInvito, getFbAuth, validNick } from '../online/firebase'
import { nickPreso } from '../online/nick'
import { overall, profileTotals, type Profile } from '../online/profiles'
import { Medal } from '../play/common'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CartaDalFoglio } from '../ui/CartaDalFoglio'
import { Toggle } from '../ui/Controlli'
import { CAMPO } from '../ui/FormAccount'
import { Modal } from '../ui/Modal'
import { Schede } from '../ui/Schede'
import { Panel } from '../ui/Screen'
import { Attesa, fa, Guaio, useMossa } from './Bancone'
import { scaricaCopia } from './scaricaCopia'

const contiene = (testo: string, cerca: string) => testo.toLowerCase().includes(cerca.trim().toLowerCase())
/** quanti giocatori si vedono prima di cercare */
const PRIMI = 20

export function Persone({ profili, onProfilo, onTolto }: { profili: Profile[] | null; onProfilo: (p: Profile) => void; onTolto: (uid: string) => void }) {
  const [cerca, setCerca] = useState('')
  const [chi, setChi] = useState<string | null>(null)
  /** sale quando le chiavi cambiano: l'elenco si rilegge */
  const [chiavi, setChiavi] = useState(0)
  const [pulisco, setPulisco] = useState(false)
  const trovati = useMemo(() => (profili ?? []).filter((p) => contiene(p.name, cerca)).map((p) => ({ p, visto: vistoIl(p) })).sort((a, b) => b.visto - a.visto), [profili, cerca])
  if (!profili) return <Attesa />
  if (pulisco) return <Pulizia profili={profili} onTolto={onTolto} onFine={() => setPulisco(false)} />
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
        <Button size="sm" variant="outline" className="mt-4" icon={<Trash2 size={16} />} onClick={() => setPulisco(true)}>Cancella profili</Button>
      </Panel>
      <Chiavi versione={chiavi} />
      <Giocatore p={profili.find((p) => p.uid === chi) ?? null} onClose={() => setChi(null)} onProfilo={onProfilo} doppio={(p) => profili.filter((q) => chiaveInvito(q.name) === chiaveInvito(p.name)).length > 1} onChiavi={() => setChiavi((n) => n + 1)} />
    </div>
  )
}

/** partite di ogni tipo, anche coi bot */
const partiteDi = (p: Profile) => Object.values(profileTotals(p)?.games ?? {}).reduce((t, g) => t + (g?.played ?? 0), 0)
const quantePartite = (n: number) => (n === 1 ? '1 partita' : `${n} partite`)

/** Si spuntano i profili che non servono e si cancellano insieme. Quelli veri della crew e chi ha le chiavi non si possono spuntare. */
function Pulizia({ profili, onTolto, onFine }: { profili: Profile[]; onTolto: (uid: string) => void; onFine: () => void }) {
  const [scelti, setScelti] = useState<ReadonlySet<string>>(new Set())
  /** finché non si sa chi ha le chiavi non si spunta nessuno */
  const [salvi, setSalvi] = useState<ReadonlySet<string> | null>(null)
  const [chiedo, setChiedo] = useState(false)
  const [copiata, setCopiata] = useState('')
  const [tolti, setTolti] = useState(0)
  const elenco = useMossa(), copia = useMossa(), via = useMossa()
  const { fai } = elenco
  useEffect(() => void fai(async () => setSalvi(new Set([...PROTETTI, getFbAuth().currentUser?.uid ?? '', ...(await conChiavi()).map((c) => c.uid)]))), [fai])
  const righe = useMemo(() => profili.map((p) => ({ p, visto: vistoIl(p), n: partiteDi(p) })).sort((a, b) => a.p.name.localeCompare(b.p.name) || b.visto - a.visto), [profili])
  const quali = righe.filter(({ p }) => scelti.has(p.uid))
  const spunta = (uid: string) => {
    const s = new Set(scelti)
    if (!s.delete(uid)) s.add(uid)
    setScelti(s)
    setTolti(0)
  }
  const cancella = async () => {
    let fatti = 0
    // uno alla volta: se la rete cade a metà, quelli già tolti escono dall'elenco e gli altri restano spuntati
    const ok = await via.fai(async () => {
      for (const { p } of quali) {
        await cancellaProfilo(p.uid, p.name)
        fatti++
        setScelti((s) => new Set([...s].filter((x) => x !== p.uid)))
        onTolto(p.uid)
      }
    })
    setTolti(fatti)
    if (ok) setChiedo(false)
  }
  return (
    <Panel>
      <h2 className="font-display text-xl">Cancella profili</h2>
      <p className="mb-3 mt-1 text-sm text-muted">Spunta quelli che non servono. Se un nick c’è più volte, guarda partite e ultima visita.</p>
      {tolti > 0 && <p role="status" className="mb-3 text-sm text-oro">{tolti === 1 ? 'Un profilo cancellato.' : `${tolti} profili cancellati.`}</p>}
      <ul className="space-y-1.5">
        {righe.map(({ p, visto, n }) => {
          const salvo = salvi?.has(p.uid)
          return (
            <li key={p.uid}>
              <label className={`voce-pausa flex min-h-13 w-full items-center gap-3 rounded-xl px-3 py-1.5 ${salvo ? 'opacity-60' : 'cursor-pointer'}`}>
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--color-suo)]" checked={scelti.has(p.uid)} disabled={!salvi || salvo} onChange={() => spunta(p.uid)} />
                <Avatar name={p.name} avatar={p.avatar} size={38} />
                <span className="min-w-0 flex-1 leading-tight"><b className="block truncate">{p.name}</b><span className="text-xs text-muted">{quantePartite(n)} · {fa(visto)}{salvo ? ' · protetto' : ''}</span></span>
              </label>
            </li>
          )
        })}
      </ul>
      <Guaio>{elenco.guaio}</Guaio>
      <div className="sticky bottom-2 mt-4 flex justify-end gap-2 rounded-xl bg-fondo-950/90 p-2">
        <Button variant="outline" onClick={onFine}>Fine</Button>
        <Button variant="danger" disabled={!quali.length} onClick={() => { setCopiata(''); setTolti(0); setChiedo(true) }}>{quali.length ? `Cancella (${quali.length})` : 'Cancella'}</Button>
      </div>
      <Modal open={chiedo} onClose={() => { if (!via.occupato) setChiedo(false) }} title={quali.length === 1 ? 'Cancello questo profilo?' : `Cancello ${quali.length} profili?`} footer={<><Button variant="outline" disabled={via.occupato} onClick={() => setChiedo(false)}>Annulla</Button><Button variant="danger" disabled={via.occupato || copia.occupato} onClick={() => void cancella()}>{via.occupato ? 'Cancello…' : 'Cancella per sempre'}</Button></>}>
        <ul className="max-h-48 overflow-auto rounded-xl bg-fondo-950/50 px-3 py-2 text-sm">
          {quali.map(({ p, visto, n }) => <li key={p.uid} className="py-0.5"><b>{p.name}</b> <span className="text-muted">· {quantePartite(n)} · {fa(visto)}</span></li>)}
        </ul>
        <p className="mt-3 text-sm">Spariscono progressi, medaglie e posto in classifica. <b>Non si torna indietro.</b></p>
        <p className="mt-2 text-sm text-muted">Chi ha un account può ancora entrare col suo nick. Se riapre il gioco da un dispositivo già usato, il profilo ricompare.</p>
        <Button size="sm" variant="outline" className="mt-3" disabled={copia.occupato || via.occupato} onClick={() => void copia.fai(async () => setCopiata(await scaricaCopia()))}>{copia.occupato ? 'Preparo la copia…' : 'Scarica prima una copia'}</Button>
        {copiata && <p role="status" className="mt-2 text-sm">{copiata}</p>}
        <Guaio>{copia.guaio || via.guaio}</Guaio>
      </Modal>
    </Panel>
  )
}

/** chi può aprire questa pagina. Le chiavi le dà e le toglie solo il primo, dalla scheda di un giocatore */
function Chiavi({ versione }: { versione: number }) {
  const primo = useBar((s) => s.primo)
  const [lista, setLista] = useState<ConChiavi[] | null>(null)
  const [spengo, setSpengo] = useState(false)
  const [creo, setCreo] = useState(false)
  const { occupato, guaio, fai } = useMossa()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void fai(async () => setLista(await conChiavi())), [versione])
  return (
    <Panel>
      <h2 className="font-display text-xl">Chi ha le chiavi del bancone</h2>
      <p className="mb-3 mt-1 text-sm text-muted">{primo ? 'Per darle a un altro account aprilo dall’elenco dei giocatori, scheda Account. Le puoi togliere quando vuoi.' : 'Le dà e le toglie solo il primo account.'}</p>
      <ul>
        {lista?.map((x) => (
          <li key={x.uid} className="flex min-h-11 items-center gap-3 border-t border-filo/20">
            <KeyRound size={16} className="shrink-0 text-oro" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{x.nome}{x.solo && <span className="text-xs text-muted"> · solo bancone</span>}</span>
            {primo && <Button size="sm" variant="outline" disabled={occupato} onClick={() => void fai(async () => { await togliChiavi(x.uid, x.nome ?? ''); setLista(await conChiavi()) })}>Togli</Button>}
          </li>
        ))}
      </ul>
      {lista && !lista.length && <p className="text-sm">{primo ? 'Solo tu, con questo account.' : 'Nessun altro.'}</p>}
      {primo && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setCreo(true)}>Crea un account solo per il bancone</Button>
          {!!lista?.length && <Button size="sm" variant="outline" onClick={() => setSpengo(true)}>Spegni il bancone su questo account</Button>}
        </div>
      )}
      {creo && <CreaAdmin onClose={() => setCreo(false)} onFatto={() => void fai(async () => setLista(await conChiavi()))} />}
      <Guaio>{guaio}</Guaio>
      <Modal open={spengo} onClose={() => setSpengo(false)} title="Spengo il bancone qui?" footer={<><Button variant="outline" onClick={() => setSpengo(false)}>Annulla</Button><Button disabled={occupato} onClick={() => void fai(() => spegniBancone(true))}>Spegni</Button></>}>
        <p className="text-sm">Con questo account giochi come tutti: niente pagina, e vedi solo i mazzi che hai avuto. Prima controlla di riuscire a entrare con l’altro. Si riaccende da Impostazioni, Account.</p>
      </Modal>
    </Panel>
  )
}

/** nick e password di un account nuovo che apre solo questa pagina */
function CreaAdmin({ onClose, onFatto }: { onClose: () => void; onFatto: () => void }) {
  const [nick, setNick] = useState('')
  const [password, setPassword] = useState('')
  const [no, setNo] = useState('')
  const [fatto, setFatto] = useState(false)
  const { occupato, guaio, fai } = useMossa()
  const crea = () => fai(async () => {
    setNo('')
    const male = await creaAdmin(nick, password)
    if (male) return setNo(male)
    setFatto(true)
    onFatto()
  })
  return (
    <Modal open onClose={onClose} title={fatto ? 'Account pronto' : 'Account solo per il bancone'}>
      {fatto ? (
        <>
          <p className="text-sm">Per usarlo: Impostazioni, Account, “Entra con un altro account”, poi nick <b>{nick.trim()}</b> e la password che hai scelto. Si apre direttamente questa pagina, senza il gioco.</p>
          <p className="mt-2 text-sm text-oro">Segnati la password adesso: da qui non si può rileggere. Appena entri, crea anche il codice di recupero, da “Guarda il gioco”, Impostazioni, Account.</p>
          <div className="mt-4 flex justify-end"><Button onClick={onClose}>Va bene</Button></div>
        </>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!occupato) void crea() }}>
          <p className="text-sm text-muted">Non gioca, non sta in classifica e non si trova tra gli amici. Il tuo account resta com’è.</p>
          <input value={nick} onChange={(e) => { setNick(e.target.value); setNo('') }} maxLength={16} autoComplete="off" placeholder="Nick" aria-label="Nick dell’account nuovo" className={CAMPO} />
          <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setNo('') }} autoComplete="new-password" placeholder="Password, almeno 6 caratteri" aria-label="Password dell’account nuovo" className={CAMPO} />
          <Guaio>{no || guaio}</Guaio>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Annulla</Button><Button type="submit" disabled={occupato || nick.trim().length < 3 || password.length < 6}>{occupato ? 'Lo creo…' : 'Crea'}</Button></div>
        </form>
      )}
    </Modal>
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
            <button aria-label={`Togli ${x.nome}`} disabled={occupato} onClick={() => void fai(async () => { await togliInvito(x.chiave, x.nome); setLista(await invitati()) })} className="flex h-10 w-10 items-center justify-center text-muted hover:text-text"><X size={18} /></button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Tu e quelli scritti dentro al gioco entrate sempre, e qui non ci siete. Chi togli resta fuori dalla prossima volta che apre il gioco.</p>
      <Guaio>{guaio}</Guaio>
    </Panel>
  )
}

/** tre carte del mazzo, o una sola */
export const FaccePiccole = ({ m, spento, solo }: { m: Mazzo; spento?: boolean; solo?: boolean }) => (
  <span className={`flex shrink-0 justify-center ${solo ? 'w-8' : ''} ${spento ? 'opacity-45' : ''}`}>
    {(solo ? ['D10'] : ['D10', 'C8', 'Q-h']).map((f, i) => <span key={f} className={solo ? 'h-8 w-5' : 'h-16 w-10'} style={{ marginLeft: i ? -12 : 0 }}><CartaDalFoglio mazzo={m} faccia={f} /></span>)}
  </span>
)

const dove = (a: Achievement) => (a.game ? GAME_NAMES[a.game].classic : 'Generale')
function Giocatore({ p, onClose, onProfilo, doppio, onChiavi }: { p: Profile | null; onClose: () => void; onProfilo: (p: Profile) => void; /** ce n'è più d'uno con questo nick */ doppio: (p: Profile) => boolean; onChiavi: () => void }) {
  const [quali, setQuali] = useState<'sue' | 'altre' | 'mazzi' | 'account'>('sue')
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
          <p className="mb-3 text-sm">{mazzo ? (dai ? `Dai il mazzo ${scelta.title} a ${p.name}? Lo trova nell’Armadio la prossima volta che apre il gioco.` : `Togli il mazzo ${scelta.title} a ${p.name}? Se lo sta usando torna al ${MAZZI[0].nome}.`) : dai ? `Dai «${scelta.title}» a ${p.name}?` : `Togli «${scelta.title}» a ${p.name}? Se l’aveva vinta giocando non torna da sola: gliela devi ridare tu.`} Resta scritto nel Registro.</p>
          <Guaio>{guaio}</Guaio>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setScelta(null)}>Annulla</Button><Button variant={dai ? 'pieno' : 'danger'} disabled={occupato} onClick={conferma}>{dai ? 'Dai' : 'Togli'}</Button></div>
        </div>
      ) : undefined}
    >
      <div className="flex items-center gap-3">
        <Avatar name={p.name} avatar={p.avatar} size={52} />
        <p className="min-w-0 text-sm leading-snug">{partite.n} partite, {partite.v} vinte<span className="block text-muted">{Object.keys(ha).length} medaglie · visto {fa(vistoIl(p))}</span></p>
      </div>
      <Schede piccole voci={[['sue', 'Le ha'], ['altre', 'Non le ha'], ['mazzi', 'Mazzi'], ['account', 'Account']]} scelta={quali} onScelta={(q) => { setQuali(q); setScelta(null) }} nome="Medaglie, mazzi, account" className="mt-3" />
      {quali === 'account' ? (
        <DiAccount key={p.uid} p={p} doppio={doppio(p)} onChiavi={onChiavi} onNome={(name) => onProfilo({ ...p, name })} />
      ) : quali === 'mazzi' ? (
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

/** il nick, il blocco e, per il primo, le chiavi del bancone */
function DiAccount({ p, doppio, onChiavi, onNome }: { p: Profile; doppio: boolean; onChiavi: () => void; onNome: (nome: string) => void }) {
  const primo = useBar((s) => s.primo)
  const ogni = useBar((s) => s.nickOgni) ?? NICK_OGNI
  const [ultimo, setUltimo] = useState<number | null>(null)
  const [ha, setHa] = useState<boolean | null>(null)
  /** tutti quelli con le chiavi non si bloccano */
  const [conLeChiavi, setConLeChiavi] = useState(true)
  const [solo, setSolo] = useState(false)
  /** il nick deciso da qui, che il suo gioco non ha ancora preso */
  const [imposto, setImposto] = useState<string | null>(null)
  const [nuovo, setNuovo] = useState('')
  const [no, setNo] = useState('')
  const [fermo, setFermo] = useState<boolean | null>(null)
  const [blocco, setBlocco] = useState(false)
  const [chiedo, setChiedo] = useState(false)
  const nick = useMossa(), chiavi = useMossa(), online = useMossa()
  const suo = p.uid === getFbAuth().currentUser?.uid
  useEffect(() => {
    void nick.fai(async () => {
      setUltimo(await ultimoNick(p.uid))
      setImposto(await nickImposto(p.uid))
    })
    void online.fai(async () => {
      const x = p.uid === CAPO || (await conChiavi()).some((c) => c.uid === p.uid)
      setHa(x)
      setConLeChiavi(x)
      setFermo(await bloccato(p.uid))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.uid])
  const quando = ultimo ? ultimo + ogni * 86_400_000 : 0
  const dai = (si: boolean) => chiavi.fai(async () => {
    await (si ? daiChiavi(p.uid, p.name, solo) : togliChiavi(p.uid, p.name))
    setHa(si)
    setConLeChiavi(si)
    setChiedo(false)
    onChiavi()
  })
  const imponi = () => nick.fai(async () => {
    const nome = nuovo.trim()
    setNo('')
    const male = validNick(nome) ?? (nome === p.name ? 'È già il suo nick' : await nickPreso(nome, p.uid))
    if (male) return setNo(male)
    await imponiNick(p.uid, p.name, nome)
    setImposto(nome)
    setNuovo('')
    onNome(nome)
  })
  return (
    <div className="space-y-5 pt-4">
      <div>
        <h3 className="font-display">Nick</h3>
        <p className="mt-1 text-sm text-muted">{quando > Date.now() ? `Può ricambiarlo dal ${new Date(quando).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}.` : 'Lo può cambiare quando vuole.'}</p>
        {quando > Date.now() && <Button size="sm" variant="outline" className="mt-2" disabled={nick.occupato} onClick={() => void nick.fai(async () => { await nickLibero(p.uid, p.name); setUltimo(null) })}>Faglielo cambiare subito</Button>}
        {!suo && p.uid !== CAPO && (imposto ? (
          <div className="mt-3 rounded-xl bg-fondo-950/50 p-3">
            <p className="text-sm">Il nuovo nick è <b>{imposto}</b>: in classifica si vede già, il suo gioco lo prende la prossima volta che lo apre.</p>
            <Button size="sm" variant="outline" className="mt-2" disabled={nick.occupato} onClick={() => void nick.fai(async () => { await imponiNick(p.uid, p.name, null); setImposto(null) })}>Lascia stare</Button>
          </div>
        ) : (
          <form className="mt-3" onSubmit={(e) => { e.preventDefault(); if (nuovo.trim() && !nick.occupato) void imponi() }}>
            <p className="mb-1.5 text-sm text-muted">Se il nick è brutto o offende, glielo cambi tu:</p>
            <div className="flex gap-2">
              <input value={nuovo} onChange={(e) => { setNuovo(e.target.value); setNo('') }} maxLength={16} autoComplete="off" placeholder="Nick nuovo" aria-label="Nick nuovo" className={`${CAMPO} min-w-0`} />
              <Button type="submit" className="h-12! shrink-0" disabled={!nuovo.trim() || nick.occupato}>Cambia</Button>
            </div>
          </form>
        ))}
        <Guaio>{no || nick.guaio}</Guaio>
      </div>
      {!suo && (fermo || (fermo === false && !conLeChiavi)) && (
        <div>
          <h3 className="font-display">Gioco online</h3>
          <p className="mt-1 text-sm text-muted">{fermo ? 'Bloccato: non entra nelle stanze e nei tornei. Coi bot gioca, e i suoi progressi restano.' : 'Se lo blocchi non entra più in stanze e tornei. Coi bot gioca ancora, e non perde niente. Può sempre rifarsi un account nuovo: per quello non c’è rimedio.'}</p>
          {!blocco && <Button size="sm" variant={fermo ? 'outline' : 'danger'} className="mt-2" disabled={online.occupato} onClick={() => (fermo ? void online.fai(async () => { await blocca(p.uid, p.name, false); setFermo(false) }) : setBlocco(true))}>{fermo ? 'Sblocca' : 'Blocca'}</Button>}
          {blocco && (
            <div className="mt-3 rounded-xl border border-suo/50 bg-fondo-950/50 p-3">
              <p className="text-sm">Blocchi <b>{p.name}</b>? Se sta giocando finisce la partita, poi basta. Lo sblocchi quando vuoi.</p>
              <div className="mt-2 flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setBlocco(false)}>Annulla</Button><Button size="sm" variant="danger" disabled={online.occupato} onClick={() => void online.fai(async () => { await blocca(p.uid, p.name, true); setFermo(true); setBlocco(false) })}>Blocca</Button></div>
            </div>
          )}
          <Guaio>{online.guaio}</Guaio>
        </div>
      )}
      {primo && p.uid !== CAPO && (
        <div>
          <h3 className="font-display">Chiavi del bancone</h3>
          <p className="mt-1 text-sm text-muted">{ha ? 'Ce le ha: apre questa pagina e può fare tutto quello che fai tu, tranne dare le chiavi.' : 'Non le ha. Con le chiavi apre questa pagina e fa tutto quello che fai tu, tranne dare le chiavi ad altri.'}</p>
          {ha === false && doppio && <p className="mt-2 text-sm text-oro">Attento: c’è più di un giocatore con questo nick. Guarda partite e ultima visita qui sopra per capire se è quello giusto.</p>}
          {ha !== null && !chiedo && !fermo && <Button size="sm" variant={ha ? 'danger' : 'outline'} className="mt-2" disabled={chiavi.occupato} onClick={() => (ha ? void dai(false) : setChiedo(true))}>{ha ? 'Togli le chiavi' : 'Dai le chiavi'}</Button>}
          {chiedo && (
            <div className="mt-3 rounded-xl border border-oro/50 bg-fondo-950/50 p-3">
              <p className="text-sm">Dai le chiavi a <b>{p.name}</b>? Vedrà segnalazioni, stanze e profili di tutti.</p>
              <div className="mt-3"><Toggle nome="Solo per il bancone" label={<span className="text-sm leading-tight">Solo per il bancone<span className="block text-xs text-muted">Apre direttamente questa pagina, senza il gioco, e sparisce da classifiche e ricerche</span></span>} checked={solo} onChange={setSolo} /></div>
              <div className="mt-2 flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setChiedo(false)}>Annulla</Button><Button size="sm" disabled={chiavi.occupato} onClick={() => void dai(true)}>Dai le chiavi</Button></div>
            </div>
          )}
          <Guaio>{chiavi.guaio}</Guaio>
        </div>
      )}
    </div>
  )
}

import clsx from 'clsx'
import { AlertTriangle, ChevronRight, DoorOpen, ExternalLink, Flag, Gamepad2, LogOut, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { AVVISO_MAX, useBar, useGuarda } from '../core/bar'
import { GAME_NAMES } from '../core/brand'
import { sfx } from '../core/fx'
import { chiudiBar, chiudiStanze, giocatori, mandaAvviso, numeri, segnalazioni, senzaPermesso, stanze, togliAvviso, type Numeri, type StanzaVista, type Voce } from '../online/bancone'
import { firebaseConfig } from '../online/config'
import { spegniBancone } from '../online/chiavi'
import type { Profile } from '../online/profiles'
import { esci, startSync } from '../online/sync'
import { Button } from '../ui/Button'
import { Seg, Toggle } from '../ui/Controlli'
import { CAMPO } from '../ui/FormAccount'
import { Modal } from '../ui/Modal'
import { Schede } from '../ui/Schede'
import { Panel, Screen } from '../ui/Screen'
import { Vuoto } from '../ui/Vuoto'
import { Eventi } from './BanconeEventi'
import { Persone } from './BanconePersone'
import { Segnalazioni } from './BanconeSegnalazioni'
import { Registro } from './BanconeRegistro'
import { Testi } from './BanconeTesti'
import { Vetrina } from './BanconeVetrina'

const SCHEDE = [['oggi', 'Oggi'], ['segnalazioni', 'Segnalazioni'], ['stanze', 'Stanze'], ['persone', 'Persone'], ['vetrina', 'Vetrina'], ['eventi', 'Eventi'], ['avvisi', 'Avvisi'], ['testi', 'Testi'], ['registro', 'Registro']] as const
type Scheda = (typeof SCHEDE)[number][0]
/** quanti possono stare collegati insieme col Firebase gratuito */
const LIMITE = 100

/** quanto tempo fa, in parole */
export function fa(t: number, ora = Date.now()) {
  if (!t) return 'non si sa quando'
  const min = Math.round((ora - t) / 60_000)
  if (min < 1) return 'adesso'
  if (min < 60) return `${min} min fa`
  const ore = Math.round(min / 60)
  if (ore < 24) return ore === 1 ? 'un’ora fa' : `${ore} ore fa`
  const giorni = Math.round(ore / 24)
  return giorni === 1 ? 'ieri' : `${giorni} giorni fa`
}
export const errore = (e: unknown) => (senzaPermesso(e) ? 'Firebase ha detto no: controlla che le regole nuove siano incollate' : 'Non è andata: controlla la rete e riprova')

/** una mossa che va in rete: tasto spento mentre va, e se non riesce lo dice */
export function useMossa() {
  const [occupato, setOccupato] = useState(false)
  const [guaio, setGuaio] = useState('')
  const fai = useCallback(async (cosa: () => Promise<unknown>) => {
    setOccupato(true)
    setGuaio('')
    try {
      await cosa()
      return true
    } catch (e) {
      console.error(e)
      setGuaio(errore(e))
      return false
    } finally {
      setOccupato(false)
    }
  }, [])
  return { occupato, guaio, fai }
}
export const Guaio = ({ children }: { children: string }) => (children ? <p role="alert" className="mt-3 text-sm text-suo">{children}</p> : null)

/** Dietro al bancone: la pagina di chi tiene il gioco. Agli altri si mostra come se non ci fosse (e i dati li rifiuta Firebase). */
export default function Bancone({ altrimenti }: { altrimenti: React.ReactNode }) {
  const capo = useBar((s) => s.capo)
  const primo = useBar((s) => s.primo)
  const solo = useBar((s) => s.solo)
  const [saputo, setSaputo] = useState(false)
  // `capo` lo mette online/sync appena si sa chi è entrato: finché non si sa, non si dice né sì né no
  useEffect(() => {
    let via = false
    startSync().catch(() => {}).then(() => setTimeout(() => !via && setSaputo(true), 1500))
    return () => {
      via = true
    }
  }, [])
  // il primo che l'ha spento sul suo account lo riaccende da qui o dalle Impostazioni
  if (!capo && primo) return <Screen title="Dietro al bancone" back="/impostazioni"><div className="mx-auto max-w-2xl"><Riaccendi /></div></Screen>
  if (!capo) return saputo && !solo ? altrimenti : <Screen title="Un attimo…" back={solo ? undefined : '/impostazioni'}><div className="h-40" /></Screen>
  return <Dentro />
}

/** il bancone è spento sull'account del primo: solo lui vede questo riquadro */
export function Riaccendi() {
  const { occupato, guaio, fai } = useMossa()
  return (
    <Panel>
      <h2 className="font-display text-xl">Il bancone qui è spento</h2>
      <p className="mb-3 mt-1 text-sm text-muted">Con questo account giochi come gli altri. Lo gestisce chi ha le chiavi, e tu lo riaccendi quando vuoi.</p>
      <Button size="sm" disabled={occupato} onClick={() => void fai(() => spegniBancone(false))}>Riaccendi il bancone</Button>
      <Guaio>{guaio}</Guaio>
    </Panel>
  )
}

function Dentro() {
  const solo = useBar((s) => s.solo)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const scheda: Scheda = SCHEDE.find(([id]) => id === params.get('scheda'))?.[0] ?? 'oggi'
  const vai = (id: Scheda) => { sfx('tap'); setParams(id === 'oggi' ? {} : { scheda: id }, { replace: true }) }
  const [profili, setProfili] = useState<Profile[] | null>(null)
  const [voci, setVoci] = useState<Voce[] | null>(null)
  const [aperte, setAperte] = useState<StanzaVista[] | null>(null)
  const [conti, setConti] = useState<Numeri | null>(null)
  const { occupato, guaio, fai } = useMossa()
  const carica = useCallback(
    () =>
      fai(async () => {
        const gente = giocatori()
        await Promise.all([
          gente.then(setProfili),
          gente.then(segnalazioni).then(setVoci),
          stanze().then(setAperte),
          numeri().then(setConti),
        ])
      }),
    [fai],
  )
  useEffect(() => void carica(), [carica])

  return (
    <Screen
      title="Dietro al bancone"
      back={solo ? undefined : '/impostazioni'}
      actions={<div className="flex gap-2">
        {solo && <button className="tondo" aria-label="Guarda il gioco" title="Guarda il gioco" onClick={() => { sfx('tap'); useGuarda.setState({ si: true }); navigate('/') }}><Gamepad2 size={18} /></button>}
        {solo && <button className="tondo" aria-label="Esci dall’account" title="Esci" disabled={occupato} onClick={() => { sfx('tap'); void fai(async () => { if (!(await esci())) throw new Error('non salvato'); navigate('/impostazioni?scheda=account') }) }}><LogOut size={18} /></button>}
        <button className="tondo" aria-label="Aggiorna" disabled={occupato} onClick={() => { sfx('tap'); void carica() }}><RefreshCw size={18} className={occupato ? 'animate-spin' : ''} /></button>
      </div>}
    >
      <div className={clsx('mx-auto w-full', scheda === 'eventi' ? 'max-w-5xl' : 'max-w-2xl')}>
        <Schede voci={SCHEDE} scelta={scheda} onScelta={vai} nome="Sezioni del bancone" file className="mx-auto mb-4 max-w-3xl sm:flex-wrap sm:justify-center" />
        {guaio && <Panel className="mb-4 flex items-start gap-3"><AlertTriangle size={20} className="mt-0.5 shrink-0 text-suo" /><p className="text-sm">{guaio}</p></Panel>}
        {scheda === 'oggi' && <Oggi conti={conti} aperte={aperte} voci={voci} vai={vai} />}
        {scheda === 'segnalazioni' && <Segnalazioni voci={voci} onVoci={setVoci} />}
        {scheda === 'stanze' && <Stanze lista={aperte} onLista={setAperte} />}
        {scheda === 'persone' && <Persone profili={profili} onProfilo={(p) => setProfili((l) => l?.map((x) => (x.uid === p.uid ? p : x)) ?? null)} onTolto={(uid) => setProfili((l) => l?.filter((x) => x.uid !== uid) ?? null)} />}
        {scheda === 'vetrina' && <Vetrina />}
        {scheda === 'eventi' && <Eventi />}
        {scheda === 'avvisi' && <Avvisi />}
        {scheda === 'testi' && <Testi />}
        {scheda === 'registro' && <Registro profili={profili} />}
      </div>
    </Screen>
  )
}

export const Attesa = () => <p className="py-10 text-center text-sm text-muted">Un attimo, guardo…</p>

/* ---------------- Oggi ---------------- */
function Oggi({ conti, aperte, voci, vai }: { conti: Numeri | null; aperte: StanzaVista[] | null; voci: Voce[] | null; vai: (s: Scheda) => void }) {
  const chiuso = useBar((s) => !!s.chiuso)
  const nuove = voci?.filter((v) => !v.risolta && v.tipo === 'segnalazione').length ?? 0
  const errori = voci?.filter((v) => !v.risolta && v.tipo === 'errore').length ?? 0
  const ferme = aperte?.filter((s) => s.ferma).length ?? 0
  const oggi = conti?.giorni.at(-1)
  const massimo = Math.max(1, ...(conti?.giorni.map((g) => g.online + g.qui) ?? []))
  const quota = conti ? Math.min(1, conti.inLinea / LIMITE) : 0
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Numero n={conti?.inLinea}>in linea ora</Numero>
        <Numero n={aperte?.filter((s) => s.stato !== 'avanzo' && !s.ferma).length}>stanze vive</Numero>
        <Numero n={oggi && oggi.online + oggi.qui}>partite oggi</Numero>
      </div>
      {(chiuso || nuove > 0 || errori > 0 || ferme > 0) && (
        <div className="space-y-2">
          {chiuso && <Cosa icona={<DoorOpen size={18} />} onClick={() => vai('avvisi')} tasto="Riapri">Il bar è chiuso: non si aprono stanze nuove</Cosa>}
          {nuove > 0 && <Cosa icona={<Flag size={18} />} onClick={() => vai('segnalazioni')} tasto="Guarda">{nuove === 1 ? 'Una segnalazione da guardare' : `${nuove} segnalazioni da guardare`}</Cosa>}
          {errori > 0 && <Cosa icona={<AlertTriangle size={18} />} onClick={() => vai('segnalazioni')} tasto="Guarda">{errori === 1 ? 'Un errore del gioco' : `${errori} errori del gioco`}</Cosa>}
          {ferme > 0 && <Cosa icona={<DoorOpen size={18} />} onClick={() => vai('stanze')} tasto="Guarda">{ferme === 1 ? 'Una stanza ferma' : `${ferme} stanze ferme`}</Cosa>}
        </div>
      )}
      <Panel>
        <h2 className="font-display text-xl">Partite negli ultimi 7 giorni</h2>
        <div className="mt-4 grid grid-cols-7 gap-1.5" role="list">
          {conti?.giorni.map((g) => {
            const n = g.online + g.qui
            return (
              <div key={g.giorno} role="listitem" aria-label={`${giorno(g.giorno)}: ${n} partite, ${g.online} online`} className="flex flex-col items-center gap-1 text-xs">
                <span className="font-cifre">{n}</span>
                <span className="flex h-24 w-full max-w-9 flex-col justify-end overflow-hidden rounded-md bg-fondo-950/60">
                  <span className="bg-oro" style={{ height: `${(g.online / massimo) * 100}%` }} />
                  <span className="bg-mio" style={{ height: `${(g.qui / massimo) * 100}%` }} />
                </span>
                <span className="text-muted">{new Date(`${g.giorno}T12:00:00Z`).toLocaleDateString('it-IT', { weekday: 'short' })}</span>
              </div>
            )
          }) ?? <div className="col-span-7"><Attesa /></div>}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-oro" />online</span>
          <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-mio" />coi bot o sullo stesso schermo</span>
        </p>
        <p className="mt-2 text-xs text-muted">Si contano dalla 2.12 in poi. Nessun nome: solo giorno e gioco.</p>
      </Panel>
      {!!conti?.giochi.length && (
        <Panel>
          <h2 className="mb-3 font-display text-xl">I giochi più fatti</h2>
          <ol className="space-y-2">
            {conti.giochi.slice(0, 5).map(([g, n]) => (
              <li key={g} className="flex items-center gap-3">
                <img src={coverUrl(g)} alt="" className="h-9 w-13 rounded-md object-cover" />
                <span className="min-w-0 flex-1 truncate">{GAME_NAMES[g].classic}</span>
                <span className="font-cifre">{n}</span>
              </li>
            ))}
          </ol>
        </Panel>
      )}
      <Panel>
        <h2 className="font-display text-xl">Limite gratis di Firebase</h2>
        <p className="mt-1 text-sm text-muted">{conti ? `Circa ${conti.inLinea} collegati su ${LIMITE} insieme` : 'Un attimo…'}</p>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-fondo-950/70" role="progressbar" aria-label="Collegati insieme" aria-valuenow={conti?.inLinea ?? 0} aria-valuemin={0} aria-valuemax={LIMITE}>
          <div className={`h-full rounded-full ${quota > 0.8 ? 'bg-suo' : 'bg-mio'}`} style={{ width: `${Math.max(quota * 100, conti?.inLinea ? 3 : 0)}%` }} />
        </div>
        <p className="mt-3 text-sm">È una stima. Il conto preciso, e il traffico del mese, li ha Firebase.</p>
        <a href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/usage`} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-sm text-mio underline">Apri i consumi su Firebase <ExternalLink size={14} /></a>
      </Panel>
    </div>
  )
}
const Numero = ({ n, children }: { n?: number; children: string }) => (
  <div className="pannello rounded-2xl px-2 py-3 text-center">
    <p className="font-display text-3xl text-oro">{n ?? '…'}</p>
    <p className="text-xs leading-tight text-muted">{children}</p>
  </div>
)
const Cosa = ({ icona, tasto, onClick, children }: { icona: React.ReactNode; tasto: string; onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} className="voce-pausa flex min-h-13 w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left">
    <span className="shrink-0 text-mio">{icona}</span>
    <span className="min-w-0 flex-1 text-sm font-semibold leading-tight">{children}</span>
    <span className="flex shrink-0 items-center gap-1 text-sm text-mio">{tasto}<ChevronRight size={16} /></span>
  </button>
)

/* ---------------- Stanze ---------------- */
const STATI = { attesa: 'In attesa', gioco: 'Si gioca', finita: 'Partita finita', avanzo: 'Resti di una stanza vecchia' } as const
function Stanze({ lista, onLista }: { lista: StanzaVista[] | null; onLista: (l: StanzaVista[]) => void }) {
  const [chiudo, setChiudo] = useState<StanzaVista | 'ferme' | null>(null)
  const { occupato, guaio, fai } = useMossa()
  if (!lista) return <Attesa />
  const ferme = lista.filter((s) => s.ferma)
  const conferma = () =>
    fai(async () => {
      if (chiudo === 'ferme') await chiudiStanze(ferme.map((s) => s.code), true)
      else if (chiudo) await chiudiStanze([chiudo.code], false)
      onLista(await stanze())
      setChiudo(null)
    })
  if (!lista.length) return <Vuoto chi="nonna">Nessuna stanza aperta. Tutto in ordine.</Vuoto>
  return (
    <div className="space-y-3">
      {ferme.length > 0 && (
        <Panel className="flex flex-wrap items-center gap-3">
          <p className="min-w-40 flex-1 text-sm">{ferme.length === 1 ? 'Una stanza è ferma' : `${ferme.length} stanze sono ferme`}: non c’è dentro nessuno da ore.</p>
          <Button size="sm" variant="danger" onClick={() => setChiudo('ferme')}>{ferme.length === 1 ? 'Chiudila' : 'Chiudile tutte'}</Button>
        </Panel>
      )}
      {lista.map((s) => (
        <div key={s.code} className="pannello flex items-center gap-3 rounded-2xl p-3">
          {s.game && GAME_NAMES[s.game] ? <img src={coverUrl(s.game)} alt="" className="h-11 w-15 shrink-0 rounded-lg object-cover max-[359px]:hidden" /> : <span className="flex h-11 w-15 shrink-0 max-[359px]:hidden items-center justify-center rounded-lg bg-fondo-950/60 text-muted"><DoorOpen size={20} /></span>}
          <div className="min-w-0 flex-1 leading-snug">
            <p className="truncate font-semibold">{s.game && GAME_NAMES[s.game] ? GAME_NAMES[s.game].classic : s.stato === 'avanzo' ? 'Stanza vecchia' : 'Gioco da scegliere'} <span className="font-cifre text-xs text-muted">{s.code}</span></p>
            <p className="text-xs text-muted">{s.nomi.join(', ') || 'Nessun nome'}</p>
            <p className="text-xs"><span className={s.ferma ? 'text-suo' : 'text-mio'}>{s.ferma ? 'Ferma' : STATI[s.stato]}</span><span className="text-muted">{s.dentro ? ` · ${s.dentro} dentro` : ' · nessuno dentro'} · {fa(s.ultima)}{s.calma ? ' · con calma' : ''}{s.lista ? ' · torneo o serata' : ''}</span></p>
          </div>
          <Button size="sm" variant="outline" className="shrink-0" onClick={() => setChiudo(s)}>Chiudi</Button>
        </div>
      ))}
      <Modal
        open={!!chiudo}
        onClose={() => setChiudo(null)}
        title={chiudo === 'ferme' ? 'Chiudo le stanze ferme?' : 'Chiudo la stanza?'}
        footer={<><Button variant="outline" onClick={() => setChiudo(null)}>Annulla</Button><Button variant="danger" disabled={occupato} onClick={conferma}>Chiudi</Button></>}
      >
        <p className="text-sm">
          {chiudo === 'ferme' ? 'Prima di buttarle le ricontrollo: se nel frattempo è entrato qualcuno, quella resta.' : chiudo?.dentro ? <><b>Dentro c’è ancora gente:</b> la partita si interrompe subito per tutti e non conta.</> : 'Sparisce per tutti, e la partita a metà non si può più riprendere.'}
        </p>
        <Guaio>{guaio}</Guaio>
      </Modal>
    </div>
  )
}

const giorno = (g: string) => new Date(`${g}T12:00:00Z`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })

/* ---------------- Avvisi ---------------- */
type Quando = 'stasera' | 'domani' | 'settimana'
/** la sera al bar finisce alle quattro di notte */
export function finoA(q: Quando, ora = new Date()) {
  const d = new Date(ora)
  if (d.getHours() >= 4) d.setDate(d.getDate() + 1)
  d.setHours(4, 0, 0, 0)
  if (q !== 'stasera') d.setDate(d.getDate() + (q === 'domani' ? 1 : 6))
  return d.getTime()
}
function Avvisi() {
  const { avviso, chiuso } = useBar()
  const [testo, setTesto] = useState('')
  const [quando, setQuando] = useState<Quando>('stasera')
  const [aperto, setAperto] = useState(false)
  const avvisi = useMossa(), bar = useMossa()
  const vivo = avviso && avviso.fino > Date.now() ? avviso : null
  return (
    <div className="space-y-4">
      <Panel>
        <h2 className="font-display text-xl">Avviso a tutti</h2>
        <p className="mb-3 mt-1 text-sm text-muted">Un biglietto attaccato al muro del menu, per chi apre il gioco.</p>
        {vivo && (
          <div className="mb-4 rounded-xl border border-oro/50 bg-fondo-950/50 p-3">
            <p className="text-xs text-muted">Si vede adesso, fino a {new Date(vivo.fino).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</p>
            <p className="mt-1 [overflow-wrap:anywhere]">{vivo.testo}</p>
            <Button size="sm" variant="outline" className="mt-2" disabled={avvisi.occupato} onClick={() => void avvisi.fai(togliAvviso)}>Togli l’avviso</Button>
          </div>
        )}
        <textarea value={testo} onChange={(e) => setTesto(e.target.value.replace(/\n/g, ' '))} maxLength={AVVISO_MAX} rows={2} placeholder="Stasera alle 21 torneo di Scopa" aria-label="Testo dell’avviso" className={`${CAMPO} h-auto! resize-none py-3`} />
        <p className="mt-1 text-right font-cifre text-xs text-muted">{testo.length} su {AVVISO_MAX}</p>
        <p className="mb-1.5 mt-2 text-sm">Si vede fino a</p>
        <Seg pieno options={[['stasera', 'Stasera'], ['domani', 'Domani'], ['settimana', '7 giorni']]} value={quando} onChange={setQuando} />
        <div className="mt-4"><Toggle nome="Anche a gioco aperto" label={<span className="leading-tight">Anche a gioco aperto<span className="block text-xs text-muted">Esce pure a chi non è nel menu, mai durante una mano</span></span>} checked={aperto} onChange={setAperto} /></div>
        <Button className="mt-4 w-full" disabled={!testo.trim() || avvisi.occupato} onClick={async () => { if (await avvisi.fai(() => mandaAvviso(testo, finoA(quando), aperto))) setTesto('') }}>{vivo ? 'Manda questo al posto dell’altro' : 'Manda l’avviso'}</Button>
        <Guaio>{avvisi.guaio}</Guaio>
      </Panel>
      <Panel>
        <h2 className="mb-3 font-display text-xl">Chiudi il bar un attimo</h2>
        <Toggle nome="Bar chiuso" label={<span className="leading-tight">{chiuso ? <b className="text-suo">Chiuso, {fa(chiuso)}</b> : 'Aperto'}<span className="block text-xs text-muted">Chi gioca finisce la partita. Nessuna stanza nuova, e agli altri si dice «Torniamo tra poco». Coi bot si gioca lo stesso.</span></span>} checked={!!chiuso} onChange={(si) => !bar.occupato && void bar.fai(() => chiudiBar(si))} />
        <Guaio>{bar.guaio}</Guaio>
      </Panel>
    </div>
  )
}

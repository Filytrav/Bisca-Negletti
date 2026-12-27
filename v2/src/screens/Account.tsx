import { Cloud, KeyRound, Link2, LogOut, RefreshCw, Trash2, Unlink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSettings } from '../core/settings'
import { SOLO } from '../online/config'
import { aggiungiPassword, confermaIdentita, getFbAuth } from '../online/firebase'
import { discordQui, dimenticaDiscord, useDiscord, vaiADiscord } from '../discord/accesso'
import { inDiscord } from '../discord/dove'
import { collegaDiscord } from '../online/conDiscord'
import { haCodice, haDiscord, nuovoCodice, scollegaDiscord } from '../online/recupero'
import { esci, refreshAccount, startSync, syncNow, useSyncStatus } from '../online/sync'
import { Button } from '../ui/Button'
import { CAMPO, CodiceNuovo, FormAccount } from '../ui/FormAccount'
import { Modal } from '../ui/Modal'
import { Panel } from '../ui/Screen'

/** da Discord si torna a questa scheda */
const QUI = '#/impostazioni?scheda=account'

type Finestra = 'codice' | 'discord' | 'password' | 'cancella' | null

/** Account e salvataggio dei progressi, nelle Impostazioni: entra, esci, codice di recupero, cancella tutto. */
export function Account() {
  const status = useSyncStatus()
  const nickname = useSettings((s) => s.nickname)
  const [apri, setApri] = useState<Finestra>(null)
  /** codice uscito creando l'account o cambiando password */
  const [nuovo, setNuovo] = useState<string | null>(null)
  const [conCodice, setConCodice] = useState<boolean | null>(null)
  const [conDiscord, setConDiscord] = useState<boolean | null>(null)
  const chiave = useDiscord((d) => d.chiave)
  const erroreDiscord = useDiscord((d) => d.errore)
  useEffect(() => {
    startSync().catch(() => {})
  }, [])
  useEffect(() => {
    setConCodice(null)
    const uid = getFbAuth().currentUser?.uid
    if (!status.account || !uid || apri || nuovo) return
    haCodice(uid).then(setConCodice, () => {})
    if (discordQui) haDiscord(uid).then(setConDiscord, () => {})
  }, [status.account, apri, nuovo])
  // tornati da Discord con l'account già aperto: manca solo la password per collegarli
  useEffect(() => {
    if (chiave && status.account && conDiscord === false) setApri('discord')
  }, [chiave, status.account, conDiscord])
  const when = status.at ? new Date(status.at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : null
  const logged = status.account ?? status.email
  return (
    <Panel>
      <h2 className="flex items-center gap-2 font-display text-lg"><Cloud className="shrink-0 text-mio" size={22} /> Account e salvataggio</h2>
      {logged ? (
        <>
          <p className="mt-2 text-sm text-muted">
            Sei collegato come <b className="break-all text-mio">{logged}</b>. Statistiche, medaglie e impostazioni si salvano da sole: entra con lo stesso account sugli altri dispositivi per ritrovarle.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {status.account ? (
              <Button size="sm" variant={conCodice === false ? undefined : 'ghost'} icon={<KeyRound size={14} />} onClick={() => setApri('codice')}>{conCodice ? 'Codice di recupero nuovo' : 'Crea il codice di recupero'}</Button>
            ) : (
              <Button size="sm" variant="ghost" icon={<KeyRound size={14} />} onClick={() => setApri('password')}>Aggiungi nick e password</Button>
            )}
            {discordQui && status.account && conDiscord !== null && (
              <Button size="sm" variant="ghost" icon={conDiscord ? <Unlink size={14} /> : <Link2 size={14} />} onClick={() => (conDiscord ? scollegaDiscord(getFbAuth().currentUser!.uid).then(() => { dimenticaDiscord(); setConDiscord(false) }, console.error) : chiave ? setApri('discord') : inDiscord ? undefined : vaiADiscord(QUI))}>{conDiscord ? 'Scollega Discord' : 'Collega Discord'}</Button>
            )}
            <Button size="sm" variant="ghost" icon={<RefreshCw size={14} className={status.state === 'syncing' ? 'animate-spin' : ''} />} onClick={() => syncNow()}>Sincronizza ora</Button>
            <Button size="sm" variant="ghost" icon={<LogOut size={14} />} onClick={() => esci().catch(console.error)}>Esci</Button>
          </div>
          <p className="mt-2 text-xs text-muted">{status.state === 'error' ? 'Errore di salvataggio, riprova' : status.state === 'syncing' ? 'Salvo…' : when ? `Salvato alle ${when}.` : ''}{conCodice === false && ' Non hai ancora un codice di recupero: se perdi la password non puoi rientrare.'}{erroreDiscord && ` ${erroreDiscord}.`}</p>
        </>
      ) : (
        <div className="mt-2 max-w-md">
          <FormAccount nickIniziale={nickname} onFatto={setNuovo} />
        </div>
      )}
      {!SOLO && <button onClick={() => setApri('cancella')} className="mt-3 flex min-h-11 items-center gap-1.5 text-sm text-suo underline"><Trash2 size={14} /> Cancella tutto</button>}

      <Modal open={!!nuovo} onClose={() => setNuovo(null)} title="Salva il codice">
        {nuovo && <CodiceNuovo codice={nuovo} onSalvato={() => setNuovo(null)} />}
      </Modal>
      <Modal open={apri === 'codice'} onClose={() => setApri(null)} title="Codice di recupero">
        <Codice onFatto={() => setApri(null)} />
      </Modal>
      <Modal open={apri === 'discord'} onClose={() => setApri(null)} title="Collega Discord">
        <Collega onFatto={() => { setApri(null); setConDiscord(true) }} />
      </Modal>
      <Modal open={apri === 'password'} onClose={() => setApri(null)} title="Nick e password">
        <Password onFatto={() => setApri(null)} />
      </Modal>
      <Modal open={apri === 'cancella'} onClose={() => setApri(null)} title="Cancella tutto">
        <Cancella />
      </Modal>
    </Panel>
  )
}

/** una richiesta alla volta, con l'errore scritto sotto */
function useProva() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const prova = async (fn: () => Promise<unknown>) => {
    setError(null)
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, prova, errore: error && <p role="alert" className="mt-2 text-sm text-suo">{error}</p> }
}

function Codice({ onFatto }: { onFatto: () => void }) {
  const [pw, setPw] = useState('')
  const [codice, setCodice] = useState<string | null>(null)
  const { busy, prova, errore } = useProva()
  if (codice) return <CodiceNuovo codice={codice} onSalvato={onFatto} />
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void prova(async () => {
          await confermaIdentita(pw)
          setCodice(await nuovoCodice(pw))
        })
      }}
    >
      <p className="mb-3 text-sm text-muted">Se perdi la password rientri con nick e codice. Per farne uno nuovo riscrivi la password: quello vecchio smette di valere.</p>
      <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete="current-password" placeholder="La tua password" aria-label="La tua password" className={CAMPO} />
      {errore}
      <Button className="mt-3 w-full" disabled={busy || !pw}>{busy ? 'Attendi…' : 'Dammi il codice'}</Button>
    </form>
  )
}

/** l'account è aperto e Discord ha detto chi sei: la password serve per chiuderla nel collegamento */
function Collega({ onFatto }: { onFatto: () => void }) {
  const [pw, setPw] = useState('')
  const { busy, prova, errore } = useProva()
  const { chi, chiave } = useDiscord()
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void prova(async () => {
          await confermaIdentita(pw)
          await collegaDiscord(chiave!, pw)
          useDiscord.setState({ chiave: null })
          onFatto()
        })
      }}
    >
      <p className="mb-3 text-sm text-muted">Dopo entri anche solo con Discord{chi ? <> (<b className="text-text">{chi.nome}</b>)</> : null}, sul sito e nelle chiamate. Se cambi password, va ricollegato.</p>
      <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete="current-password" placeholder="La tua password" aria-label="La tua password" className={CAMPO} />
      {errore}
      <Button className="mt-3 w-full" disabled={busy || !pw || !chiave}>{busy ? 'Attendi…' : 'Collega'}</Button>
    </form>
  )
}

/** chi entra con Google aggiunge nick e password allo stesso account */
function Password({ onFatto }: { onFatto: () => void }) {
  const [nick, setNick] = useState(useSettings.getState().nickname.slice(0, 16))
  const [pw, setPw] = useState('')
  const [codice, setCodice] = useState<string | null>(null)
  const { busy, prova, errore } = useProva()
  if (codice) return <CodiceNuovo codice={codice} onSalvato={onFatto} />
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void prova(async () => {
          await aggiungiPassword(nick, pw)
          await refreshAccount()
          const c = await nuovoCodice(pw).catch(() => null)
          if (c) setCodice(c)
          else onFatto()
        })
      }}
    >
      <p className="mb-3 text-sm text-muted">Servono dove Google non si apre, come nell’app per Windows. L’account resta lo stesso: puoi entrare in tutti e due i modi.</p>
      <div className="space-y-2">
        <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} autoComplete="username" placeholder="Nick" aria-label="Nick" className={CAMPO} />
        <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete="new-password" placeholder="Password (almeno 6 caratteri)" aria-label="Password" className={CAMPO} />
      </div>
      {errore}
      <Button className="mt-3 w-full" disabled={busy || nick.trim().length < 3 || pw.length < 6}>{busy ? 'Attendi…' : 'Aggiungi'}</Button>
    </form>
  )
}

const PAROLA = 'CANCELLA'

function Cancella() {
  const account = useSyncStatus((s) => s.account)
  const google = useSyncStatus((s) => !!s.email)
  const [pw, setPw] = useState('')
  const [parola, setParola] = useState('')
  const { busy, prova, errore } = useProva()
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void prova(async () => {
          const { cancellaTutto } = await import('../online/cancella')
          await cancellaTutto(pw)
          // si riparte da zero, come la prima volta
          location.hash = '#/'
          location.reload()
        })
      }}
    >
      <p className="text-sm">Spariscono per sempre {account || google ? <>l’account <b className="break-all">{account ?? 'Google del gioco'}</b>, </> : ''}profilo, progressi, medaglie, coppe, posto in classifica, amici e segnalazioni, qui e online.</p>
      <p className="mt-2 text-sm text-muted">Nei tornei già giocati il tuo posto resta, senza nome. Chi ha giocato contro di te tiene i suoi conti.</p>
      <div className="mt-3 space-y-2">
        {account && <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete="current-password" placeholder="La tua password" aria-label="La tua password" className={CAMPO} />}
        <input value={parola} onChange={(e) => setParola(e.target.value)} autoComplete="off" placeholder={`Scrivi ${PAROLA}`} aria-label={`Scrivi ${PAROLA} per confermare`} className={CAMPO} />
      </div>
      {google && !account && <p className="mt-2 text-xs text-muted">Si apre la finestra di Google, per essere sicuri che sei tu.</p>}
      {errore}
      <Button variant="danger" className="mt-3 w-full" icon={<Trash2 size={16} />} disabled={busy || parola.trim().toUpperCase() !== PAROLA || (!!account && !pw)}>{busy ? 'Cancello…' : 'Cancella tutto per sempre'}</Button>
    </form>
  )
}

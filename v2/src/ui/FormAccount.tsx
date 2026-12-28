import clsx from 'clsx'
import { Check, Copy, Gamepad2, KeyRound, LogIn, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSettings } from '../core/settings'
import { discordQui, useDiscord, vaiADiscord } from '../discord/accesso'
import { inDiscord } from '../discord/dove'
import { useVetrina } from '../core/vetrina'
import { firebaseEnabled, googleQui } from '../online/config'
import { Button } from './Button'
import { Toggle } from './Controlli'

type Pagina = 'new' | 'login' | 'recupera' | 'guest'

export const CAMPO = 'h-12 w-full rounded-xl border border-filo/50 bg-fondo-950/70 px-4 text-base text-text placeholder:text-muted/50 focus:border-mio focus:outline-none'

const TESTI: Record<Pagina, string> = {
  new: 'Scegli nick e password: ti servono per ritrovare progressi, medaglie e amici su telefono, PC e app installata.',
  login: 'Entra con nick e password: ritrovi tutto quello che hai fatto sugli altri dispositivi.',
  recupera: 'Scrivi il nick, il codice che avevi salvato e una password nuova.',
  guest: 'Giochi subito con un nick. I progressi li ritrovi solo su questo dispositivo, l’account lo puoi creare dopo dal Profilo.',
}
const TASTI = { new: ['Crea account', UserPlus], login: ['Entra', LogIn], recupera: ['Cambia password ed entra', KeyRound], guest: ['Gioca', Gamepad2] } as const

/**
 * Crea l'account, entra, rientra col codice di recupero, o gioca da ospite. Lo usano la prima schermata e le Impostazioni.
 * Firebase si carica solo quando si preme il tasto, così chi gioca da ospite non scarica l'SDK.
 */
export function FormAccount({ entra, ospite, nickIniziale = '', onFatto }: { /** parte da "Ho un account" */ entra?: boolean; /** c'è anche "Solo nick" */ ospite?: boolean; nickIniziale?: string; /** entrati. Se è uscito un codice di recupero va mostrato subito, con CodiceNuovo */ onFatto: (codice: string | null) => void }) {
  const set = useSettings((s) => s.set)
  const da = useLocation().pathname
  // gli account nuovi si possono fermare dal bancone
  const conNuovi = useVetrina().acceso('nuovi')
  const [pagina, setPagina] = useState<Pagina>(!firebaseEnabled ? 'guest' : entra || !conNuovi ? 'login' : 'new')
  const [nick, setNick] = useState(nickIniziale)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [codice, setCodice] = useState('')
  const [stay, setStay] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // appena tornati da Discord: se c'è un account collegato si entra, se no quello che si fa adesso resta collegato
  const { chi, chiave, errore } = useDiscord()
  const [nuovoDiscord, setNuovoDiscord] = useState(false)
  useEffect(() => {
    if (!chiave || nuovoDiscord) return
    setBusy(true)
    setError(null)
    import('../online/conDiscord')
      .then((m) => m.entraConDiscord(chiave))
      .then(async (dentro) => {
        if (!dentro) return setNuovoDiscord(true)
        useDiscord.setState({ chiave: null })
        const sync = await import('../online/sync')
        await sync.startSync()
        await sync.refreshAccount()
        onFatto(null)
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setBusy(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiave])
  useEffect(() => {
    if (nuovoDiscord && chi && !nick) setNick(chi.nome.slice(0, 16))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nuovoDiscord])
  /** collega a Discord l'account appena aperto. Se non riesce l'account c'è lo stesso: si collega dopo dal Profilo */
  const legaDiscord = async () => {
    if (!chiave || !nuovoDiscord) return
    await import('../online/conDiscord').then((m) => m.collegaDiscord(chiave, pw)).catch(console.error)
    useDiscord.setState({ chiave: null })
  }

  const n = nick.trim()
  const doppia = pagina === 'new' || pagina === 'recupera'
  const ok = pagina === 'guest' ? n.length >= 2 : n.length >= 3 && pw.length >= 6 && (!doppia || pw2.length > 0) && (pagina !== 'recupera' || codice.trim().length > 0)
  // la notizia può arrivare a modulo già aperto
  useEffect(() => { if (!conNuovi) setPagina((p) => (p === 'new' ? 'login' : p)) }, [conNuovi])
  const vai = (p: Pagina) => {
    setPagina(p)
    setError(null)
  }

  /** prova una cosa, con attesa ed errore scritto sotto */
  const prova = async (fn: () => Promise<string | null>) => {
    setError(null)
    setBusy(true)
    try {
      const uscito = await fn()
      const sync = await import('../online/sync')
      await sync.startSync()
      await sync.refreshAccount()
      onFatto(uscito)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const submit = () => {
    if (!ok || busy) return
    if (pagina === 'guest') {
      set({ nickname: n.slice(0, 20) })
      return onFatto(null)
    }
    if (doppia && pw !== pw2) return setError('Le due password non sono uguali')
    void prova(async () => {
      const [fb, recupero] = await Promise.all([import('../online/firebase'), import('../online/recupero')])
      if (pagina === 'recupera') {
        const fresco = await recupero.rientra(n, codice, pw, stay)
        await legaDiscord()
        return fresco
      }
      await (pagina === 'login' ? fb.loginAccount : fb.registerAccount)(n, pw, stay)
      await legaDiscord()
      if (pagina === 'login') return null
      // l'account c'è già: se il codice non parte (rete caduta) lo si fa dopo dalle Impostazioni
      return recupero.nuovoCodice(pw).catch(() => null)
    })
  }

  const schede: [Pagina, string][] = [...(firebaseEnabled ? ([...(conNuovi ? [['new', 'Crea account']] : []), ['login', 'Ho un account']] as [Pagina, string][]) : []), ...(ospite ? ([['guest', 'Solo nick']] as [Pagina, string][]) : [])]
  const [tasto, Icona] = TASTI[pagina]
  return (
    <>
      {nuovoDiscord && chi ? (
        <p className="rounded-2xl border border-mio/50 bg-mio/10 px-3 py-2 text-sm">Ciao <b>{chi.nome}</b>! Crea un account o entra nel tuo: dalla prossima volta basta Discord.</p>
      ) : (
        <p className="text-sm text-muted">{TESTI[pagina]}</p>
      )}
      {schede.length > 1 && (
        <div className="mt-3 flex gap-1 rounded-2xl bg-fondo-950/70 p-1">
          {schede.map(([k, l]) => {
            const on = pagina === k || (k === 'login' && pagina === 'recupera')
            return (
              <button key={k} type="button" aria-pressed={on} onClick={() => vai(k)} className={clsx('min-h-11 flex-1 rounded-xl text-xs font-semibold transition sm:text-sm', on ? 'tasto' : 'text-muted')}>
                {l}
              </button>
            )
          })}
        </div>
      )}
      <form
        className="mt-3 space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <input autoFocus={ospite} value={nick} onChange={(e) => setNick(e.target.value)} maxLength={pagina === 'guest' ? 20 : 16} autoComplete="username" placeholder="Il tuo nick" aria-label="Nick" className={CAMPO} />
        {pagina === 'recupera' && <input value={codice} onChange={(e) => setCodice(e.target.value)} maxLength={24} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="Codice di recupero" aria-label="Codice di recupero" className={`${CAMPO} font-cifre uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal`} />}
        {pagina !== 'guest' && (
          <>
            <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete={doppia ? 'new-password' : 'current-password'} placeholder={pagina === 'recupera' ? 'Password nuova (almeno 6 caratteri)' : 'Password (almeno 6 caratteri)'} aria-label="Password" className={CAMPO} />
            {doppia && <input value={pw2} onChange={(e) => setPw2(e.target.value)} type="password" autoComplete="new-password" placeholder="Ripeti la password" aria-label="Ripeti la password" className={CAMPO} />}
            <div className="text-sm text-muted"><Toggle label="Resta collegato su questo dispositivo" checked={stay} onChange={setStay} /></div>
          </>
        )}
        <Button className="w-full" icon={<Icona size={16} />} disabled={!ok || busy}>
          {busy ? 'Attendi…' : tasto}
        </Button>
        {(error ?? errore) && <p role="alert" className="text-center text-sm text-suo">{error ?? errore}</p>}
        {pagina === 'new' && <p className="text-center text-[11px] text-muted">Non serve l’email. Ti diamo un codice da salvare: se perdi la password rientri con quello.</p>}
        {firebaseEnabled && pagina !== 'recupera' && <p className="text-center text-[11px] text-muted">{pagina === 'new' && 'Per l’account servono almeno 14 anni. '}<Link to="/privacy" state={{ da }} className="inline-block py-1 text-mio underline">Cosa salviamo: la privacy</Link></p>}
        {pagina === 'login' && <button type="button" onClick={() => vai('recupera')} className="min-h-11 w-full text-sm text-mio underline">Ho perso la password</button>}
        {(pagina === 'new' || pagina === 'login') && discordQui && !inDiscord && !nuovoDiscord && (
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => vaiADiscord(da === '/impostazioni' ? '#/impostazioni?scheda=account' : '#/')}>
            Oppure entra con Discord
          </Button>
        )}
        {(pagina === 'new' || pagina === 'login') &&
          (googleQui ? (
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              disabled={busy}
              onClick={() => prova(() => import('../online/firebase').then((fb) => fb.signInWithGoogle()).then(() => null))}
            >
              Oppure entra con Google
            </Button>
          ) : (
            pagina === 'login' && <p className="text-center text-[11px] leading-snug text-muted">Di solito entri con Google? Qui la sua finestra non si apre. Vai sul sito, apri Impostazioni, Account, e aggiungi nick e password: poi entri anche da qui, con gli stessi progressi.</p>
          ))}
      </form>
    </>
  )
}

/** Il codice si vede una volta sola: da copiare o da scrivere su un foglio. */
export function CodiceNuovo({ codice, onSalvato }: { codice: string; onSalvato: () => void }) {
  const [copiato, setCopiato] = useState(false)
  return (
    <div className="text-center">
      <p className="text-left text-sm text-muted">Questo è il tuo <b className="text-text">codice di recupero</b>. Se perdi la password rientri con nick e codice. Salvalo adesso: non lo rivedi più, e chi lo legge può entrare al posto tuo.</p>
      <p data-codice className="my-4 select-all rounded-2xl border border-oro/60 bg-fondo-950/70 px-2 py-4 font-cifre text-[min(1.4rem,5.4vw)] tracking-wider text-oro">{codice}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" icon={copiato ? <Check size={16} /> : <Copy size={16} />} onClick={() => navigator.clipboard.writeText(codice).then(() => setCopiato(true), () => {})}>
          {copiato ? 'Copiato!' : 'Copia'}
        </Button>
        <Button type="button" onClick={onSalvato}>L’ho salvato</Button>
      </div>
    </div>
  )
}

import { BRAND } from '../tema'
import clsx from 'clsx'
import { LogIn, UserPlus, Gamepad2 } from 'lucide-react'
import { useState } from 'react'
import { useSettings } from '../core/settings'
import { firebaseEnabled } from '../online/config'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

type Tab = 'new' | 'login' | 'guest'

const input = 'h-12 w-full rounded-xl border border-filo/50 bg-fondo-950/70 px-4 text-base text-text placeholder:text-muted/50 focus:border-mio focus:outline-none'

/**
 * Prima schermata: crea l'account (nick + password) o entra, senza passare dal profilo.
 * Firebase si carica solo quando si preme il tasto, così chi gioca da ospite non scarica l'SDK.
 */
export function WelcomeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const set = useSettings((s) => s.set)
  const [tab, setTab] = useState<Tab>(firebaseEnabled ? 'new' : 'guest')
  const [nick, setNick] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [stay, setStay] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const n = nick.trim()
  const ok = tab === 'guest' ? n.length >= 2 : n.length >= 3 && pw.length >= 6 && (tab === 'login' || pw2.length > 0)

  const submit = async () => {
    if (!ok || busy) return
    setError(null)
    if (tab === 'guest') {
      set({ nickname: n.slice(0, 20) })
      onClose()
      return
    }
    if (tab === 'new' && pw !== pw2) return setError('Le due password non sono uguali')
    setBusy(true)
    try {
      const fb = await import('../online/firebase')
      const sync = await import('../online/sync')
      if (tab === 'new') await fb.registerAccount(n, pw, stay)
      else await fb.loginAccount(n, pw, stay)
      await sync.startSync()
      await sync.refreshAccount()
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const tabs: [Tab, string][] = firebaseEnabled ? [['new', 'Crea account'], ['login', 'Ho un account'], ['guest', 'Solo nick']] : [['guest', 'Solo nick']]

  return (
    <Modal open={open} onClose={onClose} title={`Benvenuto, ${BRAND.uno}`} footer={<Button variant="ghost" onClick={onClose}>Più tardi</Button>}>
      <p className="text-sm text-muted">
        {tab === 'new' && 'Scegli nick e password: ti servono per ritrovare progressi, medaglie e amici su telefono, PC e app installata.'}
        {tab === 'login' && 'Entra con nick e password: ritrovi tutto quello che hai fatto sugli altri dispositivi.'}
        {tab === 'guest' && 'Giochi subito con un nick. I progressi restano solo su questo dispositivo, l’account lo puoi creare dopo dal Profilo.'}
      </p>
      {tabs.length > 1 && (
        <div className="mt-3 flex gap-1 rounded-2xl bg-fondo-950/70 p-1">
          {tabs.map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setTab(k); setError(null) }} className={clsx('flex-1 rounded-xl py-2 text-xs font-semibold transition sm:text-sm', tab === k ? 'bg-mio/20 text-mio' : 'text-muted')}>
              {l}
            </button>
          ))}
        </div>
      )}
      <form
        className="mt-3 space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <input autoFocus value={nick} onChange={(e) => setNick(e.target.value)} maxLength={tab === 'guest' ? 20 : 16} autoComplete="username" placeholder="Il tuo nick" className={input} />
        {tab !== 'guest' && (
          <>
            <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete={tab === 'new' ? 'new-password' : 'current-password'} placeholder="Password (almeno 6 caratteri)" className={input} />
            {tab === 'new' && <input value={pw2} onChange={(e) => setPw2(e.target.value)} type="password" autoComplete="new-password" placeholder="Ripeti la password" className={input} />}
            <label className="flex items-center gap-2 pt-1 text-sm text-muted">
              <input type="checkbox" checked={stay} onChange={(e) => setStay(e.target.checked)} className="h-4 w-4 accent-[var(--mio)]" />
              Resta collegato su questo dispositivo
            </label>
          </>
        )}
        <Button className="mt-2 w-full" icon={tab === 'new' ? <UserPlus size={16} /> : tab === 'login' ? <LogIn size={16} /> : <Gamepad2 size={16} />} disabled={!ok || busy}>
          {busy ? 'Attendi…' : tab === 'new' ? 'Crea account e gioca' : tab === 'login' ? 'Entra' : 'Gioca'}
        </Button>
        {tab === 'new' && <p className="text-center text-[11px] text-muted">Non serve l’email. Ricordati la password: non si può recuperare.</p>}
        {error && <p className="text-center text-sm text-suo">{error}</p>}
      </form>
    </Modal>
  )
}

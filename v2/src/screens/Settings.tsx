import clsx from 'clsx'
import { ChevronRight, ConciergeBell, Download, Flag, Lock, Scroll, Shirt, Sparkles, type LucideIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useBar } from '../core/bar'
import { useSettings } from '../core/settings'
import { giftOpened } from '../core/natale'
import { totalsOf, useStats } from '../core/stats'
import { CHANGELOG } from '../core/changelog'
import { siInstalla, suTelefono, dispositivo } from '../core/installa'
import { segnala } from '../core/segnala'
import { sfx } from '../core/fx'
import { BarraSalva, useSalva } from '../ui/Salva'
import { Panel, Screen } from '../ui/Screen'
import { Schede } from '../ui/Schede'
import { Toggle } from '../ui/Controlli'
import { Audio, Conferma, NumeriGrandi, Grafica, Velocita } from '../ui/Opzioni'
import { GuidaInstalla } from '../ui/Installa'
import { statoPossibile } from '../discord/stato'
import { firebaseEnabled } from '../online/config'

// si porta dietro l'online: solo per chi apre la scheda
const Account = lazy(() => import('./Account').then((m) => ({ default: m.Account })))

const Riaccendi = lazy(() => import('./Bancone').then((m) => ({ default: m.Riaccendi })))

/** quello che si cambia qui: Annulla lo rimette com'era */
const CAMBIA = ['animSpeed', 'conferma', 'numeriGrandi', 'qualita', 'muto', 'soundOn', 'sfxVolume', 'brusioOn', 'brusioVolume', 'musicOn', 'musicVolume', 'vibrationOn', 'snow', 'frasi', 'statoDiscord'] as const

const SCHEDE = [
  ['gioco', 'Gioco'],
  ['audio', 'Audio'],
  ['grafica', 'Grafica'],
  ...(firebaseEnabled ? ([['account', 'Account']] as const) : []),
] as const
type Scheda = (typeof SCHEDE)[number][0]

export default function SettingsScreen() {
  const s = useSettings()
  const totals = totalsOf(useStats())
  const [params, setParams] = useSearchParams()
  const scheda: Scheda = SCHEDE.find(([id]) => id === params.get('scheda'))?.[0] ?? 'gioco'
  const salva = useSalva(CAMBIA)
  const [guida, setGuida] = useState(false)
  const capo = useBar((x) => x.capo)
  const primo = useBar((x) => x.primo)
  return (
    <Screen title="Impostazioni" back="/">
      <div className="mx-auto w-full max-w-2xl">
        <Schede voci={SCHEDE} scelta={scheda} onScelta={(id) => { sfx('tap'); setParams(id === 'gioco' ? {} : { scheda: id }, { replace: true }) }} nome="Sezioni delle impostazioni" className="mb-4 max-[389px]:gap-1.5 max-[389px]:[&>button]:px-3" />

        {scheda === 'account' ? (
          <Suspense fallback={<div className="h-40" />}><Account />{primo && !capo && <div className="mt-4"><Riaccendi /></div>}</Suspense>
        ) : (
          <Panel className="space-y-5">
            {scheda === 'gioco' && (
              <>
                <Velocita />
                <Conferma />
                <NumeriGrandi />
                <Toggle label="Frasi dei bot" checked={s.frasi} onChange={(frasi) => s.set({ frasi })} />
                <Toggle label="Vibrazione" checked={s.vibrationOn} onChange={(vibrationOn) => s.set({ vibrationOn })} />
                {statoPossibile && <Toggle label="Su Discord si vede a cosa gioco" checked={s.statoDiscord} onChange={(statoDiscord) => s.set({ statoDiscord })} />}
              </>
            )}
            {scheda === 'audio' && <Audio />}
            {scheda === 'grafica' && (
              <>
                <Grafica />
                {giftOpened(totals) && <Toggle label="Neve sul tavolo" checked={s.snow} onChange={(snow) => s.set({ snow })} />}
              </>
            )}
          </Panel>
        )}

        <nav aria-label="Altre pagine" className="mt-5 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
          {capo && <Riga icona={ConciergeBell} a="/bancone" nota="Lo vedi solo tu">Dietro al bancone</Riga>}
          <Riga icona={Shirt} a="/armadio" stato={{ da: '/impostazioni' }} nota="Personaggio, cornici, carte">Armadio</Riga>
          <Riga icona={Sparkles} a="/novita" nota={`Versione ${CHANGELOG[0].v}`}>Novità</Riga>
          {siInstalla() && <Riga icona={Download} onClick={() => setGuida(true)} nota="Si apre come un’app">{suTelefono(dispositivo()) ? 'Metti sulla Home' : 'Metti sul computer'}</Riga>}
          {firebaseEnabled && <Riga icona={Flag} onClick={() => segnala()} nota="Lo leggiamo noi">Segnala un problema</Riga>}
          <Riga icona={Lock} a="/privacy">Privacy</Riga>
          <Riga icona={Scroll} a="/crediti">Crediti</Riga>
        </nav>
      </div>
      <GuidaInstalla open={guida} onClose={() => setGuida(false)} />
      <BarraSalva {...salva} />
    </Screen>
  )
}

/** una pagina che si apre da qui */
function Riga({ icona: Icona, a, stato, onClick, nota, children }: { icona: LucideIcon; a?: string; stato?: unknown; onClick?: () => void; nota?: string; children: string }) {
  const classe = 'voce-pausa flex min-h-13 w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left'
  const dentro = (
    <>
      <Icona size={18} className="shrink-0 text-mio" aria-hidden />
      <span className="min-w-0 flex-1 leading-tight"><span className="block font-semibold">{children}</span>{nota && <span className="block text-xs text-muted">{nota}</span>}</span>
      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
    </>
  )
  return a ? <Link to={a} state={stato} onClick={() => sfx('tap')} className={clsx(classe)}>{dentro}</Link> : <button onClick={() => { sfx('tap'); onClick?.() }} className={classe}>{dentro}</button>
}

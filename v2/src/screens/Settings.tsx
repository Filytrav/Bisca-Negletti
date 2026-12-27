import { useMisura } from '../tre/scena'
import { sfx } from '../core/fx'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { myAvatarId, useSettings, type AnimSpeed } from '../core/settings'
import { CardView } from '../ui/CardView'
import { giftOpened } from '../core/natale'
import { Avatar } from '../ui/Avatar'
import { totalsOf, useStats } from '../core/stats'
import { Flag, Shirt } from 'lucide-react'
import { BarraSalva, useSalva } from '../ui/Salva'
import { Panel, Screen } from '../ui/Screen'
import { segnala } from '../core/segnala'
import { Button } from '../ui/Button'
import { Seg, Toggle, Volume } from '../ui/Controlli'
import { statoPossibile } from '../discord/stato'
import { firebaseEnabled } from '../online/config'
import { CHANGELOG } from '../core/changelog'

/** quello che si cambia qui: Annulla lo rimette com'era */
const CAMBIA = ['animSpeed', 'qualita', 'soundOn', 'sfxVolume', 'brusioOn', 'musicOn', 'musicVolume', 'vibrationOn', 'snow', 'frasi', 'statoDiscord', 'lite'] as const

export default function SettingsScreen() {
  const s = useSettings()
  const totals = totalsOf(useStats())
  const [allNews, setAllNews] = useState(false)
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#novita') setTimeout(() => document.getElementById('novita')?.scrollIntoView({ behavior: 'smooth' }), 300)
  }, [hash])
  const misura = useMisura((x) => x.q)
  const salva = useSalva(CAMBIA)
  return (
    <Screen title="Impostazioni" back="/">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Panel>
          <h2 className="mb-4 font-display text-xl">Gioco</h2>
          <p className="mb-2 text-sm text-muted">Velocità animazioni</p>
          <Seg<AnimSpeed> value={s.animSpeed} options={[['lenta', 'Lenta'], ['normale', 'Normale'], ['veloce', 'Veloce']]} onChange={(animSpeed) => s.set({ animSpeed })} />
          <p className="mb-2 mt-5 text-sm text-muted">Grafica 3D</p>
          <Seg value={s.qualita} options={[['auto', 'Automatica'], ['alta', 'Alta'], ['bassa', 'Bassa']]} onChange={(qualita) => s.set({ qualita })} />
          <p className="mt-1.5 text-xs text-muted">{s.qualita === 'auto' ? `Sceglie da sola: su questo dispositivo ora è ${misura}.` : s.qualita === 'alta' ? 'Ombre, bagliori e immagine più nitida.' : 'Più fluida sui telefoni lenti.'}</p>
          <div className="mt-5 space-y-3">
            <Toggle label="Effetti sonori" checked={s.soundOn} onChange={(soundOn) => s.set({ soundOn })} />
            {s.soundOn && <Volume label="Volume effetti" value={s.sfxVolume} onChange={(sfxVolume) => s.set({ sfxVolume })} onEnd={() => sfx('chips')} />}
            {s.soundOn && <Toggle label="Brusio del bar in sottofondo" checked={s.brusioOn} onChange={(brusioOn) => s.set({ brusioOn })} />}
            <Toggle label="Musica di sottofondo" checked={s.musicOn} onChange={(musicOn) => s.set({ musicOn })} />
            {s.musicOn && <Volume label="Volume musica" value={s.musicVolume} onChange={(musicVolume) => s.set({ musicVolume })} />}
            <Toggle label="Vibrazione" checked={s.vibrationOn} onChange={(vibrationOn) => s.set({ vibrationOn })} />
            {giftOpened(totals) && <Toggle label="Neve sul tavolo" checked={s.snow} onChange={(snow) => s.set({ snow })} />}
            <Toggle label="Frasi dei bot" checked={s.frasi} onChange={(frasi) => s.set({ frasi })} />
            {statoPossibile && <Toggle label="Su Discord si vede a cosa gioco" checked={s.statoDiscord} onChange={(statoDiscord) => s.set({ statoDiscord })} />}
            <Toggle label="Effetti leggeri (telefoni lenti)" checked={s.lite} onChange={(lite) => s.set({ lite })} />
            {firebaseEnabled && (
              <Button variant="ghost" size="sm" icon={<Flag size={15} />} onClick={() => segnala()}>Segnala un problema</Button>
            )}
          </div>
        </Panel>

        <div className="flex flex-col gap-5">
        <Panel>
          <h2 className="mb-1 font-display text-xl">Armadio</h2>
          <p className="mb-4 text-sm text-muted">Personaggio, accessori, cornici, carte e tavolo si cambiano lì.</p>
          <div className="mb-4 flex justify-center gap-3" aria-hidden>
            <Avatar name={s.nickname || 'Ospite'} avatar={myAvatarId(s)} size={64} />
            <CardView faceUp={false} width={46} />
            <CardView card="D1" width={46} />
          </div>
          <Link to="/armadio" state={{ da: '/impostazioni' }} className="tasto inline-flex min-h-11 items-center gap-2 rounded-xl px-4 font-semibold"><Shirt size={16} /> Apri l’armadio</Link>
        </Panel>
        <Panel id="novita">
          <h2 className="mb-1 font-display text-xl">Novità</h2>
          <p className="mb-3 text-sm text-muted">Stai usando la versione {CHANGELOG[0].v}.</p>
          <ul className="space-y-3">
            {CHANGELOG.slice(0, allNews ? undefined : 1).map((c) => (
              <li key={c.v}>
                <p className="font-cifre text-xs uppercase tracking-widest text-mio">Versione {c.v} · {c.date}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                  {c.items.map((x) => <li key={x}>{x}</li>)}
                </ul>
              </li>
            ))}
          </ul>
          {!allNews && CHANGELOG.length > 1 && (
            <button onClick={() => setAllNews(true)} className="mt-3 text-sm text-mio underline">Mostra anche quelle di prima</button>
          )}
        </Panel>
        </div>
      </div>
      <nav className="mt-4 flex justify-center gap-6 text-sm">
        <Link to="/privacy" className="inline-flex min-h-11 items-center text-mio underline">Privacy</Link>
        <Link to="/crediti" className="inline-flex min-h-11 items-center text-mio underline">Crediti</Link>
      </nav>
      <BarraSalva {...salva} />
    </Screen>
  )
}

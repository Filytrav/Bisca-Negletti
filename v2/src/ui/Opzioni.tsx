import clsx from 'clsx'
import { sfx } from '../core/fx'
import { schermoPiccolo } from '../core/mazzi'
import { useSettings, type AnimSpeed } from '../core/settings'
import { useMisura } from '../tre/scena'
import { Seg, Toggle, Volume } from './Controlli'

/** I pezzi delle Impostazioni che si trovano uguali anche nel menu di pausa. */

export function Velocita() {
  const s = useSettings()
  return (
    <div>
      <p className="mb-2">Velocità delle carte</p>
      <Seg<AnimSpeed> pieno value={s.animSpeed} options={[['lenta', 'Lenta'], ['normale', 'Normale'], ['veloce', 'Veloce']]} onChange={(animSpeed) => s.set({ animSpeed })} />
    </div>
  )
}

export function Conferma() {
  const s = useSettings()
  return <Toggle label={<>Conferma prima di giocare<span className="block text-xs leading-snug text-muted">Il primo tocco alza la carta, il secondo la gioca</span></>} nome="Conferma prima di giocare" checked={s.conferma} onChange={(conferma) => s.set({ conferma })} />
}

export function NumeriGrandi() {
  const s = useSettings()
  return schermoPiccolo() && <Toggle label={<>Numeri grandi sulle carte<span className="block text-xs leading-snug text-muted">La carta resta uguale, cambia solo il numero</span></>} nome="Numeri grandi sulle carte" checked={s.numeriGrandi} onChange={(numeriGrandi) => s.set({ numeriGrandi })} />
}

export function Grafica() {
  const s = useSettings()
  const misura = useMisura((x) => x.q)
  return (
    <div>
      <p className="mb-2">Grafica</p>
      <Seg pieno value={s.qualita} options={[['auto', 'Automatica'], ['alta', 'Bella'], ['bassa', 'Leggera']]} onChange={(qualita) => s.set({ qualita })} />
      <p className="mt-2 text-xs leading-snug text-muted">{s.qualita === 'auto' ? `Sceglie da sola: su questo dispositivo adesso è ${misura === 'alta' ? 'bella' : 'leggera'}.` : s.qualita === 'alta' ? 'Ombre, bagliori e tutte le animazioni.' : 'Meno effetti e animazioni: va meglio sui telefoni lenti e consuma meno batteria.'}</p>
    </div>
  )
}

/** un volume a zero è spento, e tirandolo su si riaccende: niente interruttori in più */
export function Audio() {
  const s = useSettings()
  return (
    <div className="space-y-4">
      <Toggle label="Silenzia tutto" checked={s.muto} onChange={(muto) => s.set({ muto })} />
      <div className={clsx('space-y-4 transition-opacity', s.muto && 'pointer-events-none opacity-40')} inert={s.muto}>
        <Volume label="Effetti" value={s.soundOn ? s.sfxVolume : 0} onChange={(v) => s.set(v ? { soundOn: true, sfxVolume: v } : { soundOn: false })} onEnd={() => sfx('chips')} />
        <Volume label="Musica" value={s.musicOn ? s.musicVolume : 0} onChange={(v) => s.set(v ? { musicOn: true, musicVolume: v } : { musicOn: false })} />
        <Volume label="Brusio del bar" value={s.brusioOn ? s.brusioVolume : 0} onChange={(v) => s.set(v ? { brusioOn: true, brusioVolume: v } : { brusioOn: false })} />
      </div>
    </div>
  )
}

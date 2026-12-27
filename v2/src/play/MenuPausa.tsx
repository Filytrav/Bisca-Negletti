import { BookOpen, ChevronLeft, Flag, Handshake, Hourglass, LogOut, Play, SlidersHorizontal } from 'lucide-react'
import { Suspense, useState } from 'react'
import { GAME_NAMES } from '../core/brand'
import type { GameId } from '../core/engine'
import { sfx } from '../core/fx'
import { lazyWithReload as lazy } from '../core/lazy'
import { segnala } from '../core/segnala'
import { useSettings, type AnimSpeed } from '../core/settings'
import { useAttimo } from '../online/attimo'
import { firebaseEnabled } from '../online/config'
import { Seg, Toggle, Volume } from '../ui/Controlli'
import { Modal } from '../ui/Modal'
import { useGesti, type Gesto } from './pausa'

const Regole = lazy(() => import('../screens/Rules').then((m) => ({ default: m.RegoleDi })))

type Pagina = 'menu' | 'regole' | 'impostazioni' | 'esci' | 'sicuro'

/** Menu di pausa della partita: riprendi, regole del gioco che stai giocando, impostazioni veloci, esci. */
export function MenuPausa({ open, onClose, game, nota, uscita, onEsci }: { open: boolean; onClose: () => void; game: GameId; /** online o a tempo: il gioco non si ferma */ nota?: string; /** cosa succede uscendo; assente = si esce subito */ uscita?: string; onEsci: () => void }) {
  const [pagina, setPagina] = useState<Pagina>('menu')
  const chiedi = useAttimo((x) => x.chiedi)
  const gesti = useGesti((x) => x.gesti)
  const [scelto, setScelto] = useState<Gesto | null>(null)
  const chiudi = () => {
    onClose()
    setPagina('menu')
  }
  // Esc e la X da una pagina interna tornano al menu
  const indietro = () => (pagina === 'menu' ? chiudi() : setPagina('menu'))
  const vai = (p: Pagina) => () => {
    sfx('tap')
    setPagina(p)
  }
  const titolo = { menu: 'Pausa', regole: GAME_NAMES[game].classic, impostazioni: 'Impostazioni', esci: 'Abbandoni il tavolo?', sicuro: scelto?.testo ?? '' }[pagina]
  return (
    <Modal open={open} onClose={indietro} title={titolo}>
      {pagina === 'menu' && (
        <div className="flex flex-col gap-3">
          {nota && <p className="text-sm text-muted">{nota}</p>}
          <Voce primo icona={<Play size={20} />} onClick={chiudi}>Riprendi</Voce>
          <Voce icona={<BookOpen size={20} />} onClick={vai('regole')}>Regole</Voce>
          <Voce icona={<SlidersHorizontal size={20} />} onClick={vai('impostazioni')}>Impostazioni</Voce>
          {chiedi && (
            <Voce icona={<Hourglass size={20} />} onClick={() => { sfx('tap'); chiedi(); chiudi() }}>
              <span className="text-left leading-tight">Un attimo<span className="block font-sans text-xs text-muted">Tutti fermi, 2 minuti, una volta sola</span></span>
            </Voce>
          )}
          {gesti.map((g) => (
            <Voce key={g.id} icona={<Handshake size={20} />} onClick={() => { sfx('tap'); if (g.sicuro) { setScelto(g); setPagina('sicuro') } else { chiudi(); g.run() } }}>
              {g.nota ? <span className="text-left leading-tight">{g.testo}<span className="block font-sans text-xs text-muted">{g.nota}</span></span> : g.testo}
            </Voce>
          ))}
          {firebaseEnabled && <Voce icona={<Flag size={20} />} onClick={() => { chiudi(); segnala(450) }}>Segnala un problema</Voce>}
          <Voce icona={<LogOut size={20} />} onClick={uscita ? vai('esci') : onEsci}>Esci dal tavolo</Voce>
        </div>
      )}
      {pagina !== 'menu' && pagina !== 'esci' && pagina !== 'sicuro' && (
        <button onClick={() => setPagina('menu')} className="mb-3 flex min-h-11 items-center gap-1 text-sm font-semibold text-mio">
          <ChevronLeft size={18} /> Torna al menu
        </button>
      )}
      {pagina === 'regole' && (
        <Suspense fallback={<p className="py-6 text-center text-sm text-muted">Apro le regole…</p>}>
          <Regole game={game} />
        </Suspense>
      )}
      {pagina === 'impostazioni' && <Veloci />}
      {pagina === 'sicuro' && scelto && (
        <>
          <p className="mb-5">{scelto.sicuro}</p>
          <div className="grid grid-cols-2 gap-3">
            <Voce rosso onClick={() => { chiudi(); scelto.run() }}>{scelto.testo}</Voce>
            <Voce primo onClick={() => setPagina('menu')}>Continuo</Voce>
          </div>
        </>
      )}
      {pagina === 'esci' && (
        <>
          <p className="mb-5">{uscita}</p>
          <div className="grid grid-cols-2 gap-3">
            <Voce rosso onClick={onEsci}>Esci</Voce>
            <Voce primo onClick={() => setPagina('menu')}>Resta</Voce>
          </div>
        </>
      )}
    </Modal>
  )
}

function Voce({ icona, primo, rosso, onClick, children }: { icona?: React.ReactNode; primo?: boolean; /** si lascia qualcosa: rosso, come le cancellazioni */ rosso?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`${primo ? 'tasto' : rosso ? 'tasto-rosso' : 'voce-pausa'} flex min-h-12 items-center justify-center gap-2.5 rounded-xl px-4 py-1.5 font-display text-base`}>
      {icona}
      {children}
    </button>
  )
}

/** le impostazioni che servono a partita aperta, le altre stanno nella pagina Impostazioni */
function Veloci() {
  const s = useSettings()
  return (
    <div className="space-y-4">
      <Toggle label="Musica" checked={s.musicOn} onChange={(musicOn) => s.set({ musicOn })} />
      {s.musicOn && <Volume label="Volume musica" value={s.musicVolume} onChange={(musicVolume) => s.set({ musicVolume })} />}
      <Toggle label="Effetti sonori" checked={s.soundOn} onChange={(soundOn) => s.set({ soundOn })} />
      {s.soundOn && <Volume label="Volume effetti" value={s.sfxVolume} onChange={(sfxVolume) => s.set({ sfxVolume })} onEnd={() => sfx('chips')} />}
      {s.soundOn && <Toggle label="Brusio del bar" checked={s.brusioOn} onChange={(brusioOn) => s.set({ brusioOn })} />}
      <Toggle label="Vibrazione" checked={s.vibrationOn} onChange={(vibrationOn) => s.set({ vibrationOn })} />
      <Toggle label="Effetti leggeri" checked={s.lite} onChange={(lite) => s.set({ lite })} />
      <div>
        <p className="mb-2 text-sm text-muted">Velocità animazioni</p>
        <Seg<AnimSpeed> value={s.animSpeed} options={[['lenta', 'Lenta'], ['normale', 'Normale'], ['veloce', 'Veloce']]} onChange={(animSpeed) => s.set({ animSpeed })} />
      </div>
      <div>
        <p className="mb-2 text-sm text-muted">Grafica 3D</p>
        <Seg value={s.qualita} options={[['auto', 'Automatica'], ['alta', 'Alta'], ['bassa', 'Bassa']]} onChange={(qualita) => s.set({ qualita })} />
      </div>
    </div>
  )
}

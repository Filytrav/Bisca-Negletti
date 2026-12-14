import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { useDecks } from '../core/decks'
import { CARD_STYLES, THEMES, useSettings, type AnimSpeed, type CardBack, type Theme } from '../core/settings'
import { CardView } from '../ui/CardView'
import { Panel, Screen } from '../ui/Screen'
import { Seg } from './GameSetup'

export default function SettingsScreen() {
  const s = useSettings()
  const decks = useDecks()
  const deck = decks.find((d) => d.id === s.deckId) ?? decks[0]

  return (
    <Screen title="Impostazioni" back="/">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Panel>
          <h2 className="mb-4 font-display text-xl">Gioco</h2>
          <p className="mb-2 text-sm text-muted">Tema</p>
          <div className="mb-5 flex flex-wrap gap-2">
            {THEMES.map(([id, label]) => (
              <button key={id} onClick={() => s.set({ theme: id as Theme })} aria-pressed={s.theme === id} className={clsx('rounded-xl px-3 py-1.5 text-sm font-semibold transition', s.theme === id ? 'neon-btn' : 'border border-muted/30 text-muted hover:text-text')}>
                {label}
              </button>
            ))}
          </div>
          <p className="mb-2 text-sm text-muted">Velocità animazioni</p>
          <Seg<AnimSpeed> value={s.animSpeed} options={[['lenta', 'Lenta'], ['normale', 'Normale'], ['veloce', 'Veloce']]} onChange={(animSpeed) => s.set({ animSpeed })} />
          <div className="mt-5 space-y-3">
            <Toggle label="Effetti sonori" checked={s.soundOn} onChange={(soundOn) => s.set({ soundOn })} />
            {s.soundOn && <Volume label="Volume effetti" value={s.sfxVolume} onChange={(sfxVolume) => s.set({ sfxVolume })} />}
            <Toggle label="Musica di sottofondo" checked={s.musicOn} onChange={(musicOn) => s.set({ musicOn })} />
            {s.musicOn && <Volume label="Volume musica" value={s.musicVolume} onChange={(musicVolume) => s.set({ musicVolume })} />}
            <Toggle label="Vibrazione" checked={s.vibrationOn} onChange={(vibrationOn) => s.set({ vibrationOn })} />
            <Toggle label="Effetti leggeri (telefoni lenti)" checked={s.lite} onChange={(lite) => s.set({ lite })} />
          </div>
        </Panel>

        <Panel>
          <h2 className="mb-4 font-display text-xl">Retro delle carte</h2>
          <div className="flex flex-wrap gap-3">
            {([['negletti', 'Negletti'], ['logo', 'Logo'], ['neon', 'Neon'], ['deck', 'Del mazzo']] as [CardBack, string][]).map(([id, label]) => (
              <button key={id} onClick={() => s.set({ cardBack: id })} aria-pressed={s.cardBack === id} className={clsx('flex flex-col items-center gap-2 rounded-2xl p-2.5 transition', s.cardBack === id ? 'bg-neon-pink/15 ring-2 ring-neon-pink' : 'bg-night-950/40 hover:bg-night-950/70')}>
                <CardView faceUp={false} back={id} width={64} />
                <span className="text-xs font-medium">{label}</span>
              </button>
            ))}
          </div>
        </Panel>

        <Panel className="sm:col-span-2">
          <h2 className="mb-4 font-display text-xl">Mazzo</h2>
          {deck?.faces === 'builtin' && (
            <div className="mb-4">
              <p className="mb-2 text-sm text-muted">Stile carte</p>
              <Seg value={s.cardStyle} options={CARD_STYLES} onChange={(cardStyle) => s.set({ cardStyle })} />
              <p className="mb-2 mt-4 text-sm text-muted">Illustrazioni di figure e assi</p>
              <Seg value={s.artLayout} options={[['full', 'A tutta carta'], ['frame', 'In cornice']]} onChange={(artLayout) => s.set({ artLayout })} />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {decks.map((d) => (
              <button key={d.id} onClick={() => s.set({ deckId: d.id })} aria-pressed={s.deckId === d.id} className={clsx('rounded-xl px-4 py-2 text-sm font-semibold transition', s.deckId === d.id ? 'neon-btn' : 'border border-neon-blue/40 text-muted hover:text-text')}>
                {d.name}
              </button>
            ))}
          </div>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
            {(['D1', 'C7', 'S3', 'B5', 'D7', 'C8', 'S9', 'B10'] as const).map((c) => (
              <CardView key={c} card={c} width={58} />
            ))}
          </div>
          <Link to="/mazzo" className="mt-2 inline-block text-sm text-neon-cyan underline">Guarda tutte le 40 carte</Link>
          {deck?.credits && <p className="mt-2 text-xs text-muted">Crediti: {deck.credits}</p>}
          <p className="mt-2 text-xs text-muted">
            Per aggiungere un mazzo (ad esempio le Napoletane) leggi <code className="text-neon-cyan">public/decks/LEGGIMI.md</code>.
          </p>
        </Panel>
      </div>
    </Screen>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span>{label}</span>
      <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={clsx('relative h-7 w-12 rounded-full transition-colors', checked ? 'bg-neon-pink shadow-[var(--shadow-neon-pink)]' : 'bg-night-700 ring-1 ring-muted/40')}>
        <span className={clsx('absolute top-1 h-5 w-5 rounded-full bg-white transition-all', checked ? 'left-6' : 'left-1')} />
      </button>
    </div>
  )
}

function Volume({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3 pl-1 text-sm text-muted">
      <span className="w-28 shrink-0">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-night-700 accent-[var(--color-neon-pink)]"
        aria-label={label}
      />
      <span className="tabular w-9 text-right">{Math.round(value * 100)}</span>
    </label>
  )
}

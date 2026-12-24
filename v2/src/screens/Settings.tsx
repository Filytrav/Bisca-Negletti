import { useMisura } from '../tre/scena'
import { sfx } from '../core/fx'
import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { Link, useLocation } from 'react-router-dom'
import { useDecks } from '../core/decks'
import { CARD_STYLES, THEMES, useSettings, type AnimSpeed, type CardBack, type Theme } from '../core/settings'
import { CardView } from '../ui/CardView'
import { giftOpened } from '../core/natale'
import { COSMETICS, isListed, isUnlocked } from '../core/cosmetics'
import { UnlockInfo, type UnlockTarget } from './UnlockInfo'
import { avatarId } from '../ui/Avatar'
import { totalsOf, useStats } from '../core/stats'
import { Info, Lock } from 'lucide-react'
import { Panel, Screen } from '../ui/Screen'
import { Seg } from './GameSetup'
import { APP_VERSION } from '../core/appVersion'
import { firebaseEnabled } from '../online/config'
import { CHANGELOG } from '../core/changelog'

export default function SettingsScreen() {
  const s = useSettings()
  const totals = totalsOf(useStats())
  const [info, setInfo] = useState<UnlockTarget>(null)
  const [allNews, setAllNews] = useState(false)
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#novita') setTimeout(() => document.getElementById('novita')?.scrollIntoView({ behavior: 'smooth' }), 300)
  }, [hash])
  const decks = useDecks()
  const deck = decks.find((d) => d.id === s.deckId) ?? decks[0]

  const misura = useMisura((x) => x.q)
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
          <p className="mb-2 mt-5 text-sm text-muted">Grafica 3D</p>
          <Seg value={s.qualita} options={[['auto', 'Automatica'], ['alta', 'Alta'], ['bassa', 'Bassa']]} onChange={(qualita) => s.set({ qualita })} />
          <p className="mt-1.5 text-xs text-muted">{s.qualita === 'auto' ? `Sceglie da sola: su questo dispositivo ora è ${misura}.` : s.qualita === 'alta' ? 'Ombre, bagliori e immagine più nitida.' : 'Più fluida sui telefoni lenti.'}</p>
          <div className="mt-5 space-y-3">
            <Toggle label="Effetti sonori" checked={s.soundOn} onChange={(soundOn) => s.set({ soundOn })} />
            {s.soundOn && <Volume label="Volume effetti" value={s.sfxVolume} onChange={(sfxVolume) => s.set({ sfxVolume })} onEnd={() => sfx('chips')} />}
            <Toggle label="Musica di sottofondo" checked={s.musicOn} onChange={(musicOn) => s.set({ musicOn })} />
            {s.musicOn && <Volume label="Volume musica" value={s.musicVolume} onChange={(musicVolume) => s.set({ musicVolume })} />}
            <Toggle label="Vibrazione" checked={s.vibrationOn} onChange={(vibrationOn) => s.set({ vibrationOn })} />
            {giftOpened(totals) && <Toggle label="Neve sul tavolo" checked={s.snow} onChange={(snow) => s.set({ snow })} />}
            <Toggle label="Effetti leggeri (telefoni lenti)" checked={s.lite} onChange={(lite) => s.set({ lite })} />
            {firebaseEnabled && (
              <div>
                <Toggle label="Tasto Segnala" checked={s.report} onChange={(report) => s.set({ report })} />
                <p className="mt-1 pr-16 text-xs text-muted">Una bandierina sul bordo sinistro: se vedi qualcosa che non va, toccala e si salva la partita com’è in quel momento.</p>
              </div>
            )}
          </div>
        </Panel>

        <Panel>
          <h2 className="mb-1 font-display text-xl">Retro delle carte</h2>
          <p className="mb-4 text-xs text-muted">Quelli col lucchetto si sbloccano giocando.</p>
          <div className="flex flex-wrap gap-3">
            {([['negletti', 'Negletti'], ['logo', 'Logo'], ['neon', 'Neon'], ['deck', 'Del mazzo']] as [CardBack, string][]).map(([id, label]) => (
              <button key={id} onClick={() => s.set({ cardBack: id })} aria-pressed={s.cardBack === id} className={clsx('flex flex-col items-center gap-2 rounded-2xl p-2.5 transition', s.cardBack === id ? 'bg-neon-pink/15 ring-2 ring-neon-pink' : 'bg-night-950/40 hover:bg-night-950/70')}>
                <CardView faceUp={false} back={id} width={64} />
                <span className="text-xs font-medium">{label}</span>
              </button>
            ))}
            {COSMETICS.filter((c) => c.kind === 'back' && isListed(c, totals)).map((c) => {
              const ok = isUnlocked(c, totals)
              return (
                <button key={c.id} onClick={() => (ok ? s.set({ cardBack: c.id as CardBack }) : setInfo({ type: 'cosmetic', id: c.id }))} aria-pressed={s.cardBack === c.id} title={c.text} className={clsx('relative flex w-[84px] flex-col items-center gap-2 rounded-2xl p-2.5 transition', s.cardBack === c.id ? 'bg-neon-pink/15 ring-2 ring-neon-pink' : 'bg-night-950/40 hover:bg-night-950/70', !ok && 'cursor-not-allowed')}>
                  <div className={clsx(!ok && 'opacity-35 grayscale')}>
                    <CardView faceUp={false} back={c.id as CardBack} width={64} />
                  </div>
                  {!ok && <Lock size={18} className="absolute left-1/2 top-12 -translate-x-1/2 text-text" />}
                  <span className="text-center text-xs font-medium leading-tight">{c.name}</span>
                  {!ok && <span className="text-center text-[10px] leading-tight text-muted">{c.text} ({Math.min(c.need(totals), c.target)}/{c.target})</span>}
                  {ok && <span className="text-center text-[10px] leading-tight text-neon-cyan">✓ {c.text}</span>}
                  <InfoBadge onClick={() => setInfo({ type: 'cosmetic', id: c.id })} />
                </button>
              )
            })}
          </div>
        </Panel>

        <Panel>
          <h2 className="mb-1 font-display text-xl">Tavolo</h2>
          <p className="mb-4 text-xs text-muted">Il tappeto su cui si gioca. «Del tema» segue il tema scelto.</p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-3">
            {[{ id: null as string | null, name: 'Del tema', text: '', ok: true, prog: '' }, ...COSMETICS.filter((c) => c.kind === 'table' && isListed(c, totals)).map((c) => ({ id: c.id as string | null, name: c.name, text: c.text, ok: isUnlocked(c, totals), prog: `${Math.min(c.need(totals), c.target)}/${c.target}` }))].map((t) => (
              <button key={t.id ?? 'tema'} onClick={() => (t.ok ? s.set({ table: t.id }) : t.id && setInfo({ type: 'cosmetic', id: t.id }))} aria-pressed={s.table === t.id} className={clsx('relative flex flex-col items-center gap-1.5 rounded-2xl p-2 transition', s.table === t.id ? 'bg-neon-pink/15 ring-2 ring-neon-pink' : 'bg-night-950/40 hover:bg-night-950/70', !t.ok && 'cursor-not-allowed')}>
                <div data-table-preview={t.id ?? undefined} className={clsx('table-swatch neon-table felt h-14 w-full rounded-xl', !t.ok && 'opacity-50')} />
                {!t.ok && <Lock size={16} className="absolute left-1/2 top-6 -translate-x-1/2 text-text" />}
                <span className="text-center text-xs font-medium leading-tight">{t.name}</span>
                {!t.ok && <span className="text-center text-[10px] leading-tight text-muted">{t.text} ({t.prog})</span>}
                {t.ok && t.id && <span className="text-center text-[10px] leading-tight text-neon-cyan">✓ {t.text}</span>}
                {t.id && <InfoBadge onClick={() => setInfo({ type: 'cosmetic', id: t.id! })} />}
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
          <Link to="/mazzo" className="mt-2 inline-block text-sm text-neon-cyan underline">Guarda i mazzi (italiano e francese)</Link>
          {deck?.credits && <p className="mt-2 text-xs text-muted">Crediti: {deck.credits}</p>}
          <p className="mt-2 text-xs text-muted">
            Per aggiungere un mazzo (ad esempio le Napoletane) leggi <code className="text-neon-cyan">public/decks/LEGGIMI.md</code>.
          </p>
        </Panel>
        <Panel className="sm:col-span-2" id="novita">
          <h2 className="mb-1 font-display text-xl">Novità</h2>
          <p className="mb-3 text-sm text-muted">Stai usando la versione {APP_VERSION}.</p>
          <ul className="space-y-3">
            {CHANGELOG.slice(0, allNews ? undefined : 4).map((c) => (
              <li key={c.v}>
                <p className="font-tech text-xs uppercase tracking-widest text-neon-cyan">Versione {c.v} · {c.date}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                  {c.items.map((x) => <li key={x}>{x}</li>)}
                </ul>
              </li>
            ))}
          </ul>
          {!allNews && CHANGELOG.length > 4 && (
            <button onClick={() => setAllNews(true)} className="mt-3 text-sm text-neon-cyan underline">Mostra tutte</button>
          )}
        </Panel>
      </div>
    <UnlockInfo target={info} onClose={() => setInfo(null)} nickname={s.nickname} avatar={avatarId(s.avatar)} />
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

function Volume({ label, value, onChange, onEnd }: { label: string; value: number; onChange: (v: number) => void; /** cursore lasciato: es. un suono di prova */ onEnd?: () => void }) {
  return (
    <label className="flex items-center gap-3 pl-1 text-sm text-muted">
      <span className="w-28 shrink-0">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerUp={onEnd}
        onKeyUp={onEnd}
        className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-night-700 accent-[var(--color-neon-pink)]"
        aria-label={label}
      />
      <span className="tabular w-9 text-right">{Math.round(value * 100)}</span>
    </label>
  )
}

/** piccolo tasto "i" dentro una casella: apre la scheda con la sfida che sblocca l'oggetto */
function InfoBadge({ onClick }: { onClick: () => void }) {
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label="Come si sblocca"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.stopPropagation()
          onClick()
        }
      }}
      // area da toccare di 40 punti, il cerchietto resta piccolo
      className="absolute -right-1 -top-1 flex h-10 w-10 items-start justify-end p-1.5 text-neon-cyan"
    >
      <span className="rounded-full bg-night-950/80 p-1">
        <Info size={14} />
      </span>
    </span>
  )
}

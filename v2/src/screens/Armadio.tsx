import clsx from 'clsx'
import { Dices, Info, Lock } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { BRAND, GAME_NAMES } from '../core/brand'
import { COSMETICS, isListed, isUnlocked, type CosmeticKind } from '../core/cosmetics'
import { useDecks } from '../core/decks'
import { GAME_IDS } from '../core/engine'
import { HAT, isXmas, XMAS_FRAME_NAMES, xmasDone, xmasFrames } from '../core/natale'
import { CARD_STYLES, myAvatarId, useSettings, type CardBack } from '../core/settings'
import { PLATINUM, totalsOf, useStats } from '../core/stats'
import { ownedAccessories, THEMED_EVENTS } from '../core/themed'
import { CORNICE_VETERANI } from '../core/veterani'
import { useVista } from '../tre/scena'
import { Avatar, avatarId } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { Seg } from '../ui/Controlli'
import { SceltaMazzo } from '../ui/SceltaMazzo'
import { Screen } from '../ui/Screen'
import { UnlockInfo, type UnlockTarget } from './UnlockInfo'

const Anteprima = lazy(() => import('../ui/Anteprima'))

const ANTE = [
  ['personaggio', 'Personaggio'],
  ['accessori', 'Accessori'],
  ['cornici', 'Cornici'],
  ['carte', 'Carte'],
  ['tavolo', 'Tavolo'],
] as const
type Anta = (typeof ANTE)[number][0]

/** una cosa che si può mettere: se manca si prova soltanto, con scritto come si vince */
interface Pezzo {
  id: string | null
  nome: string
  ok: boolean
  come: string
  /** porta dove si vince */
  vedi?: () => void
  /** la scheda con la sfida si apre anche se è già tuo */
  info?: boolean
}
const TOLTO = (nome: string): Pezzo => ({ id: null, nome, ok: true, come: '' })

/**
 * L'Armadio: tutto quello che si può cambiare, in un posto solo.
 * In alto (a sinistra da PC) si vede com'è adesso: il personaggio seduto, oppure le carte sul tavolo.
 */
export default function Armadio() {
  const [params, setParams] = useSearchParams()
  const anta = (ANTE.find(([id]) => id === params.get('scheda'))?.[0] ?? 'personaggio') as Anta
  const da = (useLocation().state as { da?: string } | null)?.da ?? '/profilo'
  const s = useSettings()
  const { set, avatar } = s
  const all = totalsOf(useStats())
  const navigate = useNavigate()
  const nome = s.nickname || 'Ospite'
  const [info, setInfo] = useState<UnlockTarget>(null)
  const [provo, setProvo] = useState<{ anta: Anta; x: Pezzo } | null>(null)
  const natale = () => navigate('/natale')

  const mieNatale = xmasFrames(all)
  const cornici: Pezzo[] = [
    TOLTO('Nessuna'),
    ...GAME_IDS.map((g) => ({ id: g as string, nome: GAME_NAMES[g].classic, ok: !!all.unlocked[PLATINUM[g].id], come: `Si vince con la coppa d’oro di ${GAME_NAMES[g].classic}.`, vedi: () => setInfo({ type: 'frame', game: g }), info: true })),
    ...(all.unlocked[CORNICE_VETERANI] ? [{ id: CORNICE_VETERANI, nome: 'Dalla 1', ok: true, come: '' }] : []),
    // la Ghirlanda si vince con la prima sfida dell'Albero, l'altra con la Coppa
    ...(isXmas() ? Object.keys(XMAS_FRAME_NAMES) : mieNatale).map((f) => ({ id: f, nome: XMAS_FRAME_NAMES[f], ok: mieNatale.includes(f), come: 'Si vince con le sfide di Natale.', vedi: natale })),
    // vinte agli eventi
    ...[...new Set((all.trophies ?? []).map((t) => t.frame).filter((f) => f && !f.startsWith('natale')) as string[])].map((f) => ({ id: f, nome: 'Evento', ok: true, come: '' })),
  ]
  const miei = new Set(ownedAccessories(all).map((a) => a.id))
  const cappello = xmasDone(all, 'cappello')
  const accessori: Pezzo[] = [
    TOLTO('Nessuno'),
    ...(cappello || isXmas() ? [{ id: HAT, nome: 'Cappello Natale 2026', ok: cappello, come: 'Si vince con le sfide di Natale.', vedi: natale }] : []),
    ...THEMED_EVENTS.map((e) => ({ id: e.accessory.id, nome: e.accessory.name, ok: miei.has(e.accessory.id), come: `Premio di "${e.name}", dal ${giorno(e.from)}.`, vedi: () => navigate('/eventi') })),
  ]
  const premi = (kind: CosmeticKind): Pezzo[] =>
    COSMETICS.filter((c) => c.kind === kind && isListed(c, all)).map((c) => ({ id: c.id, nome: c.name, ok: isUnlocked(c, all), come: `${c.text} (${Math.min(c.need(all), c.target)} su ${c.target}).`, vedi: () => setInfo({ type: 'cosmetic', id: c.id }), info: true }))
  const dorsi: Pezzo[] = [...([['negletti', BRAND.gruppo], ['logo', 'Insegna'], ['deck', 'Del mazzo']] as const).map(([id, n]) => ({ id, nome: n, ok: true, come: '' })), ...premi('back')]
  const tavoli: Pezzo[] = [TOLTO('Panno verde'), ...premi('table')]

  /** quello che si vede: cosa ho addosso, o cosa sto provando */
  const ora = (a: Anta, mio: string | null) => (provo?.anta === a ? provo.x.id : mio)
  const cornice = ora('cornici', s.frame)
  const addosso = ora('accessori', s.hat)
  const dorso = ora('carte', s.cardBack) as CardBack
  const tavolo = ora('tavolo', s.table)
  const intero = myAvatarId({ avatar, frame: cornice, hat: addosso })

  const scegli = (a: Anta, x: Pezzo, metti: () => void) => {
    if (!x.ok) return setProvo({ anta: a, x })
    setProvo(null)
    metti()
  }
  const apri = (id: Anta) => {
    setProvo(null)
    setParams({ scheda: id }, { replace: true, state: { da } })
  }
  const aCaso = <T,>(x: T[]) => x[Math.floor(Math.random() * x.length)]
  const mio = (l: Pezzo[]) => aCaso(l.filter((x) => x.ok)).id
  const sorpresa = () => {
    setProvo(null)
    if (vesti) set({ avatar: Math.floor(Math.random() * 12), frame: mio(cornici), hat: mio(accessori) })
    else set({ cardBack: mio(dorsi) as CardBack, table: mio(tavoli) })
  }
  const vesti = anta !== 'carte' && anta !== 'tavolo'
  // nella colonna stretta (telefono di lato) le carte stanno una sotto l'altra, più piccole
  const largo = useVista((v) => v.w < 640 || v.w >= 1024)
  const decks = useDecks()
  const deck = decks.find((d) => d.id === s.deckId) ?? decks[0]

  return (
    <Screen title="Armadio" back={da}>
      <div role="tablist" aria-label="Ante dell’armadio" className="sticky top-0 z-30 -mx-4 mb-4 flex justify-center gap-1 overflow-x-auto bg-fondo-950/85 px-1 py-2 sm:justify-start sm:px-4 backdrop-blur-md">
        {ANTE.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={anta === id} onClick={() => apri(id)} className={clsx('min-h-11 shrink-0 rounded-full border px-2 text-[13px] font-semibold transition sm:px-4 sm:text-sm', anta === id ? 'border-oro bg-oro/15 text-text shadow-[var(--shadow-filo)]' : 'border-white/15 text-muted')}>
            {label}
          </button>
        ))}
      </div>
      <div className="sm:grid sm:grid-cols-[230px_1fr] sm:gap-5 lg:grid-cols-[320px_1fr] lg:gap-8">
        <div className="sticky top-[3.75rem] z-20 -mx-1 mb-6 self-start rounded-3xl bg-fondo-950/85 p-1 backdrop-blur-md lg:mx-0">
          {vesti ? (
            <>
              <Suspense fallback={<div className="mb-[3.25rem] h-48 rounded-3xl border-2 border-white/15 lg:h-80" />}>
                <Anteprima avatar={intero} nome={nome} className="h-48 lg:h-80" />
              </Suspense>
              <div className="pointer-events-none absolute left-4 top-4">
                <Avatar name={nome} avatar={intero} size={46} />
              </div>
            </>
          ) : (
            <div data-table-preview={tavolo ?? undefined} className="table-swatch panno felt flex h-48 items-center justify-center gap-2 rounded-3xl sm:max-lg:flex-col lg:h-80 lg:flex-col lg:gap-5" role="img" aria-label="Come vengono le carte sul tavolo">
              <div className="flex gap-2">
                <CardView faceUp={false} back={dorso} width={largo ? 72 : 54} />
                <CardView faceUp={false} back={dorso} width={largo ? 72 : 54} className="-ml-10 rotate-6" />
              </div>
              <div className="flex">
                {(['D1', 'S3', 'C10'] as const).map((c, i) => <CardView key={c} card={c} width={largo ? 72 : 54} style={{ rotate: `${(i - 1) * 8}deg`, marginLeft: i ? -22 : 0, translate: `0 ${i === 1 ? -6 : 0}px` }} />)}
              </div>
            </div>
          )}
          <button onClick={sorpresa} aria-label="Scegli a caso" title="Scegli a caso" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-fondo-950/80 text-text transition active:scale-90">
            <Dices size={20} />
          </button>
          {provo && (
            <div className="mt-2 flex flex-wrap items-center gap-2 px-2 pb-1" role="status">
              <Lock size={16} className="shrink-0 text-oro" />
              <p className="min-w-[80%] flex-1 text-xs leading-snug"><b className="text-sm">{provo.x.nome}</b><br /><span className="text-muted">{provo.x.come}</span></p>
              <Button size="sm" variant="outline" onClick={() => setProvo(null)}>Togli</Button>
              {provo.x.vedi && <Button size="sm" onClick={provo.x.vedi}>Come si vince</Button>}
            </div>
          )}
        </div>

        <div className="min-w-0">
          {anta === 'personaggio' && (
            <>
              <Titolo>Chi sei al tavolo</Titolo>
              <div className="grid grid-cols-4 gap-3 lg:grid-cols-6">
                {Array.from({ length: 12 }, (_, i) => (
                  <button key={i} onClick={() => set({ avatar: i })} aria-pressed={avatar === i} aria-label={`Avatar ${i + 1}`} className={clsx('justify-self-center rounded-full p-0.5 transition', avatar === i ? 'ring-2 ring-oro ring-offset-2 ring-offset-fondo-900' : 'opacity-70 hover:opacity-100')}>
                    <Avatar name={nome} avatar={avatarId(i)} size={64} />
                  </button>
                ))}
              </div>
            </>
          )}

          {anta === 'accessori' && (
            <>
              <Titolo lista={accessori}>Accessori</Titolo>
              <Griglia lista={accessori} ora={addosso} onScelta={(x) => scegli('accessori', x, () => set({ hat: x.id }))}>
                {(x) => <Avatar name={nome} avatar={x.id ? `${avatarId(avatar)}~~${x.id}` : avatarId(avatar)} size={52} />}
              </Griglia>
            </>
          )}

          {anta === 'cornici' && (
            <>
              <Titolo lista={cornici} nota="La vedono tutti, anche online.">Cornici</Titolo>
              <Griglia lista={cornici} ora={cornice} onScelta={(x) => scegli('cornici', x, () => set({ frame: x.id }))}>
                {(x) => <Avatar name={nome} avatar={x.id ? `${avatarId(avatar)}~${x.id}` : avatarId(avatar)} size={48} />}
              </Griglia>
            </>
          )}

          {anta === 'carte' && (
            <>
              <Titolo lista={dorsi}>Il dorso</Titolo>
              <Griglia lista={dorsi} ora={dorso} onScelta={(x) => scegli('carte', x, () => set({ cardBack: x.id as CardBack }))}>
                {(x) => <CardView faceUp={false} back={x.id as CardBack} width={56} />}
              </Griglia>
              <div className="mt-8"><Titolo nota="Vale per i giochi con le carte italiane.">Il mazzo</Titolo></div>
              <SceltaMazzo />
              {deck?.faces === 'builtin' && (
                <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
                  <div>
                    <p className="mb-2 text-sm text-muted">Stile carte</p>
                    <Seg value={s.cardStyle} options={CARD_STYLES} onChange={(cardStyle) => set({ cardStyle })} />
                  </div>
                  <div>
                    <p className="mb-2 text-sm text-muted">Illustrazioni di figure e assi</p>
                    <Seg value={s.artLayout} options={[['full', 'A tutta carta'], ['frame', 'In cornice']]} onChange={(artLayout) => set({ artLayout })} />
                  </div>
                </div>
              )}
              <Link to="/mazzo" className="mt-3 inline-flex min-h-11 items-center text-sm text-mio underline">Guarda tutte le carte (italiane e francesi)</Link>
              {deck?.credits && <p className="text-xs text-muted">Crediti: {deck.credits}</p>}
            </>
          )}

          {anta === 'tavolo' && (
            <>
              <Titolo lista={tavoli}>Il tappeto</Titolo>
              <Griglia lista={tavoli} ora={tavolo} largo onScelta={(x) => scegli('tavolo', x, () => set({ table: x.id }))}>
                {(x) => <span data-table-preview={x.id ?? undefined} className="table-swatch panno felt block h-16 w-full rounded-xl" />}
              </Griglia>
            </>
          )}
        </div>
      </div>
      <UnlockInfo target={info} onClose={() => setInfo(null)} nickname={s.nickname} avatar={avatarId(avatar)} />
    </Screen>
  )
}
const giorno = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })

/** titolo di un'anta, con quanti pezzi hai già */
function Titolo({ children, lista, nota }: { children: React.ReactNode; lista?: Pezzo[]; nota?: string }) {
  const veri = lista?.filter((x) => x.id !== null) ?? []
  const manca = veri.some((x) => !x.ok)
  return (
    <>
      <h2 className="font-display text-xl insegna">{children}{lista && <span className="ml-2 font-cifre text-sm text-muted">{veri.filter((x) => x.ok).length} su {veri.length}</span>}</h2>
      <p className="mb-3 mt-1 text-xs text-muted">{[manca && 'Quelli col lucchetto li puoi provare: restano tuoi quando li vinci.', nota].filter(Boolean).join(' ')}</p>
    </>
  )
}

function Griglia({ lista, ora, largo, onScelta, children }: { lista: Pezzo[]; ora: string | null; /** caselle larghe: i tavoli */ largo?: boolean; onScelta: (x: Pezzo) => void; children: (x: Pezzo) => React.ReactNode }) {
  return (
    <div className={clsx('grid gap-3', largo ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-5')}>
      {lista.map((x) => {
        const scelto = ora === x.id
        return (
          <div key={x.id ?? 'niente'} className="relative">
            <button onClick={() => onScelta(x)} aria-pressed={scelto} aria-label={x.ok ? x.nome : `${x.nome}, da vincere: provalo`} className={clsx('flex h-full w-full flex-col items-center justify-between gap-3 rounded-2xl p-2 pt-5 transition', scelto ? (x.ok ? 'bg-mio/15 ring-2 ring-mio' : 'bg-oro/10 ring-2 ring-oro') : 'bg-fondo-950/40 hover:bg-fondo-950/70')}>
              <span className={clsx(largo && 'w-full', !x.ok && !scelto && 'opacity-45 grayscale')}>{children(x)}</span>
              <span className="w-full text-balance break-words text-center text-xs leading-tight">{x.nome}</span>
            </button>
            {x.info ? (
              <button onClick={x.vedi} aria-label={`Come si sblocca: ${x.nome}`} className={clsx('absolute -right-1 -top-1 flex h-10 w-10 items-start justify-end p-2', x.ok ? 'text-mio' : 'text-muted')}>{x.ok ? <Info size={15} /> : <Lock size={14} />}</button>
            ) : !x.ok && <Lock size={14} className="absolute right-2 top-2 text-muted" />}
          </div>
        )
      })}
    </div>
  )
}

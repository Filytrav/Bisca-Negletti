import { ORO } from '../core/tinta'
import clsx from 'clsx'
import { motion } from 'motion/react'
import { useState } from 'react'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { GAME_IDS, type GameId } from '../core/engine'
import { PLATINUM, SHOWCASE_MAX, totalsOf, useStats, type StatsSnapshot, type Trophy } from '../core/stats'
import { THEMED_EVENTS, themedCount } from '../core/themed'
import { Medal } from '../play/common'
import { Modal } from '../ui/Modal'
import { TrophyCup, trophyKind, TROPHY_COLORS } from '../ui/TrophyCup'
import { Showcase } from '../ui/Showcase'
import { MedalModal } from './MedalModal'

export type Item = { type: 'platino'; game: GameId; date: number } | { type: 'coppa'; t: Trophy }

const day = (t: number) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const placeText = (p: number, of: number) => (p === 1 ? 'Vincitore' : p === 2 ? 'Finalista' : `${p}° posto`) + (of > 2 ? ` su ${of}` : '')

const itemId = (it: Item) => (it.type === 'coppa' ? it.t.id : `plat-${it.game}`)
const itemDate = (it: Item) => (it.type === 'coppa' ? it.t.date : it.date)

/** tutti i trofei: coppe e targhe (tornei, eventi, eventi a tema completati) e platini, i più nuovi prima */
export function allItems(t: StatsSnapshot): Item[] {
  const tema: Trophy[] = THEMED_EVENTS.filter((e) => themedCount(t, e) >= e.need).map((e) => ({
    id: `tema-${e.id}`,
    name: e.name,
    kind: 'evento',
    tema: true,
    place: 2,
    of: 0,
    date: Math.max(0, ...Object.entries(t.themed ?? {}).filter(([k]) => k.startsWith(`${e.id}:`)).map(([, v]) => v)),
    games: [],
  }))
  return [
    ...[...(t.trophies ?? []), ...tema].map((x) => ({ type: 'coppa' as const, t: x })),
    ...GAME_IDS.filter((g) => t.unlocked?.[PLATINUM[g].id]).map((g) => ({ type: 'platino' as const, game: g, date: t.unlocked[PLATINUM[g].id] })),
  ].sort((a, b) => itemDate(b) - itemDate(a))
}

/** la vetrina: quella scelta, oppure in automatico coppe vinte, poi platini, poi targhe */
export function showcaseOf(t: StatsSnapshot, all = allItems(t)): Item[] {
  if (t.showcase) {
    const byId = new Map(all.map((it) => [itemId(it), it]))
    return t.showcase.ids.map((id) => byId.get(id)).filter((x): x is Item => !!x).slice(0, SHOWCASE_MAX)
  }
  const rank = (it: Item) => (it.type === 'coppa' ? (it.t.place === 1 ? 0 : 2) : 1)
  return [...all].sort((a, b) => rank(a) - rank(b) || itemDate(b) - itemDate(a)).slice(0, SHOWCASE_MAX)
}

/** Bacheca trofei: platini dei giochi e coppe/targhe di tornei ed eventi, su mensole di legno. */
export function TrophyCabinet({ totals, title = 'Bacheca trofei', compact }: { totals?: StatsSnapshot; title?: string; compact?: boolean } = {}) {
  const mine = totalsOf(useStats())
  const t = totals ?? mine
  const [sel, setSel] = useState<Item | null>(null)
  const setShowcase = useStats((x) => x.setShowcase)
  const all = allItems(t)
  const cups = (t.trophies ?? []).filter((x) => x.place === 1).length
  const plats = all.filter((i) => i.type === 'platino').length
  // gli altri vedono solo la vetrina; tu vedi tutto e scegli cosa mettere in vetrina
  const own = !totals
  const shown = showcaseOf(t, all)
  const shownIds = new Set(shown.map(itemId))
  const [editing, setEditing] = useState(false)
  const [pick, setPick] = useState<string[]>([])
  const items = own ? all : shown
  const toggle = (id: string) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= SHOWCASE_MAX ? p : [...p, id]))
  const shelves: Item[][] = []
  for (let i = 0; i < Math.max(items.length, 1); i += 4) shelves.push(items.slice(i, i + 4))

  return (
    <>
      <div className={clsx('mb-3 flex items-end justify-between gap-3', compact ? 'mt-4' : 'mt-1')}>
        <h2 className={clsx(compact ? 'text-xs font-semibold uppercase tracking-wider text-muted' : 'font-display text-xl insegna')}>{title}</h2>
        <p className="text-sm text-muted">
          <span className="text-oro">{cups} prim{cups === 1 ? 'o posto' : 'i posti'}</span> · {plats} {plats === 1 ? 'coppa' : 'coppe'} d’oro
        </p>
      </div>
      {own && all.length > 0 && (
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <p className="text-muted">{editing ? `Tocca i trofei da mettere in vetrina (${pick.length}/${SHOWCASE_MAX})` : `★ = in vetrina: è quello che vedono gli altri${t.showcase ? '' : ' (scelta automatica)'}`}</p>
          {editing ? (
            <span className="flex shrink-0 gap-1.5">
              <button onClick={() => setEditing(false)} className="rounded-full border border-white/20 px-3 py-1 text-muted">Annulla</button>
              <button
                onClick={() => {
                  setShowcase(pick)
                  setEditing(false)
                }}
                className="tasto rounded-full px-3 py-1"
              >
                Salva
              </button>
            </span>
          ) : (
            <button
              onClick={() => {
                setPick([...shownIds])
                setEditing(true)
              }}
              className="shrink-0 rounded-full border border-oro/60 px-3 py-1 text-oro"
            >
              Scegli la vetrina
            </button>
          )}
        </div>
      )}
      <div className="rounded-3xl border border-oro/30 bg-fondo-950/60 p-3">
        {shelves.map((row, r) => (
          <div key={r} className="relative mb-3 last:mb-0">
            <div className="grid min-h-[110px] grid-cols-4 items-end gap-2 px-1 pb-2">
              {row.map((it, i) => (
                <motion.button
                  key={itemId(it)}
                  onClick={() => (editing ? toggle(itemId(it)) : setSel(it))}
                  aria-pressed={editing ? pick.includes(itemId(it)) : undefined}
                  className={clsx('relative flex flex-col items-center gap-1 rounded-xl', editing && !pick.includes(itemId(it)) && 'opacity-40')}
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: (r * 4 + i) * 0.05, type: 'spring', stiffness: 300, damping: 18 }}
                  whileHover={{ y: -4 }}
                >
                  {own && (editing ? pick.includes(itemId(it)) : shownIds.has(itemId(it))) && <span className="absolute -top-1 right-[calc(50%-39px)] z-10 text-sm text-oro drop-shadow-[0_2px_3px_rgb(0_0_0/0.55)]">★</span>}
                  {it.type === 'coppa' ? <TrophyCup color={it.t.color ?? 'oro'} emblem={it.t.emblem} emblemBg={it.t.emblemBg} size={62} kind={trophyKind(it.t)} place={it.t.place} /> : <Medal id={PLATINUM[it.game].id} size={62} />}
                  <span className="w-full truncate text-center text-[11px] text-muted">{it.type === 'coppa' ? it.t.name : GAME_NAMES[it.game].classic}</span>
                </motion.button>
              ))}
              {!items.length && <p className="col-span-4 self-center text-center text-sm text-muted">{totals ? 'Ancora nessun trofeo.' : 'Vinci un torneo o la coppa d’oro di un gioco per riempire la bacheca.'}</p>}
            </div>
            {/* mensola */}
            <div className="mensola h-2.5 rounded-full shadow-[0_4px_12px_color-mix(in_srgb,var(--terzo)_35%,transparent),0_-1px_0_rgb(255_209_102/0.4)_inset]" />
          </div>
        ))}
      </div>

      <MedalModal id={sel?.type === 'platino' ? PLATINUM[sel.game].id : null} onClose={() => setSel(null)} unlocked={t.unlocked} totals={t} />
      <Modal open={sel?.type === 'coppa'} onClose={() => setSel(null)} title={sel?.type === 'coppa' ? sel.t.name : ''}>
        {sel?.type === 'coppa' && (
          <div className="flex flex-col items-center text-center">
            <Showcase color={TROPHY_COLORS[sel.t.color ?? 'oro']?.c[1] ?? ORO} size={150}>
              <TrophyCup color={sel.t.color ?? 'oro'} emblem={sel.t.emblem} emblemBg={sel.t.emblemBg} size={150} kind={trophyKind(sel.t)} place={sel.t.place} />
            </Showcase>
            <p className={clsx('mt-2 font-display text-xl', sel.t.place === 1 ? 'text-oro' : 'text-text')}>{sel.t.tema ? 'Evento completato' : placeText(sel.t.place, sel.t.of)}</p>
            <p className="text-sm text-muted">
              {sel.t.tema ? 'Evento a tema' : sel.t.kind === 'evento' ? 'Torneo in programma' : 'Torneo'} · {day(sel.t.date)}
              {sel.t.vs ? ` · contro ${sel.t.vs}` : ''}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {sel.t.games.map((g) => (
                <span key={g} className="flex items-center gap-1 rounded-full border border-white/15 py-0.5 pl-0.5 pr-2 text-[11px]">
                  <img src={coverUrl(g)} alt="" className="h-4 w-5 rounded-full object-cover" />
                  {GAME_NAMES[g].classic}
                </span>
              ))}
            </div>
            {sel.t.frame && <p className="mt-3 text-xs text-mio">Hai vinto anche la cornice {sel.t.natale ? 'Re del Natale' : 'del torneo'}: la trovi in Cornice.</p>}
          </div>
        )}
      </Modal>
    </>
  )
}

import clsx from 'clsx'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { SENZA_FINE, type EventoNuovo } from '../core/bar'
import { BRAND, GAME_NAMES } from '../core/brand'
import { piuGiorni, prossimo, SETTIMANA } from '../core/calendario'
import { todayKey } from '../core/daily'
import { sfx } from '../core/fx'
import { accessoryUrl, sfidePossibili, STRISCE, THEMED_EVENTS } from '../core/themed'
import { cambiaEvento, salvaEvento } from '../online/bancone'
import { Button } from '../ui/Button'
import { Seg } from '../ui/Controlli'
import { CAMPO } from '../ui/FormAccount'
import { Modal } from '../ui/Modal'
import { Guaio, useMossa } from './Bancone'

type Modello = Omit<EventoNuovo, 'da' | 'a'> & { giorni: number }
const MODELLI: Modello[] = [
  { nome: `Venerdì ${BRAND.dei}`, icona: '🍀', giorni: 1, ogni: 5, premio: 'cilindro26', need: 3, sfide: ['briscola-medio', 'scopa-2', 'bugie-win', 'dadi-win'] },
  { nome: 'Compleanno del bar', icona: '🎁', giorni: 7, premio: 'cilindro26', need: 4, sfide: ['briscola-medio', 'scopa-2', 'tressette-win', 'dama-re', 'memory-win'] },
  { nome: 'Settimana della Briscola', icona: '🃏', giorni: 7, premio: 'cilindro26', need: 3, sfide: ['briscola-70', 'briscola-medio', 'chiamata-win', 'briscola-poteri'] },
  { nome: 'Settimana dei bugiardi', icona: '🎭', giorni: 7, premio: 'maschera27', need: 3, sfide: ['dadi-win', 'dadi-2', 'bugie-2', 'bugie-win'], striscia: 'carnevale' },
  { nome: 'Settimana dei poteri', icona: '⚡', giorni: 7, premio: 'strega27', need: 3, sfide: ['navale-poteri', 'briscola-poteri', 'dama-poteri'], striscia: 'halloween' },
]
const ICONE = ['🎉', '🎁', '🃏', '🎭', '⚡', '👑', '⭐', '🍀', '🎲', '🔥', '❄️', '🎰']
const NOMI_STRISCE: Record<string, string> = { carnevale: 'Carnevale', pasqua: 'Pasqua', estate: 'Estate', halloween: 'Halloween' }
const [MIN, MAX] = [3, 5]

/** Un evento fatto da qui: si parte da un modello e si cambia quello che si vuole. Sfide e premi sono quelli che il gioco ha già. */
export function EventoForm({ id, evento, onClose }: { /** uno già salvato e non ancora cominciato */ id?: string; evento?: EventoNuovo; onClose: () => void }) {
  const oggi = todayKey()
  const da = (m: Modello): EventoNuovo => {
    const { giorni, ...x } = m, ci = new Set(sfidePossibili().map((c) => c.id)), sfide = x.sfide.filter((s) => ci.has(s))
    if (x.ogni !== undefined) return { ...x, sfide, need: Math.min(x.need, sfide.length), da: prossimo(x.ogni, piuGiorni(oggi, 1)), a: SENZA_FINE }
    return { ...x, sfide, need: Math.min(x.need, sfide.length), da: piuGiorni(oggi, 7), a: piuGiorni(oggi, 6 + giorni) }
  }
  const [e, setE] = useState<EventoNuovo | null>(evento ?? null)
  const { occupato, guaio, fai } = useMossa()
  const cambia = (x: Partial<EventoNuovo>) => setE((v) => v && { ...v, ...x })
  if (!e) {
    return (
      <Modal open onClose={onClose} title="Evento nuovo">
        <p className="mb-3 text-sm text-muted">Scegli da dove partire: poi cambi tutto quello che vuoi.</p>
        <div className="space-y-2">
          {[...MODELLI, { nome: '', icona: '🎉', giorni: 7, premio: THEMED_EVENTS[0].accessory.id, need: 3, sfide: [] } satisfies Modello].map((m) => (
            <button key={m.nome} onClick={() => { sfx('tap'); setE(da(m)) }} className="voce-pausa flex min-h-13 w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left">
              <span className="text-2xl" aria-hidden>{m.icona}</span>
              <span className="min-w-0 flex-1 leading-tight"><b className="block">{m.nome || 'Da zero'}</b><span className="text-xs text-muted">{m.nome ? `${m.sfide.length} sfide, ${m.ogni === undefined ? `${m.giorni} giorni` : `torna ogni ${SETTIMANA[m.ogni]}`}` : 'Nome, sfide e premio li scegli tu'}</span></span>
            </button>
          ))}
        </div>
      </Modal>
    )
  }
  const pool = sfidePossibili()
  const cosaManca = !e.nome.trim() ? 'Manca il nome.' : !e.da || !e.a || e.da > e.a ? 'Controlla le date.' : e.a < oggi ? 'È già finito: cambia le date.' : e.sfide.length < MIN ? `Scegli almeno ${MIN} sfide.` : ''
  const sfida = (s: string) => {
    const sfide = e.sfide.includes(s) ? e.sfide.filter((x) => x !== s) : e.sfide.length < MAX ? [...e.sfide, s] : e.sfide
    sfx('tap')
    cambia({ sfide, need: Math.max(1, Math.min(e.need, sfide.length)) })
  }
  const salva = async () => {
    const nome = e.nome.trim()
    const riuscito = await fai(async () => {
      await salvaEvento(id ?? `mio${Date.now().toString(36)}`, { ...e, nome }, nome)
      // le date scritte qui valgono al posto di quelle spostate dal calendario
      if (id) await cambiaEvento(id, null, nome)
    })
    if (riuscito) onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={id ? 'Cambia l’evento' : 'Evento nuovo'}
      footer={<div className="w-full">{cosaManca && <p className="mb-2 text-sm text-oro">{cosaManca}</p>}<Guaio>{guaio}</Guaio><div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Annulla</Button><Button disabled={!!cosaManca || occupato} onClick={() => void salva()}>Salva l’evento</Button></div></div>}
    >
      <div className="space-y-5">
        <label className="block text-sm">Nome<input value={e.nome} maxLength={40} onChange={(x) => cambia({ nome: x.target.value })} className={`${CAMPO} mt-1`} /></label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Icona">
          {ICONE.map((i) => <button key={i} aria-pressed={e.icona === i} aria-label={`Icona ${i}`} onClick={() => cambia({ icona: i })} className={clsx('h-10 w-10 rounded-xl text-xl', e.icona === i ? 'bg-mio/25 ring-2 ring-mio' : 'bg-fondo-950/40')}>{i}</button>)}
        </div>
        <div>
          <p className="mb-1.5 text-sm">Quando</p>
          <Seg pieno options={[[0, 'Una volta'], [1, 'Ogni settimana']] as [number, string][]} value={e.ogni === undefined ? 0 : 1} onChange={(si) => cambia(si ? { ogni: 5, da: prossimo(5, piuGiorni(oggi, 1)), a: SENZA_FINE } : { ogni: undefined, da: piuGiorni(oggi, 7), a: piuGiorni(oggi, 13) })} />
        </div>
        {e.ogni !== undefined ? (
          <div>
            <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Giorno della settimana">
              {[1, 2, 3, 4, 5, 6, 0].map((g) => <button key={g} aria-pressed={e.ogni === g} aria-label={SETTIMANA[g]} onClick={() => cambia({ ogni: g, da: prossimo(g, piuGiorni(oggi, 1)) })} className={clsx('h-10 min-w-10 rounded-xl px-2 text-sm', e.ogni === g ? 'bg-mio/25 ring-2 ring-mio' : 'bg-fondo-950/40')}>{SETTIMANA[g].slice(0, 3)}</button>)}
            </div>
            <p className="mt-2 text-sm text-muted">Comincia {SETTIMANA[e.ogni]} {new Date(`${e.da}T12:00:00Z`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'UTC' })} e torna da solo, col suo biglietto nel menu, finché non lo spegni. Le sfide fatte restano da una volta all’altra. Se quel giorno c’è già un altro evento, si vede quello.</p>
          </div>
        ) : <div className="grid grid-cols-2 gap-2">
          {([['Dal', 'da'], ['Al', 'a']] as const).map(([n, k]) => <label key={k} className="min-w-0 text-xs text-muted">{n}<input type="date" value={e[k]} onChange={(x) => cambia({ [k]: x.target.value })} className={`${CAMPO} mt-1 min-w-0 px-2.5! text-sm! [color-scheme:dark]`} /></label>)}
        </div>}
        <section>
          <h3 className="font-display">Sfide <span className="font-cifre text-sm text-muted">{e.sfide.length} su {MAX}</span></h3>
          <p className="mb-2 text-sm text-muted">Da {MIN} a {MAX}. Ci sono quelle dei giochi che si vedono adesso.</p>
          <ul className="max-h-72 space-y-1 overflow-y-auto rounded-xl bg-fondo-950/40 p-1.5">
            {pool.map((c) => {
              const si = e.sfide.includes(c.id)
              return (
                <li key={c.id}>
                  <button aria-pressed={si} disabled={!si && e.sfide.length >= MAX} onClick={() => sfida(c.id)} className={clsx('flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left disabled:opacity-40', si && 'bg-mio/20')}>
                    <span className="w-7 text-center text-lg" aria-hidden>{c.icon}</span>
                    <span className="min-w-0 flex-1 text-sm leading-tight"><b className="block">{c.title} <span className="font-normal text-muted">· {GAME_NAMES[c.game!].classic}</span></b><span className="text-xs text-muted">{c.text}</span></span>
                    {si && <Check size={16} className="shrink-0 text-mio" aria-hidden />}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
        {e.sfide.length >= MIN && (
          <div><p className="mb-1.5 text-sm">Quante ne servono per il premio</p><Seg pieno options={Array.from({ length: e.sfide.length - 1 }, (_, i) => [i + 2, String(i + 2)] as [number, string])} value={e.need} onChange={(need) => cambia({ need })} /></div>
        )}
        <section>
          <h3 className="font-display">Premio</h3>
          <p className="mb-2 text-sm text-muted">Un accessorio che il gioco ha già. Chi l’ha già vinto non ne prende un altro.</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {THEMED_EVENTS.map(({ accessory: a }) => <button key={a.id} aria-pressed={e.premio === a.id} onClick={() => cambia({ premio: a.id })} className={clsx('flex flex-col items-center gap-1 rounded-xl p-2 text-center text-xs leading-tight', e.premio === a.id ? 'bg-mio/20 ring-2 ring-mio' : 'bg-fondo-950/40')}><img src={accessoryUrl(a.id)} alt="" className="h-12 w-12 object-contain" />{a.name}</button>)}
          </div>
        </section>
        <div>
          <p className="mb-1.5 text-sm">Disegno in cima alle sfide</p>
          <Seg options={[['', 'Nessuno'], ...STRISCE.map((s) => [s, NOMI_STRISCE[s] ?? s] as [string, string])]} value={e.striscia ?? ''} onChange={(s) => cambia({ striscia: s || undefined })} />
        </div>
      </div>
    </Modal>
  )
}

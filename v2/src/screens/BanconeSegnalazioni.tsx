import { AlertTriangle, Check, Copy, Flag, Play } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GAME_NAMES } from '../core/brand'
import type { GameId } from '../core/engine'
import { RULES, type Replay } from '../core/replays'
import { segnaRisolta, type Voce } from '../online/bancone'
import { Button } from '../ui/Button'
import { Schede } from '../ui/Schede'
import { Vuoto } from '../ui/Vuoto'
import { Attesa, fa, Guaio, useMossa } from './Bancone'

/** la partita dentro a una segnalazione, pronta da rivedere; null se non c'era o era troppo lunga */
export function partitaDi(match: string | undefined, id: string, at: number): Replay | null {
  try {
    const m = JSON.parse(match ?? '')
    if (!Object.hasOwn(GAME_NAMES, m.game) || !Array.isArray(m.moves) || !m.moves.length || !Array.isArray(m.seats)) return null
    return { id, at, game: m.game, seed: m.seed, opts: m.opts, mySeat: m.mySeat ?? 0, seats: m.seats.map((s: { name: string; kind: string }) => ({ name: s.name, bot: s.kind === 'bot' })), moves: m.moves.map((x: unknown) => JSON.stringify(x)), scores: [], winners: [], rules: RULES }
  } catch {
    return null
  }
}
const giocoDi = (match?: string): GameId | null => {
  try {
    const g = JSON.parse(match ?? '').game
    return Object.hasOwn(GAME_NAMES, g) ? g : null
  } catch {
    return null
  }
}
/** telefono o computer, da come si presenta il browser */
export const apparecchio = (ua = '') => (/iPhone|iPad/.test(ua) ? 'iPhone o iPad' : /Android/.test(ua) ? 'Android' : /Electron/.test(ua) ? 'app per Windows' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : 'altro')

export function Segnalazioni({ voci, onVoci }: { voci: Voce[] | null; onVoci: (v: Voce[]) => void }) {
  const [quali, setQuali] = useState<'aperte' | 'risolte'>('aperte')
  const { occupato, guaio, fai } = useMossa()
  if (!voci) return <Attesa />
  const lista = voci.filter((v) => v.risolta === (quali === 'risolte'))
  const segna = (v: Voce, si: boolean) => fai(async () => {
    await segnaRisolta(v.id, si)
    onVoci(voci.map((x) => (x.id === v.id ? { ...x, risolta: si } : x)))
  })
  return (
    <>
      <Schede piccole voci={[['aperte', `Da guardare (${voci.filter((v) => !v.risolta).length})`], ['risolte', 'Risolte']]} scelta={quali} onScelta={setQuali} nome="Quali" className="mb-2" />
      <Guaio>{guaio}</Guaio>
      {!lista.length && <Vuoto chi="prof">{quali === 'aperte' ? 'Niente da guardare: nessuno si lamenta.' : 'Quelle che segni come risolte finiscono qui.'}</Vuoto>}
      <div className="space-y-3">{lista.map((v) => <Una key={v.id} v={v} occupato={occupato} onRisolta={(si) => void segna(v, si)} />)}</div>
      {lista.length > 0 && <p className="mt-4 text-center text-xs text-muted">Di ogni giocatore restano le ultime 6 segnalazioni e gli ultimi 10 errori.</p>}
    </>
  )
}

function Una({ v, occupato, onRisolta }: { v: Voce; occupato: boolean; onRisolta: (si: boolean) => void }) {
  const [copiato, setCopiato] = useState(false)
  const navigate = useNavigate()
  const seg = v.tipo === 'segnalazione' ? v.x : null
  const gioco = giocoDi(seg?.match)
  const partita = seg && partitaDi(seg.match, v.id, v.at)
  const copia = () => navigator.clipboard?.writeText(JSON.stringify({ tipo: v.tipo, ...v.x }, null, 1)).then(() => { setCopiato(true); setTimeout(() => setCopiato(false), 2000) }, () => {})
  return (
    <article className="pannello rounded-2xl p-4">
      <div className="flex items-start gap-3">
        {seg ? <Flag size={18} className="mt-0.5 shrink-0 text-oro" /> : <AlertTriangle size={18} className="mt-0.5 shrink-0 text-suo" />}
        <div className="min-w-0 flex-1 leading-snug">
          <p className="font-semibold">{seg ? (gioco ? GAME_NAMES[gioco].classic : 'Fuori dalle partite') : 'Errore del gioco'}</p>
          <p className="text-xs text-muted">{v.nome} · {new Date(v.at).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} ({fa(v.at)})</p>
        </div>
      </div>
      <p className="mt-2 text-sm [overflow-wrap:anywhere]">{v.tipo === 'segnalazione' ? v.x.note || <span className="text-muted">Non ha scritto niente.</span> : v.x.msg}</p>
      <details className="mt-2 text-xs text-muted">
        <summary className="flex min-h-9 cursor-pointer items-center text-mio">Dettagli</summary>
        <div className="space-y-1.5 [overflow-wrap:anywhere]">
          <p>Versione {v.x.v} · {apparecchio(v.x.ua)}{seg && ` · schermo ${seg.screen?.[0]} per ${seg.screen?.[1]}`}</p>
          {seg && <p>Pagina {seg.where}{seg.room && `, stanza ${seg.room}`}</p>}
          {!!seg?.off?.length && <p>Fuori posto: {seg.off.join('; ')}</p>}
          {!!seg?.errors?.length && <p>Errori: {seg.errors.join('; ')}</p>}
          {!!seg?.texts?.length && <p>Scritte: {seg.texts.map((t) => t.replace(/ @-?\d.*$/, '')).join(' | ')}</p>}
          {v.tipo === 'errore' && <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px]">{JSON.stringify(v.x, null, 1)}</pre>}
        </div>
      </details>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant={v.risolta ? 'outline' : 'pieno'} icon={v.risolta ? undefined : <Check size={16} />} disabled={occupato} onClick={() => onRisolta(!v.risolta)}>{v.risolta ? 'Rimettila da guardare' : 'Risolto'}</Button>
        {partita && <Button size="sm" variant="outline" icon={<Play size={16} />} onClick={() => navigate('/replay/segnalata', { state: { replay: partita } })}>Rivedi la partita</Button>}
        <Button size="sm" variant="outline" icon={<Copy size={16} />} onClick={copia}>{copiato ? 'Copiata' : 'Copia'}</Button>
      </div>
    </article>
  )
}

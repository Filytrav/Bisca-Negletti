import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { chiaveSfida, daCodice, punti, segnaTentativo, tentativo } from '../core/batti'
import { GAME_NAMES } from '../core/brand'
import { describeOpts } from '../core/gameOptions'
import { partitaColSeme } from '../core/savedGame'
import { useSettings } from '../core/settings'
import { siGioca } from '../core/vetrina'
import { Confronto, segnaAperta } from '../play/Batti'
import type { MatchConfig, Seat } from '../play/useMatch'
import { useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Panel, Screen } from '../ui/Screen'

/** "Batti la mia mano": quello che vede chi apre il link di un amico (core/batti.ts). Una prova sola. */
export default function Batti() {
  const { codice = '' } = useParams()
  const navigate = useNavigate()
  const nickname = useSettings((x) => x.nickname)
  const avatar = useMyAvatar()
  const s = useMemo(() => daCodice(codice), [codice])
  const k = chiaveSfida(codice)
  const fatto = tentativo(k)
  const salvata = s && partitaColSeme(s.seed)
  const aMeta = salvata?.cfg.opts?.batti === k ? salvata : null
  if (!s || !siGioca(s.game))
    return (
      <Screen title="Batti la mia mano" back="/">
        <Panel className="mx-auto max-w-md text-center">
          <p>{s ? 'Questo gioco adesso non c’è.' : 'Questo link non funziona: forse è arrivato a metà. Fattelo rimandare.'}</p>
          <Button className="mt-4" onClick={() => navigate('/')}>Vai al bar</Button>
        </Panel>
      </Screen>
    )
  const regole = describeOpts(s.game, s.opts)
  // iniziata, e poi la partita a metà non c'è più: la prova era quella
  const buttata = !!fatto?.iniziata && !fatto.esito && !aMeta
  const gioca = () => {
    segnaAperta(k, codice)
    if (aMeta) return navigate('/partita', { state: { ...aMeta.cfg, resume: aMeta.moves } })
    segnaTentativo(k, {})
    const seats: Seat[] = s.bots.map((b) => ({ ...b, kind: 'bot' }))
    seats.splice(s.io, 0, { name: nickname || 'Tu', kind: 'human', avatar })
    navigate('/partita', { state: { game: s.game, mode: 'bot', mySeat: s.io, seed: s.seed, opts: { ...s.opts, batti: k }, seats } satisfies MatchConfig })
  }
  return (
    <Screen title={`${s.nome} ti sfida`} back="/">
      <Panel className="mx-auto max-w-md">
        <p className="text-center">{GAME_NAMES[s.game].classic}, {s.game === 'dama' || s.game === 'forza4' ? 'stessa partita' : 'stesse carte'}</p>
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-filo/40 p-3">
          <img src={coverUrl(s.game)} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />
          <div className="min-w-0">
            <p className="font-semibold">{s.nome} ha fatto {punti(s.esito)}</p>
            <p className="text-sm text-muted">{s.bots.length ? `Contro ${s.bots.map((b) => b.name).join(', ')}` : 'Contro il banco'}{regole && ` · ${regole}`}</p>
          </div>
        </div>
        {fatto?.esito ? (
          <Confronto s={s} codice={codice} mio={fatto.esito} />
        ) : buttata ? (
          <p className="mt-4 text-center text-sm text-muted">L’hai già iniziata e lasciata a metà: la prova era una sola.</p>
        ) : (
          <>
            <p className="mt-4 text-sm text-muted">Giochi la stessa identica partita, una volta sola. Alla fine si vede chi ha fatto meglio.</p>
            <Button className="mt-4 w-full" size="lg" onClick={gioca}>{aMeta ? 'Riprendi' : 'Fammi vedere'}</Button>
          </>
        )}
      </Panel>
    </Screen>
  )
}

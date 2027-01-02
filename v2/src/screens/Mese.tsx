import { Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { meseKey, mesePrima, nomeMese, riassunto, segnaVisto } from '../core/mese'
import { useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Schede } from '../ui/Schede'
import { Panel, Screen } from '../ui/Screen'

/** "Il tuo mese al bar": i conti del mese finito, da mandare agli altri, e quelli di adesso. */
export default function MesePagina() {
  const mesi = totalsOf(useStats()).mesi ?? {}
  const nome = useSettings((s) => s.nickname)
  const ora = meseKey(), prima = mesePrima(ora)
  const ci = [prima, ora].filter((k) => mesi[k])
  const [scelto, setScelto] = useState(ci[0] ?? ora)
  const [esito, setEsito] = useState<string | null>(null)
  const [fa, setFa] = useState(false)
  useEffect(() => segnaVisto(prima), [prima])
  const m = mesi[scelto] && riassunto(mesi[scelto])
  const titolo = `Il tuo ${nomeMese(scelto)}`
  const manda = async () => {
    setFa(true)
    setEsito(null)
    try {
      const { fotoMese } = await import('./fotoMese')
      if ((await fotoMese(m!, `${nomeMese(scelto)} al bar`.replace(/^./, (c) => c.toUpperCase()), nome)) === 'saved') setEsito('Foto salvata nei download.')
    } catch {
      setEsito('La foto non è venuta. Riprova.')
    } finally {
      setFa(false)
    }
  }
  return (
    <Screen title={titolo} back="/">
      <div className="mx-auto w-full max-w-md">
        {ci.length > 1 && <Schede voci={ci.map((k) => [k, nomeMese(k).replace(/^./, (c) => c.toUpperCase())] as const)} scelta={scelto} onScelta={(k) => { setScelto(k); setEsito(null) }} nome="Quale mese" className="mb-4" />}
        {!m ? (
          <Panel className="text-center"><p>Qui si contano le partite di ogni mese. Gioca la prima e torna a vedere.</p></Panel>
        ) : (
          <Panel className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              {([[m.partite, m.partite === 1 ? 'partita' : 'partite'], [m.vinte, m.vinte === 1 ? 'vinta' : 'vinte'], [m.fila, 'di fila']] as const).map(([n, che]) => (
                <p key={che} className="rounded-2xl border border-filo/40 py-3"><b className="block font-display text-3xl text-oro">{n}</b><span className="text-sm text-muted">{che}</span></p>
              ))}
            </div>
            {m.gioco && <Voce img={<img src={coverUrl(m.gioco.g)} alt="" className="h-14 w-20 rounded-xl object-cover" />} titolo="Il tuo gioco">{GAME_NAMES[m.gioco.g].classic}: {m.gioco.n === 1 ? '1 partita' : `${m.gioco.n} partite`}</Voce>}
            {m.nera && <Voce img={<Avatar name={m.nera.nome} avatar={m.nera.chi.startsWith('bot-') ? m.nera.chi : undefined} size={52} />} titolo="La tua bestia nera">{m.nera.nome}: ti ha battuto {m.nera.n} volte</Voce>}
            {m.colpo && <Voce img={<img src={coverUrl(m.colpo.g)} alt="" className="h-14 w-20 rounded-xl object-cover" />} titolo="Il colpo del mese">{m.colpo.titolo}: {m.colpo.testo}</Voce>}
            <Button size="lg" className="w-full" icon={<Share2 size={18} />} disabled={fa} onClick={() => void manda()}>{fa ? 'Preparo la foto…' : 'Condividi'}</Button>
            {esito && <p role="status" className="text-center text-xs text-muted">{esito}</p>}
            {scelto === ora && <p className="text-center text-xs text-muted">Il mese non è finito: i conti cambiano a ogni partita.</p>}
          </Panel>
        )}
      </div>
    </Screen>
  )
}
function Voce({ img, titolo, children }: { img: React.ReactNode; titolo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-filo/40 p-3">
      <span className="flex w-20 shrink-0 justify-center">{img}</span>
      <div className="min-w-0"><p className="font-semibold">{titolo}</p><p className="text-sm text-muted">{children}</p></div>
    </div>
  )
}

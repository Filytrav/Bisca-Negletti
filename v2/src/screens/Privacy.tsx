import { useLocation } from 'react-router-dom'
import { creditiDi, privacyDi, useTesti, valoriDi } from '../core/testi'
import { Panel, Screen } from '../ui/Screen'
import { Testo, usePrendiTesti } from '../ui/Testo'

/** Cosa salva il gioco, dove e per quanto: i testi stanno in core/pagine.ts, e si cambiano anche dal bancone. */
export default function Privacy() {
  const da = (useLocation().state as { da?: string } | null)?.da ?? '/impostazioni'
  usePrendiTesti('privacy', 'crediti')
  const { breve, aggiornata, blocchi } = privacyDi(useTesti((t) => t.privacy))
  const valori = valoriDi(creditiDi(useTesti((t) => t.crediti)))
  return (
    <Screen title="Privacy" back={da}>
      <div className="mb-4 text-muted"><Testo valori={valori}>{breve}</Testo></div>
      <div className="gap-5 md:columns-2">
        {blocchi.map((b) => (
          <Panel key={b.id} className="mb-5 break-inside-avoid">
            {b.titolo && <h2 className="mb-2 font-display text-xl">{b.titolo}</h2>}
            <Testo valori={valori}>{b.testo}</Testo>
          </Panel>
        ))}
      </div>
      <p className="text-center text-xs text-muted">Aggiornata il {aggiornata}. Se cambia qualcosa di importante lo scriviamo nelle Novità.</p>
    </Screen>
  )
}

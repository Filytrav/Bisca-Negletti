import { BRAND } from '../core/brand'
import { CalendarDays } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import { giftWaiting, isXmas, XMAS_ART, XMAS_CHALLENGES, xmasCount, xmasDaysLeft } from '../core/natale'
import { avvisoVivo, useBar } from '../core/bar'
import { useGift } from '../core/nataleUi'
import { totalsOf, useStats } from '../core/stats'
import { daVedere, nomeMese } from '../core/mese'
import { accessoryUrl, eventDaysLeft, liveEvent, themedCount } from '../core/themed'
import { Biglietto } from '../ui/Biglietto'
import { Medaglione } from '../ui/Medaglione'

// i tornei arrivano da Firebase: si caricano dopo, senza rallentare la Home
const TourLine = lazy(() => import('./Events').then((m) => ({ default: m.TourLine })))

const giorni = (n: number) => (n === 1 ? 'ultimo dì' : `${n} giorni`)
const ancora = (n: number) => (n === 1 ? 'ultimo giorno' : `ancora ${n} giorni`)

/**
 * In cima alla Home: un medaglione per ogni evento in corso (la festa, l'evento a tema, il torneo) e il biglietto
 * con l'avviso di chi tiene il bar. Sul telefono stanno in fila; sugli schermi grandi il biglietto va sotto,
 * così il logo sul muro resta libero. Se non c'è niente non si vede.
 */
export function EventBand() {
  const navigate = useNavigate()
  const t = totalsOf(useStats())
  const themed = liveEvent()
  const chiuso = useBar((s) => !!s.chiuso)
  const avviso = useBar((s) => avvisoVivo(s))
  const n = xmasCount(t)
  const won = themed ? themedCount(t, themed) : 0
  const regalo = giftWaiting(t)
  const mese = daVedere(t.mesi)
  // l'evento che torna ogni settimana si appende da solo il suo biglietto, se il muro è libero
  const visto = useBar((s) => s.visto)
  const fisso = themed?.ogni !== undefined && !avviso && !chiuso && visto !== `${themed.id}-${themed.from}` ? themed : null
  return (
    <div data-event-band className="fascia-eventi">
      {(avviso || chiuso) && (
        <Biglietto className={(avviso?.testo.length ?? 0) > 50 || (avviso && chiuso) ? 'biglietto-lungo' : undefined} onChiudi={avviso ? () => useBar.setState({ visto: avviso.id }) : undefined}>
          {avviso && <p className="[overflow-wrap:anywhere]">{avviso.testo}</p>}
          {chiuso && <p className="biglietto-chiuso">Torniamo tra poco: niente stanze nuove, coi bot si gioca</p>}
        </Biglietto>
      )}
      {fisso && (
        <Biglietto className="biglietto-lungo" onChiudi={() => useBar.setState({ visto: `${fisso.id}-${fisso.from}` })}>
          <p className="[overflow-wrap:anywhere]">{fisso.name}: {won >= fisso.need ? 'solo per oggi, ci vediamo al tavolo' : `solo per oggi, ${fisso.challenges.length} sfide e in palio ${fisso.accessory.name}`}</p>
        </Biglietto>
      )}
      <div className="eventi-tondi">
        {isXmas() && (
          <Medaglione nome={`Natale ${BRAND.dei}`} corto="Natale" sotto={regalo ? 'Regalo!' : giorni(xmasDaysLeft())} dettaglio={regalo ? 'apri il regalo' : `${n} sfide su ${XMAS_CHALLENGES.length}, ${ancora(xmasDaysLeft())}`} quanto={n / XMAS_CHALLENGES.length} forte={regalo} onClick={() => (regalo ? useGift.setState({ open: true }) : navigate('/natale'))}>
            <img src={regalo ? XMAS_ART.gift : XMAS_ART.tree} alt="" />
          </Medaglione>
        )}
        {themed && (
          <Medaglione nome={themed.name} corto={themed.name.split(' ')[0]} sotto={themed.ogni === undefined ? giorni(eventDaysLeft(themed)) : 'solo oggi'} dettaglio={`${won} sfide su ${themed.challenges.length}, ${themed.ogni === undefined ? ancora(eventDaysLeft(themed)) : 'solo oggi'}`} quanto={won / themed.challenges.length} onClick={() => navigate('/sfide?evento')}>
            {themed.ogni === 5 ? <img src={`${import.meta.env.BASE_URL}art/eventi/venerdi.webp`} alt="" /> : themed.accessory.art ? <img src={accessoryUrl(themed.accessory.id)} alt="" /> : <span className="text-2xl" aria-hidden>{themed.icon}</span>}
          </Medaglione>
        )}
        {mese && (
          <Medaglione nome={`Il tuo ${nomeMese(mese)} al bar`} corto={nomeMese(mese).replace(/^./, (c) => c.toUpperCase())} sotto="i tuoi conti" forte onClick={() => navigate('/mese')}>
            <CalendarDays size={26} className="text-oro" aria-hidden />
          </Medaglione>
        )}
        <Suspense fallback={null}>
          <TourLine />
        </Suspense>
      </div>
    </div>
  )
}

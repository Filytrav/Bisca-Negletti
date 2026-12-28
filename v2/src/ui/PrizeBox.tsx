import { BRAND } from '../tema'
import { Medal } from '../play/common'
import type { TrophyColor } from '../core/stats'
import { Avatar } from './Avatar'
import { CardView } from './CardView'
import { TrophyCup } from './TrophyCup'

interface PrizeLike {
  color: TrophyColor
  emblem: string
  emblemBg?: string
  frame?: boolean
  natale?: boolean
}

/** Riquadro "Cosa si vince": i premi per posizione, con le immagini. Eventi (Coppa di Natale compresa) e torneo veloce. */
export function PrizeBox({ prize, avatar = 'a1', quick, className }: { prize: PrizeLike; /** avatar su cui provare la cornice (senza cornice né accessori) */ avatar?: string; /** torneo veloce: si vince solo la coppa */ quick?: boolean; className?: string }) {
  const face = avatar.split('~')[0]
  const plaque = (color: TrophyColor, place?: number) => (prize.natale ? <TrophyCup kind="targa-natale" place={place} size={54} /> : <TrophyCup kind="targa" color={color} emblem={prize.emblem} emblemBg={prize.emblemBg} size={54} />)
  const rows: { place: string; items: [React.ReactNode, string][] }[] = prize.natale
    ? [
        {
          place: '1°',
          items: [
            [<TrophyCup kind="natale" size={58} />, 'Coppa di Natale'],
            [<Avatar name="Re" avatar={`${face}~natale-re`} size={36} />, 'Cornice Re del Natale'],
            [<Medal id="natale-re" size={50} />, 'Medaglia Re del Natale'],
            [<CardView faceUp={false} back="gatto" width={36} />, 'Dorso Il gatto nella calza'],
          ],
        },
        { place: '2° e 3°', items: [[plaque('argento', 2), 'Targa di Natale'], [<CardView faceUp={false} back="pupazzo" width={36} />, 'Dorso Il pupazzo di neve']] },
        { place: 'Altri', items: [[plaque('bronzo'), 'Targa col piazzamento']] },
      ]
    : quick
      ? [{ place: '1°', items: [[<TrophyCup color={prize.color} emblem={prize.emblem} emblemBg={prize.emblemBg} size={58} />, 'La coppa, in bacheca']] }]
      : [
          {
            place: '1°',
            items: [
              [<TrophyCup kind="evento" color={prize.color} emblem={prize.emblem} emblemBg={prize.emblemBg} size={58} />, 'Coppa del torneo'],
              ...(prize.frame ? ([[<Avatar key="c" name="Re" avatar={`${face}~ev-${prize.color}`} size={36} />, 'Cornice del torneo']] as [React.ReactNode, string][]) : []),
            ],
          },
          { place: '2°', items: [[plaque('argento'), 'Targa d’argento']] },
          { place: 'Altri', items: [[plaque('bronzo'), 'Targa di bronzo']] },
        ]
  return (
    <section aria-label="Cosa si vince" className={className}>
      <h2 className="mb-2 font-cifre text-[11px] uppercase tracking-widest text-oro">Cosa si vince</h2>
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.place} className={i ? 'flex items-center gap-3 rounded-2xl bg-fondo-950/50 px-3 py-2' : 'flex items-center gap-3 rounded-2xl border border-oro/50 bg-oro/10 px-3 py-2'}>
            <span className={i ? 'w-12 shrink-0 font-display text-sm text-muted' : 'w-12 shrink-0 font-display text-xl text-oro'}>{r.place}</span>
            <div className="flex flex-wrap gap-x-2 gap-y-2">
              {r.items.map(([node, label]) => (
                <div key={label} className="flex w-[4.6rem] flex-col items-center gap-1 text-center">
                  <div className="flex h-16 items-center justify-center">{node}</div>
                  <span className="text-[11px] leading-tight text-muted">{label}</span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {quick && <p className="mt-2 text-xs text-muted">Solo il primo porta a casa la coppa. Conta anche per la medaglia “Re {BRAND.delLocale}” e per il tavolo “Sala d’oro”.</p>}
    </section>
  )
}

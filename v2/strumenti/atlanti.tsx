/** Pagina di servizio: disegna tutte le carte in griglia. strumenti/atlanti.mjs la fotografa e ne fa gli atlanti usati dal motore 3D. */
import '@fontsource/russo-one'
import '@fontsource/lilita-one'
import '../src/index.css'
import { createRoot } from 'react-dom/client'
import { fullDeck } from '../src/core/cards'
import { artUrl, loadDecks, type DeckManifest } from '../src/core/decks'
import { NegFace } from '../src/ui/NegFace'
import { BarFace, BarFrancese } from '../src/ui/BarFace'
import { FrenchCard, FrenchPipCard, FRENCH_SUITS, type FrenchFigure, type FrenchRank } from '../src/ui/FrenchCard'

const W = 320
const H = 512
const FR = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const
const base = import.meta.env.BASE_URL
const RETRI = ['negletti', 'logo', 'bar', 'oro', 'arcade', 'galassia', 'leggenda', 'natale', 'maglione', 're-natale']

function Griglia({ id, cols, children }: { id: string; cols: number; children: React.ReactNode[] }) {
  return (
    <div id={id} style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${W}px)`, width: cols * W }}>
      {children.map((c, i) => (
        <div key={i} className="cella" style={{ width: W, height: H, overflow: 'hidden', background: id.includes('bar') ? '#dcc492' : '#0a0a1f' }}>{c}</div>
      ))}
    </div>
  )
}

loadDecks().then((decks: DeckManifest[]) => {
  const d = decks[0]
  const carte = fullDeck()
  const v = (['pop', 'retro'] as const).flatMap((s) => [true, false].map((full) => ({ s, full })))
  createRoot(document.getElementById('root')!).render(
    <>
      {v.map(({ s, full }) => (
        <Griglia key={s + full} id={`${s}-${full ? 'full' : 'frame'}`} cols={8}>
          {carte.map((c) => <NegFace key={c} card={c} variant={s} art={artUrl(d, c)} full={full} />)}
        </Griglia>
      ))}
      <Griglia id="bar" cols={8}>{carte.map((c) => <BarFace key={c} card={c} />)}</Griglia>
      <Griglia id="francese" cols={8}>
        {[
          ...FRENCH_SUITS.flatMap((s) => FR.map((r) => (/[JQK]/.test(r) ? <FrenchCard mazzo="negletti" key={r + s} figure={r as FrenchFigure} suit={s} width={W} /> : <FrenchPipCard mazzo="negletti" key={r + s} rank={r as FrenchRank} suit={s} width={W} />))),
          <img key="j" src={`${base}decks/negletti/jolly.webp`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />,
        ]}
      </Griglia>
      <Griglia id="francese-bar" cols={8}>
        {[...FRENCH_SUITS.flatMap((s) => FR.map((r) => <BarFrancese key={r + s} rank={r} suit={s} />)), <img key="j" src={`${base}decks/bar/jolly.webp`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />]}
      </Griglia>
      <Griglia id="retri" cols={5}>
        {RETRI.map((r) =>
          <img key={r} style={{ width: '100%', height: '100%', objectFit: 'cover' }} src={r === 'negletti' ? `${base}decks/negletti/back-illustrato.webp` : r === 'logo' ? `${base}decks/negletti/back.png` : r === 'bar' ? `${base}decks/bar/dorso.webp` : `${base}art/backs/${r}.webp`} />,
        )}
      </Griglia>
    </>,
  )
})

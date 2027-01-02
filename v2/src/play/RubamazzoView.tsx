import { ORO, tinta } from '../core/tinta'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fullDeck, rankOf, type CardId, sortHand } from '../core/cards'
import { sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { optionsFor, type RubaMove, type RubaState, type Take } from '../games/rubamazzo/engine'
import { Ancora } from '../tre/ancore'
import { Carte, griglia, useMano } from '../tre/carte'
import { disponi } from '../tre/disponi'
import { Comandi, Partita, pila, usePalco } from '../tre/palco'
import { contaPunti } from '../tre/punti'
import type { V3 } from '../tre/scena'
import { carte, cheer, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TurnBanner, useDealIntro, useHandoff, isMe } from './common'
import type { GameViewProps } from './GameView'
import { lazo, LAZO_TIRA } from '../tre/momenti/carte'
import { conMomenti } from '../tre/momenti/regia'
import { useFacts, useMatch } from './useMatch'

export default function RubamazzoView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<RubaState, RubaMove>(cfg, remoteMoves)
  const s = m.state
  const n = s.n
  const f = speedFactor()
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const deal = useDealIntro(`${cfg.seed}-${s.deck.length}`, m.hold)
  const canPlay = m.canAct && m.current === viewer && !handoff.needCover && !deal.intro
  const moves = m.history.length
  const [choose, setChoose] = useState<{ card: CardId; options: Take[] } | null>(null)
  useEffect(() => setChoose(null), [s.last])

  // effetti: presa, furto
  const [stamp, setStamp] = useState<string | null>(null)
  useEffect(() => {
    if (!s.last) return
    const L = s.last
    const lazoSu = L.take.kind === 'steal' && L.stolen > 0 && conMomenti()
    if (!lazoSu) sfx(L.take.kind === 'none' ? 'card' : L.take.kind === 'steal' ? 'steal' : 'take')
    if (L.take.kind === 'steal' && L.stolen > 0) {
      setStamp(L.stolen >= 6 ? `RUBATI ${L.stolen + 1}!` : 'RUBATO!')
      vibrate([40, 30, 70])
      cheer(cfg.seats[L.player])
      cheer(cfg.seats[L.take.from], 'bad')
    } else if (L.take.kind === 'table' && L.got.length >= 2) setStamp('DOPPIA!')
    const t = setTimeout(() => setStamp(null), 1300 * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.last])

  const play = (card: CardId) => {
    if (!canPlay) return
    const options = optionsFor(s, card)
    if (options.length === 1) return m.submit({ card, take: options[0] })
    setChoose({ card, options })
  }

  const names = cfg.seats.map((x, i) => (isMe(i, viewer) && cfg.mode !== 'local' ? 'Tu' : x.name))
  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">Punti = carte nel mazzetto</p>,
      summary: { game: 'rubamazzo' as const, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
      live: () => ({ flags: facts().steals >= 3 ? ['ladro'] : [] }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  /* ---------------- tavolo in 3D ---------------- */
  const mia = sortHand(s.hands[viewer])
  const mano = useMano(mia.length || 3, { maxW: 132 })
  const palco = usePalco(n, viewer, { mano: mano.alta })
  /** i mazzetti stanno in vista davanti a ognuno: la carta in cima si può rubare */
  // sul telefono in piedi e in più di due mazzo e mazzetti stanno contro il bordo, così le carte in tavola hanno più posto
  const fitto = palco.alto && palco.w < 6 && n > 2
  const mazzo: V3 = fitto ? [-palco.w / 2 + 0.7, 0, palco.mazzo[2] + 0.55] : palco.mazzo
  const mucchio = (p: number): V3 => {
    if (p === viewer) return palco.prese(true)
    const o = palco.posto(p)
    if (o.place === 'left' || o.place === 'right') return [(o.place === 'left' ? -1 : 1) * (palco.w / 2 - (fitto ? 0.65 : palco.alto ? 1.05 : 1.6)), 0, palco.alto ? o.at[2] + 2.5 : -palco.d / 2 + 1.7]
    return [fitto ? Math.min(palco.w / 2 - 0.65, o.at[0] + 1.5) : o.at[0] + (palco.alto ? 1.5 : palco.d < 7 ? 3.6 : 2.2), 0, -palco.d / 2 + (palco.alto ? 1.35 : 1.3)]
  }
  // una scintilla per carta guadagnata, fino al mazzetto
  useEffect(() => {
    const L = s.last
    if (!L || L.take.kind === 'none') return
    const col = furto && conMomenti()
    if (col) {
      // chi ruba tira il lazo: dalla mia mano o da quella sua
      const { at } = palco.posto(L.player)
      lazo(L.player === viewer ? [0, 0.6, palco.d / 2 + 1.6] : [at[0] * 0.92, 1.5, at[2] + 0.9], mucchio(L.take.kind === 'steal' ? L.take.from : 0), mucchio(L.player), pila(L.stolen))
    }
    const t = setTimeout(() => contaPunti(mucchio(L.player), L.stolen + L.got.length + 1, L.player === viewer ? 'blu' : 'rosa'), (col ? LAZO_TIRA + 480 : 480) * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.last])
  /** furto col lazo: finché non si stringe il mazzo resta dov'era, con accanto la carta giocata; poi parte tutto insieme */
  const furto = s.last?.take.kind === 'steal' && s.last.stolen > 0
  const [tirato, setTirato] = useState(moves)
  const inLazo = furto && conMomenti() && tirato !== moves
  useEffect(() => {
    if (!furto) return setTirato(moves)
    const t = setTimeout(() => setTirato(moves), LAZO_TIRA * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moves])
  const T = disponi(palco, { n, viewer, spettatore: cfg.spectator || handoff.needCover, dando: deal.dealing })
  // la prima volta si mescola tutto il mazzo, poi solo quello che resta
  if (deal.intro) T.mescola(moves ? s.deck : fullDeck())
  else T.mazzo(s.deck, mazzo, fitto ? 1 : undefined)
  if (moves || !deal.intro) {
    for (let p = 0; p < n; p++) {
      const at = mucchio(p)
      const L = s.last?.player === p && s.last.take.kind !== 'none' ? s.last : null
      const via = inLazo && L && L.take.kind === 'steal' ? { at: mucchio(L.take.from), da: s.piles[p].length - 1 - L.stolen } : null
      s.piles[p].forEach((c, i) => {
        if (via && i >= via.da) {
          const k = i - via.da, ultima = i === s.piles[p].length - 1, l = Math.sign(-via.at[0]) || 1
          const sc = palco.alto && n > 2 ? 1 : 1.25
          return T.metti(c, { su: ultima || k === L!.stolen - 1, p: ultima ? [via.at[0] + l * sc * 1.12, 0.03, via.at[2] + 0.15] : [via.at[0], pila(k), via.at[2]], rot: ultima ? l * -6 : k === L!.stolen - 1 ? 0 : ((k * 13) % 11) - 5, s: sc, luce: ultima ? (p === viewer ? tinta('mio') : tinta('suo')) : null })
        }
        const cima = i === s.piles[p].length - 1
        T.metti(c, { su: cima, p: [at[0], pila(i), at[2]], rot: cima ? 0 : ((i * 13) % 11) - 5, s: palco.alto && n > 2 ? 1 : 1.25, luce: cima && L ? (p === viewer ? tinta('mio') : tinta('suo')) : null, attesa: !L || furto ? 0 : Math.max(0, i - (s.piles[p].length - 1 - L.stolen - L.got.length)) * 45 })
      })
    }
    for (let p = 0; p < n; p++) if (p !== viewer) T.altrui(p, deal.intro ? [] : s.hands[p])
    if (!deal.intro) T.mia(mia, mano, (c) => {
      const prende = canPlay && optionsFor(s, c).some((o) => o.kind !== 'none')
      return { alza: choose?.card === c ? 26 : 0, luce: prende ? ORO : null, subito: canPlay && optionsFor(s, c).length > 1, onTap: canPlay ? () => play(c) : undefined }
    })
    const gr = griglia(s.table.length, palco.alto ? palco.w - (fitto ? 2.6 : n > 2 ? 3.3 : 2) : palco.w - (palco.d < 7 ? 5.4 : 6.4), palco.alto ? palco.d * (fitto ? 0.55 : 0.4) : palco.d - (palco.d < 7 ? 3.4 : 2.9), palco.alto ? 1.45 : 1.5, 0.2, 3)
    s.table.forEach((c, i) => {
      const [x, z] = gr.at(i)
      T.metti(c, { su: true, p: [x, 0.02, z + (fitto ? 0.3 : palco.alto ? 0.1 : palco.d < 7 ? -0.5 : -0.1)], rot: ((c.charCodeAt(1) * 7 + i * 5) % 7) - 3, s: gr.s, luce: choose && rankOf(c) === rankOf(choose.card) ? ORO : null, attesa: deal.dealing ? i * 90 : 0 })
    })
  }

  return (
    <Partita
      game="rubamazzo"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? m.result.winners : null}
      mosse={m.history}
      mano={mano.alta}
      info={(p) => `${s.hands[p].length} in mano`}
      me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={canPlay ? 'tocca a te' : undefined} />}
      barra={
        <>
          <ScoreChip label="Mazzo" value={s.deck.length} />
          <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Mazzetto'} value={s.piles[viewer].length} color="pink" />
        </>
      }
    >
      <Carte carte={T.tutte} />
      {!deal.intro && s.deck.length > 0 && <Ancora at={[mazzo[0], 0.1, mazzo[2] + (fitto ? -0.95 : 1.05)]} className="pointer-events-none"><span className="mazzetto border-white/30">{carte(s.deck.length)}</span></Ancora>}
      {cfg.seats.map((_, p) => s.piles[p].length > 0 && (
        <Ancora key={p} at={[mucchio(p)[0], 0.1, mucchio(p)[2] + (palco.alto && n > 2 ? 0.75 : 0.95)]} verso="giu" className="pointer-events-none">
          <span className={clsx('mazzetto', p === viewer ? 'mazzetto-blu' : 'mazzetto-rosa')}>{p === viewer && !cfg.spectator ? 'tuo · ' : ''}{s.piles[p].length}</span>
        </Ancora>
      ))}
      <TurnBanner show={canPlay && !deal.dealing && !choose && !s.last} />
      <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />
      {/* scelta: rubare o prendere dal tavolo */}
      <Comandi mano={mano.alta}>
        <AnimatePresence>
          {choose && (
            <motion.div className="pannello flex w-full max-w-sm flex-col gap-2 rounded-2xl p-3" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}>
              <p className="text-center text-sm text-muted">Cosa fai con questa carta?</p>
              {choose.options.map((o, i) => (
                <button key={i} data-mossa onClick={() => m.submit({ card: choose.card, take: o })} className="tasto rounded-xl px-4 py-2 font-semibold">
                  {o.kind === 'steal' ? `Ruba a ${cfg.seats[o.from].name} (${s.piles[o.from].length} carte)` : o.kind === 'table' ? 'Prendi dal tavolo' : 'Lasciala in tavola'}
                </button>
              ))}
              <button onClick={() => setChoose(null)} className="min-h-9 text-xs text-muted">Annulla</button>
            </motion.div>
          )}
        </AnimatePresence>
      </Comandi>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={900} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}

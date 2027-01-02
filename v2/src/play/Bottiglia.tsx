import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { AnimatePresence, motion } from 'motion/react'
import { sfx, vibrate } from '../core/fx'
import type { GameId } from '../core/engine'
import { speedFactor } from '../core/settings'
import { liscia } from '../tre/curve'
import { useTempo } from '../tre/momenti/regia'
import { suono } from '../tre/momenti/suoni'
import { Partita, usePalco } from '../tre/palco'
import { InScena } from '../tre/scena'
import { BotTalk, diceChiComincia } from './BotTalk'
import { cheer } from './common'
import { conMomenti } from './pausa'
import { ENGINES, type MatchConfig } from './useMatch'

/** in due c'è la moneta. Qui no: o si gioca tutti insieme, o il banco si sceglie in un altro modo */
const SENZA = new Set<GameId>(['settemezzo', 'blackjack', 'tombola', 'intesa'])
/** chi ha appena giocato insieme sa già come si fa: dalla seconda partita di fila la bottiglia non si rivede */
const DI_FILA_MS = 20 * 60_000
let ultimo = { chi: '', fino: 0 }
const chiGioca = (cfg: MatchConfig) => cfg.seats.map((x) => x.uid ?? x.name).sort().join('|')
export const conBottiglia = (cfg: MatchConfig) => cfg.seats.length > 2 && !SENZA.has(cfg.game) && conMomenti() && !cfg.opts?.daily && !cfg.opts?.batti && !cfg.opts?.guida && !(ultimo.chi === chiGioca(cfg) && Date.now() < ultimo.fino)
/** la partita è andata avanti o è finita: la serata continua */
export const segnaTavolo = (cfg: MatchConfig) => void (ultimo = { chi: chiGioca(cfg), fino: Date.now() + DI_FILA_MS })

/** secondi: quando si ferma e quando se ne va */
const FERMA = 2.5, VIA = 3.6, TUTTO = 4

/** lo stesso tavolo senza la bottiglia: resta lì mentre si monta la partita, se no per un attimo si vedrebbe la sala vuota */
export function TavoloPronto({ cfg }: { cfg: MatchConfig }) {
  const viewer = cfg.mode === 'local' ? 0 : (cfg.mySeat ?? 0)
  return <Partita game={cfg.game} palco={usePalco(cfg.seats.length, viewer, { mano: 150 })} seats={cfg.seats} viewer={viewer} current={-1} over={false} />
}

/** In tre o più la bottiglia gira e si ferma davanti a chi comincia. Chi comincia lo sa già la partita: qui si vede e basta. */
export function Bottiglia({ cfg, onDone }: { cfg: MatchConfig; onDone: () => void }) {
  const n = cfg.seats.length, viewer = cfg.mode === 'local' ? 0 : (cfg.mySeat ?? 0)
  const chi = useMemo(() => {
    const e = ENGINES[cfg.game]
    return e.current(e.create(cfg.seed, n, cfg.opts))
  }, [cfg.game, cfg.seed, cfg.opts, n])
  const palco = usePalco(n, viewer, { mano: 150 })
  const [ferma, setFerma] = useState(false)
  const fatto = useRef(false)
  const via = () => {
    if (fatto.current) return
    fatto.current = true
    onDone()
  }
  useEffect(() => {
    const f = speedFactor()
    suono('scivola')
    const giri = [0.35, 0.75, 1.2, 1.75].map((s) => setTimeout(() => sfx('tick', 0.4), s * 1000 * f))
    const t1 = setTimeout(() => {
      setFerma(true)
      suono('vetro')
      vibrate(30)
      cheer(cfg.seats[chi])
      diceChiComincia(cfg, chi)
    }, FERMA * 1000 * f)
    const t2 = setTimeout(via, TUTTO * 1000 * f)
    return () => [...giri, t1, t2].forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const { at } = palco.posto(chi)
  const io = cfg.mode !== 'local' && !cfg.spectator && chi === viewer
  return (
    <>
      <Partita game={cfg.game} palco={palco} seats={cfg.seats} viewer={viewer} current={ferma ? chi : -1} over={false} />
      <InScena><Vetro verso={Math.atan2(at[0], at[2])} s={palco.alto ? 1 : 1.15} /></InScena>
      <BotTalk />
      <div className="fixed inset-0 z-[45] cursor-pointer" data-bottiglia onClick={via} role="presentation">
        <AnimatePresence mode="wait">
          <motion.p key={ferma ? 'chi' : 'gira'} className="consiglio absolute inset-x-0 bottom-[max(9%,64px)] mx-auto w-max max-w-[92vw] !px-5 !py-2 font-display !text-2xl" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
            {!ferma ? 'Chi comincia?' : io ? 'Cominci tu!' : `Comincia ${cfg.seats[chi].name}`}
          </motion.p>
        </AnimatePresence>
      </div>
    </>
  )
}

const CORPO = new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.38, 0.06], [0.38, 1.25], [0.34, 1.5], [0.14, 1.95], [0.12, 2.55], [0.16, 2.57], [0.16, 2.68], [0, 2.68]].map(([a, b]) => new THREE.Vector2(a, b)), 32).translate(0, -1.3, 0).rotateX(Math.PI / 2)
/** coricata sul panno, col collo verso +z: si ferma col collo davanti a chi comincia */
function Vetro({ verso, s }: { verso: number; s: number }) {
  const g = useRef<THREE.Group>(null)
  useTempo((t) => {
    const o = g.current
    if (!o) return
    const k = Math.min(1, t / FERMA), e = 1 - (1 - k) ** 2.7, entra = liscia(t / 0.25), via = liscia((t - VIA) / 0.35)
    // ferma, dondola ancora un filo
    o.rotation.y = (Math.PI * 6 + verso) * e + (k >= 1 ? Math.sin((t - FERMA) * 12) * 0.05 * Math.exp(-(t - FERMA) * 5) : 0)
    o.position.y = 0.4 * s + (1 - entra) * 1.5 + via * 2
    o.scale.setScalar(Math.max(0.001, s * entra * (1 - via)))
  })
  return (
    <group ref={g} scale={0.001}>
      <mesh geometry={CORPO} castShadow><meshStandardMaterial color="#2f6b3a" roughness={0.12} metalness={0.1} /></mesh>
      <mesh position-z={-0.55} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.388, 0.388, 0.8, 32, 1, true]} /><meshStandardMaterial color="#ead9b0" roughness={0.8} /></mesh>
      <mesh position-z={-0.55} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.392, 0.392, 0.12, 32, 1, true]} /><meshStandardMaterial color="#b3261e" roughness={0.8} /></mesh>
      <mesh position-z={1.42} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.17, 0.17, 0.16, 20]} /><meshStandardMaterial color="#b98225" metalness={0.6} roughness={0.3} /></mesh>
    </group>
  )
}

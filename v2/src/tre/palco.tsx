import { useTocca } from './tocca'
import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { GameId } from '../core/engine'
import { PlayerTag, TopBar } from '../play/common'
import { placeOf, type Place } from '../play/Seats'
import type { Seat } from '../play/useMatch'
import { Tavolo, useSala } from './bisca'
import { Ancora } from './ancore'
import { Neve } from './neve'
import { gesto, Personaggio, Targa, type PostoVero } from './giocatori'
import { basso, basta, Inquadra, InScena, inquadra, scala, useVista, type V3 } from './scena'

/**
 * Il palco di una partita: misura il tavolo sullo schermo, mette a sedere gli avversari, sistema la camera.
 * Coordinate: x a destra, z verso chi gioca, y in alto; il panno è a y = 0.
 */
export interface Palco {
  w: number
  d: number
  /** schermo in verticale */
  alto: boolean
  posto: (p: number) => PostoVero & { place: Place | 'bottom'; p: number; /** targa accanto alla spalla: davanti coprirebbe la faccia di chi siede più vicino */ aLato?: boolean }
  /** punto del tavolo davanti a un posto, dove cala le carte (k = quanto lontano dal centro, 0-1) */
  davanti: (p: number, k?: number) => V3
  mazzo: V3
  /** mazzetti delle prese: vicino a me e lontano da me */
  prese: (mie: boolean) => V3
  /** dove va la scritta del mazzetto: in quattro sul telefono si sposta, se no finisce sotto la targa di chi siede a destra */
  scrittaPrese: (mie: boolean) => V3
  /** dove si contano i punti presi: in quattro sul telefono più in dentro, se no il numero copre la faccia di chi siede a destra */
  contaPrese: (mie: boolean) => V3
  s: number
  /** telefono, in più di due: posto e misura delle carte giocate, affiancate senza coprirsi. Altrove null */
  giocate: (posto: number) => { x: number; z: number; s: number } | null
}

/** dove cadono le carte giocate sul telefono in piedi: in tre e quattro a croce, in cinque su due file */
const CROCE: Record<Place | 'bottom', [number, number]> = { top: [0, -1], topLeft: [-0.7, -1.3], topRight: [0.7, -1.3], left: [-1.35, -0.5], right: [1.35, -0.5], bottom: [0, 1.1] }
const DUE_FILE: Record<Place | 'bottom', [number, number]> = { ...CROCE, left: [-1.32, 1.9], right: [1.32, 1.9], bottom: [0, 1.7] }

/** in quattro in piedi il mazzetto degli altri sta verso il centro: nell'angolo finiva dentro alle carte di chi siede a destra */
const palcoPrese = (w: number, d: number, alto: boolean, mie: boolean, n = 2): V3 => alto && !mie && n > 3 ? [w / 2 - 2, 0, -d / 2 + 0.95] : [w / 2 - (alto ? 0.85 : 1.15), 0, mie ? d / 2 - (alto ? 1.15 : 1.25) : -d / 2 + (alto ? 1.15 : 1.25)]

export function usePalco(n: number, viewer: number, o: { mano?: number; gradi?: [number, number]; largo?: [number, number]; alto?: [number, number]; senzaPersone?: boolean; su?: number; /** punti da tenere nell'inquadratura al posto del solito tavolo */ punti?: (alto: boolean, w: number, d: number) => V3[]; /** posti diversi dal solito giro (Blackjack: in cima c'è il banco) */ posti?: Record<number, { at: V3; yaw: number; s: number; place: Place; aLato?: boolean }> | ((alto: boolean, w: number, d: number) => Record<number, { at: V3; yaw: number; s: number; place: Place; aLato?: boolean }>) } = {}): Palco {
  const { w: sw, h: sh } = useVista()
  const alto = sw / sh < 0.86
  const corto = basso(sw, sh)
  const [w, d] = alto ? (o.alto ?? (sw < 640 ? [5.7, 8.1] : [6.6, 9.4])) : (o.largo ?? (corto ? [14.6, 6.4] : [12.4, 7.4]))
  const K = scala(sw, sh).hud
  const mano = (o.mano ?? 0) * K
  // più in alto di così le carte sul panno si leggono meglio, ma spariscono il bancone e le facce
  const gradi = alto ? (o.gradi?.[1] ?? 41) : (o.gradi?.[0] ?? (corto ? 34 : 35))
  const senza = !!o.senzaPersone
  const suM = (o.su ?? 54) * K
  const vista = useMemo(() => {
    const X = w / 2 + 0.45, Z = d / 2 + 0.45
    const punti: V3[] = [[X, 0, Z], [-X, 0, Z], [X, 0, -Z], [-X, 0, -Z]]
    if (!senza) punti.push([0, n > 2 && alto ? 2.95 : corto ? 2.85 : 4.05, -Z - 0.5])
    if (!senza && n > 3 && !alto) punti.push([X + 1.7, 1, 0], [-X - 1.7, 1, 0])
    if (o.punti) punti.splice(0, punti.length, ...o.punti(alto, w, d))
    return inquadra(punti, gradi, sw, sh, { su: corto ? Math.min(suM, 48) : suM, giu: alto ? mano + 6 : mano * (corto && !o.largo ? 0.55 : o.gradi ? 0.74 : 0.5), lati: alto ? 2 : 14 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, d, alto, n, gradi, sw, sh, mano, senza, suM])
  const palco = useMemo<Palco>(() => {
    const miei = typeof o.posti === 'function' ? o.posti(alto, w, d) : o.posti
    const posto = (p: number) => {
      if (miei?.[p]) return { ...miei[p], p }
      const place = placeOf(p, viewer, n)
      const s = alto ? (n > 4 ? 0.86 : n > 2 ? 1 : 1.35) : n > 4 ? 1.15 : 1.35
      const z = -d / 2 - 0.95
      // in piedi e in quattro, chi sta ai lati si siede più indietro: non copre le carte in tavola
      const zl = -d * (n <= 4 ? 0.31 : 0.2)
      const L: Record<Place | 'bottom', [number, number, number]> = {
        top: [0, z, 0],
        topLeft: [-w * (alto ? 0.27 : 0.23), z, 0.1],
        topRight: [w * (alto ? 0.27 : 0.23), z, -0.1],
        left: alto ? [-w / 2 + 0.05, zl, 0.5] : [-w / 2 - 1, -d * 0.1, 0.62],
        right: alto ? [w / 2 - 0.05, zl, -0.5] : [w / 2 + 1, -d * 0.1, -0.62],
        bottom: [0, d / 2 + 0.9, 0],
      }
      const [x, zz, yaw] = L[place]
      return { at: [x, -0.42, zz] as V3, yaw, s, place, p }
    }
    return {
      w, d, alto, posto,
      s: alto ? 1.25 : 1.2,
      davanti: (p, k = 0.5) => {
        const { at, place } = posto(p)
        const z = place === 'bottom' ? d / 2 : at[2]
        const lato = place === 'left' || place === 'right'
        return [at[0] * k * (lato ? 0.8 : 0.9), 0, (lato ? z * 0.6 : z * 0.72) * k]
      },
      mazzo: [-w / 2 + (alto ? 0.95 : 1.35), 0, alto ? d * 0.21 : 0.6],
      scrittaPrese: (mie) => {
        if (alto && !mie && n > 3) return [w / 2 - 2, 0.1, -d / 2 + 1.7]
        return [w / 2 - (alto ? 0.85 : 1.15), 0.1, (mie ? d / 2 - (alto ? 1.15 : 1.25) : -d / 2 + (alto ? 1.15 : 1.25)) + 0.86]
      },
      contaPrese: (mie) => {
        const [x, y, z] = palcoPrese(w, d, alto, mie, n)
        return alto && !mie && n > 3 ? [x - 0.1, -0.9, z + 1.2] : [x, y, z]
      },
      prese: (mie) => palcoPrese(w, d, alto, mie, n),
      giocate: (p) => {
        // girato di lato c'è larghezza e poca altezza: tutte in fila, nell'ordine in cui si sta seduti
        if (corto && !alto && n > 3) {
          const fila: (Place | 'bottom')[] = n > 4 ? ['left', 'topLeft', 'bottom', 'topRight', 'right'] : ['left', 'top', 'bottom', 'right']
          const i = fila.indexOf(posto(p).place)
          return { x: (i - (n - 1) / 2) * 1.62, z: -0.45, s: 1.45 }
        }
        if (!alto || w > 6 || n < 3) return null
        const [x, z] = (n > 4 ? DUE_FILE : CROCE)[posto(p).place]
        return { x, z, s: 1.25 }
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, d, alto, corto, viewer, n])
  useEffect(() => {
    useSala.setState({ modo: 'tavolo' })
    return () => {
      useSala.setState({ modo: 'menu' })
      basta()
    }
  }, [])
  return useMemo(() => ({ ...palco, vista }), [palco, vista]) as Palco & { vista: typeof vista }
}

export interface PartitaProps {
  game: GameId
  palco: Palco
  seats: Seat[]
  viewer: number
  current: number
  over: boolean
  offline?: number[]
  /** squadra o posti vincenti a fine partita: i personaggi esultano o si disperano */
  vincitori?: number[] | null
  info?: (p: number) => React.ReactNode
  extra?: (p: number) => React.ReactNode
  /** mia targhetta */
  me?: React.ReactNode
  /** quanto è alta la mano, in pixel */
  mano?: number
  /** punteggi nella barra in alto */
  barra?: React.ReactNode
  /** conta delle mosse: chi ha appena mosso si sporge */
  mosse?: { player: number }[]
  /** piano del tavolo senza illustrazione */
  liscio?: string
  /** panno senza lo stemma in mezzo (Memory: spunterebbe tra le carte) */
  senzaStemma?: boolean
  /** oggetti 3D del gioco */
  scena?: React.ReactNode
  senzaTavolo?: boolean
  senzaPersone?: boolean
  /** targhe accanto alle spalle: la fila più lontana di pezzi resta scoperta */
  targheALato?: boolean
  children?: React.ReactNode
}

/** Impaginazione comune: scena, camera, personaggi, barra in alto. I giochi aggiungono carte, pezzi e tasti. */
export function Partita({ game, palco, seats, viewer, current, over, offline, vincitori, info, extra, me, mano = 0, barra, mosse, liscio, senzaStemma, scena, senzaTavolo, senzaPersone, targheALato, children }: PartitaProps) {
  const altri = seats.map((_, i) => i).filter((i) => i !== viewer)
  const vista = (palco as Palco & { vista: Parameters<typeof Inquadra>[0]['vista'] }).vista
  const corto = useVista((v) => basso(v.w, v.h))
  const n = mosse?.length ?? 0
  const visto = useRef(n)
  useEffect(() => {
    if (n > visto.current && mosse) gesto(mosse[n - 1].player)
    visto.current = n
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n])
  // finché tocca agli altri si può giocherellare col bar (tocca.tsx)
  const libero = current !== viewer && !over
  useEffect(() => {
    useTocca.setState({ libero })
    return () => useTocca.setState({ libero: false })
  }, [libero])
  const cx = current === viewer ? 0 : Math.sign(palco.posto(current).at[0])
  return (
    <div className="hud fixed inset-0 z-10 overflow-hidden">
      <Inquadra vista={vista} />
      <InScena>
        {!senzaTavolo && <Tavolo w={palco.w} d={palco.d} liscio={liscio} senzaStemma={senzaStemma} />}
        {!senzaPersone && altri.map((p) => {
          const o = palco.posto(p)
          return <Personaggio key={p} entra seat={seats[p]} posto={p} at={o.at} yaw={o.yaw} s={o.s} active={current === p && !over} guarda={cx ? Math.sign(cx - Math.sign(o.at[0])) : 0} assente={offline?.includes(p)} umore={over && vincitori ? (vincitori.includes(p) ? 'felice' : 'triste') : null} />
        })}
        {scena}
        <Neve w={palco.w} d={palco.d} />
      </InScena>
      {!senzaPersone && altri.map((p) => {
        const o = palco.posto(p)
        return <Targa key={p} seat={seats[p]} posto={p} at={o.at} yaw={o.yaw} s={o.s} active={current === p && !over} info={info?.(p)} offline={offline?.includes(p)} extra={extra?.(p)} stretta={palco.alto && seats.length > 3} bassa={palco.alto && (seats.length > 4 || game === 'tombola' || game === 'bugie')} aLato={o.aLato || (targheALato && o.place === 'top')} />
      })}
      <TopBar game={game}>{barra}</TopBar>
      <div className="pointer-events-none absolute left-0 z-20 flex max-w-full justify-start px-2 sm:px-5" style={{ bottom: Math.max(8, palco.alto ? mano + 8 : corto ? 0 : mano * 0.4) }}>
        {me ?? <PlayerTag seat={seats[viewer]} active={current === viewer && !over} align="left" info={current === viewer && !over ? 'tocca a te' : undefined} />}
      </div>
      {children}
    </div>
  )
}

/**
 * La mia targhetta con accanto quello che si è appena detto o vinto. Sta fuori dal panno apposta:
 * lì sopra ci sono carte e dadi, e una scritta grande sul telefono li copriva sempre.
 */
export function ConVoce({ palco, voce, chiave, colore, className, children }: { palco: Palco; /** il testo; niente = solo la targhetta */ voce?: React.ReactNode; /** cambia a ogni frase nuova, che così rientra in scena */ chiave?: string | number; colore?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={clsx('flex min-w-0', palco.alto ? 'items-center gap-2' : 'flex-col-reverse items-start gap-2')}>
      {children}
      {voce && (
        <motion.div key={chiave} className={clsx('consiglio min-w-0 !px-3 !py-1', className)} style={{ borderColor: colore }} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
          {voce}
        </motion.div>
      )}
    </div>
  )
}

/** fila in basso, sopra la mano: tasti e barre di gioco */
export function Comandi({ mano = 0, children, className }: { mano?: number; children: React.ReactNode; className?: string }) {
  return (
    <div className={clsx('pointer-events-none absolute inset-x-0 z-30 flex flex-col items-center gap-2 px-2', className)} style={{ bottom: mano + 8 }}>
      {children}
    </div>
  )
}

/** ordine della pila: le ultime sopra */
export const pila = (i: number) => 0.008 + i * 0.016
export const Q = THREE.Quaternion

/** tasti invisibili per tastiera e lettori di schermo, uno per ogni mossa possibile sugli oggetti 3D */
export function TastiNascosti({ mosse }: { mosse: { id: string | number; testo: string; /** dove sta sul tavolo: serve per girarci con le frecce o il controller */ at?: V3; fai: () => void }[] }) {
  return (
    <>
      {mosse.map((x) => x.at
        ? <Ancora key={x.id} at={x.at} dentro={false} className="punto-tasto"><button data-punto data-mossa={x.id} aria-label={x.testo} onClick={x.fai} /></Ancora>
        : <button key={x.id} className="sr-only" data-mossa={x.id} onClick={x.fai}>{x.testo}</button>)}
    </>
  )
}

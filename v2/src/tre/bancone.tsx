import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { DON_FICHES } from '../ui/DonFiches'
import { useSettings } from '../core/settings'
import { facce, useEndSeats } from '../play/common'
import { useSala } from './bisca'
import { GattoInScena } from './gatto'
import { bustoDi, Personaggio } from './giocatori'
import { prese } from './mani'
import { Boccale } from './momenti/oggetti'
import { suono } from './momenti/suoni'
import { PAVIMENTO } from './risorse'
import { SEDIE } from './menu'
import { DaToccare } from './tocca'
import { useRibalta, useVista, type V3 } from './scena'

/** Dietro al bancone c'è sempre qualcuno: asciuga i bicchieri, va avanti e indietro, fa scivolare un boccale. Ogni tanto passa il gatto. */
const PIANO = PAVIMENTO + 2.9
/** il bancone sta in fondo: chi ci lavora si vede tra le teste di chi gioca */
const DIETRO = -14.35, DAVANTI = -12.75

const FA_IL_BANCO = [
  { name: DON_FICHES, avatar: 'don-fiches' },
  { name: 'Zia Cautela', avatar: 'bot-prudente' },
  { name: 'Nonna Ping', avatar: 'bot-medio' },
  { name: 'Don Frottola', avatar: 'bot-bugiardo' },
  { name: 'Prof. Glitch', avatar: 'bot-difficile' },
  { name: 'Cugino All-In', avatar: 'bot-spericolato' },
  { name: 'Zio Lag', avatar: 'bot-facile' },
]
/** Nel menu si ferma dove, da dove si guarda, c'è un vuoto tra le teste della compagnia: tra i due in fondo, e tra loro e chi sta di lato. */
export function postiLiberi([cx, , cz]: V3, aspect: number, fov: number): number[] {
  const verso = ([x, , z]: V3) => (x - cx) / (cz - z), a = SEDIE.map((s) => verso(s.at))
  const vuoti = [(a[0] + a[1]) / 2]
  if (Math.abs(cx) > 1) vuoti.push(cx < 0 ? (a[1] + a[3]) / 2 : (a[0] + a[2]) / 2)
  const orlo = Math.tan((fov * Math.PI) / 360) * aspect * 0.85
  return vuoti.filter((v) => Math.abs(v) < orlo).map((v) => cx + v * (cz - DIETRO))
}
/** durante la partita sta di lato: in mezzo spunterebbe dietro a chi gioca */
const DI_LATO = [-9, -7.4, 7.4, 9]
const P = new THREE.Vector3()
/** i punti del bancone che non finiscono dietro alla testa di chi gioca: un boccale fermo lì sembrerebbe appoggiato sulla testa */
export function senzaTeste(punti: number[], z: number, [cx, , cz]: V3, teste: { x: number; z: number; s: number }[], largo: number) {
  return punti.filter((a) => teste.every((t) => {
    const k = (cz - z) / (cz - t.z)
    return Math.abs(a - (cx + (t.x - cx) * k)) > 0.55 * t.s * k + largo
  }))
}
const teste = () => [...prese.values()].map((p) => ({ x: P.setFromMatrixPosition(p.m).x, z: P.z, s: p.s }))
const unLato = () => {
  const ok = senzaTeste(DI_LATO, DIETRO, useVista.getState().pos, teste(), 0.5), l = ok.length ? ok : DI_LATO
  return l[Math.floor(Math.random() * l.length)]
}
/** al Blackjack e alla Tombola Don Fiches è al tavolo: al bancone ci va qualcun altro */
const COL_DON = new Set(['blackjack', 'tombola'])

export function Barista() {
  const modo = useSala((s) => s.modo)
  const { seats, game } = useEndSeats()
  const lite = useSettings((s) => s.lite)
  const tavolo = useSala((s) => !!s.moneta) || modo === 'tavolo'
  const stretto = useVista((v) => v.aspect < 0.86)
  const chi = useMemo(() => {
    const giu = new Set(tavolo ? seats.map((x) => bustoDi(x).id) : [])
    if (tavolo && game && COL_DON.has(game)) giu.add('don-fiches')
    return FA_IL_BANCO.find((x) => !giu.has(x.avatar)) ?? FA_IL_BANCO[0]
  }, [tavolo, seats, game])
  const seat = useMemo(() => ({ ...chi, kind: 'bot' as const }), [chi])
  const g = useRef<THREE.Group>(null), birra = useRef<THREE.Group>(null)
  const st = useRef({ x: 0, meta: 0, prossimo: 6, lancio: -1, t: 0, da: 0, a: 0, passo: 0, ordine: false })
  // lo tocchi e ti versa una birra; se ce n'è già una sul banco, quella se ne va prima
  const ordina = () => {
    const c = st.current
    if (c.lancio >= 0 && c.t - c.lancio < 3) return
    c.lancio = -1
    c.ordine = true
    facce([seat], () => true)
  }
  const liberi = useRef<number[]>([0])
  // cambiando stanza del menu cambia da dove si guarda: si sposta nel vuoto nuovo
  const dove = useVista((v) => `${v.pos.join()},${v.aspect.toFixed(2)},${v.fov}`)
  useLayoutEffect(() => {
    const v = useVista.getState()
    liberi.current = postiLiberi(v.pos, v.aspect, v.fov)
    if (!tavolo && liberi.current.length) st.current.meta = liberi.current[0]
  }, [dove, tavolo])
  useLayoutEffect(() => {
    st.current.x = st.current.meta = tavolo ? 7.4 : liberi.current[0] ?? 0
  }, [tavolo])
  useFrame((_, dt0) => {
    const c = st.current, dt = Math.min(dt0, 0.05)
    c.t += dt
    const o = g.current
    if (!o) return
    // quando va in scena un momento o la premiazione non deve spuntare dietro ai personaggi
    o.visible = !useRibalta.getState().vista
    const ordinata = c.ordine
    if (!lite && (c.t > c.prossimo || ordinata) && c.lancio < 0) {
      c.ordine = false
      c.prossimo = c.t + 9 + Math.random() * 11
      if (ordinata || Math.random() < 0.45) {
        // un boccale scivola sul legno fino a chi l'ha ordinato
        const v = c.x < 0 ? 1 : -1
        const arrivi = Array.from({ length: 15 }, (_, i) => c.x + v * (3 + i * 0.5 + Math.random() * 0.4))
        const ok = tavolo ? senzaTeste(arrivi, DAVANTI, useVista.getState().pos, teste(), 0.6) : arrivi.slice(5, 11)
        if (!ok.length) return
        Object.assign(c, { lancio: c.t, da: c.x + v * 1.1, a: ok[Math.floor(Math.random() * ok.length)] })
        if (useSala.getState().modo === 'menu' || ordinata) suono('scivola')
      } else c.meta = tavolo ? unLato() : (liberi.current[Math.floor(Math.random() * liberi.current.length)] ?? 0) + (Math.random() - 0.5) * 0.7
    }
    const d = c.meta - c.x
    const v = Math.sign(d) * Math.min(Math.abs(d) * 1.8, 1.7)
    c.x += v * dt
    c.passo += Math.abs(v) * dt
    // cammina: ondeggia un po', come chi fa due passi dietro al banco
    o.position.set(c.x, Math.abs(Math.sin(c.passo * 2.6)) * 0.09, 0)
    o.rotation.z = Math.sin(c.passo * 2.6) * 0.018 * Math.min(1, Math.abs(v))
    const b = birra.current
    if (!b) return
    b.visible = o.visible && c.lancio >= 0
    if (!b.visible) return
    const q = c.t - c.lancio, k = Math.min(1, q / 1.3), e = 1 - (1 - k) ** 2.6
    b.position.x = c.da + (c.a - c.da) * e
    b.rotation.set(0, e * 5, k < 1 ? 0 : Math.sin(q * 15) * 0.1 * Math.exp(-(q - 1.3) * 5))
    b.scale.setScalar(0.62 * Math.min(1, q / 0.15) * Math.min(1, Math.max(0, (13 - q) / 0.4)))
    if (q > 13) c.lancio = -1
  })
  // col telefono dritto, in partita, si vedrebbe solo il gilet sotto ai tasti
  if (modo === 'pagina' || modo === 'giochi' || (tavolo && stretto)) return null
  return (
    <>
      <group ref={g}><Personaggio inPiedi key={chi.avatar} seat={seat} at={[0, PIANO - (tavolo ? 0.75 : stretto ? 1.25 : 0.5), DIETRO]} yaw={0} s={tavolo ? 1.15 : stretto ? 1.25 : 1.5} vizio="bicchiere" lontano /><DaToccare at={[0, PIANO + 1.35, DIETRO + 0.6]} w={2.8} h={2.9} fai={ordina} /></group>
      <group ref={birra} position={[0, PIANO, DAVANTI]} visible={false}><Boccale /></group>
      {!lite && <GattoSulBanco />}
    </>
  )
}

const VISTO = 'bisca-v2:gatto'
/** si fa vedere di rado: una volta ogni tanto, e mai due volte nella stessa mezz'ora (anche tra una partita e l'altra) */
export const tornaIlGatto = (minuti = 30) => {
  try {
    return Date.now() - Number(localStorage.getItem(VISTO) ?? 0) > minuti * 60000
  } catch {
    return false
  }
}
export const vistoIlGatto = () => {
  try {
    localStorage.setItem(VISTO, String(Date.now()))
  } catch {
    /* niente */
  }
}
/** cammina sul bancone, si siede, guarda chi gioca, miagola e se ne va */
function GattoSulBanco() {
  const [quando] = useState(() => 50 + Math.random() * 150)
  const p = useRef({ da: -1, verso: 1 as 1 | -1, muto: false, fatto: false })
  return (
    <GattoInScena
      s={1.05}
      muovi={(k, o, t) => {
        const c = p.current
        if (c.fatto) return false
        if (c.da < 0) {
          if (t < quando) return false
          if (!tornaIlGatto()) return ((c.fatto = true), false)
          vistoIlGatto()
          Object.assign(c, { da: t, verso: Math.random() < 0.5 ? 1 : -1 })
        }
        const q = t - c.da, V = 1.5, META = 13 / V, FERMO = 8, seduto = q > META && q < META + FERMO
        const strada = q < META ? q : Math.max(META, q - FERMO)
        k.verso = c.verso
        k.va = seduto ? 0 : 1
        k.siede = seduto ? 1 : 0
        const m = q - META
        k.bocca = m > 2 && m < 2.7 ? Math.sin(((m - 2) / 0.7) * Math.PI) : 0
        k.zampa = m > 4.6 && m < 6 ? Math.abs(Math.sin((m - 4.6) * 4.5)) * 0.8 : 0
        k.ox = Math.sin(q * 0.7) * 0.8 * k.verso
        k.oy = seduto ? -0.5 : 0
        if (m > 2 && !c.muto) {
          c.muto = true
          suono('gatto')
        }
        o.position.set(c.verso * (-16 + strada * V), PIANO, DAVANTI + 0.1)
        if (q > 32 / V + FERMO) c.fatto = true
        return true
      }}
    />
  )
}

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { create } from 'zustand'
import { BRAND } from '../core/brand'
import { sfx, thump } from '../core/fx'
import { conMomenti } from '../play/pausa'
import { useSala } from './bisca'
import { suono } from './momenti/suoni'
import { carica } from './risorse'
import { carrello, FOV, InScena, useVista, type V3 } from './scena'

/**
 * Le porte: la prima volta che si apre il gioco si arriva davanti alla bisca. Il cartello si gira su APERTO,
 * le porte da saloon si spalancano, la sala si accende col logo sul muro, la camera entra e dal mazzo partono
 * le carte, una alla volta: due coperte davanti a ognuno, poi le quattro scoperte in mezzo. Intanto la camera va al suo posto nel menu.
 */
const GIA = 'bisca-v2:luci'
const prima = () => {
  try {
    const h = location.hash.replace(/^#/, '')
    return !sessionStorage.getItem(GIA) && (h === '' || h === '/') && conMomenti()
  } catch {
    return false
  }
}
export const useApertura = create<{ in: boolean; /** la schermata di caricamento se ne sta andando: si può cominciare */ via: boolean; /** quante carte della compagnia sono già partite dal mazzo */ date: number }>(() => ({ in: prima(), via: false, date: 0 }))

const chiudi = () => useApertura.setState({ in: false })
let pronte = () => {}
/** la facciata è dipinta. Se tarda si fa senza: il gioco non aspetta mai lei */
export const portePronte = new Promise<void>((ok) => {
  if (!useApertura.getState().in) return ok()
  const t = setTimeout(() => (chiudi(), ok()), 7000)
  pronte = () => (clearTimeout(t), ok())
})

/** quando succede cosa, in secondi */
const T = { gira: 0.95, apre: 1.95, luci: [2.2, 2.65, 3.1], entra: 3.1, campanello: 6.3, tasti: 6.7, fine: 7.3 }
/** quando parte ogni carta: prima le otto coperte, svelte, poi le quattro che si scoprono in mezzo */
const CARTE = [...Array.from({ length: 8 }, (_, i) => 3.8 + i * 0.16), ...Array.from({ length: 4 }, (_, i) => 5.2 + i * 0.28)]

export function Apertura() {
  const dentro = useApertura((s) => s.in)
  return dentro ? <Porte /> : null
}

function Porte() {
  const [legno, setLegno] = useState<CanvasImageSource | null>(null)
  const via = useApertura((s) => s.via)
  const vivo = useRef(false)
  useEffect(() => {
    try {
      sessionStorage.setItem(GIA, '1')
    } catch {
      /* niente */
    }
    const html = document.documentElement
    html.classList.add('ribalta')
    useSala.setState({ logo: true })
    // il cartello è dipinto: servono già i caratteri giusti
    const scritte = Promise.all([document.fonts?.load('100px "Lilita One"'), document.fonts?.load('30px "Rubik Variable"')]).catch(() => {})
    Promise.all([carica('v2/sala/legno.webp'), scritte]).then(([t]) => setLegno(t.image as CanvasImageSource), chiudi)
    return () => {
      carrello.vista = null
      useSala.setState({ logo: false })
      html.classList.remove('ribalta')
      setTimeout(() => html.classList.remove('affiora'), 600)
    }
  }, [])
  // senza grafica 3D non si muoverebbe niente: si passa oltre
  useEffect(() => {
    if (!via) return
    const t = setTimeout(() => !vivo.current && chiudi(), 2000)
    return () => clearTimeout(t)
  }, [via])
  return (
    <div className="apertura" onClick={() => via && chiudi()} role="presentation">
      {legno && <InScena><Facciata legno={legno} via={via} vivo={vivo} /></InScena>}
    </div>
  )
}

/* ---------------- la facciata, dipinta al volo con lo stesso legno della sala ---------------- */
/** larghezza e altezza del muro, quanto è basso il suo centro, e quanti pixel per metro */
const LARGO = 34, ALTO = 24, CENTRO = 5, PX = 52
const dipinta = (w: number, h: number, fai: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  fai(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
type Legno = CanvasImageSource & { width: number; height: number }
function dipingi(img: CanvasImageSource) {
  const l = img as Legno
  const muro = dipinta(LARGO * PX, ALTO * PX, (g) => {
    const W = LARGO * PX, H = ALTO * PX, X = (x: number) => W / 2 + x * PX, Y = (y: number) => (CENTRO + ALTO / 2 - y) * PX, asse = 2 * PX
    for (let i = 0; i * asse < H; i++) {
      g.drawImage(l, ((i * 137) % 5) * l.width * 0.05, ((i * 61) % 7) * l.height * 0.1, l.width * 0.8, l.height * 0.2, 0, i * asse, W, asse)
      g.fillStyle = `rgba(${20 + (i % 3) * 8}, 8, 2, ${0.25 + 0.12 * (i % 3)})`
      g.fillRect(0, i * asse, W, asse)
      g.fillStyle = 'rgba(0,0,0,.75)'
      g.fillRect(0, (i + 1) * asse - 4, W, 4)
      g.fillStyle = 'rgba(255,210,150,.12)'
      g.fillRect(0, i * asse, W, 2)
    }
    // la luce sopra alla porta
    g.globalCompositeOperation = 'multiply'
    const r = g.createRadialGradient(X(0), Y(6.7), PX, X(0), Y(5.3), 14.5 * PX)
    r.addColorStop(0, '#ffd9a0')
    r.addColorStop(0.35, '#a56a3a')
    r.addColorStop(0.75, '#2a150b')
    r.addColorStop(1, '#0a0503')
    g.fillStyle = r
    g.fillRect(0, 0, W, H)
    const arco = (x: number, y: number, su: number) => {
      g.beginPath()
      g.moveTo(X(-x), H)
      g.lineTo(X(-x), Y(y))
      g.quadraticCurveTo(X(0), Y(su), X(x), Y(y))
      g.lineTo(X(x), H)
    }
    g.globalCompositeOperation = 'destination-out'
    g.fillStyle = '#000'
    arco(3.1, 5.9, 7.1)
    g.fill()
    g.globalCompositeOperation = 'source-over'
    arco(3.3, 5.95, 7.3)
    g.lineWidth = 22
    g.strokeStyle = '#5d3418'
    g.stroke()
    g.lineWidth = 4
    g.strokeStyle = '#d89b52'
    g.stroke()
  })
  const terra = dipinta(800, 800, (g) => {
    for (let i = 0; i < 10; i++) {
      g.drawImage(l, ((i * 137) % 5) * l.width * 0.08, 0, l.width * 0.6, l.height * 0.3, 0, i * 80, 800, 80)
      g.fillStyle = 'rgba(0,0,0,.6)'
      g.fillRect(0, i * 80 + 77, 800, 3)
    }
    g.globalCompositeOperation = 'multiply'
    const q = g.createLinearGradient(0, 0, 0, 800)
    q.addColorStop(0, '#8a5a38')
    q.addColorStop(1, '#2a160c')
    g.fillStyle = q
    g.fillRect(0, 0, 800, 800)
  })
  const anta = dipinta(420, 760, (g) => {
    g.beginPath()
    g.moveTo(0, 70)
    g.bezierCurveTo(140, 70, 220, 0, 420, 0)
    g.lineTo(420, 700)
    g.bezierCurveTo(260, 700, 160, 760, 0, 760)
    g.closePath()
    g.save()
    g.clip()
    for (let i = 0; i < 3; i++) {
      g.save()
      g.translate(140 * (i + 1), 0)
      g.rotate(Math.PI / 2)
      g.drawImage(l, i * l.width * 0.14, i * l.height * 0.2, l.width * 0.7, l.height * 0.24, 0, 0, 760, 140)
      g.restore()
    }
    g.fillStyle = 'rgba(150,72,24,.3)'
    g.fillRect(0, 0, 420, 760)
    g.fillStyle = 'rgba(20,8,2,.5)'
    g.fillRect(139, 0, 3, 760)
    g.fillRect(279, 0, 3, 760)
    // le stecche: in mezzo si intravede la sala
    for (const [y0, y1] of [[120, 360], [420, 650]]) {
      g.clearRect(58, y0, 304, y1 - y0)
      for (let y = y0; y < y1; y += 26) {
        const q = g.createLinearGradient(0, y, 0, y + 20)
        q.addColorStop(0, '#e0a05a')
        q.addColorStop(0.3, '#96572a')
        q.addColorStop(1, '#3a1c0b')
        g.fillStyle = q
        g.fillRect(58, y, 304, 19)
      }
      g.strokeStyle = '#2b1408'
      g.lineWidth = 6
      g.strokeRect(58, y0, 304, y1 - y0)
      g.strokeStyle = 'rgba(255,205,140,.35)'
      g.lineWidth = 2
      g.strokeRect(52, y0 - 6, 316, y1 - y0 + 12)
    }
    g.fillStyle = '#e8b04e'
    g.beginPath()
    g.arc(392, 392, 13, 0, 7)
    g.fill()
    g.fillStyle = '#7a4d14'
    g.beginPath()
    g.arc(392, 395, 7, 0, 7)
    g.fill()
    g.restore()
    g.lineWidth = 9
    g.strokeStyle = '#33190b'
    g.stroke()
  })
  const cartello = (titolo: string, sotto: string, c1: string, c2: string) =>
    dipinta(640, 260, (g) => {
      g.drawImage(l, 0, 0, 640, 260)
      const q = g.createLinearGradient(0, 0, 0, 260)
      q.addColorStop(0, c1)
      q.addColorStop(1, c2)
      g.globalAlpha = 0.78
      g.fillStyle = q
      g.fillRect(0, 0, 640, 260)
      g.globalAlpha = 1
      g.lineWidth = 22
      g.strokeStyle = '#4a2a14'
      g.strokeRect(0, 0, 640, 260)
      g.textAlign = 'center'
      g.fillStyle = '#f6e3bd'
      g.font = '500 30px "Rubik Variable", sans-serif'
      g.fillText(BRAND.siteName, 320, 64, 560)
      g.font = '100px "Lilita One", sans-serif'
      g.fillStyle = '#4b230a'
      g.fillText(titolo, 320, 165)
      g.fillStyle = '#ffd890'
      g.fillText(titolo, 320, 159)
      g.font = '400 28px "Rubik Variable", sans-serif'
      g.fillStyle = '#f6e3bd'
      g.fillText(sotto, 320, 214)
    })
  return { muro, terra, anta, chiuso: cartello('CHIUSO', 'si apre tra un attimo', '#80502a', '#5f381b'), aperto: cartello('APERTO', 'accomodati', '#3f6b45', '#2c4d33') }
}

/* ---------------- la scena ---------------- */
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const tra = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const liscia = (x: number) => x * x * (3 - 2 * x)
/** arriva e rimbalza un filo oltre */
const scatta = (x: number) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2

type Tappa = [quando: number, pos: V3, look: V3, lato: number]
/** la camera tra le tappe, senza strappi: una curva sola, percorsa a velocità continua */
function lungo(K: Tappa[], t: number) {
  const n = K.length
  const curva = (i: 1 | 2) => new THREE.CatmullRomCurve3(K.map((k) => new THREE.Vector3(...k[i])), false, 'centripetal')
  let i = 0
  while (i < n - 2 && t > K[i + 1][0]) i++
  const m = (j: number) => (j <= 0 || j >= n - 1 ? 0 : 2 / (K[j + 1][0] - K[j - 1][0]))
  const h = K[i + 1][0] - K[i][0], u = tra(t, K[i][0], K[i + 1][0]), u2 = u * u, u3 = u2 * u
  const x = (2 * u3 - 3 * u2 + 1) * i + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * (i + 1) + (u3 - u2) * h * m(i + 1)
  const w = clamp(x / (n - 1))
  return { pos: curva(1).getPoint(w).toArray() as V3, look: curva(2).getPoint(w).toArray() as V3, lato: K[i][3] + (K[i + 1][3] - K[i][3]) * liscia(u) }
}

function Facciata({ legno, via, vivo }: { legno: CanvasImageSource; via: boolean; vivo: React.RefObject<boolean> }) {
  const tex = useMemo(() => dipingi(legno), [legno])
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])
  const tutto = useRef<THREE.Group>(null), cart = useRef<THREE.Group>(null), gira = useRef<THREE.Group>(null), buio = useRef<THREE.MeshBasicMaterial>(null)
  const ante = useRef<(THREE.Group | null)[]>([])
  const s = useRef({ t: 0, fatti: 0, z: 26, quadri: 0 })
  // prima della camera (-1): decide lei da dove si guarda
  useFrame((_, dt) => {
    const o = s.current, fine = useVista.getState()
    if (++o.quadri === 3) pronte()
    // da dove si guarda dare le carte: un passo più vicino del menu, ma col telefono dritto più indietro, se no il mazzo resta fuori
    const tavolo = Math.max(fine.pos[2] * 0.79, 1.6 + 4.5 / (Math.tan((FOV * Math.PI) / 360) * fine.aspect))
    const alto = fine.pos[1] * 0.97 * Math.max(1, tavolo / fine.pos[2])
    if (via) {
      vivo.current = true
      o.t += Math.min(dt, 0.1)
    } else o.z = Math.max(26, fine.pos[2] + 2.5, tavolo + 1.5) // nelle finestre strette il menu si guarda da lontano: la porta sta sempre un passo più in là
    const { t, z } = o
    // davanti alla porta deve starci tutta la cornice, anche col telefono dritto
    const D = Math.max(13.5, 7.6 / (2 * Math.tan((FOV * Math.PI) / 360) * fine.aspect))
    const K: Tappa[] = [
      [0, [0, 4.9, z + D], [0, 5, z], 0],
      [1.7, [0, 4.8, z + D - 0.7], [0, 4.9, z], 0],
      [T.entra, [0, 4.5, z + 3.5], [0, 4, z - 16], 0],
      [4.6, [0, alto, tavolo + 0.4], [0, 1.2, 0], 0],
      [5.4, [0, alto, tavolo], [0, 1.1, 0], 0.1],
      [T.tasti, fine.pos, fine.look, 1],
    ]
    const c = lungo(K, t)
    carrello.vista = { pos: c.pos, look: c.look, fov: FOV + (fine.fov - FOV) * tra(t, T.entra, T.tasti), lato: (fine.lato ?? 0) * c.lato }
    const g = tutto.current
    if (g) {
      g.position.z = z
      g.visible = c.pos[2] > z + 0.6
    }
    if (cart.current) cart.current.rotation.z = Math.sin(t * 2.6) * 0.028
    if (gira.current) gira.current.rotation.x = Math.PI * scatta(tra(t, T.gira, T.gira + 0.5))
    ante.current.forEach((a, i) => {
      if (!a) return
      const u = t - T.apre, l = i ? 1 : -1
      const apri = u < 0 ? 0 : u < 0.75 ? 1.75 * (1 - (1 - u / 0.75) ** 3) : 1.6 + 0.15 * Math.exp(-(u - 0.75) * 1.5) * Math.cos((u - 0.75) * 7)
      a.rotation.y = -l * apri
    })
    if (buio.current) buio.current.opacity = 0.84 - 0.28 * T.luci.reduce((n, da) => n + liscia(tra(t, da, da + 0.14)), 0)
    const colpi: [number, () => void][] = [
      [T.gira, () => sfx('flip')],
      [T.gira + 0.35, () => sfx('stamp', 0.25)],
      [T.apre, () => (suono('porte'), thump(0.5))],
      ...T.luci.map((da): [number, () => void] => [da, () => suono('leva')]),
      ...CARTE.map((da, i): [number, () => void] => [da, () => (sfx(i < 8 ? 'deal' : 'flip'), useApertura.setState({ date: i + 1 }))]),
      [T.campanello, () => suono('campanello')],
      [T.tasti, () => {
        useSala.setState({ logo: false })
        document.documentElement.classList.remove('ribalta')
        document.documentElement.classList.add('affiora')
      }],
      [T.fine, chiudi],
    ]
    while (o.fatti < colpi.length && t >= colpi[o.fatti][0]) colpi[o.fatti++][1]()
  }, -2)
  return (
    <group ref={tutto}>
      <mesh position={[0, CENTRO, 0]} renderOrder={50}>
        <planeGeometry args={[LARGO, ALTO]} />
        <meshBasicMaterial map={tex.muro} transparent alphaTest={0.5} fog={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, -3.62, 12]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[LARGO, 44]} />
        <meshBasicMaterial map={tex.terra} fog={false} toneMapped={false} />
      </mesh>
      {/* dentro è ancora buio: si accende un interruttore alla volta mentre le porte si aprono */}
      <mesh position={[0, 2, -2.6]} renderOrder={49}>
        <planeGeometry args={[9, 13]} />
        <meshBasicMaterial ref={buio} color="#060302" transparent opacity={0.84} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      {[-1, 1].map((l, i) => (
        <group key={l} ref={(o) => void (ante.current[i] = o)} position={[l * 3.05, 2.9, -0.1]}>
          <mesh position-x={-l * 1.5} scale-x={-l} renderOrder={52}>
            <planeGeometry args={[3, 5.4]} />
            <meshBasicMaterial map={tex.anta} transparent alphaTest={0.3} side={THREE.DoubleSide} fog={false} toneMapped={false} />
          </mesh>
          <mesh renderOrder={53}>
            <boxGeometry args={[0.13, 4.6, 0.13]} />
            <meshBasicMaterial color="#4a2612" fog={false} />
          </mesh>
        </group>
      ))}
      <group ref={cart} position={[0, 8.5, 0.55]}>
        {[-1.2, 1.2].map((x) => (
          <mesh key={x} position={[x, 0.95 + 2, 0]} renderOrder={60}>
            <cylinderGeometry args={[0.035, 0.035, 7, 6]} />
            <meshBasicMaterial color="#a7752e" fog={false} />
          </mesh>
        ))}
        <group ref={gira} position-y={-1.3}>
          <mesh position-z={0.04} renderOrder={60}>
            <planeGeometry args={[3.7, 1.5]} />
            <meshBasicMaterial map={tex.chiuso} fog={false} toneMapped={false} />
          </mesh>
          <mesh position-z={-0.04} rotation-x={Math.PI} renderOrder={60}>
            <planeGeometry args={[3.7, 1.5]} />
            <meshBasicMaterial map={tex.aperto} fog={false} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

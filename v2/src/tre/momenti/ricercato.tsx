import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { sfx, thump } from '../../core/fx'
import type { Cartello } from '../../core/conti'
import { nomeDi, RICERCATI, TAGLIA } from '../../core/dialoghi'
import { shake } from '../../play/shake'
import { SALA } from '../../tema'
import { Tavolo } from '../bisca'
import { scintille } from '../effetti'
import { usePittura, useTex } from '../risorse'
import type { Vista } from '../scena'
import { Boccale } from './oggetti'
import { Bande, Camera, liscia, momento, Scritta, tra, useAlto, usePassi, useTempo } from './regia'
import { suono } from './suoni'

/**
 * Ricercato: chi ti batte tre volte di fila finisce su un manifesto; quando lo batti arriva il timbro e paga da bere.
 * Il conto lo tiene core/conti, il manifesto resta nel Profilo (screens/MuroRicordi).
 */
const ESCE_MS = 4300, PRESO_MS = 4800
/** quando batte il timbro (secondi) */
const PRESO = 1.35

const vista = (alto: boolean, k = 1): Vista => (alto ? { pos: [0, 4.6, 14.4 * k], look: [0, 2.75, 0], fov: 34 } : { pos: [0, 4, 10.6 * k], look: [0, 2.45, 0], fov: 34 })
export function manifesto(x: Cartello, fine: () => void) {
  const alto = innerWidth / innerHeight < 0.86, preso = x.che === 'preso'
  return momento({
    ms: preso ? PRESO_MS : ESCE_MS, ribalta: true, fine, vista: vista(alto, preso ? 0.9 : 1),
    nodo: <Manifesto x={x} />,
    sopra: preso
      ? <Scritta testo="TAGLIA RISCOSSA!" sotto={`Offre ${nomeDi(x.chi)}`} dopo={2100} dura={2700} />
      : <><Bande a={ESCE_MS - 150} alte="7%" /><Scritta testo="TRE DI FILA!" sotto="Battilo e riscuoti la taglia" dopo={1700} dura={2600} /></>,
  })
}

function Manifesto({ x }: { x: Cartello }) {
  const alto = useAlto(), preso = x.che === 'preso', { legno } = SALA
  const g = useRef<THREE.Group>(null), birre = useRef<THREE.Group>(null), timbro = useRef<THREE.Group>(null), inchiostro = useRef<THREE.MeshBasicMaterial>(null), chiodi = useRef<(THREE.Mesh | null)[]>([])
  const busto = useTex(`v2/busti/bot-${x.chi}.webp`)
  // la foto è stretta sulla faccia, come nei manifesti veri
  const faccia = useMemo(() => {
    if (!busto) return null
    const c = busto.clone()
    c.repeat.set(0.62, 0.64)
    c.offset.set(0.19, 0.12)
    return c
  }, [busto])
  useEffect(() => () => faccia?.dispose(), [faccia])
  const foglio = usePittura(720, 1000, (c, W, H) => {
    c.fillStyle = '#e4cd9b'
    c.fillRect(0, 0, W, H)
    // carta vecchia: macchie, e i bordi più scuri
    for (let i = 0; i < 240; i++) {
      c.fillStyle = `rgba(${i % 2 ? '120,80,30' : '255,240,200'},.07)`
      c.beginPath()
      c.arc((i * 137) % W, (i * 211) % H, 6 + (i % 34), 0, 7)
      c.fill()
    }
    const bordo = c.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.66)
    bordo.addColorStop(0, 'rgba(110,64,20,0)')
    bordo.addColorStop(1, 'rgba(110,64,20,.42)')
    c.fillStyle = bordo
    c.fillRect(0, 0, W, H)
    c.strokeStyle = '#4a2d1a'
    c.lineWidth = 8
    c.strokeRect(30, 30, W - 60, H - 60)
    c.fillStyle = '#c9ae76'
    c.fillRect(140, 172, 440, 452)
    c.strokeRect(140, 172, 440, 452)
    c.fillStyle = '#3a2012'
    c.textAlign = 'center'
    const r = (t: string, y: number, px: number, f = '"Lilita One"') => {
      c.font = `${px}px ${f}, sans-serif`
      c.fillText(t, W / 2, y, W - 100)
    }
    r('RICERCATO', 142, 112)
    r(nomeDi(x.chi), 704, 74)
    r(RICERCATI[x.chi], 762, 42)
    r(`Ti ha battuto ${x.n} volte di fila`, 818, 40, '"Rubik Variable"')
    c.fillRect(110, 846, W - 220, 5)
    r(`TAGLIA: ${TAGLIA.toUpperCase()}`, 926, 74)
  }, [x])
  const rosso = usePittura(640, 260, (c) => {
    c.clearRect(0, 0, 640, 260)
    c.strokeStyle = c.fillStyle = '#a32517'
    c.lineWidth = 16
    c.beginPath()
    c.roundRect(14, 14, 612, 232, 26)
    c.stroke()
    c.font = '170px "Lilita One"'
    c.textAlign = 'center'
    c.fillText('PRESO!', 320, 190, 560)
    // l'inchiostro del timbro non prende dappertutto
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 260; i++) {
      c.globalAlpha = 0.35 + (i % 5) * 0.12
      c.beginPath()
      c.arc((i * 97) % 640, (i * 61) % 260, 1 + (i % 6), 0, 7)
      c.fill()
    }
  }, [])
  const W = alto ? 3.9 : 3.3, H = W * (1000 / 720), y = alto ? 3.35 : 2.75, z = alto ? -1.4 : -1.2
  const p = usePassi(preso ? [PRESO * 1000, PRESO * 1000 + 500] : [380, 780, 1130], (k) => {
    if (preso) {
      if (k === 1) {
        sfx('stamp')
        thump(0.9)
        shake(0.5)
        scintille([0, y, z + 0.4], '#e8c48a', 18, 0.9)
      } else {
        suono('scivola')
        suono('vetro')
      }
    } else if (k === 1) sfx('whoosh')
    else {
      suono('martello')
      thump(0.5)
      scintille([(k === 2 ? -1 : 1) * W * 0.43, y + H * 0.46, z + 0.3], '#ffd98a', 8, 0.5)
    }
  })
  useTempo((t) => {
    // arriva di lato, resta appeso a un chiodo solo e dondola, poi arriva il secondo
    const e = preso ? 1 : liscia(tra(t, 0.2, 0.6)), pende = !preso && t > 0.55 && t < 1.13 ? Math.sin((t - 0.55) * 9) * 0.05 - 0.05 : 0
    g.current?.position.set((1 - e) * 6, y + (1 - e) * 3, z)
    if (g.current) g.current.rotation.z = (1 - e) * 0.9 + pende + (preso && t > PRESO ? Math.sin((t - PRESO) * 30) * 0.03 * Math.exp(-(t - PRESO) * 6) : 0)
    chiodi.current.forEach((o, i) => {
      if (!o) return
      const da = i ? 1.03 : 0.68
      o.visible = preso || t > da
      o.position.z = preso ? 0.14 : 2 - tra(t, da, da + 0.1) * 1.86
    })
    if (timbro.current && inchiostro.current) {
      const q = tra(t, PRESO - 0.18, PRESO)
      timbro.current.visible = preso && q > 0
      timbro.current.scale.setScalar(3 - 2 * q * q)
      inchiostro.current.opacity = q
    }
    birre.current?.children.forEach((o, i) => {
      const q = liscia(tra(t, PRESO + 0.45 + i * 0.12, PRESO + 1.05 + i * 0.12))
      o.position.x = 9 - q * (9 - (i - 1) * 1.45)
      o.visible = preso && q > 0
    })
  })
  return (
    <>
      <Tavolo w={alto ? 6.6 : 12.4} d={alto ? 9.4 : 7.4} />
      <Camera {...vista(alto, preso ? (p ? 1 : 0.86) : p >= 1 ? 0.96 : 1.04)} segui={1.1} />
      <pointLight position={[0, y + 1.5, z + 4.5]} intensity={18} distance={11} color={SALA.lampada} />
      <group ref={g} position={[6, y, z]}>
        <mesh position-z={-0.12} castShadow><boxGeometry args={[W + 0.7, H + 0.5, 0.16]} /><meshStandardMaterial color={legno} roughness={0.7} /></mesh>
        <mesh><planeGeometry args={[W, H]} /><meshBasicMaterial map={foglio} color="#efe3cf" toneMapped={false} /></mesh>
        {faccia && <mesh position={[0, H * 0.102, 0.02]}><planeGeometry args={[W * 0.6, W * 0.617]} /><meshBasicMaterial map={faccia} color={preso && p ? '#a89272' : '#dcc09a'} transparent toneMapped={false} /></mesh>}
        {[-1, 1].map((l, i) => <mesh key={l} ref={(o) => void (chiodi.current[i] = o)} position={[l * W * 0.43, H * 0.46, 2]} visible={false}><sphereGeometry args={[0.09, 14, 10]} /><meshStandardMaterial color="#c89a45" metalness={0.7} roughness={0.3} /></mesh>)}
        <group ref={timbro} position={[0, H * 0.04, 0.06]} rotation-z={0.26} visible={false}><mesh><planeGeometry args={[W * 0.98, W * 0.4]} /><meshBasicMaterial ref={inchiostro} map={rosso} transparent toneMapped={false} /></mesh></group>
      </group>
      <group ref={birre} position={[0, 0.03, alto ? 2.4 : 1.7]} scale={alto ? 0.85 : 0.8}>{[0, 1, 2].map((i) => <group key={i} visible={false}><Boccale urto={PRESO + 1.05 + i * 0.12} /></group>)}</group>
    </>
  )
}

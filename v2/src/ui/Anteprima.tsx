import { SALA } from '../tema'
import { Canvas } from '@react-three/fiber'
import clsx from 'clsx'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Angry, Hand, PartyPopper, RotateCw } from 'lucide-react'
import { sfx } from '../core/fx'
import { useSettings } from '../core/settings'
import type { Seat } from '../play/useMatch'
import { Tavolo } from '../tre/bisca'
import { Personaggio, type Prova } from '../tre/giocatori'
import { DISPERATO, ESULTA, GIOCA } from '../tre/recita'

const VISTA = { fov: 28, near: 0.5, far: 40, position: [0, 2.2, 9.4] as [number, number, number] }

/**
 * Come ti vedono gli altri al tavolo: il personaggio vero, con cornice e accessorio, sul tuo tavolo.
 * Ti segue con lo sguardo, e coi tasti fa le mosse che farà in partita.
 */
export default function Anteprima({ avatar, nome, className }: { avatar: string; nome: string; className?: string }) {
  const seat = useMemo<Seat>(() => ({ name: nome, kind: 'human', avatar }), [nome, avatar])
  const [prova, setProva] = useState<Prova | null>(null)
  const [lato, setLato] = useState(false)
  const segui = useRef({ x: 0, y: 0, quando: -9 })
  const lite = useSettings((s) => s.lite)
  const t = SALA
  const fai = (cosa: number) => {
    sfx('tap')
    setProva((p) => ({ key: (p?.key ?? 0) + 1, cosa }))
  }
  const guarda = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    segui.current = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2, quando: performance.now() }
  }
  return (
    <>
    <div className={clsx('relative overflow-hidden rounded-3xl border-2 border-white/15', className)} style={{ background: `radial-gradient(ellipse at 50% 30%, ${t.a}55, transparent 65%), linear-gradient(#1a0d0a, #2a150c)` }} data-anteprima onPointerMove={guarda} onPointerDown={guarda}>
      {/* la pagina sui monitor grandi è ingrandita: il disegno si misura da solo e va tenuto a grandezza vera, se no esce dal riquadro */}
      <div className="absolute inset-0" style={{ zoom: 'calc(1 / var(--pagina, 1))' }}>
      <Canvas
        camera={VISTA}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true, toneMapping: THREE.NeutralToneMapping }}
        onCreated={({ camera }) => camera.lookAt(0, 1.4, 0)}
        aria-hidden
        className="!absolute inset-0"
      >
        <ambientLight intensity={1.1} color={t.aria} />
        <hemisphereLight args={['#ffe9cf', t.legno, 0.9]} />
        <directionalLight position={[1.5, 6, 7]} intensity={2.2} color={t.lampada} />
        <pointLight position={[-4, 3, 1]} color={t.a} intensity={14} />
        <pointLight position={[4, 3, 1]} color={t.b} intensity={14} />
        <Personaggio vicino key={avatar.split('~')[0]} seat={seat} at={[0, -0.42, 0]} yaw={lato ? 0.72 : 0} s={1.18} entra guarda={0} prova={prova} segui={lite ? undefined : segui} />
        <group position={[0, 0, 3.55]}><Tavolo w={7} d={5.2} /></group>
      </Canvas>
      </div>
    </div>
      <div className="flex justify-center gap-2 px-2 pt-2">
        <Tasto nome="Esulta" onClick={() => fai(ESULTA)}><PartyPopper size={18} /></Tasto>
        <Tasto nome="Si dispera" onClick={() => fai(DISPERATO)}><Angry size={18} /></Tasto>
        <Tasto nome="Gioca una carta" onClick={() => (setLato(false), fai(GIOCA))}><Hand size={18} /></Tasto>
        <Tasto nome="Girati" premuto={lato} onClick={() => (sfx('tap'), setLato(!lato))}><RotateCw size={18} /></Tasto>
      </div>
    </>
  )
}

const Tasto = ({ nome, premuto, onClick, children }: { nome: string; premuto?: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button aria-label={nome} title={nome} aria-pressed={premuto} onClick={onClick} className={clsx('flex h-11 w-11 items-center justify-center rounded-full border bg-fondo-950/80 text-text transition active:scale-90', premuto ? 'border-oro text-oro' : 'border-white/25')}>
    {children}
  </button>
)

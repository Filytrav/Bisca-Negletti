import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useSettings } from '../core/settings'
import { FUOCO, LINGUE } from '../play/hot'

/** Chi è in fiamme: il fuoco sale dietro alle spalle e alla testa del personaggio, così lo vede tutto il tavolo. */
const VERT = 'varying vec2 vQ; void main() { vQ = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const FRAG = `
varying vec2 vQ;
uniform float uT;
uniform float uF;
uniform sampler2D uD;
void main() {
  float y = vQ.y;
  float piega = sin(uT * 3.6 - y * 5.0 + vQ.x * 4.0) * 0.022 * y + sin(uT * 6.1 - y * 9.0 + vQ.x * 9.0) * 0.011 * y;
  float su = 1.0 + 0.035 * sin(uT * 4.4 + vQ.x * 11.0);
  vec4 c = texture2D(uD, vec2(vQ.x + piega, y / (su * max(uF, 0.05))));
  if (y / (su * max(uF, 0.05)) > 1.0 || c.a < 0.01) discard;
  gl_FragColor = vec4(c.rgb, c.a);
  #include <colorspace_fragment>
}`

let foglio: THREE.Texture | null = null
/** lo stesso disegno del fuoco dietro all'avatar tondo, messo su una tela */
function disegno() {
  if (foglio) return foglio
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const t = new THREE.CanvasTexture(c), g = c.getContext('2d')!
  t.colorSpace = THREE.SRGBColorSpace
  const forma = new Path2D(LINGUE)
  FUOCO.forEach(([colore, k], i) => {
    g.setTransform(2.36 * k, 0, 0, 2.36 * k, 256 - 236 * k, 500 - 472 * k - (i ? 14 : 0))
    if (!i) { g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#1c0a04'; g.stroke(forma) }
    g.fillStyle = colore
    g.fill(forma)
  })
  return (foglio = t)
}

export function Fiamme({ accese }: { accese: boolean }) {
  const lite = useSettings((s) => s.lite)
  const m = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uT: { value: Math.random() * 20 }, uF: { value: 0 }, uD: { value: disegno() } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false }), [])
  useEffect(() => () => mat.dispose(), [mat])
  useFrame((_, dt) => {
    const q = Math.min(dt, 0.1), u = mat.uniforms
    if (!lite) u.uT.value += q
    u.uF.value += ((accese ? 1 : 0) - u.uF.value) * (lite ? 1 : 1 - Math.exp(-q * 5))
    if (m.current) m.current.visible = u.uF.value > 0.03
  })
  return (
    <mesh ref={m} material={mat} position={[0, 2, -0.1]} visible={false} raycast={() => null}>
      <planeGeometry args={[4.5, 4.6]} />
    </mesh>
  )
}

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useSettings } from '../core/settings'
import { FUOCO, LINGUE } from '../play/hot'

/** Chi è in fiamme: il fuoco sale dietro alle spalle e alla testa del personaggio, così lo vede tutto il tavolo. */
const VERT = 'varying vec2 vQ; void main() { vQ = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const TESTA = `
varying vec2 vQ;
uniform float uT;
uniform float uF;
float caso(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`
const FRAG = [TESTA + `
uniform sampler2D uD;
void main() {
  float y = vQ.y;
  float piega = sin(uT * 3.6 - y * 5.0 + vQ.x * 4.0) * 0.022 * y + sin(uT * 6.1 - y * 9.0 + vQ.x * 9.0) * 0.011 * y;
  float su = 1.0 + 0.035 * sin(uT * 4.4 + vQ.x * 11.0);
  vec4 c = texture2D(uD, vec2(vQ.x + piega, y / (su * max(uF, 0.05))));
  if (y / (su * max(uF, 0.05)) > 1.0 || c.a < 0.01) discard;
  gl_FragColor = vec4(c.rgb, c.a);
  #include <colorspace_fragment>
}`, TESTA + `
void main() {
  vec2 p = vec2((vQ.x * 2.0 - 1.0) * 1.1, vQ.y);
  float r = length(vec2(p.x * 0.95, (p.y - 0.42) * 1.35));
  float v = 0.92 + 0.08 * sin(uT * 7.0) * sin(uT * 4.3);
  float luce = pow(max(0.0, 1.0 - r / 1.0), 1.1) * v * 1.25;
  vec3 c = mix(vec3(0.85, 0.2, 0.03), vec3(1.0, 0.62, 0.2), smoothstep(0.2, 0.75, luce));
  float a = min(0.92, luce);
  for (int i = 0; i < 26; i++) {
    float n = float(i), t = uT * (0.22 + 0.2 * caso(vec2(n, 3.0))) + caso(vec2(n, 1.0));
    float g = floor(t), y = fract(t);
    float x = (caso(vec2(n, g)) * 2.0 - 1.0) * 0.78 + sin(uT * 2.0 + n * 1.7) * 0.05 * (0.4 + y);
    float s = (0.014 + 0.016 * caso(vec2(n, 7.0))) * (1.0 - y * 0.5);
    float d = length((p - vec2(x, y * 0.98)) * vec2(1.0, 0.86));
    float q = smoothstep(s, s * 0.45, d) * smoothstep(0.0, 0.1, y) * smoothstep(1.0, 0.7, y);
    float h = smoothstep(s * 4.0, 0.0, d) * 0.4 * smoothstep(0.0, 0.1, y) * smoothstep(1.0, 0.7, y);
    c = mix(c, vec3(1.0, 0.5, 0.1), h * (1.0 - a)); a = max(a, h);
    c = mix(c, vec3(1.0, 0.86, 0.5), q); a = max(a, q);
  }
  a *= uF * smoothstep(1.1, 0.95, abs(p.x)) * smoothstep(0.0, 0.05, vQ.y);
  if (a < 0.01) discard;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`]

const FU = () => ((window as unknown as { __fuoco?: number }).__fuoco ?? 0)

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
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uT: { value: Math.random() * 20 }, uF: { value: 0 }, uD: { value: disegno() } }, vertexShader: VERT, fragmentShader: FRAG[FU()] ?? FRAG[0], transparent: true, depthWrite: false, toneMapped: false }), [])
  useEffect(() => () => mat.dispose(), [mat])
  useFrame((_, dt) => {
    const q = Math.min(dt, 0.1), u = mat.uniforms
    if (!lite) u.uT.value += q
    u.uF.value += ((accese ? 1 : 0) - u.uF.value) * (lite ? 1 : 1 - Math.exp(-q * 5))
    if (m.current) m.current.visible = u.uF.value > 0.03 && FU() < 2
  })
  return (
    <mesh ref={m} material={mat} position={[0, FU() ? 2.05 : 2.0, -0.1]} visible={false} raycast={() => null}>
      <planeGeometry args={FU() ? [4.5, 4.1] : [4.5, 4.6]} />
    </mesh>
  )
}

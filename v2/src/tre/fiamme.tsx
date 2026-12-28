import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useSettings } from '../core/settings'

/** Chi è in fiamme: il fuoco sale dietro alle spalle e alla testa del personaggio, così lo vede tutto il tavolo. */
const VERT = 'varying vec2 vQ; void main() { vQ = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const FRAG = `
varying vec2 vQ;
uniform float uT;
uniform float uF;
float caso(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rumore(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(caso(i), caso(i + vec2(1.0, 0.0)), f.x), mix(caso(i + vec2(0.0, 1.0)), caso(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = vec2(vQ.x * 2.0 - 1.0, vQ.y);
  float n = rumore(vec2(p.x * 4.5, p.y * 3.4 - uT * 2.1)) * 0.65 + rumore(vec2(p.x * 9.0 + 7.0, p.y * 7.0 - uT * 3.4)) * 0.35;
  // piu' alto in mezzo, dietro alla testa; ai lati lambisce le spalle e in basso si stringe, se no si vede il taglio
  float largo = mix(0.5, 0.84, smoothstep(0.0, 0.38, p.y)) + (n - 0.5) * 0.16;
  float alto = (1.0 - pow(min(1.0, abs(p.x) / largo), 2.4)) * 0.92 * uF;
  float k = alto - p.y * 0.98 + (n - 0.5) * (0.2 + p.y * 0.8);
  k = min(k, (1.0 - abs(p.x) / largo) * 0.9);
  float a = smoothstep(0.0, 0.05, k);
  vec3 c = mix(vec3(0.62, 0.07, 0.02), vec3(0.93, 0.27, 0.04), smoothstep(0.02, 0.2, k + (n - 0.5) * 0.2));
  c = mix(c, vec3(1.0, 0.62, 0.13), smoothstep(0.26, 0.62, k + (n - 0.5) * 0.5));
  a *= smoothstep(1.0, 0.93, abs(p.x)) * smoothstep(1.0, 0.94, p.y);
  if (a < 0.01) discard;
  gl_FragColor = vec4(c, a * 0.96);
  #include <colorspace_fragment>
}`

export function Fiamme({ accese }: { accese: boolean }) {
  const lite = useSettings((s) => s.lite)
  const m = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uT: { value: Math.random() * 20 }, uF: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false }), [])
  useEffect(() => () => mat.dispose(), [mat])
  useFrame((_, dt) => {
    const q = Math.min(dt, 0.1), u = mat.uniforms
    if (!lite) u.uT.value += q
    u.uF.value += ((accese ? 1 : 0) - u.uF.value) * (lite ? 1 : 1 - Math.exp(-q * 5))
    if (m.current) m.current.visible = u.uF.value > 0.03
  })
  return (
    <mesh ref={m} material={mat} position={[0, 2.05, -0.1]} visible={false} raycast={() => null}>
      <planeGeometry args={[4.5, 4.1]} />
    </mesh>
  )
}

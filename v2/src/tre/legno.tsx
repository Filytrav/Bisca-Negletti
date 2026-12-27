import { useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useTex } from './risorse'

/** venatura che si ripete, la stessa della sponda dei tavoli */
export function useVena() {
  const t = useTex('v2/sala/legno.webp')
  if (t && t.wrapS !== THREE.RepeatWrapping) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    t.needsUpdate = true
  }
  return t
}

const DOVE = { x: 0, y: 1, z: 2 }
/**
 * Legno vero per qualunque pezzo, senza bisogno di coordinate: la venatura si appoggia sulla forma
 * e corre lungo `asse`. Il colore dato resta quello medio. Nei pezzi ripetuti ognuno ha la sua vena.
 */
export function Legno({ color, asse = 'x', vena = 0.7, misura = 4, lucido = 0.3, luce = 1 }: { color: string; asse?: 'x' | 'y' | 'z'; /** quanto si vede, 0-1 */ vena?: number; /** lunghezza di un giro di venatura */ misura?: number; lucido?: number; luce?: number }) {
  const map = useVena()
  const m = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: lucido, envMapIntensity: luce })
    if (!map) return m
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uVena = { value: map }
      sh.uniforms.uQuanto = { value: new THREE.Vector2(vena, 1 / misura) }
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vDove; varying vec3 vVerso;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vDove = position; vVerso = normal;
          #ifdef USE_INSTANCING
            vec3 dv = instanceMatrix[3].xyz;
            vDove += fract(sin(vec3(dot(dv, vec3(12.98, 4.1, 78.2)), dot(dv, vec3(39.3, 11.1, 27.1)), dot(dv, vec3(73.1, 52.2, 9.7)))) * 437.5) * 9.;
          #endif`,
        )
      // ogni faccia prende la vena per lungo; le testate la prendono di traverso
      const L = asse, A = asse === 'x' ? ['y', 'z'] : asse === 'y' ? ['x', 'z'] : ['x', 'y']
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vDove; varying vec3 vVerso; uniform sampler2D uVena; uniform vec2 uQuanto;')
        .replace(
          '#include <map_fragment>',
          `vec3 vv = abs(vVerso); vec3 vd = vDove * uQuanto.y;
          vec2 vuv = vv.${A[0]} > vv.${A[1]} ? vec2(vd.${L}, vd.${A[1]} * 4.) : vec2(vd.${L}, vd.${A[0]} * 4. + .37);
          if (vv.${L} > .75) vuv = vec2(vd.${A[0]}, vd.${A[1]} * 4. + .6);
          vec3 vt = texture2D(uVena, vuv).rgb / vec3(.244, .162, .107);
          diffuseColor.rgb *= mix(vec3(1.), vt, uQuanto.x);`,
        )
    }
    m.customProgramCacheKey = () => `legno-v1-${DOVE[asse]}`
    return m
  }, [map, color, asse, vena, misura, lucido, luce])
  useLayoutEffect(() => () => m.dispose(), [m])
  return <primitive object={m} attach="material" />
}

/** ottone lucidato: prende la luce degli scaffali invece di brillare da solo */
export function Ottone({ color = '#ffc765', lucido = 0.32 }: { color?: string; lucido?: number }) {
  const c = useMemo(() => new THREE.Color(color).multiplyScalar(0.62), [color])
  return <meshStandardMaterial color={c} roughness={lucido} metalness={1} envMapIntensity={1.15} />
}

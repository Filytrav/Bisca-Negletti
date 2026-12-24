import clsx from 'clsx'
import { useFrame } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FRAMES, frameUrl } from '../core/art'
import { HAT } from '../core/natale'
import { useSettings } from '../core/settings'
import { ACCESSORIES } from '../core/themed'
import { ascoltaFacce, ascoltaParole, ascoltaReazioni, useEndSeats } from '../play/common'
import { useBotTalk } from '../play/BotTalk'
import { HotLabel, useHot } from '../play/hot'
import type { Seat } from '../play/useMatch'
import { avatarId, colorFor } from '../ui/Avatar'
import { Ancora } from './ancore'
import MISURE from './busti.json'
import { useTinte } from './bisca'
import { onda, scintille } from './effetti'
import { nuovaPresa, prese, IN_MANO } from './mani'
import { Attore, ditaDi, ESULTA, GIOCA, maniDi, Molla, onda3, PUGNO, VIVI, visoDi, type Vivo } from './recita'
import { fedele, formaTonda, texAlone, useTex, type Fedele } from './risorse'
import { useQualita, type V3 } from './scena'

const SEDIA = new THREE.ExtrudeGeometry(formaTonda(1.9, 2.3, 0.62), { depth: 0.14, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 10 })
const FILO_SEDIA = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(formaTonda(1.9, 2.3, 0.62).getSpacedPoints(60).slice(0, -1).map((p) => new THREE.Vector3(p.x, p.y, 0.06)), true), 90, 0.028, 5, true)

/** I personaggi seduti attorno al tavolo: sagome illustrate che respirano, guardano chi gioca, esultano e si disperano. */
const BASE = import.meta.env.BASE_URL
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export function bustoDi(seat: Pick<Seat, 'name' | 'avatar' | 'kind' | 'level'>) {
  const [a, cornice, hat] = (seat.avatar ?? (seat.kind === 'bot' && seat.level ? `bot-${seat.level}` : '')).split('~')
  return { id: a in MISURE ? a : avatarId(hash(seat.name) % 12), cornice: cornice || null, hat: hat || null }
}

/** gesti: il gioco dice "questo posto ha appena giocato" e il personaggio si sporge */
const gesti = new Set<(posto: number, g: 'gioca' | 'pugno') => void>()
export const gesto = (posto: number, g: 'gioca' | 'pugno' = 'gioca') => gesti.forEach((f) => f(posto, g))

interface Uni {
  t: { value: number }
  sporge: { value: number }
  piega: { value: number }
  schiaccia: { value: number }
  /** personaggi vivi: figura di partenza, figura d'arrivo, quanto siamo in mezzo, specchio */
  figure: { value: THREE.Vector4 }
  /** rotellina sul cappello: centro (u, v), giro, accesa */
  rotella: { value: THREE.Vector4 }
  /** personaggi vivi: busto che si inclina di lato */
  busto: { value: number }
  /** testa: gira, alza, inclina, spalle */
  testa: { value: THREE.Vector4 }
  /** occhi (destra, alto) e sopracciglia (sinistra, destra) */
  occhi: { value: THREE.Vector4 }
  /** mani in movimento: dove sono (u, v) e di quanto sono spostate, due per la figura di partenza e due per quella d'arrivo */
  mani: { value: THREE.Vector4[] }
}
const nuoviUni = (): Uni => ({ t: { value: 0 }, sporge: { value: 0 }, piega: { value: 0 }, schiaccia: { value: 0 }, figure: { value: new THREE.Vector4(0, 0, 1, 0) }, rotella: { value: new THREE.Vector4() }, busto: { value: 0 }, testa: { value: new THREE.Vector4() }, occhi: { value: new THREE.Vector4() }, mani: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) } })
/** altezza (0-1) dove finiscono le spalle e comincia la testa */
/** i personaggi con le braccia stanno più su: gli avambracci si appoggiano al bordo del tavolo */
const SU_VIVO = 0.2
const ALTO_VIVO = 3.25
/**
 * Cappelli e accessori sui personaggi vivi, in parti della figura: larghezza, spostamento a destra,
 * altezza del centro sopra gli occhi, giro. Gli `suOcchi` seguono lo sguardo di tre quarti, gli altri la testa.
 */
const CALZA: Record<string, { w: number; x: number; y: number; r: number; suOcchi?: boolean }> = {
  [HAT]: { w: 0.37, x: 0.04, y: 0.225, r: 4 },
  cilindro26: { w: 0.35, x: 0, y: 0.235, r: -4 },
  strega27: { w: 0.45, x: 0.005, y: 0.235, r: 3 },
  orecchie27: { w: 0.28, x: 0.012, y: 0.19, r: 0 },
  occhiali27: { w: 0.25, x: 0, y: 0.008, r: 0, suOcchi: true },
  maschera27: { w: 0.28, x: 0, y: 0.014, r: 0, suOcchi: true },
}
const COLLO = { busto: '0.35, 0.8', vivo: '0.36, 0.62' }
/** mani = la maschera delle mani: con quella si ridisegnano solo le dita, davanti alle carte */
function burattino(m: THREE.MeshLambertMaterial, u: Uni, f: Fedele, vivo?: Vivo, mani?: { value: THREE.Texture | null }, viso?: [number, number, number, number]) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uT: u.t, uSporge: u.sporge, uPiega: u.piega, uSchiaccia: u.schiaccia, uFigure: u.figure, uRotella: u.rotella, uBusto: u.busto, uTesta: u.testa, uOcchi: u.occhi, uMani: u.mani, uMaschera: mani ?? { value: null }, uViso: { value: vivo ? vivo.viso.map((x) => new THREE.Vector4(...x)) : new THREE.Vector4(...(viso ?? [0.5, 0.6, 0.2, 0.25])) }, uIride: { value: vivo?.occhi.map((x) => new THREE.Vector4(...x)) } })
    sh.vertexShader =
      'uniform float uT;\nuniform float uBusto;\nuniform vec4 uTesta;\nuniform float uSporge;\nuniform float uPiega;\nuniform float uSchiaccia;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
        float h = uv.y;
        float testa = smoothstep(${vivo ? COLLO.vivo : COLLO.busto}, h);
        // respiro: le spalle si alzano, il petto si allarga
        float r = sin(uT * 1.7);
        transformed.y += h * r * 0.035;
        transformed.x *= 1.0 + (1.0 - testa) * r * 0.012;
        transformed.x += h * h * uBusto;
        // la testa si muove piu' del corpo
        transformed.x += testa * (uPiega * 0.5 + 0.0);
        transformed.y -= testa * abs(uPiega) * 0.12;
        transformed.y += testa * uTesta.y * 0.09;
        transformed.z += h * h * uSporge * 1.1 + testa * cos((uv.x - 0.5) * 3.0) * 0.18;
        transformed.y *= 1.0 - uSchiaccia;
        transformed.x *= 1.0 + uSchiaccia * 0.6;
        ${vivo ? `// chi alza le braccia si alza: la felpa continua fin sotto il bordo del tavolo
        #ifdef USE_MAP
        if (uv.y < 0.001) { transformed.y -= 0.6; vMapUv.y -= 0.6 / ${ALTO_VIVO}; }
        #endif` : ''}`,
      ).replace(
        '#include <beginnormal_vertex>',
        `// il disegno prende la luce come se fosse tondo: i neon ai lati colorano le guance e le spalle
        vec3 objectNormal = normalize(vec3((uv.x - 0.5) * 3.4, (uv.y - 0.55) * 1.1, 0.75));`,
      ).replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        ${mani ? `// stesso punto sullo schermo, ma piu' vicino delle carte che tiene
        vec4 avanti = projectionMatrix * (mvPosition + vec4(0.0, 0.0, 0.55, 0.0));
        gl_Position.z = avanti.z / avanti.w * gl_Position.w;` : ''}`,
      )
    if (vivo)
      sh.fragmentShader =
        'uniform vec4 uFigure;\nuniform vec4 uRotella;\nuniform vec4 uTesta;\nuniform vec4 uOcchi;\nuniform vec4 uMani[4];\nuniform vec4 uViso[2];\nuniform vec4 uIride[2];\nuniform sampler2D uMaschera;\n' +
        sh.fragmentShader
          .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
          #ifdef USE_MAP
          vec2 cella(float i, vec2 q) { return (vec2(mod(i, 4.0), 3.0 - floor(i / 4.0)) + clamp(q, 0.004, 0.996)) * 0.25; }
          vec4 figura(float i, vec2 q) { return texture2D(map, cella(i, q)); }
          float gobba(vec2 d, float r) { return exp(-dot(d, d) / (r * r)); }
          // muove le parti del disegno: ogni punto va a prendere il colore da dove quella parte stava prima
          vec2 mossa(float i, vec2 q, vec4 ma, vec4 mb) {
            bool lato = i > 5.5 && i < 11.5;
            vec4 v = lato ? uViso[1] : uViso[0];
            vec4 o = lato ? uIride[1] : uIride[0];
            float verso = uFigure.w > 0.5 ? -1.0 : 1.0;
            q -= ma.zw * gobba(q - ma.xy, 0.15) + mb.zw * gobba(q - mb.xy, 0.15);
            // spalle
            q.y -= uTesta.w * 0.016 * smoothstep(0.12, 0.36, q.y);
            // la testa si inclina sul collo
            float su = smoothstep(v.y - v.w * 1.15, v.y - v.w * 0.35, q.y);
            float a = -uTesta.z * verso * su;
            vec2 collo = vec2(v.x, v.y - v.w);
            q = collo + mat2(cos(a), sin(a), -sin(a), cos(a)) * (q - collo);
            // e gira: il centro del viso si sposta piu' dei bordi, come su una palla
            vec2 e = (q - v.xy) / v.zw;
            float palla = max(0.0, 1.0 - dot(e, e));
            q -= vec2(uTesta.x * verso * 0.058, uTesta.y * 0.046) * palla;
            // sopracciglia
            vec2 so = verso > 0.0 ? uOcchi.zw : uOcchi.wz;
            q.y -= 0.013 * (so.x * gobba((q - vec2(o.x - 0.004, o.z + 0.036)) * vec2(0.7, 1.4), 0.026) + so.y * gobba((q - vec2(o.y + 0.004, o.z + 0.036)) * vec2(0.7, 1.4), 0.026));
            // le iridi gia' disegnate (di tre quarti sempre, di fronte se il foglio ha le pupille): basta spostarle
            if ((lato && (abs(i - 6.0) < 0.5 || abs(i - 8.0) < 0.5))${vivo.pupille ? ' || (!lato && (i < 0.5 || (i > 1.5 && i < 4.5) || abs(i - 12.0) < 0.5 || abs(i - 13.0) < 0.5))' : ''}) {
              vec2 d = (q - vec2(q.x < (o.x + o.y) * 0.5 ? o.x : o.y, o.z)) / vec2(o.w, o.w * 0.5);
              q -= vec2(uOcchi.x * verso * 0.4, uOcchi.y * 0.12) * o.w * smoothstep(1.0, 0.25, dot(d, d));
            }
            return q;
          }
          // di fronte gli occhi del foglio sono pieni di luce, senza pupilla: qui si ridisegnano e guardano davvero
          vec3 occhiVivi(float i, vec2 q, vec3 c) {
            bool si = i < 0.5 || (i > 1.5 && i < 4.5) || abs(i - 12.0) < 0.5 || abs(i - 13.0) < 0.5;
            if (!si) return c;
            vec4 o = uIride[0];
            vec2 d = q - vec2(q.x < (o.x + o.y) * 0.5 ? o.x : o.y, o.z);
            float dentro = smoothstep(1.0, 0.8, length(d / vec2(o.w * 1.12, o.w * 0.72))) * smoothstep(0.62, 0.86, c.b / max(c.r, 0.01)) * smoothstep(0.08, 0.2, c.b);
            vec2 p = d - vec2(uOcchi.x * (uFigure.w > 0.5 ? -1.0 : 1.0) * 0.42, uOcchi.y * 0.2) * o.w;
            float l = length(p) / (o.w * 0.4);
            vec3 occhio = vec3(0.82, 0.8, 0.75) * (1.0 - 0.35 * smoothstep(0.1, 0.45, d.y / o.w));
            vec3 iride = mix(vec3(0.03, 0.2, 0.3), vec3(0.16, 0.5, 0.6), smoothstep(0.5, -0.8, p.y / (o.w * 0.4)));
            iride *= 1.0 - 0.75 * smoothstep(0.72, 0.95, l);
            iride = mix(vec3(0.004), iride, smoothstep(0.42, 0.54, l));
            occhio = mix(iride, occhio, smoothstep(0.92, 1.06, l));
            occhio = mix(occhio, vec3(1.0), smoothstep(0.2, 0.1, length(p / (o.w * 0.4) - vec2(-0.32, 0.36))));
            return mix(c, occhio, dentro);
          }
          #endif`)
          .replace('#include <map_fragment>', `#ifdef USE_MAP
          vec2 q = vec2(mix(vMapUv.x, 1.0 - vMapUv.x, uFigure.w), vMapUv.y);
          vec2 qa = mossa(uFigure.x, q, uMani[0], uMani[1]), qb = mossa(uFigure.y, q, uMani[2], uMani[3]);
          vec4 fa = figura(uFigure.x, qa), fb = figura(uFigure.y, qb);
          ${mani || vivo.pupille ? '' : 'fa.rgb = occhiVivi(uFigure.x, qa, fa.rgb); fb.rgb = occhiVivi(uFigure.y, qb, fb.rgb);'}
          ${mani ? 'fa.a *= texture2D(uMaschera, cella(uFigure.x, qa)).g; fb.a *= texture2D(uMaschera, cella(uFigure.y, qb)).g;' : ''}
          float fk = mix(fa.a, fb.a, uFigure.z);
          vec4 fig = vec4(mix(fa.rgb * fa.a, fb.rgb * fb.a, uFigure.z) / max(fk, 0.001), fk);
          // la rotellina del caricamento gira: le stecche si accendono una dopo l'altra
          vec2 rq = (uFigure.z > 0.5 ? qb : qa) - uRotella.xy;
          float rr = length(rq);
          float acceso = fract(atan(rq.x, rq.y) / 6.2831853 - uRotella.z);
          float dove = smoothstep(0.036, 0.046, rr) * (1.0 - smoothstep(0.094, 0.104, rr)) * smoothstep(0.06, 0.22, max(fig.r, max(fig.g, fig.b)) - min(fig.r, min(fig.g, fig.b))) * uRotella.w;
          fig.rgb = min(fig.rgb * mix(1.0, 0.3 + 1.7 * acceso * acceso, dove), vec3(1.0));
          diffuseColor *= fig;
          #endif`)
    else
      sh.fragmentShader = 'uniform vec4 uTesta;\nuniform vec4 uViso;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
          // un disegno solo: spalle, testa che si inclina e gira come nei personaggi vivi
          vec2 q = vMapUv;
          q.y -= uTesta.w * 0.014 * smoothstep(0.05, 0.3, q.y);
          float su = smoothstep(uViso.y - uViso.w * 1.15, uViso.y - uViso.w * 0.35, q.y);
          float a = -uTesta.z * su;
          vec2 collo = vec2(uViso.x, uViso.y - uViso.w);
          q = collo + mat2(cos(a), sin(a), -sin(a), cos(a)) * (q - collo);
          vec2 e = (q - uViso.xy) / uViso.zw;
          q -= vec2(uTesta.x * 0.062, uTesta.y * 0.05) * max(0.0, 1.0 - dot(e, e));
          diffuseColor *= texture2D(map, clamp(q, 0.002, 0.998));
          #endif`)
    fedele(sh, f)
  }
  m.customProgramCacheKey = () => (mani ? (vivo?.pupille ? 'mani-p-v1' : 'mani-v1') : vivo ? (vivo.pupille ? 'vivo-p-v1' : 'vivo-v4') : 'burattino-v5')
}

export interface PostoVero {
  at: V3
  yaw: number
  s: number
}

export function Personaggio({ seat, posto, at, yaw, s, active, guarda = 0, assente, umore }: PostoVero & { seat: Seat; posto?: number; active?: boolean; /** da che parte sta succedendo qualcosa (-1 sinistra, 1 destra) */ guarda?: number; assente?: boolean; umore?: 'felice' | 'triste' | null }) {
  const b = useMemo(() => bustoDi(seat), [seat])
  const { sedia } = useTinte()
  const vivo = VIVI[b.id]
  const q = useQualita()
  const lato = Math.abs(yaw) > 0.4
  const giro = vivo && lato ? yaw * 0.35 : yaw
  const attore = useMemo(() => new Attore(), [])
  const tex = useTex(vivo ? `v2/personaggi/${b.id}${q === 'alta' ? '' : '-basso'}.webp` : `v2/busti/${b.id}.webp`)
  const fr = b.cornice && b.cornice in FRAMES ? b.cornice : null
  const cornice = useTex(fr ? frameUrl(fr).replace(BASE, '') : null)
  const acc = b.hat && ACCESSORIES[b.hat]?.art ? ACCESSORIES[b.hat] : null
  const cappello = useTex(b.hat === HAT ? 'art/natale/cappello.webp' : acc ? `art/accessori/${acc.id}.webp` : null)
  const lite = useSettings((x) => x.lite)
  const g = useRef<THREE.Group>(null)
  const testa = useRef<THREE.Group>(null)
  const anello = useRef<THREE.Mesh>(null)
  const alone = useRef<THREE.MeshBasicMaterial>(null)
  const inFiamme = useHot((x) => x.seats.includes(posto ?? -1))
  const colore = useMemo(() => colorFor(seat.name), [seat.name])
  const u = useMemo(nuoviUni, [])
  const luci = useMemo(() => ({ ombra: { value: 0.5 }, forza: { value: 0.86 }, tinta: { value: 0.36 } }), [])
  const mat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ transparent: true, alphaTest: 0.03, toneMapped: false })
    burattino(m, u, luci, vivo, undefined, visoDi(b.id))
    return m
  }, [u, luci, vivo, b.id])
  // le dita, ridisegnate davanti alle carte che tiene
  const maschera = useTex(vivo ? `v2/personaggi/${b.id}-mani.webp` : null)
  const uMaschera = useMemo(() => ({ value: null as THREE.Texture | null }), [])
  const matMani = useMemo(() => {
    if (!vivo) return null
    const m = new THREE.MeshLambertMaterial({ transparent: true, alphaTest: 0.03, toneMapped: false, depthWrite: false })
    burattino(m, u, luci, vivo, uMaschera)
    return m
  }, [u, luci, vivo, uMaschera])
  useEffect(() => () => matMani?.dispose(), [matMani])
  uMaschera.value = maschera
  useEffect(() => () => mat.dispose(), [mat])
  // prima che si disegni: se no per un fotogramma si vede un cartello bianco
  useLayoutEffect(() => {
    if (!tex) return
    mat.map = tex
    mat.needsUpdate = true
    if (matMani) {
      matMani.map = tex
      matMani.needsUpdate = true
    }
  }, [tex, mat, matMani])
  const st = useRef({ fase: hash(seat.name) % 7, salto: -1, scossa: -1, gioca: -1, t: 0, sguardo: 0, prossimo: 0, mossa: -1, viste: 0, passo: 1, dura: 0.1 })
  /** una molla per ogni parte: gli occhi arrivano prima, poi la testa, poi il busto */
  const mo = useMemo(() => ({ ox: new Molla(5.5, 0.9), oy: new Molla(5.5, 0.9), gira: new Molla(1.9, 0.72), alza: new Molla(2.1, 0.68), inclina: new Molla(1.5, 0.6), busto: new Molla(1, 0.6), spalle: new Molla(2, 0.65), cs: new Molla(4, 0.7), cd: new Molla(4, 0.7), apri: new Molla(2.4, 0.6), tira: new Molla(3, 0.6), posa: new Molla(3.6, 1), manoX: new Molla(1.6, 0.6), manoY: new Molla(1.9, 0.6) }), [])
  const presa = useMemo(() => nuovaPresa(s), [s])
  useEffect(() => {
    if (!vivo || posto === undefined) return
    prese.set(posto, presa)
    return () => void (prese.get(posto) === presa && prese.delete(posto))
  }, [vivo, posto, presa])
  useEffect(() => {
    const f = (chi: Seat, tipo: 'good' | 'bad') => {
      if (chi !== seat && !(chi.uid && chi.uid === seat.uid) && !(chi.name === seat.name && chi.kind === seat.kind)) return
      if (tipo === 'good') {
        st.current.salto = 0
        attore.contento(st.current.t)
        scintille([at[0], at[1] + 2.4 * s, at[2] + 0.4], colore, 12, 0.8)
      } else {
        st.current.scossa = 0
        attore.deluso(st.current.t)
      }
    }
    const via = ascoltaReazioni(f)
    const via2 = ascoltaFacce((chi, tipo) => {
      if (chi === seat || (chi.uid && chi.uid === seat.uid)) attore.smorfia(st.current.t, tipo === 'good')
    })
    return () => (via(), via2())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seat, colore, at[0], at[2]])
  useEffect(() => {
    const f = (p: number) => {
      if (p !== posto) return void attore.nota(st.current.t)
      // chi ha carte in mano si muove quando la carta parte davvero (vedi sotto), gli altri subito
      if (vivo) st.current.mossa = 0.09
      else st.current.gioca = 0
    }
    gesti.add(f)
    return () => void gesti.delete(f)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posto, vivo, attore])
  // quando il bot dice qualcosa muove la bocca, finché c'è il fumetto
  useEffect(() => useBotTalk.subscribe((x) => void (x.key && x.seat === posto && attore.parla(st.current.t, Math.min(2.4, 0.7 + x.text.length * 0.05)))), [posto, attore])
  const viso = vivo ? vivo.viso[lato ? 1 : 0] : visoDi(b.id)
  // un accessorio sugli occhi sta più indietro di un cappello in cima alla testa, quando ci si sporge
  const altoHat = acc && acc.place.top > 0 ? 0.6 : 0.85
  /** a destra del tavolo la figura di tre quarti è specchiata */
  const verso = vivo && lato && at[0] > 0 ? -1 : 1
  const collo = [(viso[0] - 0.5) * verso * (vivo ? ALTO_VIVO : 3.1), (viso[1] - viso[3]) * (vivo ? ALTO_VIVO : 3.1)]
  // online: una persona scrive o manda una reazione
  useEffect(() => ascoltaParole((uid) => {
    if (uid !== seat.uid) return
    attore.parla(st.current.t, 1.2)
    attore.annuisci(st.current.t)
  }), [seat.uid, attore])
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.05)
    const c = st.current
    const t = clock.elapsedTime
    c.t = t
    u.t.value = lite ? 0 : t + c.fase
    // ogni tanto si guarda in giro; se tocca a un altro guarda lui
    if (t > c.prossimo) {
      c.prossimo = t + 2.5 + Math.random() * 4
      c.sguardo = lite ? 0 : active ? (Math.random() - 0.5) * 0.35 : guarda * 0.34 + (Math.random() - 0.5) * 0.2
    }
    let piega = c.sguardo
    let sporge = active ? 0.34 : 0
    let y = 0
    let sch = 0
    if (c.gioca >= 0) {
      c.gioca += dt / 0.55
      sporge += Math.sin(Math.min(1, c.gioca) * Math.PI) * (vivo ? 0.4 : 0.9)
      if (c.gioca >= 1) c.gioca = -1
    }
    if (c.salto >= 0) {
      c.salto += dt / 0.8
      const k = Math.min(1, c.salto)
      y = Math.abs(Math.sin(k * Math.PI * 2)) * (vivo ? 0.22 : 0.5) * (1 - k * 0.6)
      sch = Math.cos(k * Math.PI * 4) * -0.05 * (1 - k)
      piega += Math.sin(k * 14) * 0.18
      if (c.salto >= 1) c.salto = -1
    }
    if (c.scossa >= 0) {
      c.scossa += dt / 0.9
      const k = Math.min(1, c.scossa)
      piega += Math.sin(k * 26) * 0.32 * (1 - k)
      sch = Math.sin(k * Math.PI) * 0.07
      if (c.scossa >= 1) c.scossa = -1
    }
    if (umore === 'felice' && !lite) y = Math.abs(Math.sin(t * 4 + c.fase)) * (vivo ? 0.12 : 0.28)
    if (umore === 'triste') ((sch = 0.07), (sporge = 0.25))
    if (vivo) {
      const h = presa
      const carte = t - h.vista < 0.15 ? h.n : 0
      // una carta è appena partita dalla mano: adesso, non prima e non dopo, il braccio la cala
      if (h.partite === 1 || (h.partite > 1 && c.mossa > 0)) {
        attore.gioca(t, lato, h.durata + 0.12)
        c.gioca = 0
        c.mossa = -1
      } else if (c.mossa > 0) {
        c.mossa -= dt
        if (c.mossa <= 0) {
          // mossa senza carte: con le carte in mano fa un cenno, a mani vuote muove il pezzo
          if (carte > 0) attore.annuisci(t)
          else {
            attore.gioca(t, lato, 0.5, Math.random() < 0.12)
            h.durata = 0.4
            c.gioca = 0
          }
        }
      }
      h.partite = 0
      const f = u.figure.value
      const n = attore.ora(t, { lato, attivo: !!active, assente: !!assente, umore: umore ?? null, carte, guarda })
      const p = attore.corpo
      if (n !== f.y && (c.passo >= 1 || n >= GIOCA)) {
        f.x = f.y
        f.y = n
        c.passo = 0
        const grande = n >= GIOCA || f.x >= GIOCA
        c.dura = !grande ? 0.1 : n === GIOCA ? Math.max(0.12, h.durata * IN_MANO) : n === PUGNO ? 0.14 : n >= ESULTA ? 0.2 : 0.26
        if (n === PUGNO) setTimeout(() => onda([at[0], 0.1, at[2] + 1.2], '#ffe2a8', 1.1), 120)
      }
      c.passo = Math.min(1, c.passo + dt / c.dura)
      // tra una posa e l'altra le mani viaggiano: la prima figura si allunga verso la seconda, che arriva da lì
      const e = c.passo * c.passo * (3 - 2 * c.passo)
      f.z = f.x >= GIOCA || f.y >= GIOCA ? THREE.MathUtils.smoothstep(e, 0.4, 0.6) : c.passo
      f.w = lato && at[0] > 0 ? 1 : 0
      const da = maniDi(f.x, vivo), a = maniDi(f.y, vivo)
      const vaga = lite ? 0 : 1
      const mx = mo.manoX.verso(onda3(t * 1.3, c.fase * 3) * 0.008 * vaga, dt), my = mo.manoY.verso((onda3(t * 1.6, c.fase * 5) * 0.007 + (p.tira > 0 ? 0.01 : 0)) * vaga, dt)
      for (const i of [0, 1]) {
        let dx = a[i][0] - da[i][0], dy = a[i][1] - da[i][1]
        const l = Math.hypot(dx, dy), m = l > 0.26 ? 0.26 / l : 1
        dx *= m
        dy *= m
        // di lato non c'è il disegno del braccio teso: la mano si allunga da sola
        const tesa = lato && c.gioca >= 0 && i === 0 ? Math.sin(Math.min(1, c.gioca) * Math.PI) : 0
        const ex = mx + tesa * 0.05, ey = my - tesa * 0.05
        u.mani.value[i].set(da[i][0] + dx * e, da[i][1] + dy * e, dx * e + ex, dy * e + ey)
        u.mani.value[2 + i].set(a[i][0] - dx * (1 - e), a[i][1] - dy * (1 - e), -dx * (1 - e) + ex, -dy * (1 - e) + ey)
      }
      sporge = p.sporge + (c.gioca >= 0 ? Math.sin(Math.min(1, c.gioca) * Math.PI) * 0.4 : 0)
      piega = p.gira * 0.3 + (c.salto >= 0 || c.scossa >= 0 ? (piega - c.sguardo) * 0.7 : 0)
      const o = vivo.rotella?.[f.y >= 6 && f.y < 12 ? 1 : 0]
      // quando pensa, "carica" più in fretta
      if (o) u.rotella.value.set(o[0], o[1], lite ? 0.2 : (u.rotella.value.z + dt * (active ? 1.25 : 0.4)) % 1, assente ? 0 : 1)
      // dove sono le dita, per le carte che tiene
      if (g.current) {
        const sp = f.w > 0.5 ? -1 : 1
        const g0 = ditaDi(f.x, vivo), g1 = ditaDi(f.y, vivo)
        const gu = g0[0] + (g1[0] - g0[0]) * e + mx * 0.8, gv = g0[1] + (g1[1] - g0[1]) * e + my * 0.8
        g.current.updateWorldMatrix(true, false)
        h.m.copy(g.current.matrixWorld)
        const schiaccia = 1 - u.schiaccia.value
        h.dita.set((gu - 0.5) * sp * ALTO_VIVO + gv * gv * u.busto.value, gv * ALTO_VIVO * schiaccia, 0.12 + u.sporge.value * 0.2)
        h.giro = (g0[2] + (g1[2] - g0[2]) * e) * sp + mo.inclina.x * 0.4
        h.apri = mo.apri.verso(p.apri, dt)
        if (p.tira > 0.05) h.alzata = p.alzata
        h.alza = Math.max(0, mo.tira.verso(p.tira, dt))
        h.posa = Math.max(0, mo.posa.verso(n >= ESULTA ? 1 : 0, dt))
        const mano = maniDi(lato ? 6 : GIOCA, vivo)[0]
        h.palma.set((mano[0] - 0.5 + (lato ? 0.05 : 0.02)) * sp * ALTO_VIVO, (mano[1] - (lato ? 0.05 : 0.03)) * ALTO_VIVO, lato ? 0.5 : 0.34).applyMatrix4(h.m)
      }
    }
    // chi non ha ancora i suoi fogli si muove lo stesso: testa, spalle e busto, col disegno che c'è
    if (!vivo) {
      attore.ora(t, { lato, attivo: !!active, assente: !!assente, umore: umore ?? null, carte: 3, guarda })
      sporge = attore.corpo.sporge + (c.gioca >= 0 ? Math.sin(Math.min(1, c.gioca) * Math.PI) * 0.9 : 0)
      piega = attore.corpo.gira * 0.3 + (c.salto >= 0 || c.scossa >= 0 ? (piega - c.sguardo) * 0.7 : 0)
    }
    const p = attore.corpo
    const vaga = lite ? 0 : 1
    // le molle portano ogni parte dove l'attore vuole, con un filo di ondeggiare che non si ripete
    const w = onda3(t, c.fase * 7) * vaga, w2 = onda3(t * 0.8, c.fase * 11 + 3) * vaga
    u.occhi.value.set(mo.ox.verso(p.ox, dt), mo.oy.verso(p.oy, dt), mo.cs.verso(p.cs, dt), mo.cd.verso(p.cd, dt))
    u.testa.value.set(mo.gira.verso(p.gira + w * 0.2, dt), mo.alza.verso(p.alza + w2 * 0.18, dt), mo.inclina.verso(p.inclina + w * 0.035 - p.gira * 0.05, dt), mo.spalle.verso(p.spalle, dt))
    u.busto.value = mo.busto.verso(w2 * 0.13 + p.gira * 0.12, dt)
    const k = 1 - Math.exp(-dt * 9)
    u.piega.value += (piega - u.piega.value) * k * (c.scossa >= 0 || c.salto >= 0 ? 1 : 0.35)
    u.sporge.value += (sporge - u.sporge.value) * k
    u.schiaccia.value += (sch - u.schiaccia.value) * k
    if (g.current) g.current.position.y += (y - g.current.position.y) * Math.min(1, k * 2)
    if (testa.current) {
      // cappelli e accessori: stesso collo, stessa inclinazione, stesso giro della testa
      const r = Math.sin(u.t.value * 1.7), T = u.testa.value
      // i gesti sono sempre di fronte: la testa torna al centro
      const fronte = vivo && lato && u.figure.value.y >= GIOCA ? c.passo : 0
      testa.current.position.set(collo[0] * (1 - fronte) + u.piega.value * 0.5 + u.busto.value * 0.7 + T.x * 0.07, collo[1] + r * 0.03 - Math.abs(u.piega.value) * 0.12 + T.y * 0.14 + T.w * 0.04 - u.schiaccia.value * 2.4, u.sporge.value * altoHat * altoHat * 1.1 + 0.2)
      testa.current.rotation.z = T.z
    }
    if (anello.current) anello.current.rotation.z = -t * 1.4
    // chi è di turno sta in piena luce, gli altri un passo indietro
    const em = assente ? 0.25 : active ? 1.04 : 0.93
    luci.forza.value += (em - luci.forza.value) * k
    if (alone.current) {
      const o = inFiamme ? 0.95 + Math.sin(t * 17) * 0.12 : active ? 0.62 + Math.sin(t * 3) * 0.1 : 0.2
      alone.current.opacity += (o - alone.current.opacity) * k
      alone.current.color.set(inFiamme ? '#ff7a2b' : colore)
    }
  })
  // la testa dei personaggi vivi è un po' più piccola e più in alto nella figura
  const [k, x0, y0] = vivo ? [0.91, 0.045, -0.076] : (MISURE as Record<string, number[]>)[b.id]
  const L = vivo ? ALTO_VIVO : 3.1
  /** dal disegno rotondo dell'avatar (0-1) al piano del busto */
  const px = (v: number) => (x0 + v * k - 0.5) * L
  const py = (v: number) => (1 - (y0 + v * k)) * L
  const calza = vivo && b.hat ? CALZA[b.hat] : null
  const hat = b.hat === HAT ? { w: 0.82, x: 0.16, y: -0.27, r: 9 } : acc ? { w: acc.place.size, x: acc.place.left, y: acc.place.top, r: acc.place.rotate ?? 0 } : null
  const hr = cappello ? (cappello.image as { width: number; height: number }) : null
  return (
    <group position={vivo ? [at[0], at[1] + SU_VIVO * s, at[2]] : at} rotation-y={giro} scale={s}>
      <mesh position={[0, 1.5, -0.35]}>
        <planeGeometry args={[5.4, 5]} />
        <meshBasicMaterial ref={alone} map={texAlone()} color={colore} transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <group ref={g}>
        {/* schienale della sedia, col bordo acceso del colore di chi ci sta seduto */}
        <mesh position={[0, 0.72, -0.3]} geometry={SEDIA}>
          <meshStandardMaterial color={sedia} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.72, -0.24]} geometry={FILO_SEDIA}>
          <meshBasicMaterial color={colore} toneMapped={false} />
        </mesh>
        {fr && cornice && (
          <mesh position={[0, py(0.5), -0.12]}>
            <planeGeometry args={[k * L * Math.min(1.5, 1 / FRAMES[fr]), k * L * Math.min(1.5, 1 / FRAMES[fr])]} />
            <meshBasicMaterial map={cornice} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        )}
        {tex && (
          <mesh material={mat} position={[0, L / 2, 0]} castShadow={false}>
            <planeGeometry args={[L, L, 10, 14]} />
          </mesh>
        )}
        {tex && maschera && matMani && (
          <mesh material={matMani} position={[0, L / 2, 0]} renderOrder={2}>
            <planeGeometry args={[L, L, 10, 14]} />
          </mesh>
        )}
        {hat && cappello && hr && (
          <group ref={testa}>
            <mesh
              position={vivo && calza
                ? [calza.x * L + (calza.suOcchi && lato ? 0.025 * verso * L : 0), (vivo.occhi[lato ? 1 : 0][2] + calza.y) * L - collo[1], 0.02]
                : [px(hat.x + hat.w / 2) + (viso[0] - 0.52) * L - collo[0], py(hat.y + (hat.w * hr.height) / hr.width / 2) + (viso[1] - 0.57) * L - collo[1], 0.02]}
              rotation-z={(-(calza ?? hat).r * Math.PI) / 180}
            >
              <planeGeometry args={calza ? [calza.w * L, (calza.w * L * hr.height) / hr.width] : [hat.w * k * L, (hat.w * k * L * hr.height) / hr.width]} />
              {/* sempre davanti ai capelli, anche quando la testa si sporge */}
              <meshBasicMaterial map={cappello} transparent depthWrite={false} polygonOffset polygonOffsetUnits={-20000} color={assente ? '#555' : '#fff'} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  )
}

/** targhetta col nome, agganciata davanti al personaggio. Il primo riquadro invisibile sta sulla faccia: lì arrivano i lanci. */
export function Targa({ seat, posto, at, active, info, offline, extra, stretta }: PostoVero & { seat: Seat; posto: number; active: boolean; info?: React.ReactNode; offline?: boolean; extra?: React.ReactNode; stretta?: boolean }) {
  const index = useEndSeats((e) => e.seats.indexOf(seat))
  const c = colorFor(seat.name)
  return (
    <Ancora at={[at[0], Math.max(0.1, at[1] + (bustoDi(seat).id in VIVI ? 0.5 : 0.9)), at[2] + 1.15]} className="z-20">
      <div data-player-tag data-seat={index >= 0 ? index : posto} data-uid={seat.uid} data-active={active ? 'true' : undefined} className="targa-wrap relative">
        <span className="absolute bottom-[calc(100%+1.6rem)] left-1/2 h-14 w-14 -translate-x-1/2" aria-hidden />
        <div className={clsx('targa', active && 'targa-on')} style={{ ['--tc' as string]: c }}>
          <p className={clsx('truncate font-display leading-tight', stretta ? 'max-w-[4.9rem] text-xs' : 'max-w-[8rem] text-sm')}>{seat.name}{offline && ' (via)'}</p>
          {info && <p className={clsx('text-center leading-tight text-text/80', stretta ? 'max-w-[5.6rem] text-xs' : 'max-w-[9rem] text-xs')}>{info}</p>}
          <AnimatePresence>
            {active && seat.kind !== 'human' && (
              <motion.span className="absolute -right-3 -top-3 flex gap-0.5 rounded-full border border-white/30 bg-night-950 px-1.5 py-1" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} aria-hidden>
                {[0, 1, 2].map((i) => <i key={i} className="pensa block h-1 w-1 rounded-full bg-neon-cyan" style={{ animationDelay: `${i * 0.12}s` }} />)}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <HotLabel seat={index} />
        {extra}
      </div>
    </Ancora>
  )
}


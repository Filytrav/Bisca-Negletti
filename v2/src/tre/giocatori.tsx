import clsx from 'clsx'
import { useFrame } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FRAMES, frameUrl } from '../core/art'
import { HAT } from '../core/natale'
import { useSettings } from '../core/settings'
import { ACCESSORIES } from '../core/accessori'
import { ascoltaFacce, ascoltaParole, ascoltaReazioni, useEndSeats } from '../play/common'
import { useBotTalk } from '../play/BotTalk'
import { conMomenti } from '../play/pausa'
import { haIlTic } from '../core/tic'
import { Fiammella, HotLabel, useHot } from '../play/hot'
import type { Seat } from '../play/useMatch'
import { avatarId, colorFor } from '../ui/Avatar'
import { Ancora } from './ancore'
import OCCHI from './occhi.json'
import MISURE from './busti.json'
import { onda, scintille } from './effetti'
import { Fiamme } from './fiamme'
import { nuovaPresa, prese, IN_MANO } from './mani'
import { suono } from './momenti/suoni'
import { InMano, nuovoMestiere, SI_BEVE, vizioDi, type Vizio } from './vizi'
import { Attore, ditaDi, INDOLE, TIC, ESULTA, GIOCA, maniDi, Molla, onda3, PUGNO, VIVI, visoDi, type Umore, type Vivo } from './recita'
import { TROPHY_COLORS, tintTable } from '../ui/TrophyCup'
import type { TrophyColor } from '../core/stats'
import { carica, fedele, pittura, texAlone, useTex, type Fedele } from './risorse'
import { useQualita, type V3 } from './scena'


/** I personaggi seduti attorno al tavolo: sagome illustrate che respirano, guardano chi gioca, esultano e si disperano. */
const BASE = import.meta.env.BASE_URL
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export function bustoDi(seat: Pick<Seat, 'name' | 'avatar' | 'kind' | 'level'>) {
  const [a, cornice, hat] = (seat.avatar ?? (seat.kind === 'bot' && seat.level ? `bot-${seat.level}` : '')).split('~')
  return { id: a in MISURE ? a : avatarId(hash(seat.name)), cornice: cornice || null, hat: hat || null }
}

/** gesti: il gioco dice "questo posto ha appena giocato" e il personaggio si sporge */
const gesti = new Set<(posto: number, g: 'gioca' | 'tic') => void>()
export const gesto = (posto: number, g: 'gioca' | 'tic' = 'gioca') => gesti.forEach((f) => f(posto, g))
/** Dadi e Carte bugiarde: dopo una dichiarazione a un bot può scappare il suo gesto (core/tic: mai legato a quello che ha in mano) */
export const forseTic = (seat: Seat, posto: number, seed: number, at: number) => void (seat.kind === 'bot' && conMomenti() && haIlTic(seed, at) && gesto(posto, 'tic'))

interface Uni {
  t: { value: number }
  sporge: { value: number }
  piega: { value: number }
  schiaccia: { value: number }
  /** personaggi vivi: figura di partenza, figura d'arrivo, quanto siamo in mezzo, specchio */
  figure: { value: THREE.Vector4 }
  /** rotellina sul cappello: centro (u, v), giro, accesa */
  rotella: { value: THREE.Vector4 }; /** vezzo del Prof. Glitch (acceso, seme) e taglio in basso per chi sprofonda dietro al bancone */ glitch: { value: THREE.Vector3 }
  /** personaggi vivi: busto che si inclina di lato */
  busto: { value: number }
  /** testa: gira, alza, inclina, spalle */
  testa: { value: THREE.Vector4 }
  /** occhi (destra, alto) e sopracciglia (sinistra, destra) */
  occhi: { value: THREE.Vector4 }
  /** mani in movimento: dove sono (u, v) e di quanto sono spostate, due per la figura di partenza e due per quella d'arrivo */
  mani: { value: THREE.Vector4[] }
}
const nuoviUni = (): Uni => ({ t: { value: 0 }, sporge: { value: 0 }, piega: { value: 0 }, schiaccia: { value: 0 }, figure: { value: new THREE.Vector4(0, 0, 1, 0) }, rotella: { value: new THREE.Vector4() }, glitch: { value: new THREE.Vector3(0, 0, -9) }, busto: { value: 0 }, testa: { value: new THREE.Vector4() }, occhi: { value: new THREE.Vector4() }, mani: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) } })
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
  visiera: { w: 0.3, x: 0, y: 0.115, r: 0 },
  corona: { w: 0.27, x: 0, y: 0.225, r: 0 },
  occhiali: { w: 0.25, x: 0, y: -0.005, r: 0, suOcchi: true },
  maschera27: { w: 0.28, x: 0, y: 0.014, r: 0, suOcchi: true },
}
/** occhi trovati da strumenti/occhi.py: per ogni figura (sinistro e destro) centro, mezza larghezza e mezza altezza */
const occhio = (() => {
  const fatti = new Map<string, { r: number; iride: THREE.Color; o: THREE.Vector4[] }>()
  return (id: string) => {
    let x = fatti.get(id)
    if (!x) {
      const d = (OCCHI as Record<string, { r: number; iride: number[]; o: number[][] }>)[id]
      x = {
        r: d?.r || 0.01,
        iride: new THREE.Color().setRGB(d?.iride[0] ?? 0.3, d?.iride[1] ?? 0.3, d?.iride[2] ?? 0.3, THREE.SRGBColorSpace),
        o: Array.from({ length: 32 }, (_, i) => new THREE.Vector4(...((d?.o[i] ?? [0, 0, 0, 0]) as [number, number, number, number]))),
      }
      fatti.set(id, x)
    }
    return x
  }
})()
/** dove il movimento passa dal busto alla testa: tutto nel petto, sotto al colletto. Dal collo in su si muove un pezzo solo, se no il collo si allunga */
const COLLO = { busto: '0.08, 0.4', vivo: '0.08, 0.33' }
/** mani = la maschera delle mani: con quella si ridisegnano solo le dita, davanti alle carte */
function burattino(m: THREE.MeshLambertMaterial, u: Uni, f: Fedele, id: string, vivo?: Vivo, maschera?: { value: THREE.Texture | null }, viso?: [number, number, number, number], mani = false) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uContro: { value: 0.75 }, uT: u.t, uSporge: u.sporge, uPiega: u.piega, uSchiaccia: u.schiaccia, uFigure: u.figure, uRotella: u.rotella, uGlitch: u.glitch, uBusto: u.busto, uTesta: u.testa, uOcchi: u.occhi, uMani: u.mani, uMaschera: maschera ?? { value: null }, uOcchio: { value: occhio(id).o }, uIri: { value: occhio(id).iride }, uRaggio: { value: occhio(id).r }, uViso: { value: vivo ? vivo.viso.map((x) => new THREE.Vector4(...x)) : new THREE.Vector4(...(viso ?? [0.5, 0.6, 0.2, 0.25])) }, uIride: { value: vivo?.occhi.map((x) => new THREE.Vector4(...x)) } })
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
        float giu = min(h, 0.33);
        transformed.x += (giu * giu + (h - giu) * 0.3) * uBusto;
        // la testa si muove piu' del corpo
        transformed.x += testa * (uPiega * 0.5 + 0.0);
        transformed.y -= testa * abs(uPiega) * 0.12;
        transformed.y += testa * uTesta.y * 0.055;
        transformed.z += testa * uSporge * 0.5 + testa * cos((uv.x - 0.5) * 3.0) * 0.18;
        transformed.y *= 1.0 - uSchiaccia;
        transformed.x *= 1.0 + uSchiaccia * 0.6;
        ${vivo ? `// chi alza le braccia si alza: la felpa continua fin sotto il bordo del tavolo
        #ifdef USE_MAP
        if (uv.y < 0.001) { transformed.y -= 0.6; vMapUv.y -= 0.6 / ${ALTO_VIVO}; }
        #endif` : ''}`,
      ).replace(
        '#include <beginnormal_vertex>',
        `// il disegno prende la luce come se fosse tondo: le lampade ai lati colorano le guance e le spalle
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
        'uniform float uContro;\nuniform vec4 uFigure;\nuniform vec3 uGlitch;\nuniform vec4 uRotella;\nuniform vec4 uTesta;\nuniform vec4 uOcchi;\nuniform vec4 uMani[4];\nuniform vec4 uViso[2];\nuniform vec4 uIride[2];\nuniform vec4 uOcchio[32];\nuniform vec3 uIri;\nuniform float uRaggio;\nuniform sampler2D uMaschera;\n' +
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
            float su = smoothstep(v.y - v.w * 1.5, v.y - v.w * 1.08, q.y);
            float a = -uTesta.z * verso * su;
            vec2 collo = vec2(v.x, v.y - v.w * 1.25);
            q = collo + mat2(cos(a), sin(a), -sin(a), cos(a)) * (q - collo);
            // e gira: il centro del viso si sposta piu' dei bordi, come su una palla
            vec2 e = (q - v.xy) / v.zw;
            float palla = max(0.0, 1.0 - dot(e, e));
            q -= vec2(uTesta.x * verso * 0.046, uTesta.y * 0.024) * palla;
            // sopracciglia
            vec2 so = verso > 0.0 ? uOcchi.zw : uOcchi.wz;
            q.y -= 0.013 * (so.x * gobba((q - vec2(o.x - 0.004, o.z + 0.036)) * vec2(0.7, 1.4), 0.026) + so.y * gobba((q - vec2(o.y + 0.004, o.z + 0.036)) * vec2(0.7, 1.4), 0.026));
            return q;
          }
          vec4 vicino(float i, vec2 q) {
            int k = int(i + 0.5) * 2;
            vec4 a = uOcchio[k], b = uOcchio[k + 1];
            return abs(q.x - a.x) < abs(q.x - b.x) ? a : b;
          }
          // gli occhi li disegna il gioco dentro alle palpebre del foglio: stesse iridi in tutte le figure e, soprattutto,
          // tutte e due che guardano nello stesso punto (nei disegni una andava spesso per conto suo)
          vec3 occhiVivi(float i, vec2 q, vec3 c) {
            vec4 o = vicino(i, q);
            if (o.z <= 0.0) return c;
            float dentro = smoothstep(0.1, 0.4, texture2D(uMaschera, cella(i, q)).r);
            if (dentro <= 0.0) return c;
            float verso = uFigure.w > 0.5 ? -1.0 : 1.0;
            // il sospettoso guarda di traverso, chi e' di tre quarti guarda un filo piu' in la'
            float traverso = abs(i - 5.0) < 0.5 || abs(i - 11.0) < 0.5 ? 0.45 : (i > 5.5 && i < 11.5 ? 0.12 : 0.0);
            float r = uRaggio * (abs(i - 15.0) < 0.5 ? 0.86 : 1.0);
            vec2 d = q - o.xy;
            vec2 corsa = vec2(max(0.0, o.z - r * 0.72), max(0.0, o.w * 0.5));
            vec2 p = d - vec2(clamp(uOcchi.x * verso + traverso, -1.0, 1.0), clamp(uOcchi.y * 0.55 + 0.12, -0.7, 0.7)) * corsa;
            float l = length(p) / r;
            float su = d.y / o.w;
            // ombra della palpebra sul bianco, piu' scuro negli angoli
            vec3 occhio = vec3(0.83, 0.82, 0.8) * (1.0 - 0.45 * smoothstep(0.15, 0.95, su)) * (1.0 - 0.28 * smoothstep(0.55, 1.05, abs(d.x) / o.z));
            vec3 iride = uIri * mix(1.55, 0.5, smoothstep(-0.8, 0.7, p.y / r));
            iride *= 1.0 - 0.8 * smoothstep(0.74, 0.96, l);
            iride = mix(vec3(0.006), iride, smoothstep(0.4, 0.5, l));
            occhio = mix(iride, occhio, smoothstep(0.94, 1.08, l));
            occhio = mix(occhio, vec3(0.96), smoothstep(0.27, 0.17, length(p / r - vec2(-0.3 * verso, 0.36))));
            occhio = mix(occhio, vec3(0.8), 0.6 * smoothstep(0.15, 0.08, length(p / r - vec2(0.34 * verso, -0.38))));
            return mix(c, occhio, dentro);
          }
          // il battito: la palpebra scende e risale, non si dissolve
          float palpebra(float a, float b, vec2 q, float k) {
            bool ca = abs(a - 1.0) < 0.5 || abs(a - 7.0) < 0.5, cb = abs(b - 1.0) < 0.5 || abs(b - 7.0) < 0.5;
            if (ca == cb) return k;
            vec4 o = vicino(ca ? b : a, q);
            if (o.z <= 0.0) return k;
            vec2 d = (q - o.xy) / vec2(o.z * 1.7, o.w * 2.2);
            float qui = smoothstep(1.0, 0.8, max(abs(d.x), abs(d.y)));
            float giu = mix(1.5, -1.5, cb ? k : 1.0 - k);
            float chiuso = smoothstep(giu - 0.25, giu + 0.25, (q.y - o.y) / o.w);
            return mix(k, cb ? chiuso : 1.0 - chiuso, qui);
          }
          #endif`)
          .replace('#include <map_fragment>', `#ifdef USE_MAP
          vec2 q = vec2(mix(vMapUv.x, 1.0 - vMapUv.x, uFigure.w), vMapUv.y);
          if (vMapUv.y < uGlitch.z) discard;
          // il vezzo di Prof. Glitch: per un attimo l'immagine si scompone a strisce
          float striscia = floor(q.y * 19.0);
          float rotta = uGlitch.x * step(0.5, fract(sin(striscia * 78.23 + uGlitch.y) * 9631.7));
          q.x += rotta * (fract(sin(striscia * 12.98 + uGlitch.y * 3.1) * 43758.5) - 0.5) * 0.13;
          vec2 qa = mossa(uFigure.x, q, uMani[0], uMani[1]), qb = mossa(uFigure.y, q, uMani[2], uMani[3]);
          vec4 fa = figura(uFigure.x, qa), fb = figura(uFigure.y, qb);
          ${mani ? '' : 'fa.rgb = occhiVivi(uFigure.x, qa, fa.rgb); fb.rgb = occhiVivi(uFigure.y, qb, fb.rgb);'}
          ${mani ? 'fa.a *= texture2D(uMaschera, cella(uFigure.x, qa)).g; fb.a *= texture2D(uMaschera, cella(uFigure.y, qb)).g;' : ''}
          float fz = palpebra(uFigure.x, uFigure.y, q, uFigure.z);
          float fk = mix(fa.a, fb.a, fz);
          vec4 fig = vec4(mix(fa.rgb * fa.a, fb.rgb * fb.a, fz) / max(fk, 0.001), fk);
          ${mani ? '' : `// chi porta il bicchiere alla bocca tira su le braccia: dietro resta la pancia, in ombra, non un buco
          if (max(uFigure.x, uFigure.y) < 11.5 && q.y > 0.066) {
            vec4 pancia = figura(uFigure.x, vec2(q.x, 0.088));
            float qui = pancia.a * smoothstep(0.27, 0.22, abs(q.x - 0.5)) * smoothstep(0.26, 0.2, q.y) * (1.0 - fig.a);
            fig = vec4(mix(fig.rgb, pancia.rgb * 0.55, qui), max(fig.a, qui));
          }`}
          // la rotellina del caricamento gira: le stecche si accendono una dopo l'altra
          vec2 rq = (uFigure.z > 0.5 ? qb : qa) - uRotella.xy;
          float rr = length(rq);
          float acceso = fract(atan(rq.x, rq.y) / 6.2831853 - uRotella.z);
          float dove = smoothstep(0.036, 0.046, rr) * (1.0 - smoothstep(0.094, 0.104, rr)) * smoothstep(0.06, 0.22, max(fig.r, max(fig.g, fig.b)) - min(fig.r, min(fig.g, fig.b))) * uRotella.w;
          fig.rgb = min(fig.rgb * mix(1.0, 0.3 + 1.7 * acceso * acceso, dove), vec3(1.0));
          fig.rgb = mix(fig.rgb, fig.rgb * (mod(striscia, 2.0) < 1.0 ? vec3(1.3, 1.0, 0.45) : vec3(1.25, 0.5, 0.38)), rotta * 0.75);
          // il foglio lascia un filo chiaro fuori dal contorno: si mangia, cosi' il personaggio non sembra ritagliato
          fig.rgb *= smoothstep(0.35, 0.97, fig.a);
          fig.a = smoothstep(0.3, 0.85, fig.a);
          ${mani ? '' : `// la luce degli scaffali arriva da dietro e accende il profilo, la lampada da sopra; in basso si va in ombra
          float quale = uFigure.z > 0.5 ? uFigure.y : uFigure.x;
          vec2 dq = uFigure.z > 0.5 ? qb : qa;
          float orlo = 2.0 - figura(quale, dq + vec2(0.017, 0.013)).a - figura(quale, dq + vec2(-0.017, 0.013)).a;
          orlo = clamp(orlo, 0.0, 1.0) * smoothstep(0.12, 0.4, q.y);
          float tono = dot(fig.rgb, vec3(0.3, 0.59, 0.11));
          fig.rgb += vec3(1.0, 0.62, 0.3) * orlo * (0.05 + tono * 0.75) * uContro;
          fig.rgb *= mix(vec3(0.6, 0.56, 0.6), vec3(1.0), smoothstep(0.02, 0.36, q.y));`}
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
  m.customProgramCacheKey = () => (mani ? 'mani-v5' : vivo ? 'vivo-v10' : 'burattino-v6')
}

/** il disegno del proprio personaggio non è al tavolo: si carica prima, così a fine partita è pronto */
export function preparaPersonaggio(seat: Pick<Seat, 'name' | 'avatar' | 'kind' | 'level'>, alta: boolean) {
  const { id } = bustoDi(seat)
  const f = id in VIVI ? [`v2/personaggi/${id}${alta ? '' : '-basso'}.webp`, `v2/personaggi/${id}-mani.webp`] : [`v2/busti/${id}.webp`]
  f.forEach((x) => carica(x).catch(() => {}))
}

export interface PostoVero {
  at: V3
  yaw: number
  s: number
}

/** una posa chiesta da fuori (anteprima del profilo): a ogni `key` nuova la fa */
export interface Prova {
  key: number
  cosa: number
  /** quanto la tiene, in secondi */
  per?: number
}
/** dove sta il dito (o il mouse) sullo schermo, da -1 a 1: nella Home la compagnia lo segue con lo sguardo */
const dito = { x: 0, y: 0, quando: -1e4 }
if (typeof window !== 'undefined') {
  const f = (e: PointerEvent) => Object.assign(dito, { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2, quando: performance.now() })
  addEventListener('pointermove', f, { passive: true })
  addEventListener('pointerdown', f, { passive: true })
}
/** chi era al tavolo un attimo fa: non rientra due volte (dal lancio della moneta alla partita) */
const presenti = new Map<string, number>()
const vTesta = new THREE.Vector3()

/** la cornice degli eventi in una texture sola: il legno, e sopra il nastro tinto come fa TintFilter */
const cornici = new Map<TrophyColor, THREE.Texture>()
function corniceEvento(legno: THREE.Texture, nastro: THREE.Texture, colore: TrophyColor) {
  const fatta = cornici.get(colore)
  if (fatta) return fatta
  const scala = tintTable(colore).map((c) => c.split(' ').map(Number))
  const t = pittura(256, 256, (g, w, h) => {
    g.drawImage(nastro.image as CanvasImageSource, 0, 0, w, h)
    const d = g.getImageData(0, 0, w, h), p = d.data
    for (let i = 0; i < p.length; i += 4) {
      const l = ((p[i] * 0.213 + p[i + 1] * 0.715 + p[i + 2] * 0.072) / 255) * 4
      const k = Math.min(3, Math.floor(l))
      for (let c = 0; c < 3; c++) p[i + c] = (scala[c][k] + (scala[c][k + 1] - scala[c][k]) * (l - k)) * 255
    }
    g.putImageData(d, 0, 0)
    g.globalCompositeOperation = 'destination-over'
    g.drawImage(legno.image as CanvasImageSource, 0, 0, w, h)
  })
  cornici.set(colore, t)
  return t
}

export function Personaggio({ inPiedi, vicino, vizio: mestiere, lontano, prova, segui, curioso, entra, seat, posto, at, yaw, s, active, guarda = 0, assente, umore }: PostoVero & { /** senza poltrona: al bancone, sul podio */ inPiedi?: boolean; seat: Seat; /** quello che tiene in mano, se non è il suo solito */ vizio?: Vizio; /** riempie lo schermo: usa sempre il disegno grande, anche in qualità bassa */ vicino?: boolean; /** sta in fondo alla sala: un po' in ombra */ lontano?: boolean; posto?: number; active?: boolean; /** da che parte sta succedendo qualcosa (-1 sinistra, 1 destra) */ guarda?: number; assente?: boolean; umore?: Umore | null; prova?: Prova | null; /** dove sta il dito o il mouse (-1..1): lo segue con lo sguardo */ segui?: React.RefObject<{ x: number; y: number; quando: number }>; /** guarda dove tocchi, in tutto lo schermo */ curioso?: boolean; /** si siede al tavolo quando compare */ entra?: boolean }) {
  const b = useMemo(() => bustoDi(seat), [seat])
  const poltrona = useTex('v2/sala/poltrona.webp')
  const vivo = VIVI[b.id]
  const q = useQualita()
  const lato = Math.abs(yaw) > 0.4
  const giro = vivo && lato ? yaw * 0.35 : yaw
  const attore = useMemo(() => new Attore(Math.random, INDOLE[b.id], b.id), [b.id])
  const base = useTex(vivo ? `v2/personaggi/${b.id}${q === 'alta' ? '' : '-basso'}.webp` : `v2/busti/${b.id}.webp`)
  const grande = useTex(vicino && vivo && q !== 'alta' ? `v2/personaggi/${b.id}.webp` : null)
  const tex = grande ?? base
  // le cornici degli eventi ("ev-oro") sono una sola, col nastro del colore della coppa
  const evento = b.cornice?.startsWith('ev-') && b.cornice.slice(3) in TROPHY_COLORS ? (b.cornice.slice(3) as TrophyColor) : null
  const fr = evento ? 'evento' : b.cornice && b.cornice in FRAMES ? b.cornice : null
  const legno = useTex(fr ? frameUrl(fr).replace(BASE, '') : null)
  const nastro = useTex(evento ? frameUrl('evento-nastro').replace(BASE, '') : null)
  const cornice = useMemo(() => (evento ? legno && nastro && corniceEvento(legno, nastro, evento) : legno), [evento, legno, nastro])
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
  // rosso: dove sono aperte le palpebre; verde: le mani
  const maschera = useTex(vivo ? `v2/personaggi/${b.id}-mani.webp` : null)
  const uMaschera = useMemo(() => ({ value: null as THREE.Texture | null }), [])
  const mat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ transparent: true, alphaTest: 0.03, toneMapped: false })
    burattino(m, u, luci, b.id, vivo, uMaschera, visoDi(b.id))
    return m
  }, [u, luci, vivo, b.id, uMaschera])
  // le dita, ridisegnate davanti alle carte che tiene
  const matMani = useMemo(() => {
    if (!vivo) return null
    const m = new THREE.MeshLambertMaterial({ transparent: true, alphaTest: 0.03, toneMapped: false, depthWrite: false })
    burattino(m, u, luci, b.id, vivo, uMaschera, undefined, true)
    return m
  }, [u, luci, vivo, uMaschera, b.id])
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
  const vizio = mestiere ?? vizioDi(b.id)
  const me = useMemo(nuovoMestiere, [])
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
    const f = (p: number, g: 'gioca' | 'tic') => {
      if (g === 'tic') {
        const quale = p === posto ? TIC[b.id] : undefined
        if (!quale) return
        const dopo = attore.scappa(quale, st.current.t)
        suoniamo = window.setTimeout(() => {
          suono(`tic-${quale}`)
          if (quale === 'glitch') Object.assign(arrivo.current, { blocco: 0, fine: st.current.t + 0.9 })
        }, dopo * 1000)
        return
      }
      if (p !== posto) return void attore.nota(st.current.t)
      // chi ha carte in mano si muove quando la carta parte davvero (vedi sotto), gli altri subito
      if (vivo) st.current.mossa = 0.09
      else st.current.gioca = 0
    }
    let suoniamo = 0
    gesti.add(f)
    return () => {
      clearTimeout(suoniamo)
      gesti.delete(f)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posto, vivo, attore, b.id])
  // quando il bot dice qualcosa muove la bocca, finché c'è il fumetto
  // e se parla con un altro si guardano
  useEffect(() => useBotTalk.subscribe((x) => {
    if (!x.key || posto === undefined || (x.seat !== posto && x.a !== posto)) return
    const altro = x.a !== undefined && prese.get(x.seat === posto ? x.a : x.seat)
    if (altro) attore.verso(Math.sign(altro.m.elements[12] - at[0]) * Math.min(1, 0.35 + Math.abs(altro.m.elements[12] - at[0]) * 0.12), st.current.t, 2.6)
    if (x.seat === posto) attore.parla(st.current.t, Math.min(2.4, 0.7 + x.text.length * 0.05))
  }), [posto, attore, at[0]]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!prova) return
    attore.fai(prova.cosa, st.current.t, prova.per ?? (prova.cosa === GIOCA ? 0.6 : 1.5))
    if (prova.cosa === ESULTA) st.current.salto = 0
    if (prova.cosa === GIOCA) st.current.gioca = 0
  }, [prova, attore])
  // cornice o accessorio nuovi: è contento
  const vestito = useRef(seat.avatar)
  useEffect(() => {
    if (segui && vestito.current !== seat.avatar) attore.smorfia(st.current.t, true)
    vestito.current = seat.avatar
  }, [seat.avatar, segui, attore])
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
  const arrivo = useRef({ da: -1, blocco: 6 + Math.random() * 9, fine: -1 })
  const vezzo = INDOLE[b.id]?.vezzo
  useFrame(({ clock, camera }, dt0) => {
    const dt = Math.min(dt0, 0.05)
    const c = st.current
    const t = clock.elapsedTime
    c.t = t
    const ar = arrivo.current
    if (ar.da < 0) {
      if (!tex && vivo) return
      ar.da = entra && !lite && performance.now() - (presenti.get(seat.name) ?? -1e4) > 1500 ? t + 0.1 * ((posto ?? 0) % 6) : t - 9
      ar.blocco += t
    }
    if (entra) presenti.set(seat.name, performance.now())
    // Zio Lag si blocca un attimo, Prof. Glitch si scompone: solo quando non sta giocando
    if (vezzo && !lite && !assente && t > ar.blocco) {
      if (ar.fine < 0) ar.fine = t + (vezzo === 'lag' ? 0.55 : 0.32)
      const libero = attore.ticcando || (!active && c.gioca < 0 && c.mossa < 0 && !presa.partite)
      if (t < ar.fine && libero) {
        if (vezzo === 'lag') return
        Object.assign(u.glitch.value, { x: 1, y: Math.floor(t * 16) })
      } else {
        u.glitch.value.x = 0
        ar.fine = -1
        ar.blocco = t + (umore ? 2.5 : 9) + Math.random() * (umore ? 2 : 12)
      }
    }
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
        if (n === PUGNO) setTimeout(() => onda([at[0], at[1] + 0.52, at[2] + 1.2], '#ffe2a8', 1.1), 120)
      }
      c.passo = Math.min(1, c.passo + dt / c.dura)
      // tra una posa e l'altra le mani viaggiano: la prima figura si allunga verso la seconda, che arriva da lì
      const e = c.passo * c.passo * (3 - 2 * c.passo)
      f.z = f.x >= GIOCA || f.y >= GIOCA ? THREE.MathUtils.smoothstep(e, 0.4, 0.6) : c.passo
      f.w = lato && at[0] > 0 ? 1 : 0
      // il vizio: a mani vuote l'oggetto è sempre in mano; con le carte ogni tanto le posa e se lo gode un attimo
      const quieto = n < GIOCA && f.x < GIOCA && c.gioca < 0 && c.mossa < 0 && !umore && !assente && !(posto !== undefined && posto >= 90 && posto < 100)
      if (carte > 0) {
        if (!quieto || active || lite) me.fino = -1
        else if (t > me.prossimo && me.fino < 0) Object.assign(me, { fino: t + 4.6, prossimo: t + 20 + Math.random() * 22 })
        if (me.fino > 0 && t > me.fino) me.fino = -1
      } else me.fino = -1
      const pausa = me.fino > 0
      me.libero = quieto && (pausa ? h.posa > 0.7 : carte === 0) ? me.libero + dt : 0
      const inMano = me.libero > (pausa ? 0 : 0.5)
      if (inMano && me.vis < 0.05) me.da = t
      me.vis += ((inMano ? 1 : 0) - me.vis) * (1 - Math.exp(-dt * (inMano ? 7 : 16)))
      if (!lite) me.t += inMano ? dt : 0
      const bevi = (t - me.da) % 9.5
      me.sorso += ((inMano && !lite && SI_BEVE.has(vizio) && bevi > 1 && bevi < 2.7 ? 1 : 0) - me.sorso) * (1 - Math.exp(-dt * 5))
      const alzo = me.sorso * 0.11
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
        u.mani.value[i].set(da[i][0] + dx * e, da[i][1] + dy * e + alzo, dx * e + ex, dy * e + ey + alzo)
        u.mani.value[2 + i].set(a[i][0] - dx * (1 - e), a[i][1] - dy * (1 - e) + alzo, -dx * (1 - e) + ex, -dy * (1 - e) + ey + alzo)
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
        const gu = g0[0] + (g1[0] - g0[0]) * e + mx * 0.8, gv = g0[1] + (g1[1] - g0[1]) * e + my * 0.8 + alzo
        g.current.updateWorldMatrix(true, false)
        h.m.copy(g.current.matrixWorld)
        const schiaccia = 1 - u.schiaccia.value
        h.dita.set((gu - 0.5) * sp * ALTO_VIVO + gv * gv * u.busto.value, gv * ALTO_VIVO * schiaccia, 0.12 + u.sporge.value * 0.2)
        h.giro = (g0[2] + (g1[2] - g0[2]) * e) * sp + mo.inclina.x * 0.4
        h.apri = mo.apri.verso(p.apri, dt)
        if (p.tira > 0.05) h.alzata = p.alzata
        h.alza = Math.max(0, mo.tira.verso(p.tira, dt))
        h.posa = Math.max(0, mo.posa.verso(n >= ESULTA || pausa ? 1 : 0, dt))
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
    if (umore) {
      y = lite ? 0 : p.su - p.giu * ALTO_VIVO
      if (umore === 'triste') sch = 0.04
    } else if (attore.ticcando) y += p.su - p.giu * ALTO_VIVO
    if (segui && performance.now() - segui.current.quando < 2600) {
      const { x, y } = segui.current
      Object.assign(p, { ox: x, oy: y * 1.2, gira: x * 0.8, alza: y * 0.7, inclina: -x * 0.04 })
    }
    if (curioso && !lite && performance.now() - dito.quando < 2200 && g.current) {
      vTesta.set(0, 2.1, 0).applyMatrix4(g.current.matrixWorld).project(camera)
      const x = THREE.MathUtils.clamp((dito.x - vTesta.x) * 1.6, -1, 1), y = THREE.MathUtils.clamp((dito.y - vTesta.y) * 1.4, -1, 1)
      Object.assign(p, { ox: x, oy: y, gira: x * 0.7, alza: y * 0.6 })
    }
    const vaga = lite ? 0 : 1
    // le molle portano ogni parte dove l'attore vuole, con un filo di ondeggiare che non si ripete
    const w = onda3(t, c.fase * 7) * vaga, w2 = onda3(t * 0.8, c.fase * 11 + 3) * vaga
    u.occhi.value.set(mo.ox.verso(p.ox, dt), mo.oy.verso(p.oy, dt), mo.cs.verso(p.cs, dt), mo.cd.verso(p.cd, dt))
    u.testa.value.set(mo.gira.verso(p.gira + w * 0.2, dt), mo.alza.verso(p.alza + w2 * 0.18 + me.sorso * 0.35, dt), mo.inclina.verso(p.inclina + w * 0.035 - p.gira * 0.05, dt), mo.spalle.verso(p.spalle, dt))
    u.busto.value = mo.busto.verso(w2 * 0.13 + p.gira * 0.12, dt)
    const k = 1 - Math.exp(-dt * 9)
    u.piega.value += (piega - u.piega.value) * k * (c.scossa >= 0 || c.salto >= 0 ? 1 : 0.35)
    u.sporge.value += (sporge - u.sporge.value) * k
    u.schiaccia.value += (sch - u.schiaccia.value) * k
    if (g.current) {
      const e = Math.min(1, Math.max(0, (t - ar.da) / 0.55)) - 1
      // si siede: sale da dietro il tavolo, passa un filo la misura e si assesta
      const su = 1 + 2.4 * e * e * e + 1.4 * e * e
      g.current.visible = e > -1
      if (e < 0) g.current.position.y = -2.6 * (1 - su)
      else g.current.position.y += (y - g.current.position.y) * Math.min(1, k * 2)
      u.glitch.value.z = e < 0 || g.current.position.y > -0.08 ? -9 : 0.045 - g.current.position.y / ALTO_VIVO
    }
    if (testa.current) {
      // cappelli e accessori: stesso collo, stessa inclinazione, stesso giro della testa
      const r = Math.sin(u.t.value * 1.7), T = u.testa.value
      // i gesti sono sempre di fronte: la testa torna al centro
      const fronte = vivo && lato && u.figure.value.y >= GIOCA ? c.passo : 0
      testa.current.position.set(collo[0] * (1 - fronte) + u.piega.value * 0.5 + u.busto.value * 0.2 + T.x * 0.056, collo[1] + r * 0.03 - Math.abs(u.piega.value) * 0.12 + T.y * 0.095 + T.w * 0.04 - u.schiaccia.value * 2.4, u.sporge.value * altoHat * altoHat * 1.1 + 0.2)
      testa.current.rotation.z = T.z
    }
    if (anello.current) anello.current.rotation.z = -t * 1.4
    // chi è di turno sta in piena luce, gli altri un passo indietro
    const em = assente ? 0.25 : lontano ? 0.74 : active ? 1.04 : 0.93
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
    <group position={vivo ? [at[0], at[1] + SU_VIVO * s, at[2]] : at} rotation={[-0.2, giro, 0]} scale={s}>
      <mesh position={[0, 1.5, -0.35]}>
        <planeGeometry args={[5.4, 5]} />
        <meshBasicMaterial ref={alone} map={texAlone()} color={colore} transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <group ref={g}>
        {/* la poltrona, fatta con la sala (strumenti/sala/sedia.py). Scrive la profondità: mani e bicchiere di chi sta al bancone si disegnano dopo, e le passerebbero attraverso */}
        {poltrona && !inPiedi && (
          // di lato si scosta dal tavolo, se no lo schienale finisce sopra al panno
          <mesh position={[lato ? -Math.sign(yaw) * 0.42 : 0, lato ? 1.12 : 1.02, -0.32]}>
            <planeGeometry args={[lato ? 2.8 : 3.1, 3.1]} />
            <meshBasicMaterial map={poltrona} color="#c9bdb4" transparent alphaTest={0.02} toneMapped={false} />
          </mesh>
        )}
        {/* al bancone, sul podio e nelle scene la cornice non c'è: il personaggio si muove e lei resterebbe ferma dietro */}
        {fr && cornice && !inPiedi && (
          <mesh position={[0, vivo ? 0.57 * L : py(0.5), -0.12]}>
            <planeGeometry args={[(vivo ? 0.72 : k) * L * Math.min(1.5, 1 / FRAMES[fr]), (vivo ? 0.72 : k) * L * Math.min(1.5, 1 / FRAMES[fr])]} />
            <meshBasicMaterial map={cornice} transparent alphaTest={0.05} toneMapped={false} />
          </mesh>
        )}
        {posto !== undefined && !inPiedi && <Fiamme accese={inFiamme} />}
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
        {tex && maschera && matMani && <InMano vizio={vizio} presa={presa} m={me} />}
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
export function Targa({ seat, posto, at, yaw, s, active, info, offline, extra, stretta, aLato, bassa }: PostoVero & { seat: Seat; posto: number; active: boolean; info?: React.ReactNode; offline?: boolean; extra?: React.ReactNode; stretta?: boolean; /** a cavallo del bordo invece che sopra: in tanti i personaggi sono piccoli e la targhetta coprirebbe la faccia */ bassa?: boolean; /** accanto alla spalla invece che davanti: dove il bordo lontano del tavolo ha pezzi da leggere */ aLato?: boolean }) {
  const index = useEndSeats((e) => e.seats.indexOf(seat))
  const c = colorFor(seat.name)
  const davanti: V3 = [at[0], Math.max(0.1, at[1] + (bustoDi(seat).id in VIVI ? 0.5 : 0.9)), at[2] + 0.98]
  const dati = { 'data-player-tag': true, 'data-seat': index >= 0 ? index : posto, 'data-uid': seat.uid, 'data-active': active ? 'true' : undefined }
  const faccia = <span className="absolute bottom-[calc(100%+1.6rem)] left-1/2 h-14 w-14 -translate-x-1/2" aria-hidden />
  return (
    <>
    {/* la cima della testa: da qui escono i fumetti */}
    <Ancora at={[at[0], at[1] + 2.75 * s, at[2]]} dentro={false} className="pointer-events-none"><i data-testa={dati['data-seat']} className="block h-px w-px" /></Ancora>
    {/* di lato la targa non è più sotto la faccia: fumetti e lanci guardano questa, vuota, che viene prima */}
    {aLato && <Ancora at={davanti} className="pointer-events-none"><div {...dati} className="relative h-10 w-0">{faccia}</div></Ancora>}
    <Ancora at={aLato ? [at[0] + 1.95 * s, at[1] + 1.35 * s, at[2]] : davanti} verso={!aLato && !bassa && Math.abs(yaw) < 0.4 ? 'su' : 'centro'} className="z-20">
      <div {...dati} className="targa-wrap relative">
        {!aLato && faccia}
        <div className={clsx('targa', active && 'targa-on', stretta && '!px-1.5')} style={{ ['--tc' as string]: c }}>
          <p className={clsx('truncate font-display leading-tight', stretta ? 'max-w-[4.9rem] text-xs' : 'max-w-[8rem] text-sm')}>{seat.name}{offline && ' (via)'}<Fiammella seat={index} /></p>
          {info && <p className={clsx('text-center leading-tight text-text/80', stretta ? 'max-w-[5.6rem] text-xs' : 'max-w-[9rem] text-xs')}>{info}</p>}
          <AnimatePresence>
            {active && seat.kind !== 'human' && (
              <motion.span className="absolute -right-3 -top-3 flex gap-0.5 rounded-full border border-white/30 bg-fondo-950 px-1.5 py-1" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} aria-hidden>
                {[0, 1, 2].map((i) => <i key={i} className="pensa block h-1 w-1 rounded-full bg-mio" style={{ animationDelay: `${i * 0.12}s` }} />)}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <HotLabel seat={index} />
        {extra}
      </div>
    </Ancora>
    </>
  )
}


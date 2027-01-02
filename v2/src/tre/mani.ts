import * as THREE from 'three'

/**
 * Le mani dei personaggi vivi. Il personaggio scrive qui, a ogni fotogramma, dove sono le sue dita;
 * le carte che tiene leggono da qui dove stare, così si muovono con lui e partono dalla sua mano.
 */
export interface Presa {
  /** dalla figura al mondo */
  m: THREE.Matrix4
  /** punto dove le dita stringono le carte, nella figura */
  dita: THREE.Vector3
  /** giro del ventaglio */
  giro: number
  /** quanto è aperto il ventaglio (1 = normale) */
  apri: number
  /** la carta tirata un po' su mentre ci pensa */
  alzata: number
  alza: number
  /** 0 = in mano, 1 = appoggiate sul tavolo (serve quando alza le braccia) */
  posa: number
  /** la mano che cala la carta, nella figura */
  palma: THREE.Vector3
  /** misura del personaggio */
  s: number
  /** scritti dalle carte: quante ne tiene, quando le abbiamo viste l'ultima volta, chi è appena partita */
  n: number
  vista: number
  partite: number
  durata: number
  /** chi è: ognuno cala la carta a modo suo (modi.ts) */
  chi?: string
}
export interface Tenuta {
  posto: number
  i: number
  n: number
  /** faccia verso di noi (scoperta da un potere) */
  girata?: boolean
}

export const prese = new Map<number, Presa>()
export const nuovaPresa = (s: number): Presa => ({ m: new THREE.Matrix4(), dita: new THREE.Vector3(0, 0.6, 0.12), giro: 0, apri: 1, alzata: -1, alza: 0, posa: 0, palma: new THREE.Vector3(0, 0.6, 0.3), s, n: 0, vista: -1, partite: 0, durata: 0 })

/** larghezza della carta in mano, rispetto alla figura */
const LARGA = 0.6
/** quanta carta resta sotto le dita */
const SOTTO = 0.2
/** parte del volo in cui la carta è ancora nella mano che la cala */
export const IN_MANO = 0.4

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)
const vS = new THREE.Vector3(), vP = new THREE.Vector3()
const qM = new THREE.Quaternion(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion()
const liscia = (k: number) => k * k * (3 - 2 * k)

/** posto di una carta del ventaglio: scrive posizione e giro, torna la misura */
export function inMano(h: Presa, t: Tenuta, p: THREE.Vector3, q: THREE.Quaternion): number {
  const k = t.i - (t.n - 1) / 2
  // con tante carte il ventaglio è un po' più piccolo e più chiuso: resta tutto dentro alle mani e non copre la faccia
  const tante = Math.min(1, Math.max(0, (t.n - 3) / 4))
  const passo = Math.min(0.3, (1.3 - tante * 0.3) / Math.max(1, t.n - 1)) * h.apri
  const larga = LARGA * (1 - tante * 0.16)
  const a = h.giro - k * passo
  // le carte girate sono tirate su di quanto scende il loro angolo: se no spunta da sotto alle dita
  const su = larga * 0.8 - SOTTO + tante * 0.05 + Math.abs(Math.sin(k * passo)) * larga * 0.28 + (t.i === h.alzata ? h.alza * 0.3 : 0) - Math.abs(k) * 0.012
  p.set(h.dita.x - Math.sin(a) * su + k * Math.min(0.07, 0.35 / t.n) * h.apri, h.dita.y + Math.cos(a) * su, h.dita.z + t.i * 0.011)
  p.applyMatrix4(h.m)
  h.m.decompose(vP, qM, vS)
  q.copy(qM).multiply(qA.setFromAxisAngle(Z, a)).multiply(qA.setFromAxisAngle(X, -0.05))
  if (!t.girata) q.multiply(qA.setFromAxisAngle(Y, Math.PI))
  const s = larga * vS.x
  if (h.posa > 0.001) {
    // posate sul panno in un mucchietto di traverso, stretto al bordo: davanti ci sono le carte in tavola
    const e = liscia(Math.min(1, h.posa))
    vS.set(k * 0.05, 0, 1.28).applyMatrix4(h.m)
    vS.y = 0.03 + t.i * 0.012
    p.lerp(vS, e)
    p.y += Math.sin(Math.PI * e) * 0.2
    qB.copy(qM).multiply(qA.setFromAxisAngle(Y, Math.PI / 2 - k * 0.07)).multiply(qA.setFromAxisAngle(X, -Math.PI / 2))
    if (!t.girata) qB.multiply(qA.setFromAxisAngle(Y, Math.PI))
    q.slerp(qB, e)
  }
  return s
}

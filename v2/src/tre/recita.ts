/**
 * I personaggi vivi: 16 figure in un atlante 4x4 (vedi strumenti/personaggi.py) e un piccolo "attore"
 * che decide cosa fanno. Niente grafica qui: solo tempi e scelte, così si può provare.
 *
 * L'attore non fa partire animazioni fatte: ha un'intenzione alla volta (guarda le sue carte, segue chi gioca,
 * ne tira su una e ci ripensa...) e dice dove vorrebbe avere occhi, testa e spalle. A portarceli pensano le molle.
 */
import { FINALI, INDOLE, TIC, VARI, VISI, VISO, VIVI } from '../tema'
import { CALMO, CHIUSI, DELUSO, DISPERATO, ESULTA, FELICE, GIOCA, PARLA, PUGNO, SOSPETTOSO, type Battuta, type Finale, type Indole, type Intento, type Mossa, type P2, type Tic, type Vivo } from '../tema/tipi'

export { CALMO, CHIUSI, DELUSO, DISPERATO, ESULTA, FELICE, GIOCA, PARLA, PUGNO, SOSPETTOSO, INDOLE, TIC, VIVI }
export type { Indole, Vivo }

export const visoDi = (id: string) => VIVI[id]?.viso[0] ?? VISI[id] ?? VISO

const LATO = 6

/** dove sono le mani in ogni figura (sinistra e destra di chi guarda) */
const UNITE: [P2, P2] = [[0.405, 0.153], [0.595, 0.153]]
const DI_LATO: [P2, P2] = [[0.574, 0.168], [0.73, 0.19]]
const GESTI: [P2, P2][] = [[[0.25, 0.165], [0.6, 0.115]], [[0.344, 0.106], [0.58, 0.12]], [[0.1, 0.8], [0.91, 0.8]], [[0.36, 0.72], [0.64, 0.72]]]
export const maniDi = (f: number, v?: Vivo) => (f >= GIOCA ? GESTI[f - GIOCA] : f >= LATO ? (v?.lato?.mani ?? DI_LATO) : UNITE)
/** dove le dita stringono le carte (u, v, giro del ventaglio) */
export const ditaDi = (f: number, v?: Vivo): [number, number, number] => (f >= GIOCA ? (f >= ESULTA ? [0.5, 0.183, 0] : [0.6, 0.155, -0.1]) : f >= LATO ? (v?.lato?.dita ?? [0.652, 0.215, -0.12]) : [0.5, 0.183, 0])

/** molla: arriva dove deve andare con un po' di slancio, mai di colpo e mai a velocità costante */
export class Molla {
  x = 0
  v = 0
  freq: number
  smorza: number
  constructor(freq: number, smorza: number) {
    this.freq = freq
    this.smorza = smorza
  }
  verso(meta: number, dt: number) {
    const w = this.freq * Math.PI * 2
    const passi = Math.ceil(dt / 0.012)
    const h = dt / passi
    for (let i = 0; i < passi; i++) {
      this.v += (w * w * (meta - this.x) - 2 * this.smorza * w * this.v) * h
      this.x += this.v * h
    }
    return this.x
  }
}
/** ondeggiare che non si ripete mai uguale (circa -1..1) */
export const onda3 = (t: number, seme: number) => Math.sin(t * 0.73 + seme) * 0.5 + Math.sin(t * 1.27 + seme * 2.3) * 0.32 + Math.sin(t * 2.11 + seme * 4.1) * 0.18

/** come sta a fine partita: fiero è chi sale sul podio senza vincere */
export type Umore = 'felice' | 'triste' | 'fiero'

/* ---------------- Il finale: ognuno vince e perde a modo suo ---------------- */
const FIERO: Battuta[] = [[FELICE, 1.7, 'inchino'], [CALMO, 1.1, 'guarda'], [FELICE, 1.5, 'balla'], [CALMO, 0.8, 'guarda']]
export const finaleDi = (id: string): Finale => FINALI[id] ?? VARI[(Number(id.slice(1)) || 0) % VARI.length]

export interface Situazione {
  /** seduto di lato: usa le facce di tre quarti */
  lato: boolean
  attivo: boolean
  assente: boolean
  umore: Umore | null
  /** quante carte ha in mano */
  carte?: number
  /** da che parte sta chi deve giocare (-1 sinistra, 0 davanti, 1 destra) */
  guarda?: number
}


/** quanto dura un tic (secondi) e quanto aspetta: prima si vede la carta arrivare sul tavolo */
export const TIC_DURA = 1.6
const TIC_DOPO = 0.75
/** la faccia di ogni tic */
const FACCIA_TIC: Record<Tic, number> = { sguardo: SOSPETTOSO, fissa: SOSPETTOSO, glitch: CALMO, stringe: CHIUSI, sorride: FELICE, dondola: CALMO }

/** dove vorrebbe essere il corpo in questo momento */
export interface Corpo {
  /** occhi: destra e alto positivi (-1..1) */
  ox: number
  oy: number
  /** testa: gira, alza, inclina */
  gira: number
  alza: number
  inclina: number
  sporge: number
  spalle: number
  /** sopracciglia, sinistra e destra */
  cs: number
  cd: number
  /** ventaglio: apertura, carta tirata su e quanto */
  apri: number
  alzata: number
  tira: number
  /** fine partita: quanto salta (in alto) e quanto sprofonda dietro al tavolo (0-1) */
  su: number
  giu: number
}

export class Attore {
  corpo: Corpo = { ox: 0, oy: 0, gira: 0, alza: 0, inclina: 0, sporge: 0, spalle: 0, cs: 0, cd: 0, apri: 1, alzata: -1, tira: 0, su: 0, giu: 0 }
  private facciaDa = 0
  private facciaFino = -1
  private faccia = CALMO
  private coda: { faccia: number; da: number; durata: number } | null = null
  private parlaFino = -1
  private battito = 1.5
  private finale = -1
  private intento: Intento = 'riposo'
  private da = 0
  private fino = 0.4
  private quale = 0
  private caso = 0
  private annuisce = -9
  private r: () => number
  private indole?: Indole
  private finali: Finale
  constructor(r: () => number = Math.random, indole?: Indole, id = 'a3') {
    this.r = r
    this.finali = finaleDi(id)
    this.indole = indole
  }

  /** mostra una figura per un po'; se sta calando una carta aspetta che abbia finito */
  fai(faccia: number, t: number, durata: number, ritardo = 0) {
    let da = t + ritardo
    if (faccia < GIOCA || faccia >= ESULTA) {
      if (this.faccia >= GIOCA && this.facciaFino > da) da = this.facciaFino + 0.05
      if (da > t) return void (this.coda = { faccia, da, durata })
    }
    this.faccia = faccia
    this.facciaDa = t
    this.facciaFino = t + durata
  }
  /** cala una carta: il braccio resta fuori finché la carta non è arrivata */
  gioca(t: number, lato: boolean, durata = 0.55, pugno = false) {
    this.coda = null
    if (!lato) this.fai(pugno ? PUGNO : GIOCA, t, durata)
    else this.facciaFino = -1
    // dopo aver giocato segue la carta con gli occhi
    this.vai('tavolo', t, durata + 0.5 + this.r() * 0.6)
  }
  contento(t: number) {
    const tanto = this.r() < 0.35
    this.fai(tanto ? ESULTA : FELICE, t, tanto ? 1.3 : 1.5 + this.r() * 0.7, 0.12 + this.r() * 0.22)
  }
  deluso(t: number) {
    const tanto = this.r() < 0.25
    this.fai(tanto ? DISPERATO : DELUSO, t, tanto ? 1.4 : 1.5 + this.r() * 0.8, 0.18 + this.r() * 0.28)
  }
  smorfia(t: number, bene: boolean) {
    this.fai(bene ? FELICE : DELUSO, t, 1.1 + this.r() * 0.8, 0.15 + this.r() * 0.3)
  }
  parla(t: number, durata: number) {
    this.parlaFino = t + durata
  }
  /** un sì con la testa: quando passa, rilancia o fa una mossa senza carte */
  annuisci(t: number) {
    this.annuisce = t
  }
  /** qualcun altro ha giocato: dopo un attimo guarda la carta */
  nota(t: number) {
    if (this.r() < 0.8) this.fino = Math.min(this.fino, t + 0.08 + this.r() * 0.22)
    this.prossimo = 'tavolo'
  }
  private prossimo: Intento | null = null

  private voltato = { g: 0, fino: -1 }
  /** un altro gli parla (o lui parla a un altro): si gira da quella parte (-1 sinistra, 1 destra) */
  verso(g: number, t: number, durata: number) {
    this.voltato = { g, fino: t + durata }
    this.intento = 'giocatore'
    this.da = t
    this.fino = t + durata
    this.caso = 0
  }

  private vai(i: Intento, t: number, durata: number) {
    // chi sposta lo sguardo di solito batte le palpebre
    if (i !== this.intento && this.r() < 0.45) this.battito = Math.min(this.battito, t)
    this.intento = i
    this.da = t
    this.fino = t + durata * (this.indole?.calma ?? 1)
    this.caso = this.r() * 2 - 1
  }
  private scegliIntento(t: number, s: Situazione) {
    const n = s.carte ?? 0
    const r = this.r()
    if (this.prossimo) {
      const p = this.prossimo
      this.prossimo = null
      return this.vai(p, t, 0.6 + this.r() * 0.9)
    }
    if (s.attivo) {
      // ci pensa: le carte, il tavolo, ne prova una, ci ripensa
      if (n > 0 && this.intento !== 'sceglie' && r < 0.5) {
        this.quale = Math.min(n - 1, Math.floor(this.r() * n))
        return this.vai('sceglie', t, 0.5 + this.r() * 0.9)
      }
      return this.vai(this.intento === 'tavolo' || r < 0.7 ? (n > 0 ? 'carte' : 'tavolo') : r < 0.92 ? 'tavolo' : 'te', t, 0.45 + this.r() * 0.8)
    }
    const ama = this.indole?.ama
    if (ama && ama !== this.intento && (n > 0 || ama !== 'carte') && this.r() < 0.4) return this.vai(ama, t, 0.8 + this.r() * 1.4)
    if (r < 0.36) return this.vai('giocatore', t, 1 + this.r() * 1.8)
    if (r < 0.55) return this.vai('tavolo', t, 0.7 + this.r() * 1.3)
    if (r < 0.72 && n > 0) return this.vai('carte', t, 0.8 + this.r() * 1.4)
    if (r < 0.82 && n > 1) {
      this.quale = Math.floor(this.r() * n)
      return this.vai('sistema', t, 0.7 + this.r() * 0.5)
    }
    if (r < 0.9) return this.vai('te', t, 0.8 + this.r() * 1.2)
    if (r < 0.95) return this.vai('sbuffa', t, 1.3)
    this.vai('riposo', t, 1 + this.r() * 2)
  }

  /** sta facendo il suo gesto */
  get ticcando() {
    return !!this.tic
  }
  private tic: { quale: Tic; da: number; verso: number } | null = null
  /** gli scappa il suo gesto, un attimo dopo aver parlato; torna tra quanti secondi */
  scappa(quale: Tic, t: number) {
    this.tic = { quale, da: t + TIC_DOPO, verso: this.r() < 0.5 ? -1 : 1 }
    // chi chiude gli occhi li riapre prima di aver finito
    this.fai(FACCIA_TIC[quale], t, quale === 'stringe' ? TIC_DURA * 0.55 : TIC_DURA, TIC_DOPO)
    return TIC_DOPO
  }
  private conIlTic(t: number) {
    const x = this.tic
    if (!x || t < x.da) return
    if (t > x.da + TIC_DURA) return void (this.tic = null)
    const q = t - x.da, k = q / TIC_DURA, v = x.verso
    const M: Record<Tic, Partial<Corpo>> = {
      // si volta dall'altra parte come se niente fosse, con un'occhiata veloce indietro
      sguardo: k > 0.55 && k < 0.7 ? { ox: 0, oy: -0.1, gira: v * 0.9, inclina: v * 0.09 } : { ox: v, oy: 0.35, gira: v * 1.3, alza: 0.4, inclina: v * 0.13, cs: 1, cd: 1 },
      fissa: { ox: 0, oy: -0.15, gira: 0, alza: -0.5, sporge: 1.05, inclina: 0, cs: k > 0.4 ? 1.4 : 0 },
      glitch: { gira: Math.sin(q * 31) * 0.8, inclina: Math.sin(q * 23) * 0.1, ox: Math.sign(Math.sin(q * 17)) * 0.8, alza: 0.15 },
      // sparisce un po' nel maglione, poi controlla se l'hanno vista
      stringe: { spalle: 2.6, alza: -1, inclina: v * 0.1, giu: 0.085, ox: k > 0.55 ? v * 0.95 : 0, oy: 0, sporge: 0 },
      sorride: { inclina: v * 0.17, gira: v * 0.8, ox: -v * 0.8, cs: 1.6, cd: 0, alza: 0.4 },
      dondola: { gira: Math.sin(q * 9) * 1.1, inclina: Math.cos(q * 9) * 0.13, su: Math.abs(Math.sin(q * 9)) * 0.09, spalle: Math.sin(q * 18), ox: Math.sin(q * 9) * 0.6 },
    }
    Object.assign(this.corpo, { tira: 0 }, M[x.quale])
  }

  private muovi(t: number, s: Situazione) {
    const c = this.corpo
    if (t >= this.fino) this.scegliIntento(t, s)
    const k = Math.min(1, (t - this.da) / Math.max(0.01, this.fino - this.da))
    const z = this.caso
    const n = s.carte ?? 0
    const mid = (n - 1) / 2
    Object.assign(c, { ox: z * 0.25, oy: 0, gira: z * 0.15, alza: 0, inclina: z * 0.02, sporge: (s.attivo ? 0.2 : 0) + (this.indole?.sporge ?? 0), spalle: 0, cs: 0, cd: 0, apri: 1, tira: 0, su: 0, giu: 0 })
    switch (this.intento) {
      case 'carte':
        // gli occhi scorrono il ventaglio
        Object.assign(c, { ox: Math.sin(k * 5 + z * 3) * 0.55, oy: -1, gira: Math.sin(k * 5 + z * 3) * 0.12, alza: -1.25, inclina: z * 0.06, apri: 1.12 })
        break
      case 'sceglie': {
        const d = n > 1 ? (this.quale - mid) / Math.max(1, mid) : 0
        Object.assign(c, { ox: d * 0.6, oy: -1, gira: d * 0.2, alza: -1.15, inclina: -d * 0.04, apri: 1.18, cs: z > 0 ? 0.8 : 0, cd: z > 0 ? 0 : 0.8, tira: Math.sin(Math.min(1, k * 1.15) * Math.PI) ** 0.6 || 0 })
        this.corpo.alzata = this.quale
        break
      }
      case 'sistema':
        c.oy = -0.9
        c.alza = -1
        c.apri = 1 + Math.sin(k * Math.PI) * 0.25
        c.tira = Math.sin(k * Math.PI * 2) ** 2 * 0.7
        this.corpo.alzata = k < 0.5 ? this.quale : Math.max(0, this.quale - 1)
        break
      case 'tavolo':
        Object.assign(c, { ox: z * 0.3, oy: -0.7, gira: z * 0.15, alza: -0.75 })
        c.sporge += 0.1
        break
      case 'giocatore': {
        const g = t < this.voltato.fino ? this.voltato.g : (s.guarda ?? 0)
        Object.assign(c, { ox: g * 0.95 + z * 0.1, oy: -0.1, gira: g * 0.85 + z * 0.1, alza: -0.05, inclina: -g * 0.03 + z * 0.07, cs: z > 0.4 ? 0.6 : 0, cd: z < -0.6 ? 0.6 : 0 })
        break
      }
      case 'te':
        Object.assign(c, { ox: 0, oy: -0.25, gira: 0, alza: 0.05, inclina: z * 0.1, cs: z > 0 ? 1 : 0, cd: z > 0 ? 0 : 0.5 })
        break
      case 'sbuffa':
        // si gonfia e si sgonfia
        c.spalle = k < 0.35 ? k / 0.35 : Math.max(-0.7, 1 - (k - 0.35) * 5)
        c.alza = k < 0.35 ? 0.4 : -0.35
        c.oy = k < 0.35 ? 0.8 : -0.4
        break
      case 'riposo':
    }
    if (t < this.parlaFino) {
      c.alza += Math.sin(t * 7.3) * 0.22
      c.inclina += Math.sin(t * 3.1) * 0.035
      c.cs = c.cd = 0.5 + Math.sin(t * 4.7) * 0.5
      c.oy = 0
      c.ox *= 0.3
    }
    const a = t - this.annuisce
    if (a >= 0 && a < 0.6) c.alza += Math.sin((a / 0.6) * Math.PI * 3) * -0.7
    this.conIlTic(t)
  }

  /** a che punto è del suo numero: la battuta e da quanto dura (0-1) */
  private battuta(t: number, s: Situazione): { f: number; k: number; mossa: Mossa; q: number } {
    if (this.finale < 0) this.finale = t
    const giro = s.umore === 'felice' ? this.finali.vince : s.umore === 'triste' ? this.finali.perde : FIERO
    let q = (t - this.finale) % giro.reduce((x, b) => x + b[1], 0)
    for (const [f, dura, mossa] of giro) {
      if (q < dura) return { f, k: q / dura, mossa, q }
      q -= dura
    }
    return { f: giro[0][0], k: 0, mossa: 'fermo', q: 0 }
  }
  private recitaFinale(mossa: Mossa, k: number, q: number, s: Situazione) {
    const g = s.guarda ?? 0
    const M: Record<Mossa, Partial<Corpo>> = {
      fermo: {},
      salta: { su: Math.abs(Math.sin(q * 6.4)) * 0.34, alza: 0.5, spalle: 0.6 },
      balla: { gira: Math.sin(q * 6.2) * 0.6, inclina: Math.cos(q * 6.2) * 0.11, su: Math.abs(Math.sin(q * 6.2)) * 0.09, alza: 0.3, spalle: Math.sin(q * 12.4) * 0.5 },
      inchino: { alza: 0.25 - Math.sin(Math.min(1, k * 1.5) * Math.PI) * 1.5, sporge: Math.sin(Math.min(1, k * 1.5) * Math.PI) * 0.55, oy: 0.1, cs: 0.7, cd: 0.7 },
      batte: { alza: k < 0.4 ? 0.5 : -0.7, sporge: k < 0.4 ? 0 : 0.5, spalle: k < 0.4 ? 0.8 : -0.4 },
      trema: { gira: Math.sin(q * 34) * 0.2, inclina: Math.sin(q * 27) * 0.035, alza: 0.25, spalle: 0.8 },
      crolla: { alza: -0.9 * Math.min(1, k * 3), spalle: -0.9, sporge: 0.35 * Math.min(1, k * 3), giu: 0.07 * Math.min(1, k * 2), oy: -0.7 },
      offeso: { gira: -(g || 1) * 0.95, ox: -(g || 1) * 0.6, alza: 0.35, inclina: (g || 1) * 0.06, spalle: 0.3, cs: 0.4 },
      sprofonda: { giu: Math.min(1, k * 1.25) ** 2 * 0.62, alza: -0.6 },
      sbircia: { giu: 0.62 - 0.22 * Math.min(1, k * 3) - 0.4 * Math.max(0, (k - 0.75) * 4), ox: Math.sin(k * 9) * 0.9, oy: 0.4, alza: 0.2, cs: 1, cd: 1 },
      guarda: { ox: g * 0.95 + Math.sin(k * 6) * (g ? 0.05 : 0.8), gira: g * 0.7 + Math.sin(k * 6) * (g ? 0 : 0.35), alza: 0.05, cs: 0.8 },
    }
    Object.assign(this.corpo, { ox: 0, oy: 0, gira: 0, alza: 0, inclina: 0, sporge: 0, spalle: 0, cs: 0, cd: 0, tira: 0, su: 0, giu: 0 }, M[mossa])
  }

  /** la figura da mostrare adesso (0-15); intanto aggiorna `corpo` */
  ora(t: number, s: Situazione): number {
    this.muovi(t, s)
    const c = this.scegli(t, s)
    return c < LATO && s.lato ? c + LATO : c
  }

  private scegli(t: number, s: Situazione): number {
    if (s.assente) {
      Object.assign(this.corpo, { ox: 0, oy: 0, gira: 0.1, alza: -0.9, inclina: 0.08, sporge: 0, spalle: -0.6, tira: 0, apri: 1 })
      return CHIUSI
    }
    if (s.umore) {
      const b = this.battuta(t, s)
      this.recitaFinale(b.mossa, b.k, b.q, s)
      return b.f
    }
    this.finale = -1
    if (this.coda && t >= this.coda.da) {
      this.faccia = this.coda.faccia
      this.facciaDa = t
      this.facciaFino = t + this.coda.durata
      this.coda = null
    }
    if (t >= this.facciaDa && t < this.facciaFino) return this.faccia
    if (t < this.parlaFino) return Math.sin(t * 23) + Math.sin(t * 13.7) > -0.2 ? PARLA : CALMO
    if (t > this.battito) {
      if (t < this.battito + 0.13) return CHIUSI
      this.battito = t + (this.r() < 0.2 ? 0.14 : 1.8 + this.r() * 3.5)
    }
    // sospettoso quando fissa qualcuno, non a caso
    if (this.intento === 'giocatore' && this.caso > 0.55 && !s.lato && t - this.da > 0.35) return SOSPETTOSO
    return CALMO
  }
}

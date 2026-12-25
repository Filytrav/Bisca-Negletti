/**
 * I personaggi vivi: 16 figure in un atlante 4x4 (vedi strumenti/personaggi.py) e un piccolo "attore"
 * che decide cosa fanno. Niente grafica qui: solo tempi e scelte, così si può provare.
 *
 * L'attore non fa partire animazioni fatte: ha un'intenzione alla volta (guarda le sue carte, segue chi gioca,
 * ne tira su una e ci ripensa...) e dice dove vorrebbe avere occhi, testa e spalle. A portarceli pensano le molle.
 */
type P2 = [number, number]
export interface Vivo {
  /** centro della rotellina luminosa sul cappello (u, v), di fronte e di tre quarti */
  rotella?: [P2, P2]
  /** testa: centro e mezzi lati (u, v), di fronte e di tre quarti */
  viso: [[number, number, number, number], [number, number, number, number]]
  /** occhi: u del sinistro, u del destro, v, mezza larghezza */
  occhi: [[number, number, number, number], [number, number, number, number]]
  /** di tre quarti, se le mani non sono al solito posto: mani e punto dove stringono le carte */
  lato?: { mani: [P2, P2]; dita: [number, number, number] }
}
export const VIVI: Record<string, Vivo> = {
  'bot-facile': {
    rotella: [[0.499, 0.834], [0.524, 0.834]],
    viso: [[0.499, 0.62, 0.17, 0.22], [0.52, 0.62, 0.17, 0.22]],
    occhi: [[0.446, 0.553, 0.609, 0.026], [0.509, 0.6, 0.624, 0.02]],
  },
  'bot-medio': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.43, 0.566, 0.583, 0.027], [0.508, 0.628, 0.6, 0.023]],
  },
  'bot-bugiardo': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.55, 0.61, 0.17, 0.22]],
    occhi: [[0.447, 0.556, 0.613, 0.024], [0.52, 0.613, 0.6455, 0.022]],
  },
  'don-fiches': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.545, 0.61, 0.17, 0.22]],
    occhi: [[0.451, 0.549, 0.634, 0.022], [0.5105, 0.599, 0.6295, 0.021]],
  },
  'bot-prudente': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.55, 0.61, 0.17, 0.22]],
    occhi: [[0.433, 0.561, 0.611, 0.024], [0.519, 0.626, 0.624, 0.022]],
  },
  'bot-spericolato': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.56, 0.61, 0.17, 0.22]],
    occhi: [[0.44, 0.558, 0.582, 0.027], [0.5265, 0.63, 0.607, 0.024]],
  },
  'bot-difficile': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.45, 0.555, 0.6145, 0.022], [0.506, 0.601, 0.642, 0.02]],
  },
  a1: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.445, 0.56, 0.609, 0.026], [0.509, 0.615, 0.6105, 0.024]],
    // il suo foglio di tre quarti tiene le mani più al centro
    lato: { mani: [[0.455, 0.155], [0.645, 0.155]], dita: [0.565, 0.195, -0.05] },
  },
  a2: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.444, 0.563, 0.6275, 0.027], [0.505, 0.613, 0.6075, 0.026]],
  },
  a4: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.443, 0.563, 0.613, 0.024], [0.5105, 0.612, 0.632, 0.024]],
  },
  a6: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    // la benda sta ferma: il secondo occhio è fuori dal viso
    occhi: [[0.4505, 0.85, 0.6095, 0.02], [0.503, 0.85, 0.6345, 0.019]],
  },
  a5: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4395, 0.5625, 0.6275, 0.027], [0.5095, 0.6135, 0.6415, 0.026]],
  },
  a7: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.443, 0.564, 0.6255, 0.025], [0.532, 0.6305, 0.636, 0.023]],
  },
  a8: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4475, 0.5585, 0.5935, 0.024], [0.523, 0.6235, 0.6135, 0.022]],
  },
  a9: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.55, 0.61, 0.17, 0.22]],
    occhi: [[0.441, 0.562, 0.629, 0.025], [0.523, 0.6195, 0.637, 0.023]],
  },
  a10: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4395, 0.5605, 0.63, 0.026], [0.5155, 0.629, 0.625, 0.024]],
  },
  a11: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4395, 0.563, 0.6115, 0.026], [0.5005, 0.611, 0.624, 0.025]],
  },
  a12: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    // occhiali a specchio: niente pupille da muovere
    occhi: [[0.44, 0.56, 0.625, 0.001], [0.505, 0.6, 0.655, 0.001]],
  },
  a3: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4425, 0.559, 0.6, 0.024], [0.52, 0.621, 0.625, 0.022]],
  },
}

/** testa dei busti senza fogli (persone e bot non ancora ridisegnati): centro e mezzi lati (u, v) */
const VISO: [number, number, number, number] = [0.52, 0.62, 0.22, 0.26]
const VISI: Record<string, [number, number, number, number]> = {
  a11: [0.52, 0.62, 0.26, 0.3], a2: [0.52, 0.62, 0.25, 0.26], a3: [0.52, 0.64, 0.22, 0.28], a5: [0.52, 0.66, 0.26, 0.27], a6: [0.52, 0.59, 0.23, 0.27], a7: [0.48, 0.61, 0.25, 0.29], a8: [0.5, 0.59, 0.23, 0.26],
  'bot-bugiardo': [0.54, 0.63, 0.2, 0.25], 'bot-difficile': [0.5, 0.55, 0.19, 0.21], 'bot-facile': [0.5, 0.55, 0.19, 0.21], 'bot-medio': [0.5, 0.56, 0.19, 0.22], 'bot-spericolato': [0.54, 0.62, 0.21, 0.25], 'don-fiches': [0.5, 0.57, 0.15, 0.22],
}
export const visoDi = (id: string) => VIVI[id]?.viso[0] ?? VISI[id] ?? VISO

export const CALMO = 0, CHIUSI = 1, PARLA = 2, FELICE = 3, DELUSO = 4, SOSPETTOSO = 5
const LATO = 6
export const GIOCA = 12, PUGNO = 13, ESULTA = 14, DISPERATO = 15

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
type Mossa = 'fermo' | 'salta' | 'balla' | 'inchino' | 'batte' | 'trema' | 'crolla' | 'offeso' | 'sprofonda' | 'sbircia' | 'guarda'
/** faccia, secondi, movimento del corpo */
type Battuta = [faccia: number, dura: number, mossa: Mossa]
interface Finale {
  vince: Battuta[]
  perde: Battuta[]
}
const FINALI: Record<string, Finale> = {
  // Zio Lag se ne accorge in ritardo
  'bot-facile': {
    vince: [[CALMO, 0.9, 'fermo'], [ESULTA, 1.7, 'salta'], [FELICE, 1.6, 'balla'], [CHIUSI, 0.7, 'fermo']],
    perde: [[FELICE, 0.9, 'balla'], [CALMO, 0.8, 'fermo'], [DISPERATO, 1.7, 'crolla'], [DELUSO, 2, 'crolla']],
  },
  // Nonna Ping: due pugni sul tavolo e un balletto; se perde vi guarda male
  'bot-medio': {
    vince: [[PUGNO, 0.45, 'batte'], [ESULTA, 1.5, 'balla'], [FELICE, 1.5, 'inchino'], [FELICE, 1.4, 'balla']],
    perde: [[SOSPETTOSO, 1.7, 'offeso'], [PUGNO, 0.45, 'batte'], [DELUSO, 1.5, 'crolla'], [SOSPETTOSO, 1.4, 'guarda']],
  },
  'bot-difficile': {
    vince: [[SOSPETTOSO, 0.8, 'fermo'], [PUGNO, 0.45, 'batte'], [ESULTA, 1.6, 'fermo'], [FELICE, 2, 'inchino']],
    perde: [[CALMO, 0.6, 'fermo'], [DISPERATO, 1.6, 'trema'], [CHIUSI, 0.6, 'trema'], [SOSPETTOSO, 1.8, 'guarda']],
  },
  // Zia Cautela: "chi, io?"
  'bot-prudente': {
    vince: [[CALMO, 0.7, 'guarda'], [CHIUSI, 0.3, 'fermo'], [FELICE, 1.2, 'inchino'], [ESULTA, 1.3, 'salta'], [FELICE, 1.6, 'balla']],
    perde: [[CHIUSI, 0.9, 'crolla'], [DELUSO, 1.1, 'crolla'], [DELUSO, 0.9, 'sprofonda'], [CALMO, 1.7, 'sbircia'], [DELUSO, 1.2, 'crolla']],
  },
  // Don Frottola fa il signore, poi fa l'offeso
  'bot-bugiardo': {
    vince: [[FELICE, 1.5, 'inchino'], [SOSPETTOSO, 1, 'guarda'], [ESULTA, 1.3, 'balla'], [FELICE, 1.5, 'inchino']],
    perde: [[SOSPETTOSO, 1.6, 'offeso'], [PUGNO, 0.45, 'batte'], [DELUSO, 1.4, 'offeso'], [FELICE, 1.2, 'guarda']],
  },
  // Cugino All-In: tutto troppo
  'bot-spericolato': {
    vince: [[ESULTA, 1.5, 'salta'], [PUGNO, 0.4, 'batte'], [ESULTA, 1.5, 'balla'], [FELICE, 1, 'salta']],
    perde: [[PUGNO, 0.4, 'batte'], [DISPERATO, 1.5, 'trema'], [PUGNO, 0.4, 'batte'], [DISPERATO, 1.1, 'crolla'], [DELUSO, 1.3, 'crolla']],
  },
  'don-fiches': {
    vince: [[FELICE, 1.6, 'inchino'], [ESULTA, 1.2, 'fermo'], [FELICE, 1.8, 'inchino']],
    perde: [[CHIUSI, 0.8, 'crolla'], [DELUSO, 1.8, 'crolla'], [FELICE, 1.4, 'inchino']],
  },
}
/** gli avatar delle persone si dividono questi */
const VARI: Finale[] = [
  {
    vince: [[ESULTA, 1.6, 'salta'], [FELICE, 1.3, 'balla'], [PUGNO, 0.45, 'batte'], [ESULTA, 1.2, 'balla'], [FELICE, 1.3, 'inchino']],
    perde: [[DISPERATO, 1.6, 'crolla'], [DELUSO, 1.4, 'crolla'], [SOSPETTOSO, 1.3, 'offeso']],
  },
  {
    vince: [[PUGNO, 0.45, 'batte'], [ESULTA, 1.6, 'salta'], [FELICE, 1.8, 'balla'], [SOSPETTOSO, 0.9, 'guarda']],
    perde: [[CALMO, 0.7, 'fermo'], [DELUSO, 0.8, 'sprofonda'], [SOSPETTOSO, 1.6, 'sbircia'], [DISPERATO, 1.3, 'trema'], [DELUSO, 1.4, 'crolla']],
  },
  {
    vince: [[FELICE, 0.8, 'inchino'], [ESULTA, 1.8, 'balla'], [FELICE, 1.4, 'salta']],
    perde: [[PUGNO, 0.45, 'batte'], [DISPERATO, 1.5, 'trema'], [DELUSO, 1.7, 'offeso']],
  },
]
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
type Intento = 'riposo' | 'carte' | 'sceglie' | 'tavolo' | 'giocatore' | 'te' | 'sistema' | 'sbuffa'

/** il carattere: come si muove quando non sta giocando */
export interface Indole {
  /** quanto fa durare le cose (1 = normale, meno = irrequieto) */
  calma: number
  /** quello che fa più volentieri */
  ama: Intento
  /** quanto sta proteso verso il tavolo */
  sporge?: number
  /** Zio Lag: ogni tanto si blocca. Prof. Glitch: ogni tanto si scompone */
  vezzo?: 'lag' | 'glitch'
}
export const INDOLE: Record<string, Indole> = {
  'bot-facile': { calma: 1.5, ama: 'riposo', vezzo: 'lag' },
  'bot-medio': { calma: 0.85, ama: 'te' },
  'bot-difficile': { calma: 0.95, ama: 'carte', vezzo: 'glitch' },
  'bot-prudente': { calma: 1.35, ama: 'carte' },
  'bot-bugiardo': { calma: 1.05, ama: 'giocatore' },
  'bot-spericolato': { calma: 0.55, ama: 'tavolo', sporge: 0.12 },
  'don-fiches': { calma: 1.4, ama: 'te' },
}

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

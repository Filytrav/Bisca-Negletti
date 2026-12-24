/**
 * I personaggi vivi: 16 figure in un atlante 4x4 (vedi strumenti/personaggi.py) e un piccolo "attore"
 * che decide quale mostrare. Niente grafica qui: solo tempi e scelte, così si può provare.
 */
export const VIVI: Record<string, { /** centro della rotellina luminosa sul cappello (u, v), di fronte e di tre quarti */ rotella?: [[number, number], [number, number]] }> = {
  'bot-facile': { rotella: [[0.499, 0.834], [0.524, 0.834]] },
}

export const CALMO = 0, CHIUSI = 1, PARLA = 2, FELICE = 3, DELUSO = 4, SOSPETTOSO = 5
const LATO = 6
export const GIOCA = 12, PUGNO = 13, ESULTA = 14, DISPERATO = 15

export interface Situazione {
  /** seduto di lato: usa le facce di tre quarti */
  lato: boolean
  attivo: boolean
  assente: boolean
  umore: 'felice' | 'triste' | null
}

export class Attore {
  private facciaFino = -1
  private faccia = CALMO
  private parlaFino = -1
  private battito = 1.5
  private occhiata = 4
  private finale = -1
  private r: () => number
  constructor(r: () => number = Math.random) {
    this.r = r
  }

  /** mostra una figura per un po' */
  fai(faccia: number, t: number, durata: number) {
    this.faccia = faccia
    this.facciaFino = t + durata
  }
  gioca(t: number, lato: boolean) {
    // il braccio che cala la carta è disegnato di fronte: di lato basta che si sporga
    if (!lato) this.fai(this.r() < 0.2 ? PUGNO : GIOCA, t, 0.55)
    return this.faccia === PUGNO && !lato
  }
  contento(t: number) {
    const tanto = this.r() < 0.35
    this.fai(tanto ? ESULTA : FELICE, t, tanto ? 1.3 : 1.7)
  }
  deluso(t: number) {
    const tanto = this.r() < 0.25
    this.fai(tanto ? DISPERATO : DELUSO, t, tanto ? 1.4 : 1.8)
  }
  parla(t: number, durata: number) {
    this.parlaFino = t + durata
  }

  /** la figura da mostrare adesso (0-15) */
  ora(t: number, s: Situazione): number {
    const c = this.scegli(t, s)
    return c < LATO && s.lato ? c + LATO : c
  }

  private scegli(t: number, s: Situazione): number {
    if (s.assente) return CHIUSI
    if (s.umore) {
      if (this.finale < 0) this.finale = t
      // il gesto grande subito, poi ogni tanto
      const k = (t - this.finale) % 4.6
      return s.umore === 'felice' ? (k < 1.9 ? ESULTA : FELICE) : k < 2 ? DISPERATO : DELUSO
    }
    this.finale = -1
    if (t < this.facciaFino) return this.faccia
    if (t < this.parlaFino) return Math.sin(t * 23) + Math.sin(t * 13.7) > -0.2 ? PARLA : CALMO
    if (t > this.battito) {
      if (t < this.battito + 0.14) return CHIUSI
      this.battito = t + (this.r() < 0.2 ? 0.16 : 2 + this.r() * 3.5)
    }
    if (t > this.occhiata) {
      this.occhiata = t + 5 + this.r() * 7
      if (this.r() < (s.attivo ? 0.8 : 0.4)) this.fai(SOSPETTOSO, t, 0.9 + this.r() * 0.9)
    }
    return CALMO
  }
}

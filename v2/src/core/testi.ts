import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { AUTORE, BRAND, COME_E_NATA, CONTATTO, GRAZIE, RICOMPENSA } from '../tema'
import { CHANGELOG } from './changelog'
import { AGGIORNATA, CREDITI, PRIVACY, PRIVACY_IN_BREVE } from './pagine'

/**
 * I testi che si cambiano dal bancone: benvenuto, Novità, crediti e privacy. Nel database c'è solo quello che è diverso dai
 * testi del gioco (`bar/testi/<quale>`, JSON in una stringa); qui i due si mettono insieme. Restano sul dispositivo, per quando
 * manca la rete. Niente import di Firebase qui: li va a prendere online/testi.ts.
 */
export interface Blocco {
  id: string
  titolo: string
  testo: string
  /** file da leggere e scritta del tasto. Questi blocchi si cambiano ma non si tolgono: la licenza va mostrata */
  licenza?: [file: string, tasto: string]
}
/** com'è salvato un blocco: solo l'id se è quello del gioco, intero se è stato toccato o aggiunto */
type Salvato = { id: string; titolo?: string; testo?: string }
interface Pagina {
  blocchi?: Salvato[]
  /** blocchi del gioco tolti apposta */
  tolti?: string[]
}
export interface Grazie {
  nome: string
  per?: string
  ritratto?: string
}
export interface CreditiSalvati extends Pagina {
  autore?: string
  contatto?: string
  ricompensa?: string
  nata?: string
  /** la riga sotto ai manifesti, per tutti gli altri */
  coda?: string
  grazie?: Grazie[]
}
export interface PrivacySalvata extends Pagina {
  breve?: string
  /** quando è stata cambiata dal bancone (ms) */
  il?: number
}
export interface Versione {
  v: string
  date: string
  items: string[]
}
export interface Testi {
  crediti: CreditiSalvati | null
  privacy: PrivacySalvata | null
  novita: Versione[] | null
  benvenuto: { titolo?: string; testo?: string } | null
}
export type Quale = keyof Testi

export const useTesti = create<Testi>()(persist((): Testi => ({ crediti: null, privacy: null, novita: null, benvenuto: null }), { name: 'bisca-negletti:testi' }))

const str = (x: unknown, max = 6000) => (typeof x === 'string' ? x.slice(0, max) : undefined)
const lista = (x: unknown) => (Array.isArray(x) ? (x as Record<string, unknown>[]).filter((y) => y && typeof y === 'object') : [])
/** toglie le voci vuote: quello che manca resta com'è nel gioco */
const pieni = <T extends object>(x: T) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T
/** quello che arriva dal database si ricontrolla, come in core/bar.ts: scritto male = i testi del gioco */
export function leggiTesto(quale: Quale, json: unknown): Testi[Quale] {
  let x: unknown
  try {
    x = typeof json === 'string' ? JSON.parse(json) : null
  } catch {
    return null
  }
  if (!x || typeof x !== 'object') return null
  if (quale === 'novita') {
    const l = lista(x).flatMap((c) => (c.v && Array.isArray(c.items) ? [{ v: String(c.v).slice(0, 12), date: str(c.date, 20) ?? '', items: c.items.flatMap((i) => (typeof i === 'string' && i ? [i] : [])) }] : []))
    return l.length ? l : null
  }
  const o = x as Record<string, unknown>
  if (quale === 'benvenuto') return pieni({ titolo: str(o.titolo, 40), testo: str(o.testo, 600) })
  const pagina: Pagina = {
    blocchi: Array.isArray(o.blocchi) ? lista(o.blocchi).flatMap((b) => (typeof b.id === 'string' ? [pieni({ id: b.id, titolo: str(b.titolo, 80), testo: str(b.testo) })] : [])) : undefined,
    tolti: Array.isArray(o.tolti) ? o.tolti.filter((t) => typeof t === 'string') : undefined,
  }
  if (quale === 'privacy') return pieni({ ...pagina, breve: str(o.breve, 600), il: typeof o.il === 'number' ? o.il : undefined })
  return pieni({
    ...pagina,
    autore: str(o.autore, 60),
    contatto: str(o.contatto, 80),
    ricompensa: str(o.ricompensa, 60),
    nata: str(o.nata, 1200),
    coda: str(o.coda, 300),
    grazie: Array.isArray(o.grazie) ? lista(o.grazie).flatMap((g) => (str(g.nome) ? [pieni({ nome: str(g.nome, 60)!, per: str(g.per, 120), ritratto: str(g.ritratto, 20) })] : [])) : undefined,
  })
}

/** I blocchi da mostrare: l'ordine del bancone, e quelli nuovi del gioco al posto loro, dopo il blocco che li precede. */
export function blocchiDi(base: Blocco[], p: Pagina | null): Blocco[] {
  if (!p?.blocchi) return base
  const out = p.blocchi.flatMap((b): Blocco[] => {
    const suo = base.find((x) => x.id === b.id)
    if (suo) return [{ ...suo, titolo: b.titolo ?? suo.titolo, testo: b.testo ?? suo.testo }]
    return b.titolo !== undefined || b.testo ? [{ id: b.id, titolo: b.titolo ?? '', testo: b.testo ?? '' }] : []
  })
  base.forEach((b, i) => {
    if (out.some((x) => x.id === b.id) || (!b.licenza && p.tolti?.includes(b.id))) return
    const prima = i ? out.findIndex((x) => x.id === base[i - 1].id) : -1
    out.splice(i && prima < 0 ? out.length : prima + 1, 0, b)
  })
  return out
}
/** da salvare: quello che è rimasto uguale si scrive solo per nome. Niente se è tutto com'era */
export function comprimi(base: Blocco[], ora: Blocco[]): Pagina {
  const uguale = (a: Blocco, b?: Blocco) => !!b && a.titolo === b.titolo && a.testo === b.testo
  if (ora.length === base.length && ora.every((b, i) => b.id === base[i].id && uguale(b, base[i]))) return {}
  const tolti = base.filter((b) => !ora.some((x) => x.id === b.id)).map((b) => b.id)
  return { blocchi: ora.map((b) => (uguale(b, base.find((x) => x.id === b.id)) ? { id: b.id } : { id: b.id, titolo: b.titolo, testo: b.testo })), ...(tolti.length ? { tolti } : {}) }
}

const CODA = `E a tutti i ${BRAND.gruppo}, che lo provano, lo rompono e tornano al tavolo.`
export const creditiDi = (c: CreditiSalvati | null) => ({
  autore: c?.autore ?? AUTORE,
  contatto: c?.contatto ?? CONTATTO,
  ricompensa: c?.ricompensa ?? RICOMPENSA,
  nata: c?.nata ?? COME_E_NATA,
  coda: c?.coda ?? CODA,
  grazie: c?.grazie ?? (GRAZIE as Grazie[]),
  blocchi: blocchiDi(CREDITI, c),
})
export const privacyDi = (p: PrivacySalvata | null) => ({
  breve: p?.breve ?? PRIVACY_IN_BREVE,
  aggiornata: p?.il ? new Date(p.il).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : AGGIORNATA,
  blocchi: blocchiDi(PRIVACY, p),
})
const numeri = (v: string) => v.split('.').map(Number)
/** la versione più nuova prima */
const piuNuova = (a: Versione, b: Versione) => {
  const x = numeri(a.v), y = numeri(b.v)
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (y[i] || 0) - (x[i] || 0)
  return 0
}
/** Le Novità del gioco con quelle scritte dal bancone: stesso numero = vale quella del bancone, le altre vanno al posto loro. */
export function novitaDi(mie: Versione[] | null): Versione[] {
  const sue = CHANGELOG.map((c) => ({ ...c, v: String(c.v) }))
  if (!mie?.length) return sue
  const nuove = mie.filter((m) => !sue.some((c) => c.v === m.v)).sort(piuNuova)
  const out = sue.map((c) => mie.find((m) => m.v === c.v) ?? c)
  for (const n of nuove) {
    const i = out.findIndex((c) => piuNuova(n, c) <= 0)
    out.splice(i < 0 ? out.length : i, 0, n)
  }
  return out
}
export const benvenutoDi = (b: Testi['benvenuto']) => ({ titolo: b?.titolo || `Benvenuto, ${BRAND.uno}`, testo: b?.testo ?? '' })

/* ---------------- come si scrive ---------------- */
export type Pezzo = string | { b: Pezzo[] } | { a: string; href: string } | { manca: string }
export type Paragrafo = { p: Pezzo[] } | { ul: Pezzo[][] }

/** si aprono solo pagine web, email e pagine del gioco */
export const linkBuono = (h: string) => /^(https?:\/\/|mailto:)\S+$/i.test(h) || /^\/(?!\/)\S*$/.test(h)
const MANCA: Record<string, string> = { autore: 'nome e cognome', contatto: 'email' }
function pezzi(testo: string, valori: Record<string, string>): Pezzo[] {
  const out: Pezzo[] = []
  let da = 0
  for (const m of testo.matchAll(/\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|\{(gioco|autore|contatto|gruppo)\}/g)) {
    if (m.index > da) out.push(testo.slice(da, m.index))
    da = m.index + m[0].length
    if (m[1]) out.push({ b: pezzi(m[1], valori) })
    else if (m[2]) out.push(linkBuono(m[3]) ? { a: m[2], href: m[3] } : m[2])
    else {
      const v = valori[m[4]]
      out.push(!v ? { manca: MANCA[m[4]] ?? m[4] } : m[4] === 'contatto' ? { a: v, href: `mailto:${v}` } : v)
    }
  }
  if (da < testo.length) out.push(testo.slice(da))
  return out
}
/** il testo di un blocco, pronto da disegnare (ui/Testo.tsx) */
export function paragrafi(testo: string, valori: Record<string, string> = {}): Paragrafo[] {
  const out: Paragrafo[] = []
  let aCapo = true
  for (const riga of testo.split('\n').map((r) => r.trim())) {
    if (!riga) {
      aCapo = true
      continue
    }
    const punto = /^[-•]\s+(.*)$/.exec(riga), ultimo = out.at(-1)
    if (punto) {
      if (ultimo && 'ul' in ultimo && !aCapo) ultimo.ul.push(pezzi(punto[1], valori))
      else out.push({ ul: [pezzi(punto[1], valori)] })
    } else out.push({ p: pezzi(riga, valori) })
    aCapo = false
  }
  return out
}
/** i nomi tra graffe che si possono usare nei testi */
export const valoriDi = (c: { autore: string; contatto: string }) => ({ gioco: BRAND.siteName, gruppo: BRAND.gruppo, autore: c.autore, contatto: c.contatto })

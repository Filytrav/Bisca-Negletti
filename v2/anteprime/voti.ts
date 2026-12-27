import { create } from 'zustand'

/** I voti di Filippo: restano nella pagina (documento voti/filippo) e su questo dispositivo. */
export type Voto = 'si' | 'forse' | 'no'
export interface Scelta { nome: string; voto?: Voto; nota?: string }
interface Stato { v: Record<string, Scelta>; stato: 'carico' | 'pronto' | 'solo-qui' }
const LS = 'bisca:idee2'
const leggi = (): Record<string, Scelta> => { try { return JSON.parse(localStorage.getItem(LS) ?? '{}') } catch { return {} } }
export const useVoti = create<Stato>(() => ({ v: leggi(), stato: 'carico' }))

interface Doc { get: () => Promise<{ exists: boolean; metadata?: { fromCache?: boolean }; data: () => { idee?: Record<string, Scelta> } }>; set: (v: unknown) => Promise<unknown> }
let doc: Doc | null = null, corre = false, ancora = false
async function salva() {
  try { localStorage.setItem(LS, JSON.stringify(useVoti.getState().v)) } catch { /* senza memoria locale resta quella della pagina */ }
  if (!doc) return
  if (corre) return void (ancora = true)
  corre = true
  try { await doc.set({ idee: useVoti.getState().v }); useVoti.setState({ stato: 'pronto' }) } catch { useVoti.setState({ stato: 'solo-qui' }) }
  corre = false
  if (ancora) { ancora = false; void salva() }
}
export function vota(n: number, nome: string, x: Partial<Scelta>) {
  const v = useVoti.getState().v
  useVoti.setState({ v: { ...v, [n]: { ...v[n], ...x, nome } } })
  void salva()
}
export async function apriVoti() {
  const claude = (window as unknown as { claude?: { use?: (n: string) => Promise<{ doc: (p: string) => Doc } | null> } }).claude
  const db = await claude?.use?.('db').catch(() => null)
  if (!db) return useVoti.setState({ stato: 'solo-qui' })
  const d = db.doc('voti/filippo')
  try {
    const s = await d.get()
    // senza rete non si sa se ci sono già voti: prima di scrivere si riprova
    if (!s.exists && s.metadata?.fromCache) return void setTimeout(apriVoti, 3000)
    // quello votato qui vince, il resto arriva da dove aveva votato prima
    if (s.exists) useVoti.setState((x) => ({ v: { ...s.data().idee, ...x.v } }))
    doc = d
    useVoti.setState({ stato: 'pronto' })
    if (Object.keys(useVoti.getState().v).length) void salva()
  } catch { useVoti.setState({ stato: 'solo-qui' }) }
}

/**
 * "Entra con Discord", dal sito e da dentro Discord. Le chiavi segrete stanno su Cloudflare (functions/api/token.js):
 * qui arriva solo chi è entrato. Che account della Bisca apre lo decide src/online/conDiscord.ts.
 */
import { create } from 'zustand'
import { inDiscord } from './dove'

const env = import.meta.env
export const CLIENT = env.VITE_DISCORD_CLIENT_ID as string | undefined
/** dove rispondono le funzioni: dentro Discord e sul sito di Cloudflare è lo stesso indirizzo del gioco */
const SERVER = ((env.VITE_DISCORD_SERVER as string | undefined) ?? '').replace(/\/$/, '')
/** dal sito si può entrare con Discord? L'app per Windows no: la pagina di Discord non saprebbe come tornarci */
export const discordQui = !!CLIENT && (inDiscord || (!!SERVER && typeof location !== 'undefined' && location.protocol.startsWith('http')))

export interface ChiDiscord {
  id: string
  nome: string
  /** permette di scrivere nel canale della crew (solo a chi è nel server) */
  tessera: string | null
}
const KEY = 'bisca-negletti:discord'
const letto = (): ChiDiscord | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

export const useDiscord = create<{
  chi: ChiDiscord | null
  /** appena tornati da Discord: apre l'account collegato, o lo si collega adesso. Non si salva da nessuna parte */
  chiave: string | null
  errore: string | null
}>(() => ({ chi: letto(), chiave: null, errore: null }))

export const nelCanale = () => !!useDiscord.getState().chi?.tessera

export const chiama = (cosa: string, init: RequestInit) => fetch(`${inDiscord ? '' : SERVER}/api/${cosa}`, init)

/** dal codice di Discord a chi è */
export async function presentati(code: string, torna?: string) {
  const r = await chiama('token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, ...(torna ? { torna } : {}) }) })
  if (!r.ok) throw new Error('Discord non ha confermato l’accesso: riprova')
  const d = (await r.json()) as ChiDiscord & { access_token: string; chiave: string }
  const chi = { id: d.id, nome: d.nome, tessera: d.tessera }
  try {
    localStorage.setItem(KEY, JSON.stringify(chi))
  } catch {
    /* spazio pieno: lo richiederà la prossima volta */
  }
  useDiscord.setState({ chi, chiave: d.chiave, errore: null })
  return d
}
export function dimenticaDiscord() {
  localStorage.removeItem(KEY)
  useDiscord.setState({ chi: null, chiave: null, errore: null })
}

export const PERMESSI = ['identify', 'guilds.members.read'] as const
const STATO = 'bisca-negletti:discord-andata'
const casa = () => `${location.origin}${location.pathname}`

/** Dal sito: si va sulla pagina di Discord, che poi rimanda qui con un codice. */
export function vaiADiscord(pagina = '#/profilo') {
  const segno = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  sessionStorage.setItem(STATO, JSON.stringify({ segno, pagina }))
  location.href = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: CLIENT!, response_type: 'code', redirect_uri: casa(), scope: PERMESSI.join(' '), state: segno, prompt: 'none' })}`
}

/** All'avvio: se si torna da Discord, si legge il codice e si pulisce l'indirizzo. */
export function tornaDaDiscord() {
  if (inDiscord || typeof location === 'undefined') return
  const q = new URLSearchParams(location.search)
  const code = q.get('code'), segno = q.get('state')
  const andata = sessionStorage.getItem(STATO)
  if (!segno || !andata) return
  sessionStorage.removeItem(STATO)
  const { segno: mio, pagina } = JSON.parse(andata) as { segno: string; pagina: string }
  history.replaceState(null, '', `${casa()}${pagina}`)
  // il segno non torna: la risposta non è di chi è partito da qui
  if (segno !== mio) return
  if (!code) return useDiscord.setState({ errore: q.get('error') === 'access_denied' ? 'Hai annullato l’accesso con Discord' : 'Discord non ha confermato l’accesso: riprova' })
  presentati(code, casa()).catch((e) => useDiscord.setState({ errore: (e as Error).message }))
}

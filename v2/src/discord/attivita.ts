/**
 * La Bisca come Attività di Discord (gira in una finestra dentro la chat).
 * Discord apre il gioco con ?frame_id=… nell'indirizzo: solo lì si carica il suo SDK, altrove questo file non fa nulla.
 * Le chiavi si mettono in VITE_DISCORD_CLIENT_ID (pubblica) e su Cloudflare (segrete, elenco in server/discord.js).
 */
import { create } from 'zustand'
import { useSettings } from '../core/settings'
import { firebaseEnabled } from '../online/config'
import { CLIENT, PERMESSI, presentati } from './accesso'
import { inDiscord } from './dove'
import type { DiscordSDK } from '@discord/embedded-app-sdk'

let sdk: DiscordSDK | null = null
/** l'SDK, quando chi gioca ha detto sì ai permessi */
let entrato: Promise<DiscordSDK> | null = null
/** vale finché la finestra è aperta, non si salva */
let permesso = ''

/** chi ha aperto la Bisca in questa stessa chiamata */
export const useChiamata = create<{ istanza: string | null; gente: { id: string; nome: string }[] }>(() => ({ istanza: null, gente: [] }))

/**
 * Dentro Discord ogni richiesta verso l'esterno passa dal suo proxy: questi sono gli indirizzi dell'online.
 * Gli stessi prefissi vanno scritti nel portale, in "URL Mappings" (elenco in docs/discord.md).
 */
const INDIRIZZI = [
  { prefix: '/fb-accesso', target: 'identitytoolkit.googleapis.com' },
  { prefix: '/fb-token', target: 'securetoken.googleapis.com' },
  { prefix: '/fb-profili', target: 'firestore.googleapis.com' },
  { prefix: '/fb-stanze/{server}', target: '{server}.europe-west1.firebasedatabase.app' },
]

/** Prepara Discord prima che il gioco parta. Se qualcosa non va, il gioco si apre lo stesso (contro i bot). */
export async function avviaDiscord() {
  if (!inDiscord || !CLIENT) return
  const m = await import('@discord/embedded-app-sdk')
  if (import.meta.env.VITE_DISCORD_FINTO) sdk = (await import('./finto')).discordFinto(m, CLIENT)
  else {
    m.patchUrlMappings(INDIRIZZI, { patchSrcAttributes: true })
    sdk = new m.DiscordSDK(CLIENT)
  }
  const d = sdk
  await d.ready()
  useChiamata.setState({ istanza: d.instanceId })
  // chi arriva da un invito trova nel link il codice della stanza
  const stanza = d.customId
  if (stanza && /^[A-Z0-9]{4,8}$/.test(stanza)) location.hash = `#/stanza/${stanza}`
  // la grafica 3D senza scheda video va a scatti: Discord sa accenderla
  d.commands.encourageHardwareAcceleration().catch(() => {})
  // i collegamenti esterni dentro Discord non si aprono da soli
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href^="http"]') as HTMLAnchorElement | null
    if (!a || a.origin === location.origin) return
    e.preventDefault()
    d.commands.openExternalLink({ url: a.href }).catch(() => {})
  })
  entrato = accedi(d, m.Events.ACTIVITY_INSTANCE_PARTICIPANTS_UPDATE)
  entrato.catch(() => {})
}

type Partecipanti = { participants: { id: string; username: string; global_name?: string | null; nickname?: string }[] }

/** Chi è, dal suo Discord: il nome (se nel gioco non se n'è ancora scelto uno), l'account collegato e chi altro c'è nella chiamata. */
async function accedi(d: DiscordSDK, evento: 'ACTIVITY_INSTANCE_PARTICIPANTS_UPDATE') {
  const { code } = await d.commands.authorize({ client_id: CLIENT!, response_type: 'code', state: '', prompt: 'none', scope: [...PERMESSI, 'rpc.activities.write'] })
  const chi = await presentati(code)
  permesso = chi.access_token
  await d.commands.authenticate({ access_token: chi.access_token })
  const nome = chi.nome.trim().slice(0, 16)
  if (nome && !useSettings.getState().nickname) useSettings.getState().set({ nickname: nome })
  const segna = ({ participants }: Partecipanti) => useChiamata.setState({ gente: participants.map((p) => ({ id: p.id, nome: p.nickname ?? p.global_name ?? p.username })) })
  // la crew nella chiamata serve solo per l'invito a sedersi: se Discord non la dice, pazienza
  d.subscribe(evento, segna as never).catch(() => {})
  d.commands.getActivityInstanceConnectedParticipants().then(segna as never, () => {})
  if (firebaseEnabled) await entraNellAccount(chi.chiave).catch(console.error)
  return d
}

/** l'account della Bisca collegato a questo Discord si apre da solo; se si è già entrati con un altro, resta quello */
async function entraNellAccount(chiave: string) {
  const [{ getFbAuth }, { entraConDiscord }] = await Promise.all([import('../online/firebase'), import('../online/conDiscord')])
  const a = getFbAuth()
  await a.authStateReady()
  if (a.currentUser && !a.currentUser.isAnonymous) return
  if (!(await entraConDiscord(chiave))) return
  const sync = await import('../online/sync')
  await sync.startSync()
  await sync.refreshAccount()
}

/** Invito nella chat di Discord. Restituisce false se non siamo in Discord. */
export async function invitaDiscord(testo: string, codice: string) {
  if (!sdk) return false
  await sdk.commands.shareLink({ message: testo.slice(0, 1000), custom_id: codice })
  return true
}

/** Lo stato sotto al nome ("Gioca a La Bisca dei Negletti"): lo scrive stato.ts. */
export async function statoInDiscord(activity: Record<string, unknown> | null) {
  const d = await entrato
  await d?.commands.setActivity({ activity: activity as never })
}

/** Una foto nella chat dov'è aperta la Bisca: sceglie chi gioca, nella finestra di Discord. */
export async function fotoInDiscord(foto: Blob) {
  const d = await entrato
  if (!d || !CLIENT) return false
  const f = new FormData()
  f.set('file', foto, 'momento.jpg')
  // la foto deve stare su Discord prima di poterla mostrare nella sua finestra: vale il permesso dato all'ingresso
  const r = await fetch(`https://discord.com/api/applications/${CLIENT}/attachment`, { method: 'POST', headers: { Authorization: `Bearer ${permesso}` }, body: f })
  if (!r.ok) return false
  const { attachment } = (await r.json()) as { attachment: { url: string } }
  await d.commands.openShareMomentDialog({ mediaUrl: attachment.url })
  return true
}

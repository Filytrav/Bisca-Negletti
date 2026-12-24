/**
 * La Bisca come Attività di Discord (gira in una finestra dentro la chat).
 * Discord apre il gioco con ?frame_id=… nell'indirizzo: solo lì si carica il suo SDK, altrove questo file non fa nulla.
 * Le chiavi si mettono in VITE_DISCORD_CLIENT_ID (pubblica) e, sul server, in DISCORD_CLIENT_SECRET (segreta).
 */
import { useSettings } from '../core/settings'
import type { DiscordSDK } from '@discord/embedded-app-sdk'

export const inDiscord = typeof location !== 'undefined' && new URLSearchParams(location.search).has('frame_id')

let sdk: DiscordSDK | null = null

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
  if (!inDiscord) return
  const id = import.meta.env.VITE_DISCORD_CLIENT_ID as string | undefined
  if (!id) return
  const { DiscordSDK, patchUrlMappings } = await import('@discord/embedded-app-sdk')
  patchUrlMappings(INDIRIZZI, { patchSrcAttributes: true })
  sdk = new DiscordSDK(id)
  await sdk.ready()
  // chi arriva da un invito trova nel link il codice della stanza
  const stanza = sdk.customId
  if (stanza && /^[A-Z0-9]{4,8}$/.test(stanza)) location.hash = `#/stanza/${stanza}`
  accedi(sdk, id).catch(() => {})
}

/** Nome preso da Discord, solo se nel gioco non se n'è ancora scelto uno. */
async function accedi(d: DiscordSDK, id: string) {
  const { code } = await d.commands.authorize({ client_id: id, response_type: 'code', state: '', prompt: 'none', scope: ['identify'] })
  const r = await fetch('/api/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })
  if (!r.ok) return
  const { access_token } = (await r.json()) as { access_token: string }
  const chi = await d.commands.authenticate({ access_token })
  const nome = (chi?.user.global_name ?? chi?.user.username ?? '').trim().slice(0, 16)
  if (nome && !useSettings.getState().nickname) useSettings.getState().set({ nickname: nome })
}

/** Invito nella chat di Discord. Restituisce false se non siamo in Discord. */
export async function invitaDiscord(testo: string, codice: string) {
  if (!sdk) return false
  await sdk.commands.shareLink({ message: testo.slice(0, 1000), custom_id: codice })
  return true
}

import type * as SDK from '@discord/embedded-app-sdk'

/**
 * Discord finto, solo per le prove (VITE_DISCORD_FINTO, vedi strumenti/discord). Nell'indirizzo:
 *   ?frame_id=x&io=<id>&gente=<id>:<nome>,<id>:<nome>&istanza=<id>&invito=<codice stanza>
 * Quello che il gioco chiede a Discord resta scritto in window.__discord.
 */
export function discordFinto(m: typeof SDK, client: string) {
  const q = new URLSearchParams(location.search)
  const gente = (q.get('gente') ?? '1:Filippo').split(',').map((x) => x.split(':')).map(([id, nome]) => ({ id, username: nome.toLowerCase(), global_name: nome, discriminator: '0', bot: false, flags: 0 }))
  const io = q.get('io') ?? gente[0].id
  const detto: [string, unknown][] = []
  ;(window as unknown as { __discord: typeof detto }).__discord = detto
  const d = new m.DiscordSDKMock(client, '10', '20', null)
  const segna = <T,>(nome: string, torna: T) => async (x: unknown) => (detto.push([nome, x]), torna)
  d._updateCommandMocks({
    authorize: segna('authorize', { code: `finto-${io}` }),
    authenticate: segna('authenticate', {}),
    setActivity: segna('setActivity', {}),
    shareLink: segna('shareLink', { success: true, didCopyLink: false, didSendMessage: true }),
    openExternalLink: segna('openExternalLink', { opened: true }),
    openShareMomentDialog: segna('openShareMomentDialog', null),
    encourageHardwareAcceleration: segna('encourageHardwareAcceleration', { enabled: true }),
    getActivityInstanceConnectedParticipants: segna('participants', { participants: gente }),
  } as never)
  return Object.assign(Object.create(d), { instanceId: q.get('istanza') ?? 'prova', customId: q.get('invito'), ready: async () => {} }) as unknown as SDK.DiscordSDK
}

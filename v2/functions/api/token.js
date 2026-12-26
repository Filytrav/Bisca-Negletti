// POST /api/token {code, torna?}. Scambia il codice di Discord e dice al gioco chi è entrato:
//   access_token  serve solo dentro Discord, per l'SDK
//   nome, id      come si chiama su Discord
//   chiave        apre l'account della Bisca collegato a questo Discord (vedi src/online/conDiscord.ts); è sempre la stessa per la stessa persona
//   tessera       solo per chi è nel server della crew: permette di scrivere nel canale
import { api, faiTessera, firma, risposta } from '../../server/discord.js'

export const onRequestOptions = ({ request, env }) => risposta(request, env, {})

export async function onRequestPost({ request, env }) {
  const di = (dati, status) => risposta(request, env, dati, status)
  const { code, torna } = await request.json().catch(() => ({}))
  if (typeof code !== 'string' || !code || code.length > 200) return di({ error: 'codice mancante' }, 400)
  const r = await fetch(`${api(env)}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
      // dal sito Discord vuole di nuovo l'indirizzo a cui è tornato; dentro Discord non c'è
      ...(typeof torna === 'string' && torna ? { redirect_uri: torna } : {}),
    }),
  })
  if (!r.ok) return di({ error: 'accesso rifiutato' }, 401)
  const { access_token } = await r.json()
  const mio = { headers: { Authorization: `Bearer ${access_token}` } }
  const chi = await fetch(`${api(env)}/users/@me`, mio)
  if (!chi.ok) return di({ error: 'Discord non dice chi sei' }, 401)
  const u = await chi.json()
  const dentro = env.DISCORD_GUILD_ID ? (await fetch(`${api(env)}/users/@me/guilds/${env.DISCORD_GUILD_ID}/member`, mio)).ok : false
  return di({
    access_token,
    id: u.id,
    nome: u.global_name ?? u.username ?? '',
    chiave: await firma(env, `account:${u.id}`),
    tessera: dentro && env.DISCORD_WEBHOOK ? await faiTessera(env, u.id) : null,
  })
}

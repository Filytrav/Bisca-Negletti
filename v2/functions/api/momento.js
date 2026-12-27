// POST /api/momento?frase=… con dentro la foto (JPEG): la manda nel canale della crew.
import { giaFatto, leggiTessera, pulito, risposta, scrivi } from '../../server/discord.js'

export const onRequestOptions = ({ request, env }) => risposta(request, env, {})

const MAX = 3_000_000

export async function onRequestPost({ request, env }) {
  const di = (dati, status) => risposta(request, env, dati, status)
  if (!env.DISCORD_WEBHOOK) return di({ error: 'canale non collegato' }, 503)
  const chi = await leggiTessera(env, (request.headers.get('Authorization') ?? '').replace(/^Bearer /, ''))
  if (!chi) return di({ error: 'serve l’accesso con Discord' }, 401)
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX) return di({ error: 'foto troppo grande' }, 413)
  const foto = await request.arrayBuffer()
  const b = new Uint8Array(foto)
  if (foto.byteLength > MAX) return di({ error: 'foto troppo grande' }, 413)
  if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return di({ error: 'non è una foto' }, 400)
  if (await giaFatto(`momento:${chi}`, 15)) return di({ error: 'piano: una foto ogni quindici secondi' }, 429)
  const frase = pulito(new URL(request.url).searchParams.get('frase'), 160)
  return (await scrivi(env, frase ? { content: frase } : {}, new Blob([foto], { type: 'image/jpeg' }))) ? di({ ok: true }) : di({ error: 'Discord non ha preso la foto' }, 502)
}

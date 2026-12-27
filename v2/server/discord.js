// Pezzi in comune delle funzioni per Discord (functions/api). Girano su Cloudflare Pages, le chiavi stanno nelle sue impostazioni:
//   DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET   l'app creata su Discord
//   BISCA_CHIAVE                               una frase lunga a caso, inventata una volta e mai cambiata
//   DISCORD_GUILD_ID                           il server della crew: solo chi ne fa parte scrive nel canale
//   DISCORD_WEBHOOK                            l'indirizzo del webhook del canale dei risultati
//   SITO                                       da dove si può chiamare, oltre che da Discord (es. https://filytrav.github.io)
const testo = new TextEncoder()
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')

/** indirizzo di Discord; nelle prove è un Discord finto sul proprio computer */
export const api = (env) => env.DISCORD_API ?? 'https://discord.com/api'

/** firma che solo questo server sa fare */
export async function firma(env, cosa) {
  if (!env.BISCA_CHIAVE || env.BISCA_CHIAVE.length < 24) throw new Error('BISCA_CHIAVE manca o è troppo corta')
  const k = await crypto.subtle.importKey('raw', testo.encode(env.BISCA_CHIAVE), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', k, testo.encode(cosa)))
}

/** la tessera della crew: chi è (id di Discord) e fino a quando vale, firmati */
const DURATA = 60 * 24 * 3600_000
export async function faiTessera(env, id, ora = Date.now()) {
  const corpo = `${id}.${(ora + DURATA).toString(36)}`
  return `${corpo}.${await firma(env, `tessera:${corpo}`)}`
}
export async function leggiTessera(env, tessera, ora = Date.now()) {
  const [id, scade, f] = String(tessera ?? '').split('.')
  if (!id || !scade || !f || !(parseInt(scade, 36) > ora)) return null
  const vera = await firma(env, `tessera:${id}.${scade}`)
  // confronto a tempo costante: non si indovina una lettera alla volta
  let diversi = vera.length ^ f.length
  for (let i = 0; i < vera.length; i++) diversi |= vera.charCodeAt(i) ^ (f.charCodeAt(i) || 0)
  return diversi ? null : id
}

/** Risposta JSON, leggibile dal sito del gioco (dentro Discord la pagina e le funzioni hanno lo stesso indirizzo). */
export function risposta(request, env, dati, status = 200) {
  const da = request.headers.get('Origin')
  const ok = da && String(env.SITO ?? '').split(',').map((x) => x.trim()).includes(da)
  return Response.json(dati, { status, headers: { Vary: 'Origin', 'Cache-Control': 'no-store', ...(ok ? { 'Access-Control-Allow-Origin': da, 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400' } : {}) } })
}

/** nomi e frasi arrivano dai giocatori: corti, su una riga, e senza menzioni o formattazione di Discord */
export const pulito = (x, max = 24) => Array.from(String(x ?? '').replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('').replace(/[\\*_~`|>#[\]()<@:]/g, (c) => `\\${c}`)

/** Scrive nel canale. Restituisce true se Discord ha accettato. */
export async function scrivi(env, messaggio, file) {
  const corpo = { username: 'La Bisca', ...messaggio, allowed_mentions: { parse: [] } }
  let init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }
  if (file) {
    const f = new FormData()
    f.set('payload_json', JSON.stringify(corpo))
    f.set('files[0]', file, 'momento.jpg')
    init = { method: 'POST', body: f }
  }
  return (await fetch(env.DISCORD_WEBHOOK, init)).ok
}

/** Una cosa sola per volta: la stessa chiave non passa due volte in dieci minuti, e chi scrive aspetta qualche secondo. */
export async function giaFatto(chiave, secondi) {
  const memoria = globalThis.caches?.default
  if (!memoria) return false
  const k = new Request(`https://bisca.invalid/${encodeURIComponent(chiave)}`)
  if (await memoria.match(k)) return true
  await memoria.put(k, new Response('1', { headers: { 'Cache-Control': `max-age=${secondi}` } }))
  return false
}

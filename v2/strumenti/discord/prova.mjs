// Discord finto sul proprio computer: serve il gioco, fa girare le funzioni vere di functions/api e risponde al posto di Discord.
//   npx firebase-tools@14 emulators:start --project demo-bisca        (da v2/firebase)
//   sh strumenti/discord/costruisci.sh && node strumenti/discord/prova.mjs
// Poi: http://localhost:5190/?frame_id=x&io=1&gente=1:Filippo,2:Zanna&istanza=sera   (stessa istanza = stessa chiamata)
// Quello che finirebbe nel canale si legge su http://localhost:5190/finto/canale
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import * as token from '../../functions/api/token.js'
import * as risultato from '../../functions/api/risultato.js'
import * as momento from '../../functions/api/momento.js'

const PORTA = Number(process.env.PORTA ?? 5190), SITO = process.argv[2] ?? '/tmp/discord/sito'
const io = `http://127.0.0.1:${PORTA}`
const env = { DISCORD_API: `${io}/finto`, DISCORD_CLIENT_ID: '123456789012345678', DISCORD_CLIENT_SECRET: 'finto', BISCA_CHIAVE: 'chiave-finta-solo-per-le-prove-locali', DISCORD_GUILD_ID: '10', DISCORD_WEBHOOK: `${io}/finto/canale`, SITO: 'http://localhost:5191' }
const API = { token, risultato, momento }
const NOMI = { 1: 'Filippo', 2: 'Zanna', 3: 'Bea' }
const canale = []
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.webmanifest': 'application/json' }

async function finto(p, req) {
  if (p === '/finto/oauth2/token') {
    const f = new URLSearchParams(await req.text())
    const id = /^finto-(\d+)$/.exec(f.get('code'))?.[1]
    return id && f.get('client_secret') === 'finto' ? Response.json({ access_token: `perm-${id}` }) : Response.json({}, { status: 400 })
  }
  const id = (req.headers.get('Authorization') ?? '').replace('Bearer perm-', '')
  if (p === '/finto/users/@me') return Response.json({ id, username: NOMI[id]?.toLowerCase(), global_name: NOMI[id] ?? `Amico ${id.slice(-3)}` })
  // il 3 non è nel server della crew
  if (p === '/finto/users/@me/guilds/10/member') return new Response('{}', { status: id === '3' ? 404 : 200 })
  if (p === '/finto/canale') {
    if (req.method === 'GET') return Response.json(canale)
    if ((req.headers.get('Content-Type') ?? '').includes('json')) canale.push(await req.json())
    else {
      const f = await req.formData(), foto = f.get('files[0]')
      canale.push({ ...JSON.parse(f.get('payload_json')), foto: Buffer.from(await foto.arrayBuffer()).toString('base64') })
    }
    return new Response(null, { status: 204 })
  }
  return new Response('', { status: 404 })
}

createServer(async (q, s) => {
  const url = new URL(q.url, io), p = decodeURIComponent(url.pathname)
  let r
  try {
    const corpo = ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(await q.toArray())
    const req = new Request(url, { method: q.method, headers: q.headers, body: corpo })
    if (p.startsWith('/finto/')) r = await finto(p, req)
    else if (p.startsWith('/api/')) {
      const f = API[p.slice(5)]
      const fn = q.method === 'OPTIONS' ? f?.onRequestOptions : q.method === 'POST' ? f?.onRequestPost : null
      r = fn ? await fn({ request: req, env }) : new Response('', { status: 404 })
    } else {
      const f = normalize(join(SITO, p === '/' ? 'index.html' : p))
      r = f.startsWith(SITO) ? new Response(await readFile(f), { headers: { 'Content-Type': TIPI[extname(f)] ?? 'application/octet-stream' } }) : new Response('', { status: 403 })
    }
  } catch (e) {
    r = new Response(String(e), { status: e.code === 'ENOENT' ? 404 : 500 })
  }
  s.writeHead(r.status, Object.fromEntries(r.headers))
  s.end(Buffer.from(await r.arrayBuffer()))
}).listen(PORTA, () => console.log(`Discord finto su http://localhost:${PORTA}`))

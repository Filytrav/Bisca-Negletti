// Cloudflare Pages: risponde a POST /api/token. Scambia il codice di Discord con il permesso di leggere nome e avatar.
// Le chiavi stanno nelle impostazioni del progetto (DISCORD_CLIENT_ID e DISCORD_CLIENT_SECRET), mai nel codice.
export async function onRequestPost({ request, env }) {
  const { code } = await request.json().catch(() => ({}))
  if (typeof code !== 'string' || !code || code.length > 200) return Response.json({ error: 'codice mancante' }, { status: 400 })
  const r = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
    }),
  })
  if (!r.ok) return Response.json({ error: 'accesso rifiutato' }, { status: 401 })
  const { access_token } = await r.json()
  return Response.json({ access_token })
}

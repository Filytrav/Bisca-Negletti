// POST /api/risultato: scrive nel canale della crew come è finita una partita, una serata o un torneo.
import { giaFatto, leggiTessera, pulito, risposta, scrivi } from '../../server/discord.js'

export const onRequestOptions = ({ request, env }) => risposta(request, env, {})

const POSTI = ['🥇', '🥈', '🥉']

/** il messaggio, dai dati mandati da chi ospitava */
export function messaggio({ titolo, tipo, giocatori }) {
  const lista = (Array.isArray(giocatori) ? giocatori : []).slice(0, 16).map((g) => ({ nome: pulito(g?.nome) || 'Uno', punti: Number.isFinite(g?.punti) ? Math.round(g.punti * 10) / 10 : null, vince: !!g?.vince }))
  const vince = lista.filter((g) => g.vince).map((g) => `**${g.nome}**`)
  const nomi = vince.length > 1 ? `${vince.slice(0, -1).join(', ')} e ${vince.at(-1)}` : vince[0]
  const cosa = pulito(titolo, 60)
  const frase = !vince.length ? `Pari a ${cosa}.` : tipo === 'partita' ? `${nomi} ${vince.length > 1 ? 'vincono' : 'vince'} a ${cosa}.` : `${nomi} si ${vince.length > 1 ? 'prendono' : 'prende'} ${cosa}.`
  const ordine = [...lista].sort((a, b) => Number(b.vince) - Number(a.vince) || (b.punti ?? 0) - (a.punti ?? 0))
  const conPunti = lista.some((g) => g.punti !== null)
  return {
    embeds: [{
      color: 0xd9a441,
      description: `${frase}${conPunti && lista.length > 1 ? `\n\n${ordine.map((g, i) => `${tipo === 'partita' ? (g.vince ? '🏆' : '▫️') : (POSTI[i] ?? '▫️')} ${g.nome} · ${String(g.punti ?? 0).replace('.', ',')}`).join('\n')}` : ''}`,
    }],
  }
}

export async function onRequestPost({ request, env }) {
  const di = (dati, status) => risposta(request, env, dati, status)
  if (!env.DISCORD_WEBHOOK) return di({ error: 'canale non collegato' }, 503)
  const d = await request.json().catch(() => null)
  const chi = await leggiTessera(env, d?.tessera)
  if (!chi) return di({ error: 'serve l’accesso con Discord' }, 401)
  if (!d.titolo || !['partita', 'serata', 'torneo'].includes(d.tipo) || !Array.isArray(d.giocatori) || d.giocatori.length < 2) return di({ error: 'risultato incompleto' }, 400)
  if (await giaFatto(`risultato:${String(d.chiave).slice(0, 60)}`, 600)) return di({ ok: true, gia: true })
  return (await scrivi(env, messaggio(d))) ? di({ ok: true }) : di({ error: 'Discord non ha preso il messaggio' }, 502)
}

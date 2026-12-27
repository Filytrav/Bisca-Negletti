import { describe, expect, it, vi } from 'vitest'
// @ts-expect-error funzioni di Cloudflare, in JavaScript
import { faiTessera, firma, leggiTessera, pulito } from '../../server/discord.js'
// @ts-expect-error idem
import { messaggio, onRequestPost } from '../../functions/api/risultato.js'
// @ts-expect-error idem
import { onRequestPost as token } from '../../functions/api/token.js'
vi.mock('../online/firebase', () => ({ firebaseEnabled: false }))
import { apriAccount, chiudiAccount } from '../online/conDiscord'
import { cheFare, codiceDi } from '../online/tavoloChiamata'
import { scheda } from './stato'

const env = { BISCA_CHIAVE: 'una frase lunga inventata per le prove', DISCORD_WEBHOOK: 'https://canale.invalid', DISCORD_API: 'https://discord.invalid', DISCORD_GUILD_ID: '10' }

describe('Discord, le funzioni sul server', () => {
  it('la tessera vale solo se l’ha fatta il server, e scade', async () => {
    const t = await faiTessera(env, '42')
    expect(await leggiTessera(env, t)).toBe('42')
    expect(await leggiTessera(env, t.replace('42.', '43.'))).toBeNull()
    expect(await leggiTessera({ ...env, BISCA_CHIAVE: 'un’altra frase lunga per le prove' }, t)).toBeNull()
    expect(await leggiTessera(env, t, Date.now() + 61 * 24 * 3600_000)).toBeNull()
    expect(await leggiTessera(env, undefined)).toBeNull()
  })
  it('senza una chiave seria non firma niente', async () => {
    await expect(firma({ BISCA_CHIAVE: 'corta' }, 'x')).rejects.toThrow()
  })
  it('i nomi non possono chiamare nessuno né scrivere in grassetto', () => {
    expect(pulito('@everyone **ciao**\nriga')).toBe('\\@everyone \\*\\*ciao\\*\\* riga')
    expect(pulito('<@123>')).toBe('\\<\\@123\\>')
  })
  it('racconta chi ha vinto, anche in coppia e in parità', () => {
    const g = (nome: string, punti: number, vince = false) => ({ nome, punti, vince })
    expect(messaggio({ tipo: 'partita', titolo: 'Scopa', giocatori: [g('Ada', 7), g('Bea', 11, true)] }).embeds[0].description).toBe('**Bea** vince a Scopa.\n\n🏆 Bea · 11\n▫️ Ada · 7')
    expect(messaggio({ tipo: 'partita', titolo: 'Briscola', giocatori: [g('Ada', 70, true), g('Bea', 50), g('Ciro', 70, true), g('Dan', 50)] }).embeds[0].description).toMatch(/^\*\*Ada e Ciro\*\*|^\*\*Ada\*\* e \*\*Ciro\*\* vincono a Briscola\./)
    expect(messaggio({ tipo: 'partita', titolo: 'Dama', giocatori: [g('Ada', 1), g('Bea', 1)] }).embeds[0].description).toMatch(/^Pari a Dama\./)
    expect(messaggio({ tipo: 'serata', titolo: 'Venerdì', giocatori: [g('Ada', 3, true), g('Bea', 1)] }).embeds[0].description).toBe('**Ada** si prende Venerdì.\n\n🥇 Ada · 3\n🥈 Bea · 1')
  })
  it('chi non ha la tessera non scrive nel canale', async () => {
    const vai = (d: unknown) => onRequestPost({ env, request: new Request('https://x.invalid/api/risultato', { method: 'POST', body: JSON.stringify(d) }) })
    const fetchFinto = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchFinto)
    const d = { tipo: 'partita', titolo: 'Scopa', chiave: 'a', giocatori: [{ nome: 'A' }, { nome: 'B' }] }
    expect((await vai({ ...d, tessera: '1.zzzzzzzzz.falsa' })).status).toBe(401)
    expect(fetchFinto).not.toHaveBeenCalled()
    expect((await vai({ ...d, tessera: await faiTessera(env, '1') })).status).toBe(200)
    expect(JSON.parse((fetchFinto.mock.calls as unknown as [string, RequestInit][])[0][1].body as string).allowed_mentions).toEqual({ parse: [] })
    vi.unstubAllGlobals()
  })
  it('chi non è nel server della crew entra, ma senza tessera', async () => {
    vi.stubGlobal('fetch', async (u: string) => (u.endsWith('/token') ? Response.json({ access_token: 'p' }) : u.endsWith('/member') ? new Response('', { status: 404 }) : Response.json({ id: '9', username: 'tizio' })))
    const r = await (await token({ env, request: new Request('https://x.invalid/api/token', { method: 'POST', body: JSON.stringify({ code: 'c' }) }) })).json()
    expect(r).toMatchObject({ id: '9', nome: 'tizio', tessera: null })
    expect(r.chiave).toMatch(/^[0-9a-f]{64}$/)
    vi.unstubAllGlobals()
  })
})

describe('Discord, nel gioco', () => {
  it('l’account collegato si riapre solo con la chiave di quel Discord', async () => {
    const { id, ...p } = await chiudiAccount('chiave-a', 'filo', 'segreta1')
    expect(id).toMatch(/^d-[0-9a-f]{32}$/)
    expect(await apriAccount('chiave-a', p)).toEqual(['filo', 'segreta1'])
    await expect(apriAccount('chiave-b', p)).rejects.toThrow()
  })
  it('stessa chiamata = stesso codice di stanza', async () => {
    expect(await codiceDi('sera', 0)).toBe(await codiceDi('sera', 0))
    expect(await codiceDi('sera', 0)).toMatch(/^[A-Z2-9]{6}$/)
    expect(await codiceDi('sera', 1)).not.toBe(await codiceDi('sera', 0))
  })
  it('una stanza rimasta vuota si salta', () => {
    expect(cheFare(null)).toBe('apri')
    expect(cheFare({ status: 'lobby', presence: { a: 1 } })).toBe('entra')
    expect(cheFare({ status: 'finished', presence: {} })).toBe('avanti')
  })
  it('lo stato dice gioco, compagnia e posti', () => {
    expect(scheda({ come: 'online', game: 'scopa', poteri: true, gente: [2, 4], stanza: 'ABC' })).toMatchObject({ details: 'Scopa coi poteri', state: 'Online con gli amici', party: { id: 'ABC', size: [2, 4] } })
    expect(scheda(null).details).toBe('Al bancone')
  })
})

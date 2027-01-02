import { coverUrl } from '../core/art'
import { BRAND, GAME_NAMES } from '../core/brand'
import type { riassunto } from '../core/mese'
import { ORO } from '../core/tinta'
import { caricaImmagine, condividiFile, inBlob, riga } from './disegnaFoto'
import { legno } from './shareEvening'

const W = 1080, PAD = 70, DISPLAY = '"Lilita One", system-ui, sans-serif', SANS = '"Rubik Variable", Rubik, system-ui, sans-serif'

/** la pagina del mese in una foto da chat, sullo stesso legno di quella della serata */
export async function fotoMese(m: ReturnType<typeof riassunto>, titolo: string, nome: string) {
  await document.fonts.load('60px "Lilita One"').catch(() => {})
  const bestia = m.nera?.chi.startsWith('bot-') ? `${import.meta.env.BASE_URL}avatars/${m.nera.chi}.webp` : null
  const voci = ([
    m.gioco && [coverUrl(m.gioco.g), 'Il gioco del mese', `${GAME_NAMES[m.gioco.g].classic}: ${m.gioco.n === 1 ? '1 partita' : `${m.gioco.n} partite`}`],
    m.nera && [bestia, 'La bestia nera', `${m.nera.nome}: ${m.nera.n} vittorie`],
    m.colpo && [coverUrl(m.colpo.g), 'Il colpo del mese', `${m.colpo.titolo}: ${m.colpo.testo}`],
  ] as ([string | null, string, string] | undefined)[]).filter((x) => !!x)
  const img = await Promise.all(voci.map(([u]) => (u ? caricaImmagine(u) : null)))
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = 570 + voci.length * 170 + 100
  const c = cv.getContext('2d')!
  legno(c, W, cv.height)
  c.textAlign = 'center'
  c.fillStyle = '#5a2a0c'
  riga(c, titolo, W / 2, 155, W - PAD * 2, 76, DISPLAY)
  c.fillStyle = '#fff0d2'
  riga(c, titolo, W / 2, 150, W - PAD * 2, 76, DISPLAY)
  if (nome) {
    c.fillStyle = ORO
    riga(c, nome, W / 2, 225, W - PAD * 2, 46, SANS)
  }
  const L = (W - PAD * 2 - 40) / 3
  ;([[m.partite, 'partite'], [m.vinte, 'vinte'], [m.fila, 'di fila']] as const).forEach(([n, che], i) => {
    const x = PAD + i * (L + 20)
    c.fillStyle = 'rgba(255,209,102,0.08)'
    c.fillRect(x, 290, L, 220)
    c.fillStyle = ORO
    riga(c, String(n), x + L / 2, 410, L - 30, 110, DISPLAY)
    c.fillStyle = '#f8ecd9'
    riga(c, che, x + L / 2, 475, L - 30, 38, SANS)
  })
  voci.forEach(([, t, testo], k) => {
    const y = 540 + k * 170, im = img[k]
    c.fillStyle = 'rgba(255,209,102,0.08)'
    c.fillRect(PAD, y, W - PAD * 2, 150)
    if (im) {
      const lato = im.width / im.height > 1.2 ? 160 : 120
      c.drawImage(im, PAD + 15 + (160 - lato) / 2, y + 15, lato, 120)
    }
    c.textAlign = 'left'
    c.fillStyle = ORO
    riga(c, t, PAD + 200, y + 65, W - PAD * 2 - 220, 44, DISPLAY)
    c.fillStyle = '#f8ecd9'
    riga(c, testo, PAD + 200, y + 115, W - PAD * 2 - 220, 34, SANS)
  })
  c.textAlign = 'center'
  c.fillStyle = '#c4a98c'
  riga(c, BRAND.siteName, W / 2, cv.height - 55, W - PAD * 2, 34, DISPLAY)
  return condividiFile(await inBlob(cv, 'image/png'), 'mese.png', titolo)
}

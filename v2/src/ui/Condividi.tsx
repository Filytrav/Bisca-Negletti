import { Check, Send, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BRAND } from '../core/brand'
import { sfx } from '../core/fx'
import { scenaDi } from '../core/foto'
import type { Replay } from '../core/replays'
import { nelCanale } from '../discord/accesso'
import { inDiscord } from '../discord/dove'
import { Button } from './Button'
import { Modal } from './Modal'

/** La foto della mano migliore: si vede prima, poi si manda alla crew o si salva. */
export function Condividi({ r, onClose }: { r: Replay | null; onClose: () => void }) {
  const [foto, setFoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [esito, setEsito] = useState<string | null>(null)
  const [invio, setInvio] = useState(false)
  useEffect(() => {
    if (!r) return
    let vivo = true, url = ''
    setFoto(null)
    setEsito(null)
    void (async () => {
      const s = scenaDi(r)
      if (!s) return setEsito('Di questa partita non c’è una mano da fotografare.')
      const { disegnaFoto, inBlob } = await import('../screens/disegnaFoto')
      const blob = await inBlob(await disegnaFoto(r, s))
      if (!vivo) return
      url = URL.createObjectURL(blob)
      setFoto({ blob, url })
      sfx('tap')
    })().catch(() => vivo && setEsito('La foto non è venuta. Riprova.'))
    return () => {
      vivo = false
      URL.revokeObjectURL(url)
    }
  }, [r])

  const manda = async (come: () => Promise<string | null>) => {
    setInvio(true)
    setEsito(null)
    try {
      setEsito(await come())
    } catch (e) {
      setEsito(e instanceof Error ? e.message : 'Non è partita, riprova')
    } finally {
      setInvio(false)
    }
  }
  const telefono = async () => {
    const { condividiFile } = await import('../screens/disegnaFoto')
    const come = await condividiFile(foto!.blob, 'momento.jpg', BRAND.siteName)
    return come === 'saved' ? 'Foto salvata nei download.' : null
  }
  const discord = async () => {
    if (inDiscord) return (await (await import('../discord/attivita')).fotoInDiscord(foto!.blob)) ? null : 'Discord non ha preso la foto, riprova'
    await (await import('../discord/canale')).mandaFoto(foto!.blob, '')
    return 'Mandata nel canale della crew.'
  }
  return (
    <Modal open={!!r} onClose={onClose} title="Condividi il momento">
      <div className="flex flex-col items-center gap-3 [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:justify-center">
        {foto ? <img src={foto.url} alt="La foto della tua mano migliore" className="max-h-[55dvh] w-auto rounded-xl shadow-[0_10px_24px_rgb(0_0_0/0.5)] [@media(max-height:480px)]:max-h-[70dvh]" /> : !esito && <div className="aspect-[4/5] h-[55dvh] max-w-full animate-pulse rounded-xl bg-fondo-950/60 [@media(max-height:480px)]:h-[70dvh]" />}
        <div className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap justify-center gap-2">
            {!inDiscord && <Button disabled={!foto || invio} icon={<Share2 size={17} />} onClick={() => manda(telefono)}>Condividi</Button>}
            {(inDiscord || nelCanale()) && <Button variant={inDiscord ? 'pieno' : 'ghost'} disabled={!foto || invio} icon={<Send size={17} />} onClick={() => manda(discord)}>{inDiscord ? 'Manda in chat' : 'Nel canale Discord'}</Button>}
          </div>
          {esito && <p role="status" className="flex items-center gap-1.5 text-center text-sm text-muted">{/^(Foto|Mandata)/.test(esito) && <Check size={15} className="shrink-0 text-mio" />}{esito}</p>}
        </div>
      </div>
    </Modal>
  )
}

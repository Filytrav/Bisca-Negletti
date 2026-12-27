import { BRAND } from '../tema'
import { AppWindow, Bookmark, Compass, Copy, Download, EllipsisVertical, Ellipsis, Menu, Share, SquarePlus, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { sfx } from '../core/fx'
import { dispositivo, guidaVista, installa, segnaGuidaVista, siInstalla, suTelefono, useInstalla, type Dispositivo } from '../core/installa'
import { Button } from './Button'
import { Modal } from './Modal'

type Passo = [LucideIcon, React.ReactNode, string?]

const HOME: Passo = [SquarePlus, <>Scorri e tocca <b>Aggiungi alla schermata Home</b></>, 'Poi “Aggiungi” in alto a destra.']
const APRI_ALTROVE = (dove: string): Passo[] => [[Copy, <>Copia il link col tasto qui sotto</>], [Compass, <>Incollalo in <b>{dove}</b></>, 'Da questa finestrella non si può aggiungere niente alla Home.']]

/** i passi a mano, browser per browser */
const PASSI: Record<Dispositivo, Passo[]> = {
  'iphone-safari': [[Share, <>Tocca <b>Condividi</b></>, 'È il quadratino con la freccia in su, nella barra di Safari.'], HOME],
  'iphone-safari-26': [[Ellipsis, <>Tocca i <b>tre puntini</b> accanto all’indirizzo</>, 'Se vedi già Condividi, salta questo passo.'], [Share, <>Tocca <b>Condividi</b></>], HOME],
  'iphone-altro': [[Share, <>Tocca <b>Condividi</b></>, 'È il quadratino con la freccia in su, vicino all’indirizzo o nel menu.'], HOME],
  'iphone-dentro': APRI_ALTROVE('Safari'),
  'android-chrome': [[EllipsisVertical, <>Tocca i <b>tre puntini</b> in alto a destra</>], [SquarePlus, <>Tocca <b>Aggiungi a schermata Home</b></>, 'Su alcuni telefoni si chiama “Installa app”.']],
  'android-samsung': [[Menu, <>Tocca il <b>menu</b> con le tre righe, in basso</>], [SquarePlus, <>Tocca <b>Aggiungi pagina a</b>, poi <b>Schermata Home</b></>]],
  'android-firefox': [[EllipsisVertical, <>Tocca i <b>tre puntini</b></>], [SquarePlus, <>Tocca <b>Aggiungi a schermata Home</b></>, 'Può chiamarsi anche “Installa”.']],
  'android-altro': [[EllipsisVertical, <>Apri il <b>menu</b> del browser</>], [SquarePlus, <>Cerca <b>Aggiungi a schermata Home</b> o <b>Installa</b></>]],
  'android-dentro': APRI_ALTROVE('Chrome'),
  'pc-chrome': [[EllipsisVertical, <>Apri il <b>menu</b> di Chrome, i tre puntini in alto a destra</>], [AppWindow, <>Vai su <b>Trasmetti, salva e condividi</b>, poi <b>Installa pagina come app</b></>]],
  'pc-edge': [[Ellipsis, <>Apri il <b>menu</b> di Edge, i tre puntini in alto a destra</>], [AppWindow, <>Vai su <b>App</b>, poi <b>Installa questo sito come app</b></>, 'A volte sta dentro “Altri strumenti”.']],
  'mac-safari': [[Share, <>Apri il menu <b>File</b> in alto</>], [SquarePlus, <>Scegli <b>Aggiungi al Dock</b></>]],
  'pc-altro': [[Bookmark, <>Premi <b>Ctrl + D</b> per tenerlo nei preferiti</>, 'Sul Mac è Cmd + D.'], [AppWindow, <>Se vuoi l’icona sul computer, aprilo con <b>Chrome</b> o <b>Edge</b></>]],
}

const titoloPer = (d: Dispositivo) => (suTelefono(d) ? 'Mettilo sulla Home' : 'Mettilo sul computer')

/** Come mettere il gioco sulla Home: un tasto vero dove il browser lo permette, se no i passi giusti per quello che si ha in mano. */
export function GuidaInstalla({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [d] = useState(dispositivo)
  const { invito, fatta } = useInstalla()
  const [copiato, setCopiato] = useState(false)
  const copia = () => navigator.clipboard?.writeText(`${location.origin}${location.pathname}`).then(() => (sfx('chips'), setCopiato(true)), () => {})
  const dentro = d.endsWith('-dentro')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={titoloPer(d)}
      footer={fatta ? <Button onClick={onClose}>Fatto</Button> : <><Button variant="outline" onClick={onClose}>{invito ? 'Non ora' : 'Ho capito'}</Button>{invito ? <Button icon={<Download size={18} />} onClick={() => void installa()}>Installa</Button> : dentro && <Button icon={<Copy size={16} />} onClick={copia}>{copiato ? 'Copiato' : 'Copia il link'}</Button>}</>}
    >
      <div className="mb-4 flex items-center gap-3">
        <img src={`${import.meta.env.BASE_URL}brand/icon-192.png`} alt="" className="h-16 w-16 shrink-0 rounded-2xl shadow-[0_6px_14px_rgb(0_0_0/0.5)]" />
        <p className="text-sm leading-snug">{fatta ? <><b>{BRAND.shortName}</b> è installato: lo trovi con la sua icona.</> : <>Si apre con la sua icona, a schermo intero e senza la barra del browser.</>}</p>
      </div>
      {!invito && !fatta && (
        <ol className="space-y-2.5">
          {PASSI[d].map(([Icona, testo, nota], i) => (
            <li key={i} className="flex items-center gap-3 rounded-2xl bg-fondo-950/50 p-3">
              <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[#f3ede2] text-[#1d6fd1]" aria-hidden>
                <Icona size={30} />
                <span className="tasto absolute -left-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full font-display text-xs">{i + 1}</span>
              </span>
              <span className="min-w-0 leading-snug">{testo}{nota && <span className="mt-0.5 block text-xs text-muted">{nota}</span>}</span>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  )
}

/** Dalla prima pagina, una volta sola: dopo la prima partita finita, quando non c'è altro aperto. */
export function PropostaInstalla({ giocate }: { giocate: number }) {
  const [open, setOpen] = useState(false)
  const { pathname, search } = useLocation()
  const qui = pathname === '/' && !search
  useEffect(() => {
    if (!qui || !giocate || !siInstalla() || guidaVista()) return
    // si aspetta che la pagina sia ferma: il regalo di Natale e la scelta del nome vengono prima
    const t = setInterval(() => {
      if (document.hidden || document.querySelector('[role=dialog], .apertura, #splash')) return
      clearInterval(t)
      segnaGuidaVista()
      setOpen(true)
    }, 2500)
    return () => clearInterval(t)
  }, [qui, giocate])
  return <GuidaInstalla open={open} onClose={() => setOpen(false)} />
}

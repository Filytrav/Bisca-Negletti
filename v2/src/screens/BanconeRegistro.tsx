import { Download, Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { MAZZI } from '../core/mazzi'
import { todayKey } from '../core/daily'
import { achievementOf } from '../core/stats'
import { annulla, copia, MAZZO, modifiche, pulisciModifiche, registro, type Modifica, type Riga } from '../online/bancone'
import type { Profile } from '../online/profiles'
import { Medal } from '../play/common'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { Panel } from '../ui/Screen'
import { Attesa, Guaio, useMossa } from './Bancone'
import { FaccePiccole } from './BanconePersone'

const quando = (t: number) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const mazzoDelRegistro = (id: string) => (id.startsWith(MAZZO) ? MAZZI.find((m) => MAZZO + m.id === id) : undefined)
/** quante righe si vedono subito */
const PRIME = 12

/** Cosa è stato cambiato da qui, con "Annulla", e la copia dei dati. */
export function Registro({ profili }: { profili: Profile[] | null }) {
  return (
    <div className="space-y-4">
      <Modifiche />
      <Copia />
      <Medaglie profili={profili} />
    </div>
  )
}

function Modifiche() {
  const [righe, setRighe] = useState<Modifica[] | null>(null)
  const [tutte, setTutte] = useState(false)
  const [scelta, setScelta] = useState<Modifica | null>(null)
  const [cambiata, setCambiata] = useState(false)
  const { occupato, guaio, fai } = useMossa()
  useEffect(() => {
    void fai(async () => setRighe(await modifiche()))
    pulisciModifiche().catch(() => {})
  }, [fai])
  const conferma = () => fai(async () => {
    try {
      await annulla(scelta!)
    } catch (e) {
      if ((e as Error).message !== 'CAMBIATA') throw e
      return setCambiata(true)
    }
    setScelta(null)
    setRighe(await modifiche())
  })
  return (
    <Panel>
      <h2 className="font-display text-xl">Cosa è stato cambiato</h2>
      <p className="mb-3 mt-1 text-sm text-muted">Le ultime modifiche fatte da questa pagina. Restano tre mesi.</p>
      {!righe && !guaio && <Attesa />}
      {righe && !righe.length && <p className="text-sm">Ancora niente.</p>}
      <ul>
        {righe?.slice(0, tutte ? undefined : PRIME).map((m) => (
          <li key={m.id} className="flex items-center gap-3 border-t border-filo/20 py-2">
            <p className="min-w-0 flex-1 text-sm leading-snug [overflow-wrap:anywhere]">{m.cosa}<span className="block text-xs text-muted">{m.nome}, {quando(m.at)}</span></p>
            {m.dove && <Button size="sm" variant="outline" className="shrink-0" icon={<Undo2 size={14} />} onClick={() => { setCambiata(false); setScelta(m) }}>Annulla</Button>}
          </li>
        ))}
      </ul>
      {!tutte && (righe?.length ?? 0) > PRIME && <button onClick={() => setTutte(true)} className="mt-1 min-h-11 w-full text-sm text-mio underline">Mostra le altre</button>}
      {!scelta && <Guaio>{guaio}</Guaio>}
      <Modal open={!!scelta} onClose={() => setScelta(null)} title={cambiata ? 'Non si può più' : 'Rimetto com’era?'} footer={cambiata ? <Button onClick={() => setScelta(null)}>Va bene</Button> : <><Button variant="outline" onClick={() => setScelta(null)}>Lascia così</Button><Button disabled={occupato} onClick={conferma}>Rimetti com’era</Button></>}>
        <p className="text-sm">{cambiata ? 'Dopo questa modifica la stessa cosa è stata cambiata ancora. Annulla prima quella più nuova, oppure cambiala a mano.' : <>Annullo «{scelta?.cosa}». Torna com’era prima, subito e per tutti.</>}</p>
        <Guaio>{guaio}</Guaio>
      </Modal>
    </Panel>
  )
}

function Copia() {
  const [fatta, setFatta] = useState('')
  const { occupato, guaio, fai } = useMossa()
  const scarica = () => fai(async () => {
    const dati = await copia()
    const url = URL.createObjectURL(new Blob([JSON.stringify(dati)], { type: 'application/json' }))
    const nome = `copia-gioco-${todayKey()}.json`
    Object.assign(document.createElement('a'), { href: url, download: nome }).click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    setFatta(`Fatta: ${Object.keys(dati.firestore.users).length} giocatori, nel file ${nome}.`)
  })
  return (
    <Panel>
      <h2 className="font-display text-xl">Copia dei dati</h2>
      <p className="mb-3 mt-1 text-sm text-muted">Un file con profili, progressi, tornei e impostazioni del gioco, per rimediare a un guasto. Dentro ci sono i dati di tutti: tienilo per te e non mandarlo in giro. Le password non ci sono.</p>
      <Button size="sm" icon={<Download size={16} />} disabled={occupato} onClick={() => void scarica()}>{occupato ? 'Preparo la copia…' : 'Scarica la copia'}</Button>
      {fatta && <p role="status" className="mt-2 text-sm">{fatta}</p>}
      <p className="mt-2 text-xs text-muted">Sull’iPhone si salva in File. Per rimetterla dentro non c’è un tasto: si fa a mano, con calma, da chi scrive il gioco.</p>
      <Guaio>{guaio}</Guaio>
    </Panel>
  )
}

function Medaglie({ profili }: { profili: Profile[] | null }) {
  const [righe, setRighe] = useState<Riga[] | null>(null)
  const { guaio, fai } = useMossa()
  useEffect(() => void fai(async () => setRighe(await registro())), [fai])
  const nome = (uid: string) => profili?.find((p) => p.uid === uid)?.name ?? (profili ? 'Giocatore cancellato' : '…')
  return (
    <Panel>
      <h2 className="mb-1 font-display text-xl">Medaglie e mazzi dati a mano</h2>
      <p className="mb-3 text-sm text-muted">Ogni medaglia e ogni mazzo dati o tolti da Persone. Non si può cancellare.</p>
      {righe?.map((r) => (
        <div key={r.id} className="flex items-center gap-3 border-t border-filo/20 py-2">
          {mazzoDelRegistro(r.medaglia) ? <FaccePiccole m={mazzoDelRegistro(r.medaglia)!} spento={r.che === 'tolta'} solo /> : <Medal id={r.medaglia} size={32} locked={r.che === 'tolta'} />}
          <p className="min-w-0 flex-1 text-sm leading-snug"><b>{nome(r.uid)}</b>: {mazzoDelRegistro(r.medaglia) ? `mazzo ${r.che === 'data' ? 'dato' : 'tolto'}` : r.che} «{mazzoDelRegistro(r.medaglia)?.nome ?? achievementOf(r.medaglia)?.title ?? r.medaglia}»<span className="block text-xs text-muted">{quando(r.at)}</span></p>
        </div>
      ))}
      {righe && !righe.length && <p className="text-sm">Ancora niente.</p>}
      <Guaio>{guaio}</Guaio>
    </Panel>
  )
}

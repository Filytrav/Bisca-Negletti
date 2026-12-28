import { useState } from 'react'
import { piuGiorni } from '../core/calendario'
import { todayKey } from '../core/daily'
import { Button } from '../ui/Button'
import { Seg } from '../ui/Controlli'
import { CAMPO } from '../ui/FormAccount'
import { Modal } from '../ui/Modal'

export const giornoBreve = (g: string) => new Date(`${g}T12:00:00Z`).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' })
/** la regola di una cosa a tempo in due parole; niente se non ha date, o se sono passate */
export function periodoIn(regola: true | string | undefined, oggi = todayKey()): string {
  if (typeof regola !== 'string') return ''
  const [da, a] = regola.split('|')
  if (a && a < oggi) return ''
  if (da > oggi) return a ? `Via dal ${giornoBreve(da)} al ${giornoBreve(a)}` : `Fino al ${giornoBreve(piuGiorni(da, -1))}`
  return a ? `Arriva il ${giornoBreve(piuGiorni(a, 1))}` : ''
}

type Come = 'si' | 'arriva' | 'finisce' | 'pausa' | 'no'
/** Quando si vede una cosa della vetrina: da un giorno, fino a un giorno, o via per un po'. Le date sono comprese. */
export function Periodo({ nome, regola, onClose, onSalva }: { nome: string; regola: true | string | undefined; onClose: () => void; onSalva: (r: true | string | null) => void }) {
  const oggi = todayKey()
  const [d0, a0] = typeof regola === 'string' ? regola.split('|') : ['', '']
  const [come, setCome] = useState<Come>(!regola ? 'arriva' : regola === true ? 'no' : d0 && a0 ? 'pausa' : a0 ? 'arriva' : 'finisce')
  const [primo, setPrimo] = useState(a0 && !d0 ? piuGiorni(a0, 1) : piuGiorni(oggi, 7))
  const [ultimo, setUltimo] = useState(d0 && !a0 ? piuGiorni(d0, -1) : piuGiorni(oggi, 7))
  const [da, setDa] = useState(d0 && a0 ? d0 : oggi)
  const [a, setA] = useState(d0 && a0 ? a0 : piuGiorni(oggi, 7))
  const buono = come === 'arriva' ? !!primo : come === 'finisce' ? !!ultimo : come === 'pausa' ? !!da && !!a && da <= a : true
  const nuova = come === 'si' ? null : come === 'no' ? true : come === 'arriva' ? `|${piuGiorni(primo, -1)}` : come === 'finisce' ? `${piuGiorni(ultimo, 1)}|` : `${da}|${a}`
  const data = (nomeData: string, v: string, cambia: (x: string) => void) => (
    <label className="min-w-0 flex-1 text-xs text-muted">{nomeData}<input type="date" value={v} min={oggi} onChange={(e) => cambia(e.target.value)} className={`${CAMPO} mt-1 min-w-0 px-2.5! text-sm! [color-scheme:dark]`} /></label>
  )
  return (
    <Modal open onClose={onClose} title={nome} footer={<><Button variant="outline" onClick={onClose}>Annulla</Button><Button disabled={!buono} onClick={() => onSalva(nuova)}>Salva</Button></>}>
      <div className="space-y-4">
        <Seg options={[['arriva', 'Arriva il…'], ['finisce', 'Si vede fino al…'], ['pausa', 'Via per un po’'], ['si', 'Si vede sempre'], ['no', 'Tolto']]} value={come} onChange={setCome} />
        <div className="flex gap-2">
          {come === 'arriva' && data('Primo giorno in cui si vede', primo, setPrimo)}
          {come === 'finisce' && data('Ultimo giorno in cui si vede', ultimo, setUltimo)}
          {come === 'pausa' && <>{data('Via dal', da, setDa)}{data('Fino al, compreso', a, setA)}</>}
        </div>
        <p className="text-sm text-muted">{come === 'si' ? 'Si vede da subito.' : come === 'no' ? 'Sparisce subito, finché non la rimetti.' : 'Cambia da solo a mezzanotte, per chi apre il gioco da quel giorno.'}</p>
      </div>
    </Modal>
  )
}

import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { paragrafi, type Pezzo, type Quale } from '../core/testi'
import { firebaseEnabled } from '../online/config'

/** dati che mette chi fa il gioco (tema/bar/crediti.ts, o dal bancone): finché mancano si vede, così non si esce senza */
export const Manca = ({ cosa }: { cosa: string }) => <b className="text-suo">[{cosa}: da scrivere prima dell’uscita]</b>

const LINK = 'text-mio underline [overflow-wrap:anywhere]'
const Pezzi = ({ l }: { l: Pezzo[] }) => l.map((x, i) =>
  typeof x === 'string' ? x
    : 'b' in x ? <b key={i}><Pezzi l={x.b} /></b>
      : 'manca' in x ? <Manca key={i} cosa={x.manca} />
        : x.href.startsWith('/') ? <Link key={i} to={x.href} className={LINK}>{x.a}</Link>
          : <a key={i} href={x.href} {...(x.href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noreferrer' })} className={x.href.startsWith('mailto:') ? 'inline-block max-w-full whitespace-nowrap text-[clamp(0.6rem,3.3vw,1em)] text-mio underline' : LINK}>{x.a}</a>,
)

/** Il testo di un blocco di Crediti, Privacy o benvenuto. Come si scrive: core/pagine.ts */
export const Testo = ({ children, valori }: { children: string; valori?: Record<string, string> }) => (
  <div className="space-y-2 text-sm leading-relaxed [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
    {paragrafi(children, valori).map((x, i) => ('ul' in x ? <ul key={i}>{x.ul.map((l, j) => <li key={j}><Pezzi l={l} /></li>)}</ul> : <p key={i}><Pezzi l={x.p} /></p>))}
  </div>
)

/** una pagina coi testi del bancone: si vede subito com'era, e si aggiorna appena arrivano quelli nuovi */
export function usePrendiTesti(...quali: Quale[]) {
  const chiave = quali.join()
  useEffect(() => {
    if (firebaseEnabled && chiave) import('../online/testi').then((m) => m.prendiTesti(chiave.split(',') as Quale[])).catch(() => {})
  }, [chiave])
}

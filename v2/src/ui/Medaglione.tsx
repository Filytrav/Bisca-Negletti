/** Un evento in corso nel menu: figura tonda col bordo che si riempie, nome corto e una riga sotto. */
export function Medaglione({ nome, corto, sotto, dettaglio, quanto = 0, forte, onClick, children, ...altro }: { /** nome intero, letto ad alta voce */ nome: string; corto: string; sotto: string; /** letto ad alta voce dopo il nome */ dettaglio?: string; /** da 0 a 1 */ quanto?: number; /** c'è qualcosa da fare adesso */ forte?: boolean; onClick: () => void; 'data-tour-line'?: boolean; children: React.ReactNode }) {
  return (
    <button {...altro} onClick={onClick} aria-label={[nome, dettaglio ?? sotto].join(', ')} className="evento-tondo" data-forte={forte || undefined}>
      <span className="evento-tondo-bordo" style={{ ['--q' as string]: `${Math.min(1, quanto)}turn` }}><span className="evento-tondo-dentro">{children}</span></span>
      <span className="evento-tondo-nome"><b>{corto}</b><small>{sotto}</small></span>
    </button>
  )
}

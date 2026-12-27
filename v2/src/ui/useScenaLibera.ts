import { useEffect, useState } from 'react'

const IN_PARTITA = /^#\/(partita|stanza|torneo\/gioco)/
/** durante una partita gli avvisi aspettano il riepilogo: non coprono la giocata, il conto e il finale coi personaggi */
const libera = () => !document.querySelector('[data-finale], [data-cerimonia], [data-momento]') && (!IN_PARTITA.test(location.hash) || !!document.querySelector('.fine-velo.absolute'))

/** true quando c'è un avviso da mostrare e niente di importante sotto (dopo mezzo minuto esce comunque) */
export function useScenaLibera(avviso: boolean) {
  const [ok, setOk] = useState(false)
  useEffect(() => {
    if (!avviso) return setOk(false)
    let giri = 0
    const guarda = () => {
      if (!libera() && ++giri < 100) return
      setOk(true)
      clearInterval(t)
    }
    const t = setInterval(guarda, 300)
    guarda()
    return () => clearInterval(t)
  }, [avviso])
  return ok
}

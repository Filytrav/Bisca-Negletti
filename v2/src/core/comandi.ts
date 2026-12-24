/**
 * Tastiera e controller, uguali in tutto il gioco.
 * Frecce (o levetta e croce): si passa al tasto più vicino in quella direzione, carte e caselle del tavolo comprese.
 * Invio/spazio (o A) conferma, Esc (o B) torna indietro, Start apre la pausa.
 * Il controller non ha una strada sua: manda gli stessi tasti della tastiera.
 */
const DIR: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }

function raggiungibili(): HTMLElement[] {
  const finestre = document.querySelectorAll<HTMLElement>('[role=dialog]')
  const dentro: ParentNode = finestre[finestre.length - 1] ?? document
  return [...dentro.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex="0"]')].filter((e) => {
    if ((e as HTMLButtonElement).disabled || e.closest('[aria-hidden=true], [inert]')) return false
    const r = e.getBoundingClientRect()
    if (!r.width || !r.height) return false
    const s = getComputedStyle(e)
    return s.visibility !== 'hidden' && (e.dataset.punto !== undefined || !e.closest('.sr-only'))
  })
}

const centro = (e: Element) => {
  const r = e.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

/** il più vicino nella direzione chiesta: chi è di lato costa di più di chi è davanti */
export function prossimo(da: { x: number; y: number }, punti: { x: number; y: number }[], [dx, dy]: [number, number]): number {
  let scelto = -1, meglio = Infinity
  punti.forEach((p, i) => {
    const vx = p.x - da.x, vy = p.y - da.y
    const avanti = vx * dx + vy * dy
    const lato = Math.abs(vx * dy) + Math.abs(vy * dx)
    if (avanti < 4) return
    const costo = avanti + lato * 2.4
    if (costo < meglio) ((meglio = costo), (scelto = i))
  })
  return scelto
}

function sposta(dir: [number, number]) {
  const tutti = raggiungibili()
  if (!tutti.length) return
  const ora = document.activeElement as HTMLElement | null
  let e: HTMLElement | undefined
  if (!ora || !tutti.includes(ora)) {
    // si parte dalla mossa da fare: prima carte e caselle, poi il tasto principale
    e = tutti.find((x) => x.dataset.punto !== undefined) ?? tutti.find((x) => x.classList.contains('neon-btn')) ?? tutti[0]
  } else {
    const altri = tutti.filter((x) => x !== ora)
    e = altri[prossimo(centro(ora), altri.map(centro), dir)]
  }
  if (!e) return
  e.focus({ preventScroll: true })
  if (e.dataset.punto === undefined) e.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function tasto(e: KeyboardEvent) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
  const dir = DIR[e.key]
  const a = document.activeElement as HTMLElement | null
  if (dir) {
    // nei campi di testo e nei cursori le frecce hanno già un lavoro (dai cursori si esce in verticale)
    if (a?.matches('textarea, select, input:not([type=range]):not([type=checkbox])')) return
    if (a?.matches('input[type=range]') && dir[0]) return
    // in Home destra e sinistra girano la giostra dei giochi, finché non si sceglie un tasto
    if (dir[0] && document.querySelector('[data-giostra]') && !a?.matches(':focus-visible')) return
    e.preventDefault()
    sposta(dir)
  } else if (e.key === 'Escape' && !document.querySelector('[role=dialog]')) {
    document.querySelector<HTMLElement>('[data-indietro]')?.click()
  }
}

/* ---- controller: tasti standard (Xbox, PlayStation, Steam Deck) ---- */
const MAPPA: Record<number, string> = { 0: 'Enter', 1: 'Escape', 9: 'Pausa', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' }
const premuti = new Map<string, number>()

function manda(key: string) {
  const a = document.activeElement as HTMLElement | null
  if (key === 'Enter') {
    if (a && a !== document.body) return a.click()
  } else if (key === 'Pausa') {
    if (!document.querySelector('[role=dialog]')) document.querySelector<HTMLElement>('[data-pausa]')?.click()
    return
  }
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  ;(a ?? document.body).dispatchEvent(e)
  // i tasti finti non muovono da soli i cursori del volume
  if (a?.matches('input[type=range]') && (key === 'ArrowLeft' || key === 'ArrowRight')) {
    const i = a as HTMLInputElement
    const v = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!
    v.set!.call(i, String(Number(i.value) + (key === 'ArrowRight' ? 5 : -5)))
    i.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

function leggi() {
  const giu = new Set<string>()
  for (const g of navigator.getGamepads?.() ?? []) {
    if (!g) continue
    g.buttons.forEach((b, i) => b.pressed && MAPPA[i] && giu.add(MAPPA[i]))
    const [x = 0, y = 0] = g.axes
    if (Math.max(Math.abs(x), Math.abs(y)) > 0.6) giu.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'ArrowRight' : 'ArrowLeft') : y > 0 ? 'ArrowDown' : 'ArrowUp')
  }
  const ora = performance.now()
  for (const k of giu) {
    const poi = premuti.get(k)
    // tenendo premuto una direzione si ripete, i tasti no
    if (poi === undefined || (DIR[k] && ora > poi)) {
      premuti.set(k, ora + (poi === undefined ? 380 : 130))
      manda(k)
    }
  }
  for (const k of [...premuti.keys()]) if (!giu.has(k)) premuti.delete(k)
}

export function avviaComandi() {
  window.addEventListener('keydown', tasto)
  let giro = 0
  const parti = () => {
    if (giro) return
    const passo = () => {
      leggi()
      giro = [...(navigator.getGamepads?.() ?? [])].some(Boolean) ? requestAnimationFrame(passo) : 0
    }
    giro = requestAnimationFrame(passo)
  }
  window.addEventListener('gamepadconnected', parti)
  return () => {
    window.removeEventListener('keydown', tasto)
    window.removeEventListener('gamepadconnected', parti)
    cancelAnimationFrame(giro)
  }
}

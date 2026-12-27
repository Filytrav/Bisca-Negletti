import { useEffect, useMemo, useRef } from 'react'

/**
 * Carta viva: dove la tocchi (o ci passi col mouse) si inclina verso il dito e prende luce.
 * Scrive direttamente sullo stile, senza ridisegnare la carta a ogni movimento.
 */
export function useTilt<T extends HTMLElement = HTMLDivElement>(enabled: boolean) {
  const body = useRef<T>(null)
  const glare = useRef<HTMLSpanElement>(null)
  const on = useMemo(() => {
    const move = (e: React.PointerEvent) => {
      if (!body.current) return
      const r = e.currentTarget.getBoundingClientRect()
      const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
      const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
      body.current.style.transform = `perspective(500px) rotateX(${(0.5 - y) * 26}deg) rotateY(${(x - 0.5) * 32}deg) scale(1.05)`
      if (glare.current) {
        glare.current.style.opacity = '1'
        glare.current.style.background = `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgb(255 255 255 / 0.5), transparent 55%)`
      }
    }
    const rest = () => {
      if (body.current) body.current.style.transform = ''
      if (glare.current) glare.current.style.opacity = '0'
    }
    // col dito si torna a posto quando si stacca; col mouse quando esce
    const up = (e: React.PointerEvent) => e.pointerType !== 'mouse' && rest()
    return { rest, on: { onPointerDown: move, onPointerMove: move, onPointerUp: up, onPointerCancel: rest, onPointerLeave: rest } }
  }, [])
  // non si può più toccare (carta giocata, turno finito): torna dritta
  useEffect(() => {
    if (!enabled) on.rest()
  }, [enabled, on])
  return { body, glare, on: on.on }
}

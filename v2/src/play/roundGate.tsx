import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { speedFactor } from '../core/settings'
import { Button } from '../ui/Button'
import type { MatchConfig } from './useMatch'

/**
 * Tra una smazzata (o un round) e l'altra si va avanti col tasto "Avanti", non dopo un tempo fisso.
 * Online si riparte quando sono pronti tutti i giocatori collegati; chi non risponde non blocca:
 * dopo 1 minuto si riparte comunque.
 */
export const GATE_MAX_MS = 60_000

/** stanza online corrente: chi gioca e chi è pronto (lo aggiorna la schermata della stanza) */
export const useRoomReady = create<{ code: string | null; me: string | null; humans: { uid: string; name: string }[]; votes: Record<string, unknown> }>(() => ({ code: null, me: null, humans: [], votes: {} }))

/** chi manca all'appello per questa pausa */
export function missingFor(key: string, humans: { uid: string; name: string }[], votes: Record<string, unknown>) {
  return humans.filter((h) => votes[h.uid] !== key).map((h) => h.name)
}

export interface Gate {
  /** si può ripartire */
  done: boolean
  /** ho già premuto Avanti */
  pressed: boolean
  /** online: chi stiamo aspettando */
  waiting: string[]
  /** online: secondi prima di ripartire comunque */
  left: number
  press: () => void
  /** guardo e basta: niente tasto */
  watching?: boolean
}

/**
 * key: identifica la pausa (cambia a ogni smazzata), null = nessuna pausa in corso.
 * Nei replay si va avanti da soli dopo autoMs, come prima.
 */
export function useRoundGate(cfg: MatchConfig, key: string | null, autoMs = 4000): Gate {
  const [pressedKey, setPressedKey] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const startedAt = useRef<{ key: string | null; at: number }>({ key: null, at: 0 })
  if (startedAt.current.key !== key) startedAt.current = { key, at: Date.now() }
  const room = useRoomReady()
  const online = cfg.mode === 'online' && !!cfg.roomCode && room.code === cfg.roomCode
  // chi guarda non preme niente: riparte quando sono pronti i giocatori
  const watching = online && !!room.me && !room.humans.some((h) => h.uid === room.me)
  // col seme della partita dentro: alla rivincita "mano-3" non deve risultare già premuta
  const vkey = key ? `avanti:${cfg.seed}:${key}` : ''
  const pressed = !!key && (watching || pressedKey === vkey)

  // l'orologio serve solo online (attesa massima) e nei replay
  useEffect(() => {
    if (!key || (!online && cfg.mode !== 'replay')) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [key, online, cfg.mode])

  const elapsed = key ? now - startedAt.current.at : 0
  let done = false
  let waiting: string[] = []
  if (key) {
    if (cfg.mode === 'replay') done = elapsed >= autoMs * speedFactor()
    else if (online) {
      waiting = missingFor(vkey, room.humans, { ...room.votes, ...(pressed && room.me ? { [room.me]: vkey } : {}) })
      done = (pressed && waiting.length === 0) || elapsed >= GATE_MAX_MS
    } else done = pressed
  }

  const press = () => {
    if (!key || pressed) return
    setPressedKey(vkey)
    if (online && cfg.roomCode) import('../online/rooms').then(({ setReady }) => setReady(cfg.roomCode!, vkey)).catch(() => {})
  }
  return { done, pressed, waiting, left: Math.max(0, Math.ceil((GATE_MAX_MS - elapsed) / 1000)), press, watching }
}

/** il tasto "Avanti" con, online, chi manca e quanto si aspetta ancora */
export function GateButton({ gate, label = 'Avanti', gesso }: { gate: Gate; label?: string; /** sulla lavagna: tasto disegnato col gesso */ gesso?: boolean }) {
  const testo = gate.pressed ? 'Pronto!' : label
  if (gate.done) return null
  return (
    <div className="mt-4 flex flex-col items-center gap-2">
      {!gate.watching && (gesso
        ? <button className="btn-gesso" onClick={gate.press} disabled={gate.pressed} autoFocus>{testo}</button>
        : <Button size="lg" onClick={gate.press} disabled={gate.pressed} autoFocus>{testo}</Button>)}
      {gate.pressed && gate.waiting.length > 0 && (
        <p className="text-center text-xs text-muted">
          Aspetto {gate.waiting.join(', ')} · si riparte comunque tra {gate.left} s
        </p>
      )}
    </div>
  )
}

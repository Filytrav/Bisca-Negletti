import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { randomSeed } from '../core/rng'
import { GameView } from '../play/GameView'
import type { MatchConfig } from '../play/useMatch'

/** Partita locale (contro bot o passa il telefono). La configurazione arriva dalla schermata di setup. */
export default function Play() {
  const location = useLocation()
  const initial = location.state as MatchConfig | null
  const [cfg, setCfg] = useState(initial && { ...initial, saveable: true })
  if (!cfg) return <Navigate to="/" replace />
  return <GameView cfg={cfg} onRematch={() => setCfg({ ...cfg, resume: undefined, seed: randomSeed() })} />
}

import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { segnaTentativo } from '../core/batti'
import { setAttempt } from '../core/daily'
import { siedono } from '../core/moods'
import { randomSeed } from '../core/rng'
import { setCurrentDaily } from '../core/stats'
import type { GameResult } from '../core/engine'
import { GameView } from '../play/GameView'
import { cleanOpts, saveLast } from '../core/lastMatch'
import type { MatchConfig } from '../play/useMatch'

/** Partita locale (contro bot o passa il telefono). La configurazione arriva dalla schermata di setup. */
export default function Play() {
  const location = useLocation()
  const initial = location.state as MatchConfig | null
  const [cfg, setCfg] = useState(initial && { ...initial, seats: siedono(initial.seats, initial.seed, initial.game), saveable: true })
  const daily = (cfg?.opts?.daily as string | undefined) ?? null

  // sfida del giorno: il tentativo conta da quando si inizia
  useEffect(() => {
    setCurrentDaily(daily)
    if (daily && !cfg?.resume) setAttempt({ date: daily, done: false })
    return () => setCurrentDaily(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daily])

  // per "Rigioca" in Home (non la sfida del giorno né la partita guidata)
  useEffect(() => {
    if (cfg && !daily && !cfg.opts?.guida && !cfg.opts?.tour) saveLast({ cfg: { game: cfg.game, seats: cfg.seats, opts: cleanOpts(cfg.opts), mode: cfg.mode, mySeat: cfg.mySeat } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg?.seed])

  if (!cfg) return <Navigate to="/" replace />
  const onOver = (result: GameResult, viewerTeam: number) => {
    if (cfg.opts?.batti) segnaTentativo(String(cfg.opts.batti), { esito: { scores: result.teamScores, winners: result.winners, team: viewerTeam } })
    if (!daily) return
    const won = result.winners.length === 1 && result.winners[0] === viewerTeam
    const score = result.teamScores[viewerTeam] ?? 0
    setAttempt({ date: daily, done: true, won, score })
    import('../online/profiles').then(({ saveDaily }) => saveDaily(daily, cfg.game, score, won)).catch(() => {})
  }
  return (
    <GameView
      cfg={cfg}
      onOver={onOver}
      onRematch={() => {
        // si riparte da capo: via la sfida del giorno, e chi iniziava, i poteri e i costi di una partita ripresa
        const opts = { ...cleanOpts(cfg.opts), ...(cfg.opts?.guida ? { guida: true } : {}) }
        const seed = randomSeed()
        setCfg({ ...cfg, seats: siedono(cfg.seats, seed, cfg.game), opts, resume: undefined, seed })
      }}
    />
  )
}

/**
 * Azzeramento generale (base pulita): quando cambia RESET_EPOCH ogni dispositivo, al primo avvio,
 * cancella progressi, partita in sospeso, profilo (nick, avatar, cornice) e l'accesso Firebase.
 * Tema, suoni e altre preferenze restano. Va importato per primo in main.tsx, prima che gli store si carichino.
 */
const RESET_EPOCH = '2026-12-15'
const KEY = 'bisca-negletti:epoch'

try {
  const had = localStorage.getItem('bisca-negletti:stats') || localStorage.getItem('bisca-negletti:settings')
  if (localStorage.getItem(KEY) !== RESET_EPOCH) {
    if (had) {
      localStorage.removeItem('bisca-negletti:stats')
      localStorage.removeItem('bisca-negletti:partita')
      localStorage.removeItem('bisca-negletti:partite')
      localStorage.removeItem('bisca-negletti:device')
      const raw = localStorage.getItem('bisca-negletti:settings')
      if (raw) {
        const s = JSON.parse(raw)
        if (s?.state) {
          s.state.nickname = ''
          s.state.avatar = 0
          s.state.frame = null
          s.state.updatedAt = 0
          localStorage.setItem('bisca-negletti:settings', JSON.stringify(s))
        }
      }
      // si esce dall'accesso Firebase: al prossimo avvio nasce un profilo nuovo
      indexedDB?.deleteDatabase('firebaseLocalStorageDb')
    }
    localStorage.setItem(KEY, RESET_EPOCH)
  }
} catch {
  /* niente */
}

/**
 * Azzeramento delle sole statistiche (15/12, partite contate più volte per un bug del riepilogo).
 * Le statistiche online di altri dispositivi con un'epoca diversa vengono ignorate (vedi sync.ts).
 */
export const STATS_EPOCH = '2026-12-15b'
const STATS_KEY = 'bisca-negletti:stats-epoch'
try {
  if (localStorage.getItem(STATS_KEY) !== STATS_EPOCH) {
    localStorage.removeItem('bisca-negletti:stats')
    localStorage.removeItem('bisca-negletti:sfida')
    localStorage.setItem(STATS_KEY, STATS_EPOCH)
  }
} catch {
  /* niente */
}

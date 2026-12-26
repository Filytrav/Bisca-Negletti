// Service worker minimale: pagina sempre aggiornata dalla rete, asset in cache per l'uso offline.
// La 2 parte da 200: starà allo stesso indirizzo della 1 (ferma intorno alla 130), e chi ha la 1 deve vederla come nuova.
const CACHE = 'bisca-negletti-v200'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return // Firebase e font esterni: sempre rete
  if (url.pathname.endsWith('version.json')) return // controllo della versione: sempre e solo rete
  if (req.headers.has('range') || url.pathname.endsWith('.mp4')) return // video: Safari chiede pezzi (Range), li lascio alla rete
  if (req.mode === 'navigate' || url.pathname.endsWith('.json')) {
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone()
      caches.open(CACHE).then((c) => c.put(req, copy))
      return res
    }).catch(() => caches.match(req)))
    return
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) {
      const copy = res.clone()
      caches.open(CACHE).then((c) => c.put(req, copy))
    }
    return res
  })))
})

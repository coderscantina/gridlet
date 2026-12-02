// Offline support: every puzzle is generated on the device, so the app shell is all it needs.
const CACHE = 'gridlet-v1'
const SHELL = ['/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

const store = (request, response) => {
  if (response.ok || response.type === 'opaque') caches.open(CACHE).then((cache) => cache.put(request, response))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  // Leaderboards and the session must come from the server.
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return

  // Pages: always try the network for a fresh release, fall back to the cached app shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          store('/', response.clone())
          return response
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  // Hashed bundles and fonts never change: cache first.
  const immutable = (url.origin === location.origin && url.pathname.startsWith('/assets/')) || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)
  if (immutable) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((response) => {
            store(request, response.clone())
            return response
          }),
      ),
    )
    return
  }

  // Everything else of ours: serve the cache, refresh it in the background.
  if (url.origin === location.origin) {
    event.respondWith(
      caches.match(request).then((hit) => {
        const fresh = fetch(request).then((response) => {
          store(request, response.clone())
          return response
        })
        return hit ?? fresh
      }),
    )
  }
})

const prefix = 'photo-guide-' + self.registration.scope + '-'
const version = prefix + 'v5'
const guide = 'content/guide.json'
const files = [
  './', 'index.html', 'manifest.json', 'assets/icons/camera.svg',
  'assets/css/site.css', 'assets/js/site.js', 'content/checklist.json'
]
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version)
  const response = await fetch(guide, {cache: 'reload'})
  if (!response.ok) throw Error()
  await cache.put(guide, response.clone())
  const sections = await response.json()
  for (const card of sections.flatMap(s => s.cards)) {
    if (card.diagram) files.push(card.diagram.src)
    for (const photo of card.pairs?.flat() ?? []) files.push(photo.src)
  }
  await cache.addAll([...new Set(files)].map(path => new Request(path, {cache: 'reload'})))
  await self.skipWaiting()
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys()
  await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== version).map(k => caches.delete(k)))
  await self.clients.claim()
})()))

async function serve(request) {
  const cache = await caches.open(version)
  const page = request.mode === 'navigate'
  const fresh = page || new URL(request.url).pathname.endsWith('.json')
  const saved = await cache.match(request, {ignoreSearch: true})
  if (!fresh) return saved || fetch(request)
  try {
    const response = await fetch(request, {cache: 'no-cache'})
    if (response.ok) await cache.put(request, response.clone())
    return response
  } catch {
    return saved || (page && await cache.match('./')) || Response.error()
  }
}
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope)) {
    event.respondWith(serve(request))
  }
})

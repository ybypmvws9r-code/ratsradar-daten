// Only the encrypted entry page is available offline. No PDF or search requests.
const page = new URL('ratsradar-intern.html', self.registration.scope).href
const bucket = 'ratsradar-locked-v1'
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

async function save(response) {
  if (!response.ok || response.redirected) return
  const body = await response.text()
  if (!body.includes('type="application/octet-stream" id=box>') ||
      !body.endsWith('<!--rr-locked-->')) return
  const cache = await caches.open(bucket)
  await cache.put(page, new Response(body, {headers:{'Content-Type':'text/html;charset=utf-8'}}))
}

self.addEventListener('message', event => {
  if (event.data !== 'prepare') return
  event.waitUntil((async () => {
    const cache = await caches.open(bucket)
    if (!await cache.match(page)) await save(await fetch(page, {cache:'no-store'}))
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.mode !== 'navigate' || request.method !== 'GET' || request.url !== page) return
  const online = fetch(request, {cache:'no-store'})
  event.waitUntil(online.then(r => save(r.clone())).catch(() => {}))
  event.respondWith(online.catch(async () => {
    const saved = await (await caches.open(bucket)).match(page)
    return saved || Response.error()
  }))
})

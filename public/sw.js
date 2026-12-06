// Service worker di Neuro Reparto: uso senza rete + notifiche push.
//
// CACHE
//   - All'installazione mette da parte l'app (pagina, programma, icone), i dati piccoli degli
//     strumenti e il prontuario: così l'app si apre anche senza rete.
//   - Poi, per ogni richiesta alla stessa origine: prima la RETE (si vede sempre l'ultima
//     versione pubblicata), e se la rete manca la copia in cache.
//   - L'elenco ICD-10 completo (data/icd10cm.json, ~8 MB) non viene scaricato in anticipo:
//     entra in cache la prima volta che si usa la ricerca in ICD-10.
//   - Le chiamate al server dei dati (Supabase, altra origine) non passano mai da qui.
// Quando cambia l'elenco qui sotto, aumentare il numero in CACHE.
const CACHE = 'neuro-reparto-v1'
const SUBITO = [
  './', './index.html', './assets/reparto.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png', './badge-96.png',
  './prontuario.html',
  './data/icd9cm_diagnosi.json', './data/icd9cm_procedure.json', './data/sdo_sinonimi.json',
  './data/sdo_scenari.json', './data/sdo_regole.json', './data/icd9_a_icd10.json',
  './data/catalogo_puglia.json', './data/sinonimi.json', './data/strutture.json',
  './data/percorsi.json', './data/discipline.json',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(SUBITO.map((u) => c.add(u).catch(() => { /* un file mancante non blocca gli altri */ })))),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((nomi) => Promise.all(nomi.map((n) => (n !== CACHE ? caches.delete(n) : null))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  if (new URL(req.url).origin !== self.location.origin) return // server dei dati, siti esterni: diretti alla rete
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req, copia)) }
        return res
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
  )
})

// ---------------------------------------------------------------- notifiche push
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { title: 'Neuro Reparto', body: event.data?.text() } }
  event.waitUntil(
    self.registration.showNotification(d.title || 'Neuro Reparto', {
      body: d.body || 'Nuova attività',
      icon: new URL('icon-192.png', self.registration.scope).href,
      badge: new URL('badge-96.png', self.registration.scope).href,
      tag: d.tag,
      data: { url: d.url || '' },
      vibrate: [120, 60, 120],
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const scope = self.registration.scope
  const url = new URL(event.notification.data?.url || '', scope).href
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of all) {
      if (c.url.startsWith(scope)) {
        await c.focus()
        c.postMessage({ tipo: 'apri', url })
        return
      }
    }
    await self.clients.openWindow(url)
  })())
})

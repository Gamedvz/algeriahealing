// Game files are kept on the phone after the first visit; a new version replaces them. Pages always come fresh when there is a connection.
const NAME = 'healing-race-42d9ad8339';
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(K => Promise.all(K.filter(k => k.startsWith('healing-race-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  const keep = async a => { if (a.status === 200) { try { await (await caches.open(NAME)).put(r, a); } catch { /* no room left: play from the network */ } } };
  if (r.mode === 'navigate') return e.respondWith(fetch(r).then(a => { e.waitUntil(keep(a.clone())); return a; }).catch(() => caches.open(NAME).then(c => c.match(r, { ignoreSearch: true })).then(a => a || Response.error())));
  e.respondWith(caches.open(NAME).then(c => c.match(r)).then(had => had || fetch(r).then(a => { e.waitUntil(keep(a.clone())); return a; })));
});

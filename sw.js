'use strict';
// keeps a copy of the game for playing without a connection. With a connection the newest files are always used
const BOX = 'healing-game', FILES = ['./', 'manifest.webmanifest', 'img/edelgrat.jpg', 'img/blackneedle.jpg', 'img/whitefang.jpg', 'img/algiers.jpg', 'img/djelfa.jpg', 'img/oran.jpg', 'img/icon-192.png', 'img/icon-512.png', ...'three core textures track meshes world dress cities maps course goals fight physics anim runner sim ai shaders hero renderer data room sfx audio input game brawl progress net cloud ui online actions web main'.split(' ').map(f => 'js/' + f + '.js'), ...['rai', 'chaabi', 'naili', 'street'].map(f => 'snd/' + f + '.js')];
self.addEventListener('install', e => { e.waitUntil(caches.open(BOX).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope) || /\/status$/.test(u.pathname)) return;
  const key = q.mode === 'navigate' ? new URL('./', self.registration.scope).href : q, old = () => caches.open(BOX).then(c => c.match(key));
  e.respondWith(fetch(q).then(r => { if (r.status === 200) { const k = r.clone(); e.waitUntil(caches.open(BOX).then(c => c.put(key, k))); return r; } return old().then(o => o || r); }, x => old().then(o => { if (o) return o; throw x; })));
});

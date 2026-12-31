// Marble Derby offline copy. Bump VERSION with BUILD in js/game.js whenever files change.
const VERSION = 'mb-v38';
// the public site (catseyederby.com) has no family.js: its Worker refuses that file, so it is only kept at the family address
const PUBLIC = /(^|\.)catseyederby\.com$/.test(self.location.hostname);
const CORE = ['./', 'index.html', 'js/game.js', 'js/rec.js', 'js/extras.js', 'js/three.module.min.js', 'fonts/bungee.woff2', PUBLIC ? 'derby.webmanifest' : 'manifest.webmanifest'].concat(PUBLIC ? ['js/track.js'] : ['js/family.js']);
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mb-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('sw.js') || u.pathname.indexOf('/privacy/') >= 0) return;
  const page = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const c = await caches.open(VERSION), key = page ? './' : u.pathname;
    if (!page) { const hit = await c.match(key); if (hit) return hit; }
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok && r.status === 200) c.put(key, r.clone()); return r; }
    catch (err) { const hit = await c.match(key); if (hit) return hit; throw err; }
  })());
});

// The Marble Maze offline copy. Bump VERSION with BUILD in js/game.js whenever files change.
const VERSION = 'ar-v42';
const CORE = ['./', 'index.html', 'js/game.js', 'js/cloud.js', 'js/rec.js', 'js/track.js', 'js/board.js', 'js/sim.js', 'js/three.module.min.js', 'fonts/besley.woff2', 'fonts/franklin.woff2', 'img/ui/sign-the.webp', 'img/ui/workshop.webp', 'img/ui/benchtop.webp', 'img/ui/tools.webp', 'img/ui/bench.webp', 'img/ui/thumbs.webp', 'img/ui/shapes5.webp', 'img/ui/paint.webp', 'img/ui/pine.webp', 'img/ui/pots.webp', 'audio/knocks.wav', 'audio/roll.wav', 'manifest.webmanifest'];
// the old address keeps no copy: the page there only sends people on to themarblemaze.com
const OLD = /(^|\.)popcornlove\.net$/.test(self.location.hostname);
// each file is asked for with the version after it, so no saved copy along the way (Cloudflare's included) can hand over the last version's file
const load = async () => { const c = await caches.open(VERSION); await Promise.all(CORE.map(async u => { const r = await fetch(new Request(u + '?v=' + VERSION, { cache: 'no-cache' })); if (!r.ok) throw new Error(u); await c.put(u, r); })); };
self.addEventListener('install', e => { e.waitUntil((OLD ? Promise.resolve() : load()).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { if (OLD) { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ar-')).map(k => caches.delete(k)))).then(() => self.registration.unregister())); return; }
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ar-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (OLD || e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('sw.js')) return;
  const root = new URL('./', self.location).pathname; if (e.request.mode === 'navigate' && u.pathname !== root && u.pathname !== root + 'index.html') return; // the privacy page is an ordinary page, never kept as the game's own
  const page = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const c = await caches.open(VERSION), key = page ? './' : u.pathname;
    if (!page) { const hit = await c.match(key); if (hit) return hit; }
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok && r.status === 200) c.put(key, r.clone()); return r; }
    catch (err) { const hit = await c.match(key); if (hit) return hit; throw err; }
  })());
});

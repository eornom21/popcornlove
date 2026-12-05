/* Offline support for a trip app. Bump VERSION (and BUILD in src/core.js) together when files change.
   The rules were learned the hard way on an earlier app (see the repo notes):
   1. A new version does not take over by itself. It waits for the page's "go" (main.js, once nothing is loading).
   2. Nothing is handed over or kept until the whole file has arrived.
   3. Pictures and fonts are fetched fresh from the host, never from the browser's own short-lived copy.
   The page and the trip file come from the host when it answers within 3.5 seconds, else from the saved copy.
   4. Once it is in charge, the page sends "warm" with the pictures and fonts this trip uses, so the whole app opens with no signal. */
var VERSION = 'ta-v2';
function whole(res, loose) {
  return res.arrayBuffer().then(function (buf) {
    var want = +res.headers.get('Content-Length');
    if (!buf.byteLength || (!loose && want && want !== buf.byteLength && !res.headers.get('Content-Encoding'))) throw new Error('short');
    var h = { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream', 'Content-Length': String(buf.byteLength) };
    return [new Response(buf.slice(0), { status: 200, headers: h }), new Response(buf, { status: 200, headers: h })];
  });
}
self.addEventListener('install', function (e) {
  e.waitUntil(fetch(new Request('./', { cache: 'reload' })).then(function (res) {
    if (!res || !res.ok) throw new Error('page');
    return whole(res, true).then(function (two) { return caches.open(VERSION).then(function (c) { return c.put(self.registration.scope, two[1]); }); });
  }).then(function () { if (!self.registration.active) return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('message', function (e) {
  var t = e.data && e.data.t;
  if (t === 'go') e.waitUntil(self.skipWaiting());
  if (t === 'warm' && e.data.urls) e.waitUntil(caches.open(VERSION).then(function (c) {      /* the page lists the pictures and fonts this trip uses; keep the ones not kept yet */
    return e.data.urls.slice(0, 80).reduce(function (p, u) {
      return p.then(function () {
        var url; try { url = new URL(u, self.registration.scope); } catch (x) { return; }
        if (url.origin !== self.location.origin) return;
        var k = url.origin + url.pathname;
        return c.match(k).then(function (hit) {
          if (hit) return;
          return fetch(new Request(url.href, { cache: 'reload', credentials: 'same-origin' })).then(function (res) { if (!res || res.status !== 200) return; return whole(res).then(function (two) { return c.put(k, two[1]); }); })['catch'](function () {});
        });
      });
    }, Promise.resolve());
  }));
  if (t === 'tidy') e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k.indexOf('ta-v') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); })); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request; if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;                 /* weather and maps go straight to the network */
  if (/\/sw\.js$/.test(url.pathname) || /\/public$/.test(url.pathname)) return;
  var page = req.mode === 'navigate', trip = /\/trip\.json$/.test(url.pathname);
  if (page || trip) {
    var key = page ? self.registration.scope : url.origin + url.pathname;
    e.respondWith(new Promise(function (done) {
      var settled = false, timer = 0;
      function saved() { return caches.open(VERSION).then(function (c) { return c.match(key); }).then(function (r) { return r || caches.match(key); }); }
      function give(r) { if (!settled && r) { settled = true; clearTimeout(timer); done(r); return true; } return false; }
      var net = fetch(req).then(function (res) {
        if (!res || !res.ok) return saved().then(function (r) { give(r || res); });
        return whole(res, true).then(function (two) { give(two[0]); return caches.open(VERSION).then(function (c) { return c.put(key, two[1]); }); });
      })['catch'](function () { return saved().then(function (r) { if (!give(r)) { settled = true; done(Response.error()); } }); });
      e.waitUntil(net);
      timer = setTimeout(function () { saved().then(give); }, 3500);
    }));
    return;
  }
  if (!/\.(webp|jpg|jpeg|png|woff2|webmanifest|ics)$/.test(url.pathname)) return;
  var again = url.searchParams.has('r'), k = url.origin + url.pathname;
  e.respondWith((again ? Promise.resolve(null) : caches.open(VERSION).then(function (c) { return c.match(k); })).then(function (hit) {
    if (hit) return hit;
    return fetch(new Request(req.url, { cache: 'reload', credentials: 'same-origin' })).then(function (res) {
      if (!res || res.status !== 200) return res;
      return whole(res).then(function (two) { e.waitUntil(caches.open(VERSION).then(function (c) { return c.put(k, two[1]); })['catch'](function () {})); return two[0]; });
    });
  }));
});

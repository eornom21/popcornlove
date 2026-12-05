/* Offline support for the Monroe Holidays app. Bump VERSION (and BUILD in _build/src/data.js) when files change.

   Three rules, each learned the hard way (see CLAUDE.md, v20):
   1. A new version does NOT take over by itself. It waits until the page says "go" (main.js, once nothing is
      still loading). On an iPhone a take-over in the first seconds cut off the pictures that were still
      arriving, and the iPhone showed a "?" box for them for as long as the app stayed open.
   2. Nothing is handed to the page, or kept, until the whole file has arrived. A half-arrived picture is
      thrown away and the page asks again.
   3. Everything is fetched fresh from the host (never from the browser's own 10-minute copy), so a picture
      that was redrawn under the same name is picked up by the next version. */
var VERSION = 'mh-v21';
/* must all arrive, or this version is not installed */
var CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'img/ff-fist-up.webp', 'img/hero-off.jpg', 'fonts/shrikhand.woff2', 'fonts/figtree.woff2'];
/* nice to have on the phone before anyone taps: fetched one at a time when the page asks ("warm"); a miss is fine */
var EXTRA = ['img/fun/lit-win.webp', 'img/fun/lit-lamp.webp', 'img/fun/lit-tree.webp', 'img/fun/pk-deer.webp', 'img/fun/pk-snowman.webp', 'img/fun/pk-hat.webp',
  'img/fun/ftree-s.webp', 'img/fun/room-s.jpg', 'img/fun/scanner-s.jpg', 'img/fun/snowball.webp', 'img/fun/splat.webp', 'img/fun/sleigh.webp', 'img/fun/orns.webp',
  'img/hero-lit.jpg', 'img/fun/smoke.webp', 'img/fun/twinkle.webp'];

function whole(res, isPage) {   /* the complete file as two copies (one to hand over, one to keep), or a rejection */
  return res.arrayBuffer().then(function (buf) {
    var want = +res.headers.get('Content-Length');
    /* a picture that says how long it is must be that long (the page's own length is not checked: it can arrive packed) */
    if (!buf.byteLength || (!isPage && want && want !== buf.byteLength && !res.headers.get('Content-Encoding'))) throw new Error('short');
    var h = { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream', 'Content-Length': String(buf.byteLength) };
    return [new Response(buf.slice(0), { status: 200, headers: h }), new Response(buf, { status: 200, headers: h })];
  });
}
function fresh(url) { return fetch(new Request(url, { cache: 'reload', credentials: 'same-origin' })); }
function keep(key, url) {   /* fetch one file fresh and keep it; rejects if it did not arrive whole */
  return fresh(url || key).then(function (res) {
    if (!res || res.status !== 200) throw new Error('status ' + (res && res.status));
    return whole(res, /(\/|\.html)$/.test(key)).then(function (two) { return caches.open(VERSION).then(function (c) { return c.put(key, two[1]); }).then(function () { return two[0]; }); });
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(Promise.all(CORE.map(function (f) { return keep(f); })).then(function () {
    /* the very first install has no older version to wait for; an update waits for the page's "go" */
    if (!self.registration.active) return self.skipWaiting();
  }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('message', function (e) {
  var t = e.data && e.data.t;
  if (t === 'go') { e.waitUntil(self.skipWaiting()); return; }
  if (t === 'tidy') {   /* older versions' copies go once this one has settled in */
    e.waitUntil(caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('mh-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }));
    return;
  }
  if (t === 'warm') {
    e.waitUntil(caches.open(VERSION).then(function (c) {
      return EXTRA.reduce(function (p, f) {
        return p.then(function () { return c.match(f); }).then(function (hit) { return hit || keep(f)['catch'](function () {}); });
      }, Promise.resolve());
    }));
    return;
  }
  if (t === 'ver' && e.ports && e.ports[0]) e.ports[0].postMessage(VERSION);
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   /* the family store and store pictures go straight to the network */
  if (/\/sw\.js$/.test(url.pathname)) return;
  var isPage = /(\/|index\.html)$/.test(url.pathname);
  if (isPage && req.mode !== 'navigate') return;      /* the app's own "is there a newer version?" check must see the host, not a saved copy */

  if (req.mode === 'navigate') {
    /* The page: the host's copy if it answers within 3.5 seconds, otherwise the saved copy now and the
       host's copy kept for next time (the app notices a newer build by itself and reloads when idle). */
    e.respondWith(new Promise(function (done) {
      var settled = false, timer = 0;
      function saved() { return caches.open(VERSION).then(function (c) { return c.match('./'); }).then(function (r) { return r || caches.match('./'); }); }
      function give(r) { if (!settled && r) { settled = true; clearTimeout(timer); done(r); return true; } return false; }
      var net = fetch(req).then(function (res) {
        if (!res || !res.ok) return saved().then(function (r) { give(r || res); });   /* the host hiccuped: show the saved copy */
        return whole(res, true).then(function (two) {
          give(two[0]);
          return caches.open(VERSION).then(function (c) { return c.put('./', two[1]); });
        });
      })['catch'](function () { return saved().then(function (r) { if (!give(r)) { settled = true; done(Response.error()); } }); });
      e.waitUntil(net);
      timer = setTimeout(function () { saved().then(give); }, 3500);
    }));
    return;
  }

  /* Everything else (pictures, fonts): this version's saved copy, else fetch it whole and keep it.
     "?r=" on the address means the page is asking again for a picture that failed: skip the saved copy. */
  var key = url.origin + url.pathname, again = url.searchParams.has('r');
  e.respondWith((again ? Promise.resolve(null) : caches.open(VERSION).then(function (c) { return c.match(key); })).then(function (hit) {
    if (hit) return hit;
    var p = fresh(req.url).then(function (res) {
      if (!res || res.status !== 200) return res;
      return whole(res).then(function (two) {
        e.waitUntil(caches.open(VERSION).then(function (c) { return c.put(key, two[1]); })['catch'](function () {}));
        return two[0];
      });
    });
    return p;
  }));
});

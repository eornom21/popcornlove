/* Offline support for the Creek Crew app (the Monroe Holidays app's sw.js; its rules are in the repo CLAUDE.md, v20 and v22). Bump VERSION (and BUILD in _build/src/app.js) when files change.

   Three rules, each learned the hard way (see CLAUDE.md, v20):
   1. A new version does NOT take over by itself. It waits until the page says "go" (main.js, once nothing is
      still loading). On an iPhone a take-over in the first seconds cut off the pictures that were still
      arriving, and the iPhone showed a "?" box for them for as long as the app stayed open.
   2. Nothing is handed to the page, or kept, until the whole file has arrived. A half-arrived picture is
      thrown away and the page asks again.
   3. Everything is fetched fresh from the host (never from the browser's own 10-minute copy).
   4. ASSETS (written by _build/build.py, never by hand) gives each picture and font a short hash of its
      bytes. A file is kept under its name plus that hash, so a new version copies what has not changed
      from the old version's shelf instead of downloading it again, and a picture that was redrawn under
      the same name can never be mistaken for the old one. */
var VERSION = 'cc-v3';
var ASSETS = /*ASSETS*/{"fonts/caveat-OFL.txt":"a3431424ab","fonts/caveat.woff2":"94184f016b","fonts/figtree.woff2":"57fd1acf8d","fonts/fraunces-OFL.txt":"7f46386090","fonts/fraunces.woff2":"eb27eca6fe","icon-180.png":"3f340ccd16","icon-192.png":"68eda51bee","icon-512.png":"68f475fc74","icon-512m.png":"4488f2f5a4","img/a-dogwalk.webp":"65bae8722e","img/a-hike.webp":"cbfa306c7f","img/a-kickbox.webp":"167aca8262","img/a-other.webp":"33e22f9688","img/a-pilates.webp":"a75ca17a8d","img/a-run.webp":"37c7af235b","img/a-spin.webp":"09f3418052","img/a-strength.webp":"c975c2ff5e","img/a-walk.webp":"fd20b047ec","img/a-yoga.webp":"4406838f7a","img/bunting.webp":"871cf021eb","img/c-bath.webp":"d7576a19be","img/c-book.webp":"2e42c39606","img/c-coffee.webp":"3927b2ee28","img/c-dessert.webp":"6376cf0c61","img/c-dog.webp":"ea74196187","img/c-food.webp":"6e26eb4aaa","img/c-friend.webp":"16d3c7d0a6","img/c-martini.webp":"5d5c8bb738","img/c-mind.webp":"9d55552aae","img/c-scroll.webp":"f3a0dfd2c9","img/c-skin.webp":"f2ca904a7d","img/c-sleep.webp":"6247274d69","img/c-soda.webp":"36c731a37a","img/c-treat.webp":"ba59d19f49","img/c-wine.webp":"ab7ed07734","img/cheers.webp":"21b7ae3b9d","img/cheers2.webp":"983d427ee5","img/dog-champ.webp":"4adb38ee8c","img/dog-couch.webp":"62638e48c5","img/dog-jog.webp":"64314d5bd0","img/dog-stretch.webp":"40396b21e0","img/hero.jpg":"0a76a447fd","img/linen.jpg":"4ece9ad2c3","img/road.jpg":"08a97ea00f","img/s-bridge.webp":"7ec2c7825e","img/s-diablo.webp":"0733e83022","img/s-napa.webp":"b375c1d18b","img/s-res.webp":"5a4edd1231","img/s-steak.webp":"282889eb81","img/s-vines.webp":"5e9f5ae5c5","img/s-wc.webp":"50a5f335db","img/s-winery.webp":"f1bfd4d230","img/title.webp":"6a089a9f9a","img/title2.webp":"2355e044ae","manifest.webmanifest":"bad8b71023"}/*END*/;
/* must all arrive, or this version is not installed */
var CORE = ['./', 'index.html', 'manifest.webmanifest', 'img/hero.jpg', 'img/title2.webp', 'fonts/fraunces.woff2', 'fonts/figtree.woff2'];
/* nice to have on the phone before anyone taps: fetched one at a time when the page asks ("warm"); a miss is fine */
var EXTRA = ['img/dog-jog.webp', 'img/dog-couch.webp', 'img/dog-stretch.webp', 'img/dog-champ.webp', 'fonts/caveat.woff2', 'img/linen.jpg', 'img/bunting.webp', 'img/road.jpg', 'img/cheers2.webp'];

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
var BASE = self.registration.scope;                    /* https://host/ */
function rel(u) { return u.indexOf(BASE) === 0 ? u.slice(BASE.length).replace(/[?#].*$/, '') : null; }
/* the name a file is kept under: with its hash when build.py knows the file, plain otherwise */
function shelf(path) { path = path.replace(/^\.\//, ''); return BASE + path + (ASSETS[path] ? '?h=' + ASSETS[path] : ''); }
function have(path) {     /* this version's copy; else an older version's copy of the very same bytes, moved over */
  var key = shelf(path);
  return caches.open(VERSION).then(function (c) {
    return c.match(key).then(function (hit) {
      if (hit || !ASSETS[path.replace(/^\.\//, '')]) return hit;
      return caches.match(key).then(function (old) { if (!old) return old; return c.put(key, old.clone()).then(function () { return old; }); });
    });
  });
}
function keep(path) {   /* fetch one file fresh and keep it; rejects if it did not arrive whole */
  return fresh(BASE + path.replace(/^\.\//, '')).then(function (res) {
    if (!res || res.status !== 200) throw new Error('status ' + (res && res.status));
    return whole(res, /(^\.\/$|\.html$)/.test(path)).then(function (two) { return caches.open(VERSION).then(function (c) { return c.put(shelf(path), two[1]); }).then(function () { return two[0]; }); });
  });
}
function get1(path) { return have(path).then(function (hit) { return hit || keep(path); }); }

self.addEventListener('install', function (e) {
  /* the page itself is always fetched; pictures and fonts that have not changed are moved over from the older version */
  e.waitUntil(Promise.all(CORE.map(function (f) { return ASSETS[f] ? get1(f) : keep(f); })).then(function () {
    /* the very first install has no older version to wait for; an update waits for the page's "go" */
    if (!self.registration.active) return self.skipWaiting();
  }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
/* notifications (v43): the Worker sends {title, body, tag, url}; a tap opens the app at url, or tells an open copy to go there */
self.addEventListener('push', function (e) {
  var m = {}; try { m = e.data ? e.data.json() : {}; } catch (x) { m = { body: e.data ? e.data.text() : '' }; }
  if (m.tag) self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (c) { c.postMessage({ sync: 1 }); }); });   /* an open app checks for the challenge at once */
  e.waitUntil(self.registration.showNotification(m.title || 'Tuesday Crew', { body: m.body || '', tag: m.tag || 'cc', icon: 'icon-192.png', badge: 'icon-192.png', data: { url: m.url || '/' } }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if ('focus' in cs[i]) { cs[i].postMessage({ go: url }); return cs[i].focus(); }
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});

self.addEventListener('message', function (e) {
  var t = e.data && e.data.t;
  if (t === 'go') { e.waitUntil(self.skipWaiting()); return; }
  if (t === 'tidy') {   /* older versions' shelves go once this one has settled in; what they hold that is still current comes along first */
    var want = {}, p; for (p in ASSETS) want[shelf(p)] = 1;
    e.waitUntil(caches.keys().then(function (keys) {
      keys = keys.filter(function (k) { return k.indexOf('cc-') === 0 && k !== VERSION; });
      return caches.open(VERSION).then(function (cur) {
        return keys.reduce(function (chain, name) {
          return chain.then(function () { return caches.open(name); }).then(function (old) {
            return old.keys().then(function (reqs) {
              return reqs.reduce(function (c2, rq) {
                if (!want[rq.url]) return c2;
                return c2.then(function () { return cur.match(rq.url); }).then(function (hit) { if (hit) return; return old.match(rq).then(function (r) { if (r) return cur.put(rq.url, r); }); });
              }, Promise.resolve());
            });
          })['catch'](function () {}).then(function () { return caches.delete(name); });
        }, Promise.resolve());
      });
    }));
    return;
  }
  if (t === 'warm') {
    e.waitUntil(EXTRA.reduce(function (p, f) { return p.then(function () { return get1(f); })['catch'](function () {}); }, Promise.resolve()));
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
      function saved() { return caches.open(VERSION).then(function (c) { return c.match(BASE); }).then(function (r) { return r || caches.match(BASE); }); }
      function give(r) { if (!settled && r) { settled = true; clearTimeout(timer); done(r); return true; } return false; }
      var net = fetch(req).then(function (res) {
        if (!res || !res.ok) return saved().then(function (r) { give(r || res); });   /* the host hiccuped: show the saved copy */
        return whole(res, true).then(function (two) {
          give(two[0]);
          return caches.open(VERSION).then(function (c) { return c.put(BASE, two[1]); });
        });
      })['catch'](function () { return saved().then(function (r) { if (!give(r)) { settled = true; done(Response.error()); } }); });
      e.waitUntil(net);
      timer = setTimeout(function () { saved().then(give); }, 3500);
    }));
    return;
  }

  /* Everything else (pictures, fonts): this version's saved copy, else fetch it whole and keep it.
     "?r=" on the address means the page is asking again for a picture that failed: skip the saved copy. */
  var path = rel(url.origin + url.pathname), again = url.searchParams.has('r');
  if (path === null) return;
  e.respondWith((again ? Promise.resolve(null) : have(path)).then(function (hit) {
    if (hit) return hit;
    return fresh(req.url).then(function (res) {
      if (!res || res.status !== 200) return res;
      return whole(res).then(function (two) {
        e.waitUntil(caches.open(VERSION).then(function (c) { return c.put(shelf(path), two[1]); })['catch'](function () {}));
        return two[0];
      });
    });
  }));
});

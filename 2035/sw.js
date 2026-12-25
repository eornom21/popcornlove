/* 2035 Record Book: opens without a signal once it has been opened. Written by _build/make_sw.py; never edit by hand.
   - The page comes from the network whenever it answers within four seconds (so updates show at once), otherwise
     from the saved copy.
   - The numbers (data.js, draft.js, bench.js) are saved under their ?v= stamp. The saved copy of that very stamp is used at
     once and a fresh one is fetched for next time; a new stamp is always fetched. So a page is never paired with
     another version's numbers unless there is no signal and nothing else to show.
   - Fonts and pictures come from the saved copy first. Each is saved under a fingerprint of its contents (FILES).
   - It never takes over a page that is already open: an iPhone can drop whatever is still arriving when that
     happens (the lesson from the family holiday app, 12/5). */
var VERSION = 'rb-20261224h', STILL = 'rb-still';
var PAGE = ["./", "data.js?v=20261224h", "draft.js?v=20261224h", "bench.js?v=20261224h", "manifest.webmanifest"];
var FILES = {"fonts/barlow-latin-400-normal.woff2":"4f0f26f1","fonts/barlow-latin-500-normal.woff2":"ad8e9490","fonts/barlow-latin-600-normal.woff2":"800311e3","fonts/barlow-latin-700-normal.woff2":"25ba8a97","fonts/barlow-semi-condensed-latin-500-normal.woff2":"9df48d66","fonts/barlow-semi-condensed-latin-600-normal.woff2":"1a7f4369","fonts/barlow-semi-condensed-latin-700-normal.woff2":"eb34aa6d","fonts/cinzel-latin-600-normal.woff2":"f013ac32","fonts/cinzel-latin-700-normal.woff2":"e30aae05","fonts/league-gothic-latin-400-normal.woff2":"ab2e2749","img/m-amy-160.webp":"82237801","img/m-arjuna-160.webp":"7483f2f2","img/m-brad-160.webp":"8b5e4a3a","img/m-courtenay-160.webp":"122302a8","img/m-dave-160.webp":"afb57001","img/m-generic-160.webp":"465f3129","img/m-house-160.webp":"8251f6cb","img/m-katie-160.webp":"435d7cb2","img/m-kim-160.webp":"76ae0258","img/m-mary-160.webp":"bb1d6264","img/m-mattm-160.webp":"13705c00","img/m-mattr-160.webp":"72f3137a","img/m-melissa-160.webp":"9463f3c7","img/m-nate-160.webp":"37004a86","img/m-tony-160.webp":"ff863626","img/m-amy-512.webp":"3d07004c","img/m-arjuna-512.webp":"d3ee3a36","img/m-brad-512.webp":"0f47b581","img/m-courtenay-512.webp":"0f9781b1","img/m-dave-512.webp":"ad3ffd01","img/m-generic-512.webp":"d6eab0b9","img/m-house-512.webp":"65bde9ce","img/m-katie-512.webp":"67c8d0ce","img/m-kim-512.webp":"a8f589ca","img/m-mary-512.webp":"10938df1","img/m-mattm-512.webp":"580f3d78","img/m-mattr-512.webp":"e55376ef","img/m-melissa-512.webp":"33628fb7","img/m-nate-512.webp":"54ac3ac6","img/m-tony-512.webp":"2c025538","img/basement-800.webp":"dbc47141","img/belt-800.webp":"e2cc84a2","img/bench-800.webp":"32d5a9fe","img/book-800.webp":"94f143c0","img/cover-800.webp":"03ac7bba","img/draftroom-800.webp":"4ebcdeb3","img/hall-800.webp":"5ec06293","img/helmets-800.webp":"989f53e1","img/hero-800.webp":"c6c7441e","img/ledger-800.webp":"a634f10c","img/loserhero-800.webp":"106f55bf","img/protest-800.webp":"f01d3779","img/raccoon-800.webp":"1cf860aa","img/rules-800.webp":"f0e8ac24","img/scoreboard-800.webp":"8d11dc38","img/shelf-800.webp":"91baa069","img/show-800.webp":"c9e01850","img/toilet-800.webp":"f269d1bf","img/waivers-800.webp":"3401acc9"};
function key(p){ return p + '?h=' + FILES[p]; }
self.addEventListener('install', function(e){
  e.waitUntil(Promise.all([
    caches.open(VERSION).then(function(c){ return Promise.all(PAGE.map(function(u){
      return fetch(u, {cache: 'reload'}).then(function(r){ if(r.ok) return c.put(u, r); }).catch(function(){}); })); }),
    caches.open(STILL).then(function(c){ return Promise.all(Object.keys(FILES).map(function(p){
      return c.match(key(p)).then(function(hit){ return hit || fetch(p, {cache: 'reload'}).then(function(r){ if(r.ok) return c.put(key(p), r); }).catch(function(){}); }); })); })
  ]));
});
self.addEventListener('activate', function(e){
  e.waitUntil(Promise.all([
    caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k.indexOf('rb-') === 0 && k !== VERSION && k !== STILL; }).map(function(k){ return caches.delete(k); })); }),
    caches.open(STILL).then(function(c){ return c.keys().then(function(rs){ var want = {};
      Object.keys(FILES).forEach(function(p){ want[new URL(key(p), self.registration.scope).href] = 1; });
      return Promise.all(rs.filter(function(r){ return !want[r.url]; }).map(function(r){ return c.delete(r); })); }); })
  ]));
});
function host(u){ return fetch(new Request(u, {cache: 'reload', credentials: 'same-origin'})); }   // the host's own copy, never the browser's ten-minute one
function fresh(e, u, k){   // the network if it answers in time, else the saved copy
  e.respondWith(new Promise(function(done){ var over = false;
    function saved(any){ return caches.match(k).then(function(r){ return r || (any ? caches.match(k.split('?')[0], {ignoreSearch: true}) : r); }); }
    function give(r){ if(!over && r){ over = true; done(r); } }
    var t = setTimeout(function(){ saved(false).then(give); }, 4000);
    e.waitUntil(host(u).then(function(r){ clearTimeout(t);
      if(!r || !r.ok) return saved(true).then(function(s){ give(s || r); });
      var copy = r.clone(); give(r);
      return caches.open(VERSION).then(function(c){ return c.put(k, copy); }).catch(function(){});
    }, function(){ clearTimeout(t); return saved(true).then(function(s){ give(s || Response.error()); }); }));
  }));
}
function stamped(e, k){   // this very version's saved copy at once, and a fresh one fetched for next time; else the network
  e.respondWith(caches.match(k).then(function(hit){
    var got = host(k).then(function(r){ if(r && r.ok){ var copy = r.clone(); e.waitUntil(caches.open(VERSION).then(function(c){ return c.put(k, copy); }).catch(function(){})); } return r; });
    function loose(){ return caches.match(k.split('?')[0], {ignoreSearch: true}); }
    if(hit){ e.waitUntil(got.catch(function(){})); return hit; }
    return got.then(function(r){ return r && r.ok ? r : loose().then(function(s){ return s || r; }); }, function(){ return loose().then(function(s){ return s || Response.error(); }); });
  }));
}
function still(e, req, rel){   // the saved copy if there is one, else the network (and keep it)
  var k = FILES[rel] ? key(rel) : req.url;
  e.respondWith(caches.open(STILL).then(function(c){ return c.match(k).then(function(hit){ if(hit) return hit;
    return fetch(req).then(function(r){ if(r && r.ok && r.type === 'basic') e.waitUntil(c.put(k, r.clone()).catch(function(){})); return r; },
      function(){ var small = rel.replace('-1600.', '-800.');   // no signal and no big banner saved: the phone-size one will do
        return (small !== rel && FILES[small] ? c.match(key(small)) : Promise.resolve()).then(function(s){ return s || Response.error(); }); }); }); }));
}
self.addEventListener('fetch', function(e){
  var req = e.request; if(req.method !== 'GET') return;
  var url = new URL(req.url), scope = self.registration.scope, base = new URL(scope).pathname;
  if(url.origin !== self.location.origin || url.pathname.indexOf(base) !== 0) return;
  var rel = url.pathname.slice(base.length);
  if(rel === 'sw.js') return;
  if(rel === '' || rel === 'index.html') fresh(e, scope, scope);
  else if(rel === 'data.js' || rel === 'draft.js' || rel === 'bench.js' || rel === 'manifest.webmanifest') stamped(e, req.url);
  else if(rel.indexOf('img/') === 0 || rel.indexOf('fonts/') === 0) still(e, req, rel);
  // anything else under this folder is left to the browser
});

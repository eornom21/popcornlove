"""Writes ../sw.js, the file that lets the record book open without a signal once it has been opened.

    python3 2035/_build/make_sw.py

Run it after bumping the ?v= stamp in index.html, and after adding or replacing a font, a mascot or a picture.
- The version is that stamp, so a new stamp makes phones fetch the page and the numbers again.
- Fonts and pictures are kept apart under a short fingerprint of each file, so a new version does not download
  them again, and a replaced picture can never be mistaken for the old one.
Check it with tests/offline_check.py."""
import os, re, glob, json, hashlib
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.abspath(os.path.join(here, '..'))
def read(p, mode='r'):
    with open(os.path.join(site, p), mode) as f: return f.read()
stamp = re.search(r'data\.js\?v=(\w+)', read('index.html')).group(1)
rel = lambda pat: sorted(os.path.relpath(p, site).replace(os.sep, '/') for p in glob.glob(os.path.join(site, pat)))
# everything a page can show: fonts, both sizes of mascot, and the phone-size banner and card pictures
keep = rel('fonts/*.woff2') + rel('img/m-*-160.webp') + rel('img/m-*-512.webp') + rel('img/*-800.webp')
files = {p: hashlib.sha1(read(p, 'rb')).hexdigest()[:8] for p in keep}
size = sum(os.path.getsize(os.path.join(site, p)) for p in keep)
page = ['./', 'data.js?v=' + stamp, 'draft.js?v=' + stamp, 'bench.js?v=' + stamp, 'manifest.webmanifest']
js = '''/* 2035 Record Book: opens without a signal once it has been opened. Written by _build/make_sw.py; never edit by hand.
   - The page comes from the network whenever it answers within four seconds (so updates show at once), otherwise
     from the saved copy.
   - The numbers (data.js, draft.js, bench.js) are saved under their ?v= stamp. The saved copy of that very stamp is used at
     once and a fresh one is fetched for next time; a new stamp is always fetched. So a page is never paired with
     another version's numbers unless there is no signal and nothing else to show.
   - Fonts and pictures come from the saved copy first. Each is saved under a fingerprint of its contents (FILES).
   - It never takes over a page that is already open: an iPhone can drop whatever is still arriving when that
     happens (the lesson from the family holiday app, 12/5). */
var VERSION = 'rb-__STAMP__', STILL = 'rb-still';
var PAGE = __PAGE__;
var FILES = __FILES__;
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
'''.replace('__STAMP__', stamp).replace('__PAGE__', json.dumps(page)).replace('__FILES__', json.dumps(files, separators=(',', ':')))
with open(os.path.join(site, 'sw.js'), 'w') as f: f.write(js)
print('sw.js written: version rb-%s, %d fonts and pictures kept (%.2f MB)' % (stamp, len(keep), size / 1e6))

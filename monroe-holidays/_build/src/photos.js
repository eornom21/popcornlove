/* ====================================================================
   Family album. A photo is made smaller on the phone (1600px, plus a 400px
   preview), sent to the family store with the code in the request body, and
   kept on each phone so it opens without a signal. Never on the public page.
   ==================================================================== */
var ALB = { items: get('alb', []), at: 0, loading: false, q: [], urls: {}, db: null, dbFail: false, view: -1, err: '' };
function albDb(cb) {
  if (ALB.db) { cb(ALB.db); return; }
  if (ALB.dbFail || !window.indexedDB) { cb(null); return; }
  try {
    var r = indexedDB.open('mh-album', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('t'); r.result.createObjectStore('f'); };
    r.onsuccess = function () { ALB.db = r.result; cb(ALB.db); };
    r.onerror = function () { ALB.dbFail = true; cb(null); };
  } catch (e) { ALB.dbFail = true; cb(null); }
}
function albDbGet(st, id, cb) { albDb(function (db) { if (!db) { cb(null); return; } try { var q = db.transaction(st).objectStore(st).get(id); q.onsuccess = function () { cb(q.result || null); }; q.onerror = function () { cb(null); }; } catch (e) { cb(null); } }); }
function albDbPut(st, id, v) { albDb(function (db) { if (!db) return; try { db.transaction(st, 'readwrite').objectStore(st).put(v, id); } catch (e) {} }); }
function albWipe() { ALB.items = []; set('alb', []); albDb(function (db) { if (!db) return; ['t', 'f'].forEach(function (s) { try { db.transaction(s, 'readwrite').objectStore(s).clear(); } catch (e) {} }); }); }
function albPost(path, body, kind, cb) {
  if (!window.fetch || !connected()) { cb(0); return; }
  var done = false, to = setTimeout(function () { if (!done) { done = true; cb(0); } }, kind === 'up' ? 120000 : 40000);
  fetch(SYNC_URL + '/album/' + path, { method: 'POST', body: body }).then(function (r) {
    return (r.status === 200 && kind === 'img' ? r.arrayBuffer() : r.json()).then(function (d) { if (!done) { done = true; clearTimeout(to); cb(r.status, d); } });
  })['catch'](function () { if (!done) { done = true; clearTimeout(to); cb(0); } });
}
function albRefresh(cb) {
  if (!connected() || ALB.loading) { if (cb) cb(); return; }
  ALB.loading = true;
  albPost('list', JSON.stringify({ code: S.cfg.code }), '', function (s, j) {
    ALB.loading = false;
    if (s === 200 && j && j.items) { ALB.items = j.items; ALB.at = Date.now(); ALB.err = ''; set('alb', j.items); }
    else ALB.err = s === 403 ? 'code' : 'net';
    if (TAB === 'photos') renderPhotos();
    if (cb) cb();
  });
}
function albMaybeRefresh() { if (connected() && Date.now() - ALB.at > 15000) albRefresh(); }
function albTell() { put('al:' + devId(), { n: ALB.items.length }, true); }
function albSrc(k, id, cb) {
  var key = k + id; if (ALB.urls[key]) { cb(ALB.urls[key]); return; }
  albDbGet(k, id, function (buf) {
    function fin(b) { if (!b) { cb(null); return; } var u = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); ALB.urls[key] = u; cb(u); }
    if (buf) { fin(buf); return; }
    albPost('get', JSON.stringify({ code: S.cfg.code, id: id, k: k }), 'img', function (s, d) {
      if (s === 200 && d && d.byteLength > 100) { albDbPut(k, id, d); fin(d); } else cb(null);
    });
  });
}
function albDayLabel(t) { var d = new Date(t); return WDL[d.getDay()] + ', ' + MO[d.getMonth()] + ' ' + d.getDate(); }
function renderPhotos() {
  var c = $('photos');
  if (!connected()) { c.innerHTML = lockCard('The family photo album'); return; }
  var h = '<div class="btns ptop"><button class="btn pri big" data-act="addphoto">' + ico('camera') + 'Add photos</button><button class="btn big" data-act="albrefresh" aria-label="Check for new photos">' + ico('refresh') + '</button></div>' +
    '<p class="lhint">' + ico('lock') + '<span>Only phones with the family code can see these.</span></p>' +
    (ALB.items.length ? '<p class="lhint">' + ico('fit') + '<span>Tap or click a photo to see it full size.</span></p>' : '');   /* Uncle Dave, 12/12 */
  if (ALB.q.length) h += '<p class="note" style="margin-top:10px">' + (ALB.paused ? esc(ALB.paused) + '. <button class="chip sm" data-act="albgo">Try now</button>' : 'Adding ' + ALB.q.length + (ALB.q.length === 1 ? ' photo' : ' photos') + '…') + '</p>';
  if (ALB.err === 'net' && !ALB.items.length) h += '<p class="note" style="margin-top:10px">Can’t reach the album right now. Check the signal.</p>';
  var day = '', list = ALB.items;
  if (!list.length && !ALB.q.length) h += '<div class="box center empty">' + ico('camera', 'big') + '<p><b>No photos yet</b></p><p class="note">Add the first one. Everyone with the family code will see it.</p></div>';
  list.forEach(function (x, i) {
    var d = albDayLabel(x.t); if (d !== day) { if (day) h += '</div>'; day = d; h += '<div class="aday">' + esc(d) + '</div><div class="agrid">'; }
    /* v46 (Uncle Dave, 12/12: "show the full aspect ratio of the thumbnails"): each photo keeps its own shape;
       rows are filled edge to edge by giving each one a share of the row as wide as its shape (.agrid flex) */
    var ar = x.w > 0 && x.h > 0 ? Math.max(0.4, Math.min(3, x.w / x.h)) : 1;
    h += '<button data-albv="' + i + '" style="--ar:' + ar.toFixed(3) + '" aria-label="Photo from ' + esc(x.by) + '"><img data-th="' + x.id + '" alt=""></button>';
  });
  if (day) h += '</div>';
  h += '<p class="small" style="margin-top:14px">Photos are made smaller before they go up, so keep your originals. Videos don’t fit.</p>';
  c.innerHTML = h;
  Array.prototype.forEach.call(c.querySelectorAll('img[data-th]'), function (im) { albSrc('t', im.getAttribute('data-th'), function (u) { if (u) im.src = u; }); });
}
function shrinkPhoto(file, cb) {
  var u = URL.createObjectURL(file), im = new Image();
  im.onload = function () {
    function at(max, q) { var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); }
    try { var f = at(1600, .82); if (f.length * .75 > 880 * 1024) f = at(1300, .75); var t = at(400, .7); URL.revokeObjectURL(u); cb({ full: dataBuf(f), thumb: dataBuf(t), w: im.width, h: im.height }); }
    catch (e) { URL.revokeObjectURL(u); cb(null); }
  };
  im.onerror = function () { URL.revokeObjectURL(u); cb(null); };
  im.src = u;
}
function dataBuf(d) { var b = atob(d.split(',')[1]), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
/* The queue of photos on their way to the album. Each keeps one id for all its tries, so a photo that
   arrived but whose answer was lost is not added twice; a failure pauses the queue, it never empties it. */
function albAdd(files, done) {
  var all = Array.prototype.slice.call(files || []), room = Math.max(0, 20 - ALB.q.length), take = all.slice(0, room);
  if (!all.length) return;
  if (all.length > take.length) toast(take.length ? 'Adding the first ' + take.length + '. Pick the other ' + (all.length - take.length) + ' again when these are in' : 'Twenty photos are already on their way. Add more when they’re in');
  ALB.q = ALB.q.concat(take.map(function (f) { return { f: f, id: uid(), n: 0, done: done }; })); ALB.paused = ''; renderPhotos(); albPump();
}
function albPump() {
  if (albPump.busy || !ALB.q.length) return;
  albPump.busy = true;
  var it = ALB.q[0], f = it.f;
  function fin(ok) { if (it.done) { var d = it.done; it.done = null; safely(function () { d(ok); }); } }
  shrinkPhoto(f, function (r) {
    if (!r) { ALB.q.shift(); albPump.busy = false; fin(false); toast('One photo couldn’t be read'); renderPhotos(); albPump(); return; }
    var id = it.id, meta = new TextEncoder().encode(JSON.stringify({ code: S.cfg.code, id: id, by: me(), w: r.w, h: r.h })), head = new Uint8Array(8 + meta.length), dv = new DataView(head.buffer);
    dv.setUint32(0, meta.length); head.set(meta, 4); dv.setUint32(4 + meta.length, r.thumb.length);
    albPost('add', new Blob([head, r.thumb, r.full]), 'up', function (s, j) {
      albPump.busy = false;
      if (s === 200) { ALB.q.shift(); albDbPut('t', id, r.thumb.buffer); albDbPut('f', id, r.full.buffer); if (j && j.item) { ALB.items = ALB.items.filter(function (y) { return y.id !== id; }); ALB.items.unshift(j.item); } set('alb', ALB.items); albTell(); fin(true); renderPhotos(); albPump(); }
      else if (s === 429) { ALB.q.forEach(function (q) { if (q.done) safely(function () { q.done(false); }); }); ALB.q = []; toast(j && j.error === 'full' ? 'The album is full' : 'The album has taken all it can today'); renderPhotos(); }
      else if (s === 403) { ALB.q.forEach(function (q) { if (q.done) safely(function () { q.done(false); }); }); ALB.q = []; toast('The family code changed'); renderPhotos(); }
      else if (s === 413 || s === 415) { ALB.q.shift(); fin(false); toast('That one is too big for the album'); renderPhotos(); albPump(); }
      else if (++it.n < 3) { setTimeout(albPump, it.n * 2500); }          /* no answer: the same photo, the same id, a little later */
      else { it.n = 0; ALB.paused = 'No signal. ' + (ALB.q.length === 1 ? 'Your photo is' : 'Your ' + ALB.q.length + ' photos are') + ' waiting and will go when it’s back'; fin(false); toast('No signal. Your photos are waiting'); renderPhotos(); }
    });
  });
}
function albView(i) {
  var L = ALB.items, x = L[i], v = $('viewer'); if (!x) return;
  ALB.view = i;
  var canDel = x.by === me() || me() === 'Nate' || me() === 'Courtenay';
  v.innerHTML = '<div class="vt"><span>' + esc(x.by || '') + ' · ' + esc(albDayLabel(x.t)) + ' · ' + (i + 1) + ' of ' + L.length + '</span><button class="x" data-act="viewclose" aria-label="Close">' + ico('x') + '</button></div>' +
    '<div class="vi"><img id="vimg" alt=""><button class="nav l" data-albnav="-1" aria-label="Previous">‹</button><button class="nav r" data-albnav="1" aria-label="Next">›</button></div>' +
    '<div class="vb"><button class="btn" data-act="albshare">Save or share</button>' + (canDel ? '<button class="btn" data-act="albdel">Remove</button>' : '') + '</div>';
  v.className = 'viewer on'; focIn(v, 'viewer');
  albSrc('t', x.id, function (u) { var im = $('vimg'); if (u && im && !im.getAttribute('src')) im.src = u; });
  albSrc('f', x.id, function (u) { var im = $('vimg'); if (u && im && ALB.view === i) im.src = u; });
}
function albShare() {
  var x = ALB.items[ALB.view]; if (!x) return;
  albSrc('f', x.id, function (u) {
    if (!u) { toast('Not on this phone yet'); return; }
    fetch(u).then(function (r) { return r.blob(); }).then(function (b) {
      var file = new File([b], 'monroe-holidays-' + x.id + '.jpg', { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] })['catch'](function () {});
      else { var a = document.createElement('a'); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); }
    });
  });
}
function albDelete() {
  var x = ALB.items[ALB.view]; if (!x) return;
  if (albDelete.arm !== x.id) { albDelete.arm = x.id; toast('Tap Remove again to take it out of the album'); setTimeout(function () { albDelete.arm = ''; }, 4000); return; }
  albPost('del', JSON.stringify({ code: S.cfg.code, id: x.id, who: me() }), '', function (s, j) {
    if (s === 403 && j && j.error === 'not yours') { toast('Only ' + (j.by || 'the person who added it') + ' can take that one out'); return; }
    if (s !== 200) { toast('Couldn’t remove it. Check the signal'); return; }
    ALB.items = ALB.items.filter(function (y) { return y.id !== x.id; }); set('alb', ALB.items); albTell();
    viewClose(); renderPhotos(); toast('Removed');
  });
}

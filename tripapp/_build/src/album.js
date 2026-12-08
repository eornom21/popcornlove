/* ====================================================================
   The trip album. A photo is made smaller on the phone (1600px, plus a
   400px preview). In a live trip it goes to the service with the
   person's code in the request body and is seen only by people with a
   code; every phone keeps copies so it opens without a signal. In a
   sample or a preview it stays on this phone.
   ==================================================================== */
var ALB = { items: get('alb', []), at: 0, loading: false, q: [], urls: {}, db: null, dbFail: false, view: -1, err: '', paused: '' };
function albDb(cb) {
  if (ALB.db) { cb(ALB.db); return; }
  if (ALB.dbFail || !window.indexedDB) { cb(null); return; }
  try {
    var r = indexedDB.open('ta-album-' + TKEY, 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('t'); r.result.createObjectStore('f'); r.result.createObjectStore('h'); };
    r.onsuccess = function () { ALB.db = r.result; cb(ALB.db); };
    r.onerror = function () { ALB.dbFail = true; cb(null); };
  } catch (e) { ALB.dbFail = true; cb(null); }
}
function albDbGet(st, id, cb) { albDb(function (db) { if (!db) { cb(null); return; } try { var q = db.transaction(st).objectStore(st).get(id); q.onsuccess = function () { cb(q.result || null); }; q.onerror = function () { cb(null); }; } catch (e) { cb(null); } }); }
function albDbPut(st, id, v) { albDb(function (db) { if (!db) return; try { db.transaction(st, 'readwrite').objectStore(st).put(v, id); } catch (e) {} }); }
function albDbDel(st, id) { albDb(function (db) { if (!db) return; try { db.transaction(st, 'readwrite').objectStore(st)['delete'](id); } catch (e) {} }); }
function albWipe() { ALB.items = []; set('alb', []); albDb(function (db) { if (!db) return; ['t', 'f', 'h'].forEach(function (s) { try { db.transaction(s, 'readwrite').objectStore(s).clear(); } catch (e) {} }); }); }
function albRefresh(cb) {
  if (S.local || !connected() || ALB.loading) { if (cb) cb(); return; }
  ALB.loading = true;
  post('album/list', { code: S.cfg.code }, function (s, j) {
    ALB.loading = false;
    if (s === 200 && j && j.items) { ALB.items = j.items; ALB.at = Date.now(); ALB.err = ''; set('alb', j.items); } else ALB.err = s === 403 ? 'code' : 'net';
    if ((TAB === 'fun' || TAB === 'board') && !typing()) render();
    if (cb) cb();
  });
}
function albMaybeRefresh() { if (!S.local && connected() && Date.now() - ALB.at > 15000) albRefresh(); }
function albTell() { if (!S.local) put('al:' + devId(), { n: ALB.items.length }, true); }
function albSrc(k, id, cb) {
  var key = k + id; if (ALB.urls[key]) { cb(ALB.urls[key]); return; }
  albDbGet(k, id, function (buf) {
    function fin(b) { if (!b) { cb(null); return; } var u = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); ALB.urls[key] = u; cb(u); }
    if (buf) { fin(buf); return; }
    if (S.local || k === 'h') { cb(null); return; }
    post('album/get', { code: S.cfg.code, id: id, k: k }, function (s, d) { if (s === 200 && d && d.byteLength > 100) { albDbPut(k, id, d); fin(d); } else cb(null); }, 'img');
  });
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
/* The queue keeps each photo's id across tries, and a failure pauses it; it never empties itself. */
function albAdd(files) {
  var all = Array.prototype.slice.call(files || []), room = Math.max(0, 20 - ALB.q.length), take = all.slice(0, room);
  if (!all.length) return;
  if (all.length > take.length) toast(take.length ? 'Adding the first ' + take.length + '. Pick the rest again when these are in' : 'Twenty photos are already on their way');
  ALB.q = ALB.q.concat(take.map(function (f) { return { f: f, id: 'p' + uid(), n: 0 }; })); ALB.paused = ''; render(); albPump();
}
function albPump() {
  if (albPump.busy || !ALB.q.length) return;
  albPump.busy = true;
  var it = ALB.q[0];
  shrinkPhoto(it.f, function (r) {
    if (!r) { ALB.q.shift(); albPump.busy = false; toast('One photo couldn’t be read'); render(); albPump(); return; }
    var id = it.id;
    function kept(item) { albDbPut('t', id, r.thumb.buffer); albDbPut('f', id, r.full.buffer); ALB.items = ALB.items.filter(function (y) { return y.id !== id; }); ALB.items.unshift(item); set('alb', ALB.items); }
    if (S.local) { ALB.q.shift(); albPump.busy = false; kept({ id: id, t: Date.now(), by: me(), w: r.w, h: r.h }); render(); albPump(); return; }
    var meta = new TextEncoder().encode(JSON.stringify({ code: S.cfg.code, id: id, w: r.w, h: r.h })), head = new Uint8Array(8 + meta.length), dv = new DataView(head.buffer);
    dv.setUint32(0, meta.length); head.set(meta, 4); dv.setUint32(4 + meta.length, r.thumb.length);
    post('album/add', new Blob([head, r.thumb, r.full]), function (s, j) {
      albPump.busy = false;
      if (s === 200) { ALB.q.shift(); kept(j && j.item ? j.item : { id: id, t: Date.now(), by: me() }); albTell(); render(); albPump(); }
      else if (s === 429) { ALB.q = []; toast(j && j.error === 'full' ? 'The album is full' : 'The album has taken all it can today'); render(); }
      else if (s === 403) { ALB.q = []; toast(j && j.error === 'role' ? 'People following from home can look, not add' : 'Your code no longer works'); render(); }
      else if (s === 413 || s === 415) { ALB.q.shift(); toast('That one is too big for the album'); render(); albPump(); }
      else if (++it.n < 3) setTimeout(albPump, it.n * 2500);
      else { it.n = 0; ALB.paused = 'No signal. ' + (ALB.q.length === 1 ? 'Your photo is' : 'Your ' + ALB.q.length + ' photos are') + ' waiting'; toast('No signal. Your photos are waiting'); render(); }
    }, 'up');
  });
}
function albHtml() {
  if (!connected()) return lockCard('The trip album');
  var canAdd = (!isHome() || S.local) && canType(), h = '<div class="card">';
  h += '<div class="btns" style="margin-top:0">' + (canAdd ? '<button class="btn pri" data-act="addphoto">' + ico('camera') + 'Add photos</button>' : '') + (S.local ? '' : '<button class="btn" data-act="albrefresh" aria-label="Check for new photos">' + ico('refresh') + '</button>') + (ALB.items.length && canType() ? '<button class="btn line" data-act="albsave">' + ico('share') + 'Save them all</button>' : '') + '</div>' +
    '<p class="small" style="margin:8px 0 0">' + ico('lock', 'sm') + ' ' + (S.local ? 'In a real trip, only people with a code see these, including family following from home. Here they stay on this phone.' : 'Only people with a code for this trip can see these.') + '</p>';
  if (ALB.q.length) h += '<p class="note" style="margin-top:10px">' + (ALB.paused ? esc(ALB.paused) + '. <button class="chip sm" data-act="albgo">Try now</button>' : 'Adding ' + ALB.q.length + (ALB.q.length === 1 ? ' photo' : ' photos') + '…') + '</p>';
  var day = '', list = ALB.items;
  if (!list.length && !ALB.q.length) h += '<div class="empty"><img src="' + tile('photos') + '" alt=""><p><b>No photos yet</b><br>Add the first one.</p></div>';
  list.forEach(function (x, i) {
    var d = dayLabel(ymd(new Date(x.t)), 1); if (d !== day) { if (day) h += '</div>'; day = d; h += '<div class="al-day">' + esc(d) + '</div><div class="al-grid">'; }
    h += '<button data-act="albview" data-i="' + i + '" aria-label="Photo from ' + esc(x.by) + '"><img data-th="' + esc(x.id) + '" alt=""></button>';
  });
  if (day) h += '</div>';
  return h + '</div>';
}
function albFill(root) { Array.prototype.forEach.call((root || document).querySelectorAll('img[data-th]'), function (im) { if (im.getAttribute('src')) return; albSrc('t', im.getAttribute('data-th'), function (u) { if (u) im.src = u; }); }); }
function albView(i) {
  var L = ALB.items, x = L[i], v = $('viewer'); if (!x) return;
  ALB.view = i;
  var canDel = x.by === me() || isLead();
  v.innerHTML = '<div class="vt"><span>' + esc(shown(x.by || '')) + ' · ' + esc(dayLabel(ymd(new Date(x.t)))) + ' · ' + (i + 1) + ' of ' + L.length + '</span><button data-act="viewclose" aria-label="Close">' + ico('x') + '</button></div>' +
    '<div class="vi"><img id="vimg" alt=""><button class="nav l" data-act="albnav" data-d="-1" aria-label="Previous">‹</button><button class="nav r" data-act="albnav" data-d="1" aria-label="Next">›</button></div>' +
    '<div class="vb"><button class="btn" data-act="albshare">' + ico('share') + 'Save or share</button>' + (canDel ? '<button class="btn" data-act="albdel">' + ico('trash') + 'Remove</button>' : '') + '</div>';
  v.className = 'viewer on'; lockPage(true); focIn(v, 'viewer');
  albSrc('t', x.id, function (u) { var im = $('vimg'); if (u && im && !im.getAttribute('src')) im.src = u; });
  albSrc('f', x.id, function (u) { var im = $('vimg'); if (u && im && ALB.view === i) im.src = u; });
}
ACT.addphoto = function () { $('pickphoto').click(); };
ACT.albrefresh = function () { albRefresh(function () { toast('Album is up to date'); }); };
ACT.albgo = function () { ALB.paused = ''; albPump(); render(); };
ACT.albview = function (el) { albView(+el.getAttribute('data-i')); };
ACT.albnav = function (el) { var n = ALB.view + (+el.getAttribute('data-d')); if (n >= 0 && n < ALB.items.length) albView(n); };
ACT.viewclose = function () { $('viewer').className = 'viewer'; $('viewer').innerHTML = ''; ALB.view = -1; if (!overlayUp()) lockPage(false); focOut('viewer'); };
ACT.albshare = function () {
  var x = ALB.items[ALB.view]; if (!x) return;
  albSrc('f', x.id, function (u) {
    if (!u) { toast('Not on this phone yet'); return; }
    fetch(u).then(function (r) { return r.blob(); }).then(function (b) {
      var file = new File([b], 'trip-' + x.id + '.jpg', { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] })['catch'](function () {});
      else { var a = document.createElement('a'); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); }
    });
  });
};
/* Save every photo to this phone, twenty at a time: a phone's own share sheet takes that many at once ("Save 20 Images"), and each batch needs its own tap. */
var SV = { i: 0, busy: false };
ACT.albsave = function () { SV.i = 0; svSheet(); };
function svSheet() {
  var L = ALB.items, n = L.length, a = SV.i, b = Math.min(n, a + 20);
  openSheet('<h2>Save the photos</h2>' + (a >= n ? '<p>That’s all ' + n + '. They’re yours now.</p><div class="btns"><button class="btn pri wide big" data-act="sheetclose">Done</button></div>' :
    '<p>' + (n > 20 ? 'Your phone saves twenty at a time. These are ' + (a + 1) + ' to ' + b + ' of ' + n + '.' : 'All ' + n + ' of them.') + ' When the list comes up, tap <b>Save ' + (b - a === 1 ? 'Image' : (b - a) + ' Images') + '</b>.</p><p class="small" id="sv-st"></p><div class="btns"><button class="btn pri wide big" data-act="svget">Get ' + (n > 20 ? 'these ' + (b - a) : b - a === 1 ? 'it' : 'all ' + (b - a)) + ' ready</button></div>'));
}
ACT.svget = function (el) {
  if (SV.busy) return; SV.busy = true; el.disabled = true;
  var list = ALB.items.slice(SV.i, SV.i + 20), files = [], st = $('sv-st');
  (function next(k) {
    if (k >= list.length) { SV.busy = false; el.disabled = false; if (!files.length) { if (st) st.textContent = 'None of these would load. Check the signal and try again.'; return; } SV.files = files; el.textContent = 'Save ' + (files.length === 1 ? 'it' : 'these ' + files.length); el.setAttribute('data-act', 'svgo'); if (st) st.textContent = files.length < list.length ? (list.length - files.length) + ' didn’t load.' : 'Ready.'; return; }
    if (st) st.textContent = 'Getting ' + (k + 1) + ' of ' + list.length + '…';
    albSrc('f', list[k].id, function (u) { if (!u) { next(k + 1); return; } fetch(u).then(function (r) { return r.blob(); }).then(function (bl) { files.push(new File([bl], 'photo-' + ymd(new Date(list[k].t)) + '-' + (SV.i + k + 1) + '.jpg', { type: 'image/jpeg' })); next(k + 1); }, function () { next(k + 1); }); });
  })(0);
};
ACT.svgo = function () {
  var f = SV.files || []; function on() { SV.i += 20; svSheet(); }
  if (navigator.canShare && navigator.canShare({ files: f })) { navigator.share({ files: f }).then(on, function (e) { if (e && e.name !== 'AbortError') toast('This phone wouldn’t save them'); }); return; }
  f.forEach(function (x, i) { setTimeout(function () { var u = URL.createObjectURL(x), a = document.createElement('a'); a.href = u; a.download = x.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }, i * 250); });
  setTimeout(on, f.length * 250 + 400);
};
ACT.albdel = function (el) {
  var x = ALB.items[ALB.view]; if (!x) return;
  if (el._arm !== x.id) { el._arm = x.id; toast('Tap Remove again to take it out of the album'); setTimeout(function () { el._arm = ''; }, 4000); return; }
  function gone() { ALB.items = ALB.items.filter(function (y) { return y.id !== x.id; }); set('alb', ALB.items); albDbDel('t', x.id); albDbDel('f', x.id); ACT.viewclose(); render(); toast('Removed'); }
  if (S.local) { gone(); return; }
  post('album/del', { code: S.cfg.code, id: x.id }, function (s, j) {
    if (s === 403) { toast('Only ' + shown(j && j.by || 'the person who added it') + ' or a trip leader can take that one out'); return; }
    if (s !== 200) { toast('Couldn’t remove it. Check the signal'); return; }
    albTell(); gone();
  });
};

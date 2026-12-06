/* ====================================================================
   Notes (v39): the family's message board. Everyone pins a note on one
   cork board; notes land where there is the most room, so the board
   fills up and, later on, piles up like a real one.
   A note is one shared entry, mb:<id> = {t: words, a: who, k: paper,
   x, y: where on the board (0 to 1), r: tilt in degrees, c: when}.
   Pictures are in img/notes/ (Higgsfield); the handwriting is Caveat.
   ==================================================================== */
/* each paper: file, height over width, the box words go in (left, top,
   right, bottom as shares of the picture) and the ink colour */
var MB_P = [
  { f: 'n-cream', n: 'Cream', ar: 1.207, b: [.08, .27, .90, .84], ink: '#262a4a' },
  { f: 'n-mint', n: 'Mint', ar: 1.107, b: [.08, .20, .92, .88], ink: '#1d3a31' },
  { f: 'n-yellow', n: 'Yellow', ar: 1.079, b: [.08, .15, .92, .84], ink: '#2e2a10' },
  { f: 'n-pink', n: 'Pink', ar: 1.261, b: [.08, .34, .92, .93], ink: '#4a1831' },
  { f: 'n-kraft', n: 'Gift tag', ar: 1.118, b: [.09, .37, .91, .92], ink: '#24160a' },
  { f: 'n-card', n: 'Card', ar: 1.063, b: [.10, .19, .90, .90], ink: '#1f2b4f' }
];
var MB_MAX = 160, MB = { k: 0, top: {}, shown: null, view: '', z: 0 };
function mbPaper(k) { return MB_P[+k] || MB_P[0]; }
function mbAll() {
  var a = [], k, v;
  for (k in S.map) {
    if (!/^mb:[a-z0-9]{4,24}$/.test(k) || !(v = S.map[k][0]) || typeof v !== 'object' || typeof v.t !== 'string' || !v.t.trim()) continue;
    a.push({ id: k.slice(3), t: v.t.trim().slice(0, MB_MAX), a: String(v.a || '').slice(0, 24), k: Math.max(0, Math.min(MB_P.length - 1, Math.floor(+v.k || 0))),
      x: Math.max(0, Math.min(1, +v.x || 0)), y: Math.max(0, Math.min(1, +v.y || 0)), r: Math.max(-9, Math.min(9, +v.r || 0)), c: +v.c || +S.map[k][1] || 0 });
  }
  a.sort(function (p, q) { return p.c - q.c || (p.id < q.id ? -1 : 1); });
  return a;
}
function mbMayDel(n) { var m = me(); return !!m && (n.a === m || m === 'Nate' || m === 'Courtenay'); }
function mbWhen(c, long) {
  if (!c) return '';
  var d = new Date(c), h = d.getHours(), mi = d.getMinutes(), t = (h % 12 || 12) + ':' + (mi < 10 ? '0' : '') + mi + (h < 12 ? ' am' : ' pm');
  var mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  if (!long) return mo + ' ' + d.getDate() + ', ' + t;
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()] + ', ' + mo + ' ' + d.getDate() + ' at ' + t;
}
/* the biggest handwriting (in shares of the paper's width) that still fits the words in the paper's box */
function mbFont(t, k) {
  var p = mbPaper(k), bw = (p.b[2] - p.b[0]) * 100, bh = (p.b[3] - p.b[1]) * p.ar * 100 - 11, words = t.split(/\s+/), fs, cpl, lines, len, i, w;
  for (fs = 19; fs > 6.5; fs -= 0.5) {
    cpl = Math.max(1, Math.floor(bw / (fs * 0.43))); lines = 1; len = 0;
    for (i = 0; i < words.length; i++) {
      w = words[i].length;
      if (w > cpl) { lines += Math.ceil(w / cpl) - (len ? 0 : 1); len = w % cpl; continue; }
      if (len && len + 1 + w > cpl) { lines++; len = w; } else len += (len ? 1 : 0) + w;
    }
    if (lines * fs * 1.06 <= bh) break;
  }
  return Math.round(fs * 2) / 2;
}
/* one note as the board draws it; big = the large copy in a sheet */
function mbNote(n, big, i) {
  var p = mbPaper(n.k), st = big ? '' : ' style="--x:' + n.x.toFixed(3) + ';--y:' + n.y.toFixed(3) + ';--r:' + n.r.toFixed(1) + 'deg;--ar:' + p.ar + ';z-index:' + (MB.top[n.id] || i + 1) + '"';
  return '<button type="button" class="mb-n' + (big ? ' mb-big' : '') + '" data-mb="' + esc(n.id) + '"' + st + ' aria-label="' + esc('Note from ' + (n.a || 'someone') + ': ' + n.t) + '">' +
    '<span class="mb-p" style="aspect-ratio:1/' + p.ar + '"><img src="img/notes/' + p.f + '.webp" alt="" draggable="false">' +
    '<span class="mb-in" style="left:' + p.b[0] * 100 + '%;top:' + p.b[1] * 100 + '%;right:' + (100 - p.b[2] * 100).toFixed(1) + '%;bottom:' + (100 - p.b[3] * 100).toFixed(1) + '%;color:' + p.ink + '">' +
    '<span class="mb-t" style="font-size:' + mbFont(n.t, n.k) + 'cqw">' + esc(n.t) + '</span>' +
    '<span class="mb-s"><b>' + esc(n.a || 'Someone') + '</b>' + (n.c ? ' ' + esc(mbWhen(n.c)) : '') + (n.id && waitingLong('mb:' + n.id) ? ' (not shared yet)' : '') + '</span></span></span></button>';
}
function mbSeen() { return +get('mbseen', 0) || 0; }
function mbFresh() { var s = mbSeen(), m = me(); return mbAll().filter(function (n) { return n.c > s && n.a !== m; }); }
function mbDot() {
  var b = document.querySelector('nav.tabs button[data-tab="notes"]'); if (!b) return;
  var d = b.querySelector('.mb-dot'), on = connected() && TAB !== 'notes' && mbFresh().length > 0;
  if (!d) { d = document.createElement('i'); d.className = 'mb-dot'; d.setAttribute('aria-hidden', 'true'); b.appendChild(d); }
  d.hidden = !on; b.setAttribute('aria-label', on ? 'Notes, new notes' : 'Notes');
}
function mbMarkSeen() { var a = mbAll(), mx = mbSeen(); a.forEach(function (n) { if (n.c > mx) mx = n.c; }); set('mbseen', mx); mbDot(); }

function renderNotes() {
  var c = $('notes'); if (!c) return;
  var view = MB.view || get('mbv', 'board'), all = connected() ? mbAll() : [];
  if (!c.firstChild || c.getAttribute('data-v') !== view + (connected() ? 1 : 0)) {
    c.setAttribute('data-v', view + (connected() ? 1 : 0));
    c.innerHTML = (connected() ? '<div class="mb-bar"><div class="mb-seg" role="group" aria-label="Show">' +
        '<button type="button" data-mbv="board" aria-pressed="' + (view === 'board') + '" class="' + (view === 'board' ? 'on' : '') + '">Board</button>' +
        '<button type="button" data-mbv="list" aria-pressed="' + (view === 'list') + '" class="' + (view === 'list' ? 'on' : '') + '">Every note</button></div>' +
        '<button type="button" class="btn pri mb-w" data-act="mbwrite">' + ico('pencil') + '<span>Write a note</span></button></div>' : '') +
      (view === 'list' && connected() ? '<div id="mblist"></div>' :
        '<div class="mb-wrap"><div class="mb-frame"><div class="mb-board" id="mbboard"></div></div><img class="mb-gar" src="img/notes/garland.webp" alt="" draggable="false"></div>') +
      (connected() ? '' : '<p class="note mb-lk">Connect this phone with the family code to read the family’s notes and pin up your own.</p><div class="btns"><button class="btn pri big wide" data-act="connect">Connect</button></div>');
    MB.h = '';
  }
  if ($('mblist')) { mbList(all); return; }
  var bd = $('mbboard'); if (!bd) return;
  if (!connected() || !all.length) {
    var h0 = connected() ? 'empty' : 'lock';
    if (MB.h !== h0) {
      MB.h = h0; bd.innerHTML = '<div class="mb-hint">' + mbNote({ id: '', t: connected() ? 'Nobody has pinned a note yet. Tap Write a note and be the first!' : 'Connect this phone to see the family’s notes', a: 'Monroe Xmas', k: connected() ? 0 : 4, x: .5, y: .4, r: -2, c: 0 }, true) + '</div>';
      MB.shown = {};
    }
    return;
  }
  if (MB.h === 'empty' || MB.h === 'lock') { bd.innerHTML = ''; MB.h = ''; }
  /* change only the notes that changed, so pictures never blink */
  var have = {}, first = !MB.shown, seen = mbSeen(), m = me(), anim = 0;
  if (first) MB.shown = {};
  Array.prototype.forEach.call(bd.querySelectorAll('.mb-n'), function (el) { have[el.getAttribute('data-mb')] = el; });
  all.forEach(function (n, i) {
    var h = mbNote(n, false, i), el = have[n.id];
    delete have[n.id];
    if (el && el.getAttribute('data-h') === h) return;
    var tmp = document.createElement('div'); tmp.innerHTML = h;
    var nu = tmp.firstChild; nu.setAttribute('data-h', h);
    if (el) bd.replaceChild(nu, el); else bd.appendChild(nu);
    if (!el && !RM && (first ? n.c > seen && n.a !== m : !MB.shown[n.id]) && anim < 8) {
      nu.classList.add('mb-new'); nu.style.animationDelay = (anim++ * 0.14) + 's';
      nu.addEventListener('animationend', function () { nu.classList.remove('mb-new'); nu.style.animationDelay = ''; if (anim) sfx.click(); }, { once: true });
    }
    MB.shown[n.id] = 1;
  });
  for (var gone in have) bd.removeChild(have[gone]);
}
function mbList(all) {
  var c = $('mblist'), a = all.slice().reverse();
  var h = a.length ? '<ul class="mb-l">' + a.map(function (n) {
    var p = mbPaper(n.k);
    return '<li><button type="button" class="mb-li mb-c' + n.k + '" data-mb="' + esc(n.id) + '" style="color:' + p.ink + '"><span class="mb-lt">' + esc(n.t) + '</span><span class="mb-ls"><b>' + esc(n.a || 'Someone') + '</b> ' + esc(mbWhen(n.c, true)) + '</span></button></li>';
  }).join('') + '</ul>' : '<p class="note mb-lk">No notes yet. Tap Write a note and be the first.</p>';
  if (MB.lh !== h || !c.firstChild) { MB.lh = h; c.innerHTML = h; }
}
function mbView(v) { MB.view = v; set('mbv', v); renderNotes(); }

/* where a new note goes: the spot that covers the least, newest notes counting most */
function mbSpot() {
  var all = mbAll(), nw = 0.36, R = 1.3, nh = nw * 1.15, best = null, bs = 1e9, i, j, x, y, s, n, ox, oy, L = all.length;
  for (i = 0; i < 60; i++) {
    x = Math.random(); y = Math.random(); s = Math.random() * 0.002;
    for (j = 0; j < L; j++) {
      n = all[j];
      ox = Math.max(0, nw - Math.abs(x - n.x) * (1 - nw));
      oy = Math.max(0, nh - Math.abs(y - n.y) * (R - nh));
      s += ox * oy * (1 + 3 * (j + 1) / L);
    }
    if (s < bs) { bs = s; best = [x, y]; }
  }
  return best;
}

/* ---------- writing and reading one ---------- */
function mbWrite() {
  if (!connected()) { showTab('notes'); return; }
  MB.k = +get('mbk', Math.floor(Math.random() * MB_P.length)) || 0;
  openSheet('<h2>Write a note</h2>' +
    '<div class="mb-cork"><div class="mb-prev" id="mbprev"></div></div>' +
    '<label class="field"><span>Your note</span><textarea id="mb-t" maxlength="' + MB_MAX + '" rows="3" placeholder="Merry Christmas, everybody!"></textarea></label>' +
    '<p class="mb-cnt" id="mb-cnt" aria-live="polite"></p>' +
    '<p class="mb-q" id="mb-q">Paper</p><div class="mb-sw" role="radiogroup" aria-labelledby="mb-q">' + MB_P.map(function (p, i) {
      return '<button type="button" role="radio" data-mbk="' + i + '" aria-checked="' + (MB.k === i) + '" aria-label="' + esc(p.n) + '"><img src="img/notes/' + p.f + '.webp" alt="" draggable="false"></button>';
    }).join('') + '</div>' +
    '<div class="btns"><button class="btn pri big wide" data-act="mbpost">Pin it to the board</button></div><p class="small">Everyone with the family code sees it.</p>');
  var ta = $('mb-t');
  ta.addEventListener('input', mbPrev);
  mbPrev();
}
function mbPrev() {
  var ta = $('mb-t'), pv = $('mbprev'); if (!ta || !pv) return;
  var t = ta.value.replace(/\s+/g, ' ').trim(), left = MB_MAX - ta.value.length;
  pv.innerHTML = mbNote({ id: '', t: t || 'Your note goes here', a: me(), k: MB.k, x: 0, y: 0, r: 0, c: Date.now() }, true);
  pv.classList.toggle('mb-ph', !t);
  $('mb-cnt').textContent = left <= 30 ? left + ' letters left' : '';
  Array.prototype.forEach.call(document.querySelectorAll('.mb-sw [data-mbk]'), function (b) { b.setAttribute('aria-checked', String(+b.getAttribute('data-mbk') === MB.k)); });
}
function mbPick(k) { MB.k = +k || 0; set('mbk', MB.k); mbPrev(); }
function mbPost() {
  var ta = $('mb-t'); if (!ta || !connected()) return;
  var t = ta.value.replace(/\s+/g, ' ').trim().slice(0, MB_MAX);
  if (!t) { toast('Write something first'); ta.focus(); return; }
  var at = mbSpot(), id = uid();
  put('mb:' + id, { t: t, a: me(), k: MB.k, x: +at[0].toFixed(3), y: +at[1].toFixed(3), r: +((Math.random() * 12 - 6).toFixed(1)), c: Date.now() }, true);
  ta.blur(); closeSheet();
  MB.view = 'board'; set('mbv', 'board');
  if (TAB !== 'notes') showTab('notes'); else renderNotes();
  mbMarkSeen();
  var el = document.querySelector('#mbboard [data-mb="' + id + '"]');
  if (el) {
    try { el.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); } catch (e) {}
    if (!RM) { el.classList.add('mb-new'); el.addEventListener('animationend', function () { el.classList.remove('mb-new'); }, { once: true }); }
  }
  setTimeout(function () { sfx.click(); buzz(12); }, RM ? 0 : 420);
  toast('Pinned to the board');
}
function mbOpen(id) {
  var n = mbAll().filter(function (x) { return x.id === id; })[0]; if (!n) return;
  MB.top[id] = 1000 + (++MB.z);
  var el = document.querySelector('#mbboard [data-mb="' + id + '"]'); if (el) el.style.zIndex = MB.top[id];
  openSheet('<h2>A note from ' + esc(n.a || 'someone') + '</h2><div class="mb-cork mb-rd">' + mbNote({ id: '', t: n.t, a: n.a, k: n.k, x: 0, y: 0, r: n.r / 3, c: n.c }, true) + '</div>' +
    '<p class="small">Pinned ' + esc(mbWhen(n.c, true)) + '.</p>' +
    '<div class="btns"><button class="btn pri big" data-act="mbwrite">Write a note</button>' + (mbMayDel(n) ? '<button class="btn" data-mbdel="' + esc(n.id) + '">' + ico('trash') + ' Take it down</button>' : '') + '</div>');
}
function mbDel(id) {
  var k = 'mb:' + id, was = val(k); if (!was) return;
  put(k, null, true); closeSheet(); renderNotes();
  toastDo('Taken down', 'Undo', function () { put(k, was, true); renderNotes(); });
}

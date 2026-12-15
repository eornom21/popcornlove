/* ====================================================================
   Basics: storage, small helpers, tabs, the header and Home.
   ==================================================================== */
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var mem = {};
function get(k, d) { if (k in mem) return mem[k]; try { var v = localStorage.getItem('mh.' + k); if (v != null) return (mem[k] = JSON.parse(v)); } catch (e) {} return d; }
function set(k, v) { mem[k] = v; try { localStorage.setItem('mh.' + k, JSON.stringify(v)); } catch (e) {} }
function del(k) { delete mem[k]; try { localStorage.removeItem('mh.' + k); } catch (e) {} }
function uid() { return (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(-12); }
function shuffle(a, seed) {
  a = a.slice(); var s = seed == null ? Math.random() * 1e9 : seed;
  function rnd() { s = (s * 9301 + 49297) % 233280; return s / 233280; }
  for (var i = a.length - 1; i > 0; i--) { var j = Math.floor((seed == null ? Math.random() : rnd()) * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function hash(s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h; }
/* one drawn icon set (the symbols are at the top of shell.html) */
function ico(n, c) { return '<svg class="ic' + (c ? ' ' + c : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + n + '"/></svg>'; }
var toastT;
function toast(t) { var el = $('toast'); el.textContent = t; el.className = 'toast on'; clearTimeout(toastT); toastT = setTimeout(function () { el.className = 'toast'; }, Math.min(6000, 2200 + String(t).length * 28)); }
/* a message with one thing to tap, for taking back what was just done */
function toastDo(t, label, fn, ms) {
  var el = $('toast'), b = document.createElement('button');
  el.textContent = t; b.textContent = label; b.onclick = function () { el.className = 'toast'; clearTimeout(toastT); fn(); }; el.appendChild(b);
  el.className = 'toast on act'; clearTimeout(toastT); toastT = setTimeout(function () { el.className = 'toast'; }, ms || 7000);
}
function standalone() { return window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
function isIOS() { var u = navigator.userAgent || ''; return /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && 'ontouchend' in document); }
function day0(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function dateOf(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function daysUntil(s) { return Math.round((dateOf(s) - day0(new Date())) / 86400000); }
var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* ---------- countdown in the bauble, and what's next ---------- */
function xmasInfo() {
  var now = new Date(), y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  if (m === 11 && (d === 25 || d === 26)) return { merry: true };
  var target = new Date(m === 11 && d > 26 ? y + 1 : y, 11, 25);
  return { sleeps: Math.round((target - day0(now)) / 86400000) };
}
function eventWhen(ev) {
  var dt = dateOf(ev.d), n = daysUntil(ev.d), dd = WDL[dt.getDay()] + ', ' + MO[dt.getMonth()] + ' ' + dt.getDate();
  var rel = n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 && n < 7 ? WDL[dt.getDay()] : dd;
  return { rel: rel, full: dd, time: ev.t || '', part: ev.part || '' };
}
function renderTop() {
  var x = xmasInfo(), b = $('bnum');
  var h = x.merry ? '<b>🎄</b> <span>Merry<br> Christmas!</span>' : '<b>' + x.sleeps + '</b> <span>' + (x.sleeps === 1 ? 'sleep' : 'sleeps') + ' till<br> Christmas</span>';
  if (b.innerHTML !== h) { b.innerHTML = h; b.setAttribute('aria-label', (x.merry ? 'Merry Christmas' : x.sleeps + (x.sleeps === 1 ? ' sleep' : ' sleeps') + ' till Christmas') + '. Tap for a joke'); }
}
function renderSched() {
  $('sched').innerHTML = EVENTS.map(function (ev) {
    var dt = dateOf(ev.d), n = daysUntil(ev.d);
    return '<li class="' + (n < 0 ? 'past' : n === 0 ? 'today' : '') + '"><div class="dt"><b>' + dt.getDate() + '</b><small>' + (n === 0 ? 'Today' : WD[dt.getDay()]) + '</small></div><div class="ev"><b>' + esc(ev.title) + '</b><span>' +
      (ev.t ? esc(ev.t) : '<span class="tba">' + esc(ev.part ? ev.part + ' · time to come' : 'Time to come') + '</span>') + '</span>' + (ev.w ? '<span class="evw">' + esc(ev.w) + '</span>' : '') + (ev.more ? '<button class="btn evb" data-act="' + ev.more[0] + '">' + esc(ev.more[1]) + '</button>' : '') + '</div><div class="em">' + ev.e + '</div></li>';
  }).join('');
}
function renderInstall() {
  var c = $('install');
  if (standalone() || get('instx', 0)) { c.innerHTML = ''; return; }
  c.innerHTML = '<div class="install"><b>Add this to your phone like an app</b><ol>' +
    (isIOS() ? '<li>Open this page in <b>Safari</b> (a link texted to you opens there).</li><li>Tap the <b>three lines</b> <span class="mnu" aria-hidden="true"></span> in Safari’s bar, then <b>Share</b>.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Now find the new <b>Monroe Xmas</b> app on your phone and tap it.</li>' : '<li>Open the browser menu.</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li>') +
    '</ol><p class="small" style="margin-top:8px">' + (isIOS() ? 'The new app keeps its own storage, so enter the family code again in it. ' : '') + 'Links opened inside Gmail, Facebook or Instagram can’t be added: open them in the browser first.</p><div class="btns"><button class="btn" data-act="instx">Got it</button></div></div>';
}
function ffGo() {
  var b = $('ffbox'); if (!b) return;
  b.className = 'ffbox'; void b.offsetWidth; b.className = 'ffbox on';
  var run = ffGo.n = (ffGo.n || 0) + 1, snd = typeof sfx === 'object';
  function at(ms, f) { setTimeout(function () { if (ffGo.n === run) safely(f); }, ms); }
  /* the card sits near the bottom of Home and grows by 300 points: bring all of it above the tab bar */
  function see() { var c = b.parentNode, r = c.getBoundingClientRect(), n = document.querySelector('nav.tabs'), lim = (n ? n.getBoundingClientRect().top : window.innerHeight) - 14; if (r.bottom > lim || r.top < 70) window.scrollBy({ top: r.bottom > lim ? Math.min(r.bottom - lim, r.top - 70) : r.top - 70, behavior: 'smooth' }); }
  at(40, see); at(340, see);
  at(560, function () { if (snd) sfx.jingle(); if (navigator.vibrate) navigator.vibrate([30, 150, 40]); });                     /* the first hit: the bells */
  at(790, function () {                                                                                                         /* the second: Santa, with a few gold sparks */
    if (snd) { sfx.jingle(); sfx.bell(1047, 0.05, 0.1); sfx.bell(1319, 0.17, 0.1); sfx.bell(1568, 0.29, 0.1); }
    var r = b.getBoundingClientRect(), i;
    if (typeof part === 'function' && r.height > 100) for (i = 0; i < 16; i++) part({ k: 0, x: r.left + r.width / 2 + (Math.random() - 0.5) * 210, y: r.top + 12 + Math.random() * 100, vx: (Math.random() - 0.5) * 1.2, vy: -0.2 - Math.random(), life: 28 + Math.random() * 34, s: 3 + Math.random() * 3, c: ['#ffd35a', '#ffe9a8', '#fff3c9'][i % 3] });
  });
  clearTimeout(ffGo.t); ffGo.t = setTimeout(function () { b.className = 'ffbox'; }, 3000);
}

/* ---------- tabs ---------- */
var TAB = 'home', TITLES = { home: 'Monroe Holidays', lists: 'Lists', games: 'Games', notes: 'Notes', photos: 'Photos', santa: 'Santa' };
/* Charlie and Vivi (KIDS) have no Lists tab, and nobody keeps a list for them (Nate, 12/5) */
function isKid(n) { return !!KIDS[n === undefined ? me() : n]; }
function kidApply() { var b = document.querySelector('nav.tabs button[data-tab="lists"]'); if (b) b.hidden = isKid(); if (isKid() && TAB === 'lists') showTab('home'); }
function showTab(t) {
  if (!TITLES[t] || (t === 'lists' && isKid())) t = 'home';
  if (t !== 'home' && typeof kzStop === 'function') kzStop();
  TAB = t;
  Array.prototype.forEach.call(document.querySelectorAll('nav.tabs button'), function (b) { var on = b.getAttribute('data-tab') === t; b.className = on ? 'on' : ''; if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  Array.prototype.forEach.call(document.querySelectorAll('.pane'), function (p) { p.className = 'pane' + (p.id === 'p-' + t ? ' on' : ''); });
  var top = $('top'), slim = t !== 'home';
  if (top.classList.contains('slim') !== slim) { top.classList[slim ? 'add' : 'remove']('slim'); scFit(); }
  $('ttt').textContent = TITLES[t];
  var ti = $('ttli'), tsrc = 'img/ttl/' + t + '.webp'; if (ti.getAttribute('src') !== tsrc) { $('ttl').classList.remove('pic'); ti.src = tsrc; }
  if (t !== 'home') { var jk = $('joke'); if (jk) jk.className = 'joke'; }
  if (t === 'lists') renderLists();
  if (t === 'games') renderGames();
  if (t === 'photos') { renderPhotos(); albMaybeRefresh(); }
  if (t === 'santa') renderSanta();
  if (t === 'notes') { renderNotes(); mbMarkSeen(); }
  if (t === 'home') funHome();
  fabShow();
  window.scrollTo(0, 0);
  set('tab', t);
  try { history.replaceState(null, '', '#' + t); } catch (e) {}   /* as the Vancouver app does */
}

/* ---------- sheets ---------- */
function lockPage(on) { document.documentElement.classList[on ? 'add' : 'remove']('locked'); }
var FOC = [];
function focIn(el, key) {   /* remember where focus was, and move it into what just opened (a keyboard or a screen reader starts there) */
  if (FOC.length && FOC[FOC.length - 1].k === key) return;
  FOC.push({ k: key, el: document.activeElement });
  try { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); } catch (e) {}
}
function focOut(key) {
  for (var i = FOC.length - 1; i >= 0; i--) if (FOC[i].k === key) {
    var was = FOC[i].el; FOC.splice(i, 1);
    if (i === FOC.length && was && was.focus && document.contains(was) && was !== document.body) { try { was.focus({ preventScroll: true }); } catch (e) {} }
    return;
  }
}
function openSheet(h) {
  var c = $('sheet-c');
  c.innerHTML = '<button class="shx" data-act="sheetclose" aria-label="Close">' + ico('x') + '</button>' + h; $('sheet').className = 'sheet on'; c.scrollTop = 0; lockPage(true);
  var t = c.querySelector('h2'); c.setAttribute('aria-label', t ? t.textContent : 'Details');
  focIn(c, 'sheet'); fabShow();
}
function closeSheet() { $('sheet').className = 'sheet'; $('sheet-c').innerHTML = ''; if (!welOpen()) lockPage(false); fabShow(); focOut('sheet'); }   /* the floating button first: focus may be going back to it */
function sheetOpen() { return $('sheet').className.indexOf('on') > 0; }

/* ====================================================================
   Family sharing: one shared copy of lists, "I'm getting this" marks,
   scores and games. Each entry is [value, time]; the newest wins.
   The service is monroe-holidays/_build/worker.js.
   ==================================================================== */
var S = { map: get('sync', {}), cfg: get('cfg', null), busy: false, dirty: false, last: get('last', 0), err: '', fast: false, lastTry: 0, ls: 0, hot: 0, rest: false,
  pend: get('pend', {}), since: get('since', 0), v1: false, v1At: 0, needFull: false, fullAt: 0, onRes: {}, mig: false };
var ERRS = { last: '', n: 0 };
function safely(f) { try { f(); } catch (e) { ERRS.n++; ERRS.last = String(e && e.message || e).slice(0, 160); try { console.error(e); } catch (x) {} } }
function connected() { return !!(S.cfg && S.cfg.code); }
function me() { return S.cfg ? S.cfg.who : ''; }
function devId() { var d = get('dev', ''); if (!d) { d = uid(); set('dev', d); } return d; }
function stamp() { S.ls = Math.max(Date.now(), S.ls + 1); return S.ls; }
function val(k) { var e = S.map[k]; return e ? e[0] : undefined; }
/* Something this phone changed. It shows here at once, and it waits in S.pend until the family's copy has
   taken it, and is sent along for 90 seconds more, in case that save crossed with someone else's.
   An entry here is [value, time, the service's own stamp for it]. */
function putLocal(k, v) {
  var old = S.map[k];
  S.map[k] = [v, stamp(), old ? old[2] || 0 : 0];
  S.pend[k] = { v: v, at: Date.now(), nw: old ? 0 : 1 };
  set('sync', S.map); set('pend', S.pend);
}
function put(k, v, quick) { putLocal(k, v); if (quick) syncNow(); else syncSoon(); }
function waiting(k) { var p = S.pend[k]; return !!(p && !p.ok); }                        /* changed here, not yet in the family's copy */
function waitingLong(k) { var p = S.pend[k]; return !!(p && !p.ok && (S.err || Date.now() - p.at > 4000)); }
function waitingCount() { var n = 0, k; for (k in S.pend) if (!S.pend[k].ok) n++; return n; }
function syncSoon() { if (!connected()) return; S.dirty = true; clearTimeout(syncSoon.t); syncSoon.t = setTimeout(function () { syncNow(); }, 900); }
/* What to send. The service from Dec 5 on takes only what this phone changed, with how long ago each change
   was made (it keeps time by its own clock, so a phone's wrong clock cannot matter). An older service
   takes the whole copy with this phone's times; this page asks again every ten minutes whether it has been updated. */
function syncBody() {
  var v2 = !S.v1 || Date.now() - S.v1At > 600000, k, now = Date.now();
  if (!v2) { var st = {}; for (k in S.map) st[k] = [S.map[k][0], S.map[k][1]]; return { v2: false, body: { code: S.cfg.code, state: st } }; }
  if (!S.since && !S.mig) {   /* first time with the newer service: anything changed here since the last good sync still has to go */
    S.mig = true;
    for (k in S.map) if (!S.pend[k] && S.map[k][1] > (S.last || 0)) S.pend[k] = { v: S.map[k][0], at: Math.min(now, S.map[k][1]), nw: 1 };
  }
  /* At most 200 changes a request. What has not been taken yet goes first, oldest first; what has been taken
     rides along for its 90 seconds only if there is room. If more is waiting, another request follows this one. */
  var ks = Object.keys(S.pend).sort(function (a, b) { var p = S.pend[a], q = S.pend[b]; return (p.ok ? 1 : 0) - (q.ok ? 1 : 0) || p.at - q.at; });
  var ch = [], sent = {}, i, more = false;
  for (i = 0; i < ks.length; i++) {
    k = ks[i];
    if (ch.length >= 200) { if (!S.pend[k].ok) more = true; break; }
    ch.push([k, S.pend[k].v, Math.max(0, now - S.pend[k].at)]); sent[k] = canon(S.pend[k].v);
  }
  if (more) S.dirty = true;
  return { v2: true, sent: sent, body: { v: 2, code: S.cfg.code, dev: devId(), who: me(), since: S.needFull ? 0 : S.since || 0, ch: ch } };
}
function syncNow(cb) {
  if (!connected() || !window.fetch) { if (cb) cb(false); return; }
  if (S.busy) { S.dirty = true; if (cb) cb(false); return; }
  S.busy = true; S.dirty = false; S.lastTry = Date.now();
  var q = syncBody();                                /* may set S.dirty again: more is waiting than one request carries */
  var to = setTimeout(function () { if (S.busy) { S.busy = false; S.err = 'net'; renderWho(); } }, 20000);
  fetch(SYNC_URL + '/sync', { method: 'POST', body: JSON.stringify(q.body) })
    .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
    .then(function (x) {
      clearTimeout(to); S.busy = false;
      var again = false;
      if (x.s === 403) S.err = 'code';
      else if (x.s !== 200) S.err = 'net';
      else {
        S.err = ''; S.last = Date.now(); set('last', S.last); S.rest = !!x.j.rest;
        /* A slip in drawing the screen must never be reported as "can't reach the family store". */
        if (x.j.v === 2) { S.v1 = false; safely(function () { syncApply2(x.j, q.sent || {}); }); }
        else if (q.v2) { S.v1 = true; S.v1At = Date.now(); again = true; }     /* an older service: it took nothing from what was sent, so say it again its way */
        else {
          var cbs = S.onRes, k; S.onRes = {}; S.pend = {}; set('pend', S.pend);
          safely(function () { syncApply(x.j.state || {}); });
          for (k in cbs) (function (f) { safely(function () { f('ok'); }); })(cbs[k]);
        }
      }
      renderWho();
      if (again) { syncNow(cb); return; }
      if (cb) cb(x.s === 200);
      if (S.dirty || S.needFull) syncSoon();
    })['catch'](function () { clearTimeout(to); S.busy = false; S.err = 'net'; renderWho(); if (cb) cb(false); });
}
/* The newer service's answer: res says what became of each change this phone sent; ents is what is new to
   this phone (or everything, when full); n and sum are a count and a check-sum of what this phone should now hold. */
function syncApply2(j, sent) {
  var now = Date.now(), res = j.res || {}, ents = j.ents || {}, k, e, l, p, r, ch = false, alb = false, f;
  for (k in res) {
    r = res[k]; p = S.pend[k];
    if (r === 'ok' || r === 'same') { if (p && sent[k] === canon(p.v) && !p.ok) p.ok = now; }
    else if (r !== 'retry') {                     /* the family's copy would not take it */
      if (p && sent[k] === canon(p.v)) delete S.pend[k];
      if (r === 'hid') { delete S.map[k]; ch = true; }
      else if (r === 'bad' || r === 'full') { S.needFull = true; if (!syncApply2.said || now - syncApply2.said > 8000) { syncApply2.said = now; toast(r === 'full' ? 'The family’s copy is full. That wasn’t shared' : 'That couldn’t be shared'); } }
      else if (r === 'older' && !S.onRes[k]) toast('Someone changed that more recently. Showing theirs');
    }
  }
  if (j.full) {                                   /* the whole copy: it replaces what this phone held, except what is still waiting to go */
    var keep = {};
    for (k in S.pend) if (!S.pend[k].ok && S.map[k]) keep[k] = S.map[k];
    S.map = {};
    for (k in keep) S.map[k] = [keep[k][0], keep[k][1], 0];
    S.needFull = false; S.fullAt = now; ch = true;
  }
  for (k in ents) {
    e = ents[k]; if (!e || e.length < 2) continue;
    l = S.map[k]; p = S.pend[k];
    if (p && !p.ok) { S.map[k] = [l ? l[0] : p.v, l ? l[1] : now, e[2] || 0]; p.nw = 0; continue; }   /* changed here since it was sent: keep what is on the screen; it goes next */
    if (l && growOnly(k)) {
      var mg = larger(l[0], e[0]);
      if (canon(mg) !== canon(e[0])) { S.map[k] = [mg, now, e[2] || 0]; S.pend[k] = { v: mg, at: now, nw: 0 }; S.dirty = true; ch = true; continue; }   /* this phone knows a larger count: keep it and send it */
    }
    if (!l || canon(l[0]) !== canon(e[0])) { ch = true; if (k.slice(0, 3) === 'al:') alb = true; }
    S.map[k] = [e[0], e[1], e[2] || 0];
  }
  for (k in S.pend) if (S.pend[k].ok && now - S.pend[k].ok > 90000) delete S.pend[k];
  if (j.a) { S.since = j.a; set('since', S.since); }
  var n = 0, sum = 0;
  for (k in S.map) { p = S.pend[k]; if (p && !p.ok && p.nw) continue; n++; sum = (sum + (S.map[k][2] || 0) % 1000000007) % 1000000007; }
  if ((n !== j.n || sum !== j.sum) && now - S.fullAt > 30000) S.needFull = true;   /* not what it should hold: ask for the lot next time */
  set('sync', S.map); set('pend', S.pend);
  for (k in res) if ((f = S.onRes[k]) && res[k] !== 'retry') { delete S.onRes[k]; (function (f, r, e) { safely(function () { f(r, e); }); })(f, res[k], ents[k]); }
  if (alb) albRefresh();
  if (ch) onShared();
}
function after(t) { S.ls = Math.max(Date.now(), S.ls + 1, t + 1); return S.ls; }   /* a time stamp later than this phone's last one and than t */
function growOnly(k) { return k.slice(0, 3) === 'sb:' || k.slice(0, 4) === 'sbs:' || k.slice(0, 5) === 's:pk:'; }
function canon(v) {   /* the same counts always read the same, whatever order their names were stored in */
  if (!v || typeof v !== 'object') return JSON.stringify(v);
  var ks = Object.keys(v).sort(), o = {}, i; for (i = 0; i < ks.length; i++) o[ks[i]] = v[ks[i]];
  return JSON.stringify(o);
}
function larger(a, b) {
  if (!a || typeof a !== 'object') return b; if (!b || typeof b !== 'object') return a;
  var m = {}, k, o = {}, ks, i; for (k in a) m[k] = a[k];
  for (k in b) if (!(k in m) || (typeof b[k] === 'number' && typeof m[k] === 'number' && b[k] > m[k])) m[k] = b[k];
  ks = Object.keys(m).sort(); for (i = 0; i < ks.length; i++) o[ks[i]] = m[ks[i]];
  return o;
}
function syncApply(remote) {
  var ch = false, alb = false, push = false, k, r, l;
  for (k in remote) {
    r = remote[k]; l = S.map[k];
    if (!r || r.length !== 2) continue;
    if (l && growOnly(k)) {
      var mg = larger(l[0], r[0]), js = canon(mg), sameL = js === canon(l[0]), sameR = js === canon(r[0]);
      if (sameL && sameR) { if (r[1] > l[1]) S.map[k] = r; continue; }
      if (sameR) {                                 /* the family's copy has the larger count: take it, and send it again if ours was stamped later */
        ch = true;
        if (r[1] > l[1]) S.map[k] = r; else { S.map[k] = [mg, after(r[1])]; push = true; }
        continue;
      }
      if (!sameL) ch = true;                       /* this phone knows a larger count: keep it and send it back */
      if (!sameL || r[1] >= l[1]) { S.map[k] = [mg, after(r[1])]; push = true; }
      continue;
    }
    if (!l || r[1] > l[1] || (r[1] === l[1] && JSON.stringify(r[0]) > JSON.stringify(l[0]))) { S.map[k] = r; ch = true; if (k.slice(0, 3) === 'al:') alb = true; }
  }
  if (push) { set('sync', S.map); syncSoon(); }
  if (!ch) return;
  set('sync', S.map);
  if (alb) albRefresh();
  onShared();
}
// redraw whatever shows shared things, without losing what someone is typing
function typing() { var a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA)$/.test(a.tagName)); }
function onShared() {
  if (typeof ftShared === 'function') ftShared();
  if (bdOn()) bdRender();
  if (typeof fdSug === 'function') fdSug();
  if (typeof mbDot === 'function') { mbDot(); if (TAB === 'notes') renderNotes(); }   /* the board is never inside a form, so it redraws even while someone types */   /* only the list of ideas: the box someone may be typing in is left alone */
  if (typing()) { onShared.wait = true; return; }
  onShared.wait = false;
  var y = window.pageYOffset;
  if (TAB === 'lists' && !sheetOpen()) renderLists();
  if (TAB === 'games') renderGames();
  if (GAME === 'rank') rkRender();
  renderHomeLive(); funShared();
  window.scrollTo(0, y);
}
setInterval(function () {
  if (!connected() || document.hidden) return;
  if (onShared.wait && !typing()) onShared();
  /* a change that has been waiting a while gets its "Not shared yet" mark (and loses it when it has gone) */
  var sig = '', wk; for (wk in S.pend) if (waitingLong(wk)) sig += wk + ' ';
  if (sig !== (S.wsig || '')) { S.wsig = sig; renderWho(); if (!typing()) onShared(); }
  var iv = S.fast ? 2500 : Date.now() < (S.hot || 0) ? 6000 : 40000;   /* S.hot: a snowball fight is on */
  if (Date.now() - S.lastTry > iv) syncNow();
}, 1000);
document.addEventListener('visibilitychange', function () { if (!document.hidden) { renderTop(); renderSched(); if (connected()) syncNow(); } });

function renderWho() {
  var b = $('whobtn'); kidApply(); if (typeof puRender === 'function') { puRender(); puWarm(); puRefresh(); }
  if (connected()) { b.className = 'who'; b.innerHTML = (S.err ? ico('warn') : S.wsig ? ico('wait') : '') + '<span>' + esc(me()) + '</span>'; b.setAttribute('aria-label', me() + ': family sharing' + (S.err ? ', can’t reach family sharing' : S.wsig ? ', changes waiting to be shared' : '')); }
  else { b.className = 'who off'; b.innerHTML = ico('people') + '<span>Connect</span>'; b.setAttribute('aria-label', 'Connect to family sharing'); }
  if (sheetOpen() && $('fam-st')) famStatus();
}
var pickWho = '';
function famSheet() {
  var h = '<h2>Family sharing</h2>';
  if (connected()) {
    h += '<p>This phone is connected as <b>' + esc(me()) + '</b>.</p><p class="note" id="fam-st"></p>' +
      '<div class="box"><b>What’s shared with the family</b><p class="note">' + (isKid() ? 'Game scores' : 'Christmas lists, who’s getting what (never shown to the list’s owner), game scores') + ', Balderdash answers and the photo album. Only phones with the family code can see any of it.</p></div>' +
      '<div class="btns"><button class="btn dark" data-act="syncnow">Sync now</button><button class="btn" data-act="disconnect">Disconnect</button></div>';
  } else {
    h += '<p>Type the family code once. Then your Christmas list, the photos and the games show up on everyone’s phone.</p>' +
      '<label class="field"><span>Family code <span class="small">(it came in the same text as the link to this app)</span></span><input id="fam-code" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off"></label>' +
      '<div class="field"><span>Whose phone or iPad is this?</span><div class="chips" id="fam-who">' + PEOPLE.map(function (p) { return '<button class="chip' + (p === pickWho ? ' on' : '') + '" data-who="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') + '</div></div>' +
      '<label class="field"><span>Someone else?</span><input id="fam-other" type="text" maxlength="20" placeholder="Type a first name"></label>' +
      '<div class="btns"><button class="btn pri big wide" data-act="connect">Connect</button></div>' +
      '<p class="small" style="margin-top:10px">Nothing you add is on the public page. It is kept in the family’s own copy, behind the code.</p>';
  }
  openSheet(h); famStatus();
}
function famStatus() {
  var e = $('fam-st'); if (!e) return;
  var w = waitingCount(), ws = w === 1 ? '1 change' : w + ' changes';
  e.textContent = S.err === 'code' ? 'The family code changed. Disconnect, then type the new one.'
    : S.err === 'net' ? 'Can’t reach family sharing right now. ' + (w ? ws + ' made on this phone ' + (w === 1 ? 'is' : 'are') + ' kept here and will be shared when it’s back.' : 'What you add is kept on this phone and shared when it’s back.')
    : w ? 'Sharing ' + ws + '…'
    : S.last ? 'Everything is shared. Last checked ' + new Date(S.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.' : 'Checking…';
}
function famConnect() {
  var code = ($('fam-code').value || '').trim(), other = ($('fam-other').value || '').trim().replace(/[<>]/g, '').slice(0, 20), who = other || pickWho;
  if (code.replace(/[^a-z0-9]/gi, '').length < 6) { toast('Type the family code'); return; }
  if (!who) { toast('Pick whose phone this is'); return; }
  toast('Connecting…');
  connectAs(code, who, function (err) {
    if (!err) { closeSheet(); toast('Connected as ' + who); if (TAB !== 'home') showTab(TAB); return; }
    toast(err === 'code' ? 'That code didn’t match' : 'Couldn’t connect. Check the signal and try again');
  });
}
function connectAs(code, who, done) {
  S.cfg = { code: code, who: who }; S.err = '';
  syncNow(function (ok) {
    if (ok) { set('cfg', S.cfg); set('welc', 1); renderWho(); onShared(); albRefresh(); done(''); return; }
    var e = S.err; S.cfg = null; S.err = ''; renderWho(); done(e === 'code' ? 'code' : 'net');
  });
}
/* ---------- the welcome: what a phone that has never connected sees first ----------
   One thing at a time. On an iPhone in Safari the first thing is the home screen, because the
   home-screen app keeps its own storage: a code typed in Safari would have to be typed again there. */
var WEL = { step: '', who: '', busy: false };
function welOpen() { var w = $('welc'); return !!w && w.className.indexOf('on') > 0; }
function welStart() {
  if (connected() || get('welc', 0)) return;
  WEL.step = isIOS() && !standalone() ? 'home' : 'who';
  welDraw(); $('welc').className = 'welc on'; lockPage(true); focIn($('welc'), 'welc');
}
function welClose() { set('welc', 1); $('welc').className = 'welc'; $('welc').innerHTML = ''; lockPage(false); focOut('welc'); showTab(TAB); }
function welDraw() {
  var s = WEL.step, h = '<div class="welp"><img src="img/hero-lit.jpg" alt=""><img class="weli" src="img/ttl/home.webp" alt="Monroe Holidays"></div><div class="welb">';
  if (s === 'home') {
    h += '<h2>First, add it to your phone</h2><p class="note">Then it opens like any other app.</p>' +
      '<ol class="wels"><li>Tap the <b>three lines</b> <span class="mnu" aria-hidden="true"></span> in Safari’s bar, then <b>Share</b> <span class="shr" aria-hidden="true"></span>. <span class="welalt">No three lines? Look for three dots, or the Share square.</span></li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Now find the new <b>Monroe Xmas</b> app on your phone and tap it.</li></ol>' +
      '<p class="note">It will ask who you are, and for the family code, there.</p>' +
      '<div class="btns"><button class="btn" data-act="welhere">Use it here in the browser instead</button></div>';
  } else if (s === 'who') {
    h += '<h2>Who’s this?</h2><p class="note">So your scores and photos have your name on them.</p>' +
      '<div class="chips" id="wel-who">' + PEOPLE.map(function (p) { return '<button class="chip' + (p === WEL.who ? ' on' : '') + '" data-welwho="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') + '</div>' +
      '<label class="field"><span>Someone else?</span><input id="wel-other" type="text" maxlength="20" autocomplete="off" placeholder="Type a first name"></label><p class="welerr" id="wel-err" role="alert"></p>' +
      '<div class="btns"><button class="btn pri big wide" data-act="welnext">Next</button></div><div class="btns center"><button class="lnk" data-act="welskip">Just look around</button></div>';
  } else if (s === 'code') {
    h += '<h2>Hi, ' + esc(WEL.who) + '. What’s the family code?</h2><p class="note">It came in the same text as the link to this app. Capitals and spaces don’t matter.</p>' +
      '<label class="field"><span>Family code</span><input id="wel-code" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off"></label><p class="welerr" id="wel-err" role="alert"></p>' +
      '<div class="btns"><button class="btn pri big wide" data-act="welconnect">Connect</button></div><div class="btns center"><button class="lnk" data-act="welback">Not ' + esc(WEL.who) + '?</button></div>';
  } else {
    h += '<h2>You’re in, ' + esc(me()) + '.</h2><ul class="weld">' + (isKid() ? '' : '<li><b>Lists:</b> add what you’d love, and tap “I’m getting this” on other people’s.</li>') + '<li><b>Home:</b> tap the cottage in the picture and see what wakes up.</li><li><b>Let it snow:</b> tap the snowflake ' + ico('snow') + ' at the top of the screen.</li><li><b>Peekers:</b> a reindeer, a snowman and an elf peek out now and then. Tap one before it hides and you score a point. Their switch is at the bottom of Home.</li><li><b>Games and Photos</b> are for everyone, any time.</li></ul>' +
      '<div class="btns"><button class="btn pri big wide" data-act="weldone">Let’s go</button></div>';
  }
  $('welc').innerHTML = h + '</div>'; $('welc').scrollTop = 0;
}
function welAct(a, v) {
  var e = $('wel-err');
  if (a === 'who') { WEL.who = v; var o = $('wel-other'); if (o) o.value = ''; Array.prototype.forEach.call(document.querySelectorAll('#wel-who .chip'), function (b) { b.className = 'chip' + (b.getAttribute('data-welwho') === v ? ' on' : ''); }); if (e) e.textContent = ''; return; }
  if (a === 'welhere' || a === 'welback') { WEL.step = 'who'; welDraw(); return; }
  if (a === 'welskip' || a === 'weldone') { welClose(); return; }
  if (a === 'welnext') {
    var other = ($('wel-other').value || '').trim().replace(/[<>]/g, '').slice(0, 20), who = other || WEL.who;
    if (!who) { e.textContent = 'Tap your name, or type it.'; return; }
    WEL.who = who; WEL.step = 'code'; welDraw(); setTimeout(function () { var c = $('wel-code'); if (c) c.focus(); }, 60); return;
  }
  if (a === 'welconnect') {
    var code = ($('wel-code').value || '').trim();
    if (code.replace(/[^a-z0-9]/gi, '').length < 6) { e.textContent = 'Type the family code from the text.'; return; }
    if (WEL.busy) return; WEL.busy = true; e.textContent = 'Connecting…';
    connectAs(code, WEL.who, function (err) {
      WEL.busy = false;
      if (!err) { WEL.step = 'done'; welDraw(); return; }
      var x = $('wel-err'); if (x) x.textContent = err === 'code' ? 'That code didn’t match. Check the text it came in.' : 'Couldn’t connect. Check your signal and tap Connect again.';
    });
  }
}
function famDisconnect() {
  var w = waitingCount();
  if (famDisconnect.arm !== w + 1) {
    famDisconnect.arm = w + 1; setTimeout(function () { famDisconnect.arm = 0; }, 6000);
    toast(w ? (w === 1 ? '1 change hasn’t' : w + ' changes haven’t') + ' been shared yet. Tap Disconnect again to drop ' + (w === 1 ? 'it' : 'them') : 'Tap Disconnect again to take the family’s things off this phone');
    return;
  }
  famDisconnect.arm = 0;
  if (typeof puState === 'function' && puState().on) { try { puPost('off', {})['catch'](function () {}); } catch (e) {} set('push', { on: 0, k: puState().k }); }   /* this phone stops getting the family's notifications */
  /* everything the family shared leaves this phone with the code: lists, who is getting what, scores, photos */
  S.cfg = null; del('cfg'); S.err = ''; S.map = {}; S.pend = {}; S.since = 0; S.last = 0; S.needFull = false; S.onRes = {}; S.wsig = '';
  del('sync'); del('pend'); del('since'); del('last');
  albWipe(); closeSheet(); renderWho(); showTab(TAB); toast('Disconnected. The family’s things are off this phone');
}
function scopeTag(mine, words) { return '<span class="scope' + (mine ? ' me' : '') + '">' + ico(mine ? 'lock' : 'people') + (words || (mine ? 'Just for you' : 'Shared with the family')) + '</span>'; }
function lockCard(what) {
  return '<div class="box lock"><div class="e">' + ico('lock') + '</div><p><b>' + esc(what) + '</b></p><p class="note">Only phones with the family code can see this.</p><div class="btns" style="justify-content:center"><button class="btn pri big" data-act="family">Connect with the family code</button></div></div>';
}

/* ====================================================================
   Christmas lists. Each item is w:<id> = {o: whose list, n: name, u: link,
   i: picture, x: note, a: who added it}. A claim is c:<id> = {b: who's buying}.
   The list's owner never sees claims on their own list.
   ==================================================================== */
var LV = get('lv', '');
function listItems(owner) {
  var a = [], k, v;
  for (k in S.map) if (/^w:[a-z0-9]{4,24}$/.test(k) && (v = S.map[k][0]) && typeof v === 'object' && (!owner || v.o === owner)) a.push({ id: k.slice(2), o: String(v.o || ''), n: String(v.n || ''), u: safeUrl(v.u), i: safeUrl(v.i), x: String(v.x || ''), a: String(v.a || ''), p: +v.p || 0, t: +v.c || S.map[k][1] });
  a.sort(function (p, q) { return p.t - q.t; });
  return a;
}
function claim(id) { var v = val('c:' + id); return v && v.b ? v : null; }
function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
/* A link or picture address from the family's copy goes on the page only if it is a plain https address. */
function safeUrl(u) { u = String(u || '').replace(/^http:\/\//i, 'https://'); return /^https:\/\/[^\s<>"'`]+$/.test(u) && u.length <= 700 ? u : ''; }
function cleanLink(u) {
  u = String(u || '').trim(); var m = /https?:\/\/[^\s<>"'`]+/.exec(u); if (!m) return '';
  u = m[0].replace(/^http:\/\//i, 'https://');
  var a = /amazon\.[a-z.]+\/(?:[^\/]+\/)?(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i.exec(u);
  if (a) return 'https://www.amazon.com/dp/' + a[1].toUpperCase();
  try { var x = new URL(u); if (/walmart\.com|homedepot\.com|target\.com|lowes\.com|costco\.com|bestbuy\.com/.test(x.hostname)) { x.search = ''; x.hash = ''; return x.toString(); } } catch (e) {}
  return u.slice(0, 600);
}
/* where a thing is ordered from, by its link; the ballpark price; and the sort and store filter above a list */
var STORES = [[/amazon\.|(^|\.)a\.co$|amzn\./, 'Amazon'], [/walmart\./, 'Walmart'], [/target\./, 'Target'], [/homedepot\./, 'Home Depot'], [/lowes\./, 'Lowe’s'], [/etsy\./, 'Etsy'], [/bestbuy\./, 'Best Buy'], [/costco\./, 'Costco'], [/(^|\.)rei\.com$/, 'REI'], [/nike\./, 'Nike'], [/(^|\.)apple\.com$/, 'Apple'], [/kohls\./, 'Kohl’s'], [/dickssportinggoods\./, 'Dick’s'], [/ebay\./, 'eBay'], [/lego\./, 'LEGO']];
function storeName(u) {
  var h = host(u); if (!h) return 'No link';
  for (var i = 0; i < STORES.length; i++) if (STORES[i][0].test(h)) return STORES[i][1];
  var parts = h.split('.'), n = parts.length > 1 ? parts[parts.length - 2] : parts[0];
  return n.charAt(0).toUpperCase() + n.slice(1);
}
function usd(p) { return '$' + (p >= 100 || p % 1 === 0 ? Math.round(p) : p.toFixed(2)); }
var LF = 'all', LS = get('ls', 'added'), SORTS = [['added', 'When it was added', 'Sort'], ['lo', 'Price, low to high', 'Price, low'], ['hi', 'Price, high to low', 'Price, high'], ['store', 'Store', 'By store']];
function listView(items) {
  var a = items.filter(function (x) { return LF === 'all' || storeName(x.u) === LF; });
  if (!a.length) a = items.slice();
  if (LS === 'lo' || LS === 'hi') a.sort(function (p, q) { if (!p.p !== !q.p) return p.p ? -1 : 1; return (LS === 'lo' ? p.p - q.p : q.p - p.p) || p.t - q.t; });
  else if (LS === 'store') a.sort(function (p, q) { var s = storeName(p.u), r = storeName(q.u); if ((s === 'No link') !== (r === 'No link')) return s === 'No link' ? 1 : -1; return s < r ? -1 : s > r ? 1 : p.t - q.t; });
  return a;
}
/* one row above a list: the sort (a real menu under a small button), then a chip for each store */
function listTools(items) {
  if (items.length < 2) return '';
  var n = {}, names = []; items.forEach(function (x) { var s = storeName(x.u); if (!n[s]) names.push(s); n[s] = (n[s] || 0) + 1; });
  var cur = n[LF] ? LF : 'all', so = SORTS.filter(function (o) { return o[0] === LS; })[0] || SORTS[0];
  var h = '<div class="scroller ltools"><label class="chip sm lsortb' + (so[0] !== 'added' ? ' on' : '') + '"><span aria-hidden="true">' + so[2] + '</span>' + ico('chev') + '<select id="lsort" aria-label="Sort by">' + SORTS.map(function (o) { return '<option value="' + o[0] + '"' + (LS === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>';
  if (names.length > 1) h += '<button class="chip sm' + (cur === 'all' ? ' on' : '') + '" data-lf="all" aria-pressed="' + (cur === 'all') + '">All stores</button>' + names.sort(function (a, b) { return (a === 'No link') - (b === 'No link') || (a < b ? -1 : 1); }).map(function (s) { return '<button class="chip sm' + (cur === s ? ' on' : '') + '" data-lf="' + esc(s) + '" aria-pressed="' + (cur === s) + '">' + esc(s) + '<small>' + n[s] + '</small></button>'; }).join('');
  return h + '</div>';
}
/* whose list: your own, or a joint one you are part of (JOINT in data.js). An owner adds and edits, and is never shown who is getting what. */
function owns(o, who) { who = who === undefined ? me() : who; return !!who && (o === who || !!(JOINT[o] && JOINT[o].indexOf(who) >= 0)); }
function listName(o, cap) { return o === me() ? (cap ? 'My list' : 'my list') : owns(o) ? (cap ? 'Our list' : 'our list') : o + '’s list'; }
function myClaims() { var mine = me(); return listItems().filter(function (x) { var c = !owns(x.o) && claim(x.id); return c && c.b === mine; }); }
function addLabel(owner) { return 'Add to ' + listName(owner); }
/* The Lists tab, top down: everyone's lists or what I'm getting; whose list; one line on who sees what;
   sort and stores; the things. Add floats above the tab bar (fabShow), so the first present sits high on the screen. */
function renderLists() {
  var c = $('lists');
  if (!connected()) { renderLists.h = ''; c.innerHTML = lockCard('Everyone’s Christmas lists'); fabShow(); return; }
  if (!LV || (isKid(LV) && LV !== me())) { LV = me(); set('lv', LV); }
  var all = listItems(), counts = {}, mine = me(), shop = LV === '#shop', nGet = myClaims().length;
  all.forEach(function (x) { counts[x.o] = (counts[x.o] || 0) + 1; });
  var h = '<div class="lseg" role="group" aria-label="Which lists"><button class="' + (shop ? '' : 'on') + '" data-lv="#lists" aria-pressed="' + !shop + '">' + ico('gift') + '<span>Everyone’s lists</span></button>' +
    '<button class="' + (shop ? 'on' : '') + '" data-lv="#shop" aria-pressed="' + shop + '">' + ico('bag') + '<span>I’m getting</span>' + (nGet ? '<small>' + nGet + '</small>' : '') + '</button></div>';
  if (shop) h += renderShop();
  else {
    var ppl = PEOPLE.filter(function (p) { return !isKid(p); }); all.forEach(function (x) { if (ppl.indexOf(x.o) < 0 && !isKid(x.o) && !JOINT[x.o]) ppl.push(x.o); }); if (ppl.indexOf(mine) < 0) ppl.unshift(mine);
    /* a joint list sits right after the last of the people it belongs to */
    Object.keys(JOINT).forEach(function (j) { var at = -1; JOINT[j].forEach(function (p) { at = Math.max(at, ppl.indexOf(p)); }); ppl.splice(at + 1, 0, j); });
    if (ppl.indexOf(LV) < 0) ppl.push(LV);
    var ours = ppl.filter(function (p) { return p !== mine && owns(p); });
    var mineFirst = [mine].concat(ours, ppl.filter(function (p) { return p !== mine && !owns(p); }));
    var own = owns(LV), items = listItems(LV);
    h += '<div class="scroller" role="group" aria-label="Whose list">' + mineFirst.map(function (p) {
      return '<button class="chip' + (p === LV ? ' on' : '') + '" data-lv="' + esc(p) + '" aria-pressed="' + (p === LV) + '">' + esc(p === mine ? 'My list' : p) + (counts[p] ? '<small>' + counts[p] + '</small>' : '') + '</button>';
    }).join('') + '</div>';
    h += '<p class="lhint">' + ico('people') + '<span>Family only. ' + (LV === mine ? 'You' : own ? 'You two' : esc(LV)) + ' won’t see who’s getting what.</span></p>';
    h += listTools(items);
    h += items.length ? '<ul class="items fabroom">' + listView(items).map(function (x) { return itemHtml(x, own); }).join('') + '</ul>'
      : '<div class="box center empty">' + ico('gift', 'big') + '<p><b>Nothing here yet</b></p><p class="note">' + (LV === mine ? 'Add the first thing you’d love. A link from any store works.' : own ? 'Add the first thing you’d both love. A link from any store works.' : JOINT[LV] ? 'Nothing on their list yet. You can add an idea for them.' : esc(LV) + ' hasn’t added anything. You can add an idea for them.') + '</p><div class="btns" style="justify-content:center"><button class="btn pri big" data-act="additem">' + ico('plus') + esc(addLabel(LV)) + '</button></div></div>';
  }
  if (renderLists.h !== h || !c.firstChild) { renderLists.h = h; c.innerHTML = h; }   /* drawn again only when something changed, so pictures do not blink each time the family's copy is checked */
  fabShow();
}
/* the floating Add button: on a list that already has something on it (an empty list has its own button) */
function fabShow() {
  var f = $('fab'); if (!f) return;
  var on = TAB === 'lists' && connected() && !!LV && LV !== '#shop' && !sheetOpen() && !welOpen() && listItems(LV).length > 0;
  if (on) { var lb = addLabel(LV); if (f.getAttribute('data-l') !== lb) { f.setAttribute('data-l', lb); f.innerHTML = ico('plus') + '<span>' + esc(lb) + '</span>'; } }
  f.hidden = !on;
}
function itemHtml(x, own) {
  var cl = own ? null : claim(x.id), mineClaim = cl && cl.b === me(), canEdit = own || x.a === me();
  var pic = x.i ? '<img src="' + esc(x.i) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-fb="1">' : ico('gift');
  var late = waitingLong('w:' + x.id), lateC = mineClaim && waitingLong('c:' + x.id);
  var h = '<li class="item' + (cl && !mineClaim ? ' got' : '') + '"><div class="pic">' + pic + '</div><div class="tx"><div class="nm">' + esc(x.n || 'Something from ' + (host(x.u) || 'a store')) + '</div>' +
    '<div class="meta">' + esc(storeName(x.u)) + (x.p ? ' · <b>about ' + usd(x.p) + '</b>' : '') + (x.a && x.a !== x.o ? ' · added by ' + esc(x.a) : '') + '</div>' + (x.x ? '<div class="xn">' + esc(x.x) + '</div>' : '');
  if (cl) h += '<div style="margin-top:6px">' + (mineClaim ? '<span class="tag mine">' + ico('check') + 'You’re getting this</span>' + (lateC ? ' <span class="tag wait">Not shared yet</span>' : '') : '<span class="tag taken">' + esc(cl.b) + ' is getting this</span>') + '</div>';
  if (late) h += '<div style="margin-top:6px"><span class="tag wait">Not shared yet</span></div>';
  h += '<div class="acts">' + (x.u ? '<a class="btn" href="' + esc(x.u) + '" target="_blank" rel="noopener">Open</a>' : '');
  if (!own) h += mineClaim ? '<button class="btn" data-unclaim="' + esc(x.id) + '">Undo</button>' : cl ? '' : '<button class="btn dark" data-claim="' + esc(x.id) + '">I’m getting this</button>';
  if (canEdit) h += '<button class="btn" data-edititem="' + esc(x.id) + '">Edit</button>';
  return h + '</div></div></li>';
}
function renderShop() {
  var got = myClaims();
  if (!got.length) return '<div class="box center empty">' + ico('bag', 'big') + '<p><b>Nothing yet</b></p><p class="note">On someone’s list, tap “I’m getting this.” It lands here, where only you can see it.</p></div>';
  var by = {}; got.forEach(function (x) { (by[x.o] = by[x.o] || []).push(x); });
  var total = 0, bare = 0; got.forEach(function (x) { total += x.p || 0; if (!x.p) bare++; });
  return '<p class="lhint me">' + ico('lock') + '<span>Just for you.' + (total ? ' About ' + usd(total) + ' so far' + (bare ? ', not counting ' + (bare === 1 ? 'one' : bare) + ' with no price.' : '.') : '') + '</span></p>' + listTools(got) + Object.keys(by).map(function (p) {
    var a = listView(by[p]).filter(function (x) { return LF === 'all' || !got.some(function (y) { return storeName(y.u) === LF; }) || storeName(x.u) === LF; });
    return a.length ? '<h3 class="forh">For ' + esc(p) + '</h3><ul class="items">' + a.map(function (x) { return itemHtml(x, false); }).join('') + '</ul>' : '';
  }).join('');
}
var peekSeq = 0, peekRes = null, peekAuto = { n: '', p: '' };   /* peekAuto: what the last look-up typed in, so a new link can take it back out */
function itemSheet(id) {
  var x = id ? listItems().filter(function (y) { return y.id === id; })[0] : null, owner = x ? x.o : LV;
  if (id && !x) return;
  peekRes = x ? { t: x.n, i: x.i, p: x.p, 'for': x.u } : null; peekAuto = { n: '', p: '' };
  openSheet('<h2>' + (x ? 'Edit' : esc(addLabel(owner))) + '</h2>' +
    /* the name comes first (Uncle Dave, 12/5: the link on top "threw me off"); a link is extra, and can fill in the rest */
    '<label class="field"><span>What is it?</span><input id="it-n" type="text" maxlength="140" placeholder="A cozy blanket, a book, a tool…" value="' + esc(x ? x.n : '') + '"></label>' +
    '<label class="field"><span>Link <span class="small">(if you have one; it can fill in the name and price)</span></span><input id="it-u" type="url" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Paste a link from the store" value="' + esc(x ? x.u : '') + '"></label>' +
    '<div class="peek" id="it-peek">' + (x && x.i ? '<img src="' + esc(x.i) + '" alt="">' : '') + '</div>' +
    '<label class="field"><span>About how much? <span class="small">(optional)</span></span><input id="it-p" type="text" inputmode="decimal" maxlength="9" placeholder="25" value="' + (x && x.p ? x.p : '') + '"></label>' +
    '<label class="field"><span>Note <span class="small">(size, color, “any brand is fine”)</span></span><input id="it-x" type="text" maxlength="160" value="' + esc(x ? x.x || '' : '') + '"></label>' +
    '<p class="small">Shared with the family.</p>' +
    '<div class="btns"><button class="btn pri big" data-saveitem="' + (x ? esc(x.id) : '') + '" data-owner="' + esc(owner) + '">' + (x ? 'Save' : 'Add it') + '</button>' + (x ? '<button class="btn" data-delitem="' + esc(x.id) + '">Remove</button>' : '') + '<button class="btn" data-act="sheetclose">Cancel</button></div>');
}
function itemPeek() {
  var el = $('it-u'); if (!el) return;
  var u = cleanLink(el.value), p = $('it-peek'); if (!u) { p.innerHTML = ''; return; }
  if (u !== el.value) el.value = u;
  /* a different link: what the last look-up typed in belongs to the old one */
  var n0 = $('it-n'), p0 = $('it-p');
  if (peekRes && peekRes['for'] !== u) { if (n0 && peekAuto.n && n0.value === peekAuto.n) n0.value = ''; if (p0 && peekAuto.p && p0.value === peekAuto.p) p0.value = ''; peekRes = null; peekAuto = { n: '', p: '' }; }
  var seq = ++peekSeq; p.innerHTML = '<span>Looking it up…</span>';
  fetch(SYNC_URL + '/peek', { method: 'POST', body: JSON.stringify({ code: S.cfg.code, url: u }) }).then(function (r) { return r.json(); }).then(function (j) {
    if (seq !== peekSeq || !$('it-peek')) return;
    peekRes = j; peekRes['for'] = u; j.i = safeUrl(j.i);
    if (j.u && /amazon\./.test(j.u) && !/amazon\./.test(u)) { var cu = cleanLink(j.u); if (/\/dp\//.test(cu)) { $('it-u').value = cu; peekRes['for'] = cu; } }
    var n = $('it-n'); if (j.t && n && !n.value) { n.value = j.t; peekAuto.n = n.value; }
    var pe = $('it-p'); if (j.p && pe && !pe.value) { pe.value = j.p; peekAuto.p = pe.value; }
    $('it-peek').innerHTML = (j.i ? '<img src="' + esc(j.i) + '" alt="" referrerpolicy="no-referrer">' : '') + '<span>' + (j.t ? 'Found it.' : n && n.value ? 'Got the link.' : 'The store wouldn’t say what it is. Type a short name above.') + '</span>';
  })['catch'](function () { if (seq === peekSeq && $('it-peek')) $('it-peek').innerHTML = '<span>' + ($('it-n') && $('it-n').value ? 'Got the link.' : 'Couldn’t look it up. Type a short name above.') + '</span>'; });
}
function itemSave(id, owner) {
  var u = cleanLink($('it-u').value), n = ($('it-n').value || '').trim().slice(0, 140), x = ($('it-x').value || '').trim().slice(0, 160);
  var pr = parseFloat(String($('it-p').value || '').replace(/[^0-9.]/g, '')); pr = pr > 0 && pr < 100000 ? Math.round(pr * 100) / 100 : 0;
  if (!u && !n) { toast('Type what it is, or paste a link'); return; }
  /* the picture goes with the link it was looked up for, never with one typed over it since */
  var old = id ? val('w:' + id) : null, pic = peekRes && peekRes.i && u && peekRes['for'] === u ? safeUrl(peekRes.i) : '';
  if (old && safeUrl(old.u) === u && !pic) pic = safeUrl(old.i);
  put('w:' + (id || uid()), { o: owner, n: n, u: u, i: pic, x: x, p: pr, a: old ? old.a : me(), c: old ? +old.c || (S.map['w:' + id] ? S.map['w:' + id][1] : Date.now()) : Date.now() }, true);
  closeSheet(); renderLists(); toast(id ? 'Saved' : 'Added to ' + (owner === me() ? 'your list' : listName(owner)));
}

/* home: a live Balderdash round, and the connect nudge */
function renderHomeLive() {
  var c = $('homelive'); if (!c) return;
  var r = bdCur();
  c.innerHTML = r && r.st !== 'end' ? '<div class="live"><img class="lth" src="img/tiles/bd.webp" alt=""><div class="grow"><b>Balderdash is on</b><span class="note">' + esc(r.h) + ' is reading. Jump in.</span></div><button class="btn pri" data-game="bd">Join</button></div>' : '';
  var f = $('homefam');
  if (f) f.innerHTML = connected() ? '' : '<div class="box"><h3>' + ico('people') + ' Connect this phone</h3><p class="note">Type the family code once to ' + (isKid() ? '' : 'see everyone’s Christmas lists, ') + 'add photos and play the games together.</p><div class="btns"><button class="btn pri" data-act="family">Connect</button></div></div>';
}

/* ====================================================================
   Creek Crew: helpers and the crew's shared copy. The sharing code is the Monroe Holidays app's
   (monroe-holidays/_build/src/core.js, v21 rules): read that file and the repo CLAUDE.md before
   changing how a change is sent or taken. The service is creek-crew/_build/worker.js.
   ==================================================================== */
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var mem = {};
function get(k, d) { if (k in mem) return mem[k]; try { var v = localStorage.getItem('cc.' + k); if (v != null) return (mem[k] = JSON.parse(v)); } catch (e) {} return d; }
function set(k, v) { mem[k] = v; try { localStorage.setItem('cc.' + k, JSON.stringify(v)); } catch (e) {} }
function del(k) { delete mem[k]; try { localStorage.removeItem('cc.' + k); } catch (e) {} }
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
      else if (r === 'bad' || r === 'full') { S.needFull = true; if (!syncApply2.said || now - syncApply2.said > 8000) { syncApply2.said = now; toast(r === 'full' ? 'The crew’s copy is full. That wasn’t shared' : 'That couldn’t be shared'); } }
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
    if (ch) onShared();
}
function after(t) { S.ls = Math.max(Date.now(), S.ls + 1, t + 1); return S.ls; }   /* a time stamp later than this phone's last one and than t */
function growOnly(k) { return false; }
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
    onShared();
}
// redraw whatever shows shared things, without losing what someone is typing
function typing() { var a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA)$/.test(a.tagName)); }
function connectAs(code, who, done) {
  S.cfg = { code: code, who: who }; S.err = '';
  syncNow(function (ok) {
    if (ok) { set('cfg', S.cfg); set('welc', 1); renderWho(); onShared(); done(''); return; }
    var e = S.err; S.cfg = null; S.err = ''; renderWho(); done(e === 'code' ? 'code' : 'net');
  });
}
function disconnect() {
  if (typeof puState === 'function' && puState().on) { try { puPost('off', {})['catch'](function () {}); } catch (e) {} set('push', { on: 0, k: puState().k }); }
  S.cfg = null; del('cfg'); S.err = ''; S.map = {}; S.pend = {}; S.since = 0; S.last = 0; S.needFull = false; S.onRes = {};
  del('sync'); del('pend'); del('since'); del('last'); del('welc');
  location.reload();
}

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
var toastT;
function toast(t) { var el = $('toast'); el.textContent = t; el.className = 'toast on'; clearTimeout(toastT); toastT = setTimeout(function () { el.className = 'toast'; }, 2400); }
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
    return '<li class="' + (n < 0 ? 'past' : n === 0 ? 'today' : '') + '"><div class="dt"><b>' + dt.getDate() + '</b><small>' + WD[dt.getDay()] + '</small></div><div class="ev"><b>' + esc(ev.title) + '</b><span>' +
      (ev.t ? esc(ev.t) : '<span class="tba">' + esc(ev.part ? ev.part + ' · time to come' : 'Time to come') + '</span>') + '</span></div><div class="em">' + ev.e + '</div></li>';
  }).join('');
}
function renderInstall() {
  var c = $('install');
  if (standalone() || get('instx', 0)) { c.innerHTML = ''; return; }
  c.innerHTML = '<div class="install"><b>Put this on your home screen</b><ol>' +
    (isIOS() ? '<li>Open this page in <b>Safari</b> (a link texted to you opens there).</li><li>Tap <b>Share</b>, then <b>Add to Home Screen</b>.</li>' : '<li>Open the browser menu.</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li>') +
    '</ol><p class="small" style="margin-top:8px">' + (isIOS() ? 'The home-screen app keeps its own storage, so enter the family code again after you add it. ' : '') + 'Links opened inside Gmail, Facebook or Instagram can’t be added: open them in the browser first.</p><div class="btns"><button class="btn" data-act="instx">Got it</button></div></div>';
}
function ffGo() {
  var b = $('ffbox'); if (!b) return;
  b.className = 'ffbox'; void b.offsetWidth; b.className = 'ffbox on';
  if (navigator.vibrate) setTimeout(function () { navigator.vibrate([30, 120, 40]); }, 550);
  clearTimeout(ffGo.t); ffGo.t = setTimeout(function () { b.className = 'ffbox'; }, 1700);
}

/* ---------- tabs ---------- */
var TAB = 'home';
function showTab(t) {
  TAB = t;
  Array.prototype.forEach.call(document.querySelectorAll('nav.tabs button'), function (b) { b.className = b.getAttribute('data-tab') === t ? 'on' : ''; });
  Array.prototype.forEach.call(document.querySelectorAll('.pane'), function (p) { p.className = 'pane' + (p.id === 'p-' + t ? ' on' : ''); });
  if (t === 'lists') renderLists();
  if (t === 'games') renderGames();
  if (t === 'photos') { renderPhotos(); albMaybeRefresh(); }
  if (t === 'santa') renderSanta();
  if (t === 'home') funHome();
  window.scrollTo(0, 0);
  set('tab', t);
  try { history.replaceState(null, '', '#' + t); } catch (e) {}   /* as the Vancouver app does */
}

/* ---------- sheets ---------- */
function openSheet(h) { $('sheet-c').innerHTML = '<div class="grab"></div>' + h; $('sheet').className = 'sheet on'; $('sheet-c').scrollTop = 0; }
function closeSheet() { $('sheet').className = 'sheet'; $('sheet-c').innerHTML = ''; }
function sheetOpen() { return $('sheet').className.indexOf('on') > 0; }

/* ====================================================================
   Family sharing: one shared copy of lists, "I'm getting this" marks,
   scores and games. Each entry is [value, time]; the newest wins.
   The service is monroe-holidays/_build/worker.js.
   ==================================================================== */
var S = { map: get('sync', {}), cfg: get('cfg', null), busy: false, dirty: false, last: get('last', 0), err: '', fast: false, lastTry: 0, ls: 0, hot: 0, rest: false };
function connected() { return !!(S.cfg && S.cfg.code); }
function me() { return S.cfg ? S.cfg.who : ''; }
function stamp() { S.ls = Math.max(Date.now(), S.ls + 1); return S.ls; }
function val(k) { var e = S.map[k]; return e ? e[0] : undefined; }
function put(k, v, quick) { S.map[k] = [v, stamp()]; set('sync', S.map); if (quick) syncNow(); else syncSoon(); }
function syncSoon() { if (!connected()) return; S.dirty = true; clearTimeout(syncSoon.t); syncSoon.t = setTimeout(function () { syncNow(); }, 900); }
function syncNow(cb) {
  if (!connected() || !window.fetch) { if (cb) cb(false); return; }
  if (S.busy) { S.dirty = true; if (cb) cb(false); return; }
  S.busy = true; S.dirty = false; S.lastTry = Date.now();
  var to = setTimeout(function () { if (S.busy) { S.busy = false; S.err = 'net'; renderWho(); } }, 20000);
  fetch(SYNC_URL + '/sync', { method: 'POST', body: JSON.stringify({ code: S.cfg.code, state: S.map }) })
    .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
    .then(function (x) {
      clearTimeout(to); S.busy = false;
      if (x.s === 403) S.err = 'code';
      else if (x.s !== 200) S.err = 'net';
      else { S.err = ''; S.last = Date.now(); set('last', S.last); S.rest = !!x.j.rest; syncApply(x.j.state || {}); }
      renderWho(); if (cb) cb(x.s === 200);
      if (S.dirty) syncSoon();
    })['catch'](function () { clearTimeout(to); S.busy = false; S.err = 'net'; renderWho(); if (cb) cb(false); });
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
  if (bdOn()) bdRender();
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
  var iv = S.fast ? 2500 : Date.now() < (S.hot || 0) ? 6000 : 40000;   /* S.hot: a snowball fight is on */
  if (Date.now() - S.lastTry > iv) syncNow();
}, 1000);
document.addEventListener('visibilitychange', function () { if (!document.hidden) { renderTop(); renderSched(); if (connected()) syncNow(); } });

function renderWho() {
  var b = $('whobtn');
  if (connected()) { b.className = 'who'; b.innerHTML = (S.err ? '⚠️ ' : '') + esc(me()); }
  else { b.className = 'who off'; b.innerHTML = '👪 Connect'; }
  if (sheetOpen() && $('fam-st')) famStatus();
}
var pickWho = '';
function famSheet() {
  var h = '<h2>Family sharing</h2>';
  if (connected()) {
    h += '<p>This phone is connected as <b>' + esc(me()) + '</b>.</p><p class="note" id="fam-st"></p>' +
      '<div class="box"><b>What’s shared with the family</b><p class="note">Christmas lists, who’s getting what (never shown to the list’s owner), game scores, Balderdash answers and the photo album. Only phones with the family code can see any of it.</p></div>' +
      '<div class="btns"><button class="btn dark" data-act="syncnow">Sync now</button><button class="btn" data-act="disconnect">Disconnect</button></div>';
  } else {
    h += '<p>Type the family code once. Then your Christmas list, the photos and the games show up on everyone’s phone.</p>' +
      '<label class="field"><span>Family code</span><input id="fam-code" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" placeholder="The code from Nate"></label>' +
      '<div class="field"><span>Whose phone or iPad is this?</span><div class="chips" id="fam-who">' + PEOPLE.map(function (p) { return '<button class="chip' + (p === pickWho ? ' on' : '') + '" data-who="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') + '</div></div>' +
      '<label class="field"><span>Someone else?</span><input id="fam-other" type="text" maxlength="20" placeholder="Type a first name"></label>' +
      '<div class="btns"><button class="btn pri big wide" data-act="connect">Connect</button></div>' +
      '<p class="small" style="margin-top:10px">Nothing you add is on the public page. It lives in the family’s private store, behind the code.</p>';
  }
  openSheet(h); famStatus();
}
function famStatus() {
  var e = $('fam-st'); if (!e) return;
  e.textContent = S.err === 'code' ? 'The family code changed. Disconnect, then type the new one.' : S.err === 'net' ? 'Can’t reach the family store right now. What you add is saved on this phone and catches up later.' : S.last ? 'Last synced ' + new Date(S.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.' : 'Syncing…';
}
function famConnect() {
  var code = ($('fam-code').value || '').trim(), other = ($('fam-other').value || '').trim().replace(/[<>]/g, '').slice(0, 20), who = other || pickWho;
  if (code.replace(/[^a-z0-9]/gi, '').length < 6) { toast('Type the family code'); return; }
  if (!who) { toast('Pick whose phone this is'); return; }
  S.cfg = { code: code, who: who }; S.err = ''; toast('Connecting…');
  syncNow(function (ok) {
    if (ok) { set('cfg', S.cfg); closeSheet(); toast('Connected as ' + who); renderWho(); onShared(); albRefresh(); if (TAB !== 'home') showTab(TAB); return; }
    var e = S.err; S.cfg = null; S.err = ''; renderWho();
    toast(e === 'code' ? 'That code didn’t match' : 'Couldn’t reach it. Check the signal and try again');
  });
}
function famDisconnect() { S.cfg = null; del('cfg'); S.err = ''; albWipe(); closeSheet(); renderWho(); showTab(TAB); toast('Disconnected'); }
function lockCard(what) {
  return '<div class="box lock"><div class="e">🔒</div><p><b>' + esc(what) + '</b></p><p class="note">Only phones with the family code can see this.</p><div class="btns" style="justify-content:center"><button class="btn pri big" data-act="family">Connect with the family code</button></div></div>';
}

/* ====================================================================
   Christmas lists. Each item is w:<id> = {o: whose list, n: name, u: link,
   i: picture, x: note, a: who added it}. A claim is c:<id> = {b: who's buying}.
   The list's owner never sees claims on their own list.
   ==================================================================== */
var LV = get('lv', '');
function listItems(owner) {
  var a = [], k, v;
  for (k in S.map) if (k.slice(0, 2) === 'w:' && (v = S.map[k][0]) && (!owner || v.o === owner)) a.push({ id: k.slice(2), o: v.o, n: v.n, u: v.u, i: v.i, x: v.x, a: v.a, p: +v.p || 0, t: S.map[k][1] });
  a.sort(function (p, q) { return p.t - q.t; });
  return a;
}
function claim(id) { var v = val('c:' + id); return v && v.b ? v : null; }
function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
function cleanLink(u) {
  u = String(u || '').trim(); var m = /https?:\/\/[^\s<>"']+/.exec(u); if (!m) return '';
  u = m[0];
  var a = /amazon\.[a-z.]+\/(?:[^\/]+\/)?(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i.exec(u);
  if (a) return 'https://www.amazon.com/dp/' + a[1].toUpperCase();
  try { var x = new URL(u); if (/walmart\.com|homedepot\.com|target\.com|lowes\.com|costco\.com|bestbuy\.com/.test(x.hostname)) { x.search = ''; x.hash = ''; return x.toString(); } } catch (e) {}
  return u.slice(0, 600);
}
function storeEmoji(u) { var h = host(u); return /amazon/.test(h) ? '📦' : /walmart/.test(h) ? '🛒' : /homedepot|lowes/.test(h) ? '🔨' : /target/.test(h) ? '🎯' : '🎁'; }
/* where a thing is ordered from, by its link; the ballpark price; and the sort and store filter above a list */
var STORES = [[/amazon\.|(^|\.)a\.co$|amzn\./, 'Amazon'], [/walmart\./, 'Walmart'], [/target\./, 'Target'], [/homedepot\./, 'Home Depot'], [/lowes\./, 'Lowe’s'], [/etsy\./, 'Etsy'], [/bestbuy\./, 'Best Buy'], [/costco\./, 'Costco'], [/(^|\.)rei\.com$/, 'REI'], [/nike\./, 'Nike'], [/(^|\.)apple\.com$/, 'Apple'], [/kohls\./, 'Kohl’s'], [/dickssportinggoods\./, 'Dick’s'], [/ebay\./, 'eBay'], [/lego\./, 'LEGO']];
function storeName(u) {
  var h = host(u); if (!h) return 'No link';
  for (var i = 0; i < STORES.length; i++) if (STORES[i][0].test(h)) return STORES[i][1];
  var parts = h.split('.'), n = parts.length > 1 ? parts[parts.length - 2] : parts[0];
  return n.charAt(0).toUpperCase() + n.slice(1);
}
function usd(p) { return '$' + (p >= 100 || p % 1 === 0 ? Math.round(p) : p.toFixed(2)); }
var LF = 'all', LS = get('ls', 'added');
function listView(items) {
  var a = items.filter(function (x) { return LF === 'all' || storeName(x.u) === LF; });
  if (!a.length) a = items.slice();
  if (LS === 'lo' || LS === 'hi') a.sort(function (p, q) { if (!p.p !== !q.p) return p.p ? -1 : 1; return (LS === 'lo' ? p.p - q.p : q.p - p.p) || p.t - q.t; });
  else if (LS === 'store') a.sort(function (p, q) { var s = storeName(p.u), r = storeName(q.u); if ((s === 'No link') !== (r === 'No link')) return s === 'No link' ? 1 : -1; return s < r ? -1 : s > r ? 1 : p.t - q.t; });
  return a;
}
function listTools(items) {
  if (items.length < 2) return '';
  var n = {}, names = []; items.forEach(function (x) { var s = storeName(x.u); if (!n[s]) names.push(s); n[s] = (n[s] || 0) + 1; });
  var cur = n[LF] ? LF : 'all', h = '';
  if (names.length > 1) h += '<div class="scroller" style="margin-top:12px"><button class="chip sm' + (cur === 'all' ? ' on' : '') + '" data-lf="all">All stores</button>' + names.sort(function (a, b) { return (a === 'No link') - (b === 'No link') || (a < b ? -1 : 1); }).map(function (s) { return '<button class="chip sm' + (cur === s ? ' on' : '') + '" data-lf="' + esc(s) + '">' + esc(s) + '<small>' + n[s] + '</small></button>'; }).join('') + '</div>';
  h += '<label class="lsort">Sort by <select id="lsort">' + [['added', 'When it was added'], ['lo', 'Price, low to high'], ['hi', 'Price, high to low'], ['store', 'Store']].map(function (o) { return '<option value="' + o[0] + '"' + (LS === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>';
  return h;
}
function renderLists() {
  var c = $('lists');
  if (!connected()) { c.innerHTML = '<h2>Christmas lists</h2>' + lockCard('Everyone’s Christmas lists'); return; }
  if (!LV) LV = me();
  var all = listItems(), counts = {}, mine = me();
  all.forEach(function (x) { counts[x.o] = (counts[x.o] || 0) + 1; });
  var ppl = PEOPLE.slice(); all.forEach(function (x) { if (ppl.indexOf(x.o) < 0) ppl.push(x.o); }); if (ppl.indexOf(mine) < 0) ppl.unshift(mine);
  var mineFirst = [mine].concat(ppl.filter(function (p) { return p !== mine; }));
  var h = '<h2>Christmas lists</h2><div class="scroller">' + mineFirst.map(function (p) {
    return '<button class="chip' + (p === LV ? ' on' : '') + '" data-lv="' + esc(p) + '">' + esc(p === mine ? 'My list' : p) + (counts[p] ? '<small>' + counts[p] + '</small>' : '') + '</button>';
  }).join('') + '<button class="chip' + (LV === '#shop' ? ' on' : '') + '" data-lv="#shop">🛍️ I’m getting</button></div>';
  if (LV === '#shop') h += renderShop();
  else {
    var own = LV === mine, items = listItems(LV);
    h += own ? '<span class="scope">👪 Shared with the family</span><p class="note">Paste links from Amazon, Walmart, Home Depot or anywhere. You won’t see who’s getting what from your list.</p>'
      : '<span class="scope">👪 Shared with the family</span><p class="note">Tap “I’m getting this” so nobody doubles up. ' + esc(LV) + ' won’t see it.</p>';
    h += '<div class="btns"><button class="btn pri big" data-act="additem">＋ Add to ' + esc(own ? 'my list' : LV + '’s list') + '</button></div>';
    h += listTools(items);
    h += items.length ? '<ul class="items">' + listView(items).map(function (x) { return itemHtml(x, own); }).join('') + '</ul>'
      : '<div class="box center"><p class="note">' + (own ? 'Nothing here yet. Add the first thing you’d love.' : esc(LV) + ' hasn’t added anything yet.') + '</p></div>';
  }
  c.innerHTML = h;
}
function itemHtml(x, own) {
  var cl = own ? null : claim(x.id), mineClaim = cl && cl.b === me(), canEdit = own || x.a === me();
  var pic = x.i ? '<img src="' + esc(x.i) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.textContent=\'' + storeEmoji(x.u) + '\'">' : storeEmoji(x.u);
  var h = '<li class="item' + (cl && !mineClaim ? ' got' : '') + '"><div class="pic">' + pic + '</div><div class="tx"><div class="nm">' + esc(x.n || 'Something from ' + (host(x.u) || 'a store')) + '</div>' +
    '<div class="meta">' + esc(storeName(x.u)) + (x.p ? ' · <b>about ' + usd(x.p) + '</b>' : '') + (x.a && x.a !== x.o ? ' · added by ' + esc(x.a) : '') + '</div>' + (x.x ? '<div class="xn">' + esc(x.x) + '</div>' : '');
  if (cl) h += '<div style="margin-top:6px">' + (mineClaim ? '<span class="tag mine">You’re getting this</span>' : '<span class="tag taken">' + esc(cl.b) + ' is getting this</span>') + '</div>';
  h += '<div class="acts">' + (x.u ? '<a class="btn" href="' + esc(x.u) + '" target="_blank" rel="noopener">Open</a>' : '');
  if (!own) h += mineClaim ? '<button class="btn" data-unclaim="' + x.id + '">Undo</button>' : cl ? '' : '<button class="btn dark" data-claim="' + x.id + '">I’m getting this</button>';
  if (canEdit) h += '<button class="btn" data-edititem="' + x.id + '">Edit</button>';
  return h + '</div></div></li>';
}
function renderShop() {
  var mine = me(), got = listItems().filter(function (x) { var c = x.o !== mine && claim(x.id); return c && c.b === mine; });
  if (!got.length) return '<div class="box center"><p class="note">Nothing yet. On someone’s list, tap “I’m getting this.”</p></div>';
  var by = {}; got.forEach(function (x) { (by[x.o] = by[x.o] || []).push(x); });
  var total = 0; got.forEach(function (x) { total += x.p || 0; });
  return '<span class="scope me">🔒 Just for you</span>' + (total ? '<p class="note">About ' + usd(total) + ' so far, counting the things with a price.</p>' : '') + listTools(got) + Object.keys(by).map(function (p) {
    var a = listView(by[p]).filter(function (x) { return LF === 'all' || !got.some(function (y) { return storeName(y.u) === LF; }) || storeName(x.u) === LF; });
    return a.length ? '<h3 style="margin-top:16px">For ' + esc(p) + '</h3><ul class="items">' + a.map(function (x) { return itemHtml(x, false); }).join('') + '</ul>' : '';
  }).join('');
}
var peekSeq = 0, peekRes = null;
function itemSheet(id) {
  var x = id ? listItems().filter(function (y) { return y.id === id; })[0] : null, owner = x ? x.o : LV;
  if (id && !x) return;
  peekRes = x ? { t: x.n, i: x.i, p: x.p } : null;
  openSheet('<h2>' + (x ? 'Edit' : 'Add to ' + esc(owner === me() ? 'my list' : owner + '’s list')) + '</h2>' +
    '<label class="field"><span>Link</span><input id="it-u" type="url" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Paste a link from the store" value="' + esc(x ? x.u : '') + '"></label>' +
    '<div class="peek" id="it-peek">' + (x && x.i ? '<img src="' + esc(x.i) + '" alt="">' : '') + '</div>' +
    '<label class="field"><span>What is it?</span><input id="it-n" type="text" maxlength="140" placeholder="Fills in from the link when it can" value="' + esc(x ? x.n : '') + '"></label>' +
    '<label class="field"><span>About how much? <span class="small">(fills in from the link when the store shows it)</span></span><input id="it-p" type="text" inputmode="decimal" maxlength="9" placeholder="25" value="' + (x && x.p ? x.p : '') + '"></label>' +
    '<label class="field"><span>Note <span class="small">(size, color, “any brand is fine”)</span></span><input id="it-x" type="text" maxlength="160" value="' + esc(x ? x.x || '' : '') + '"></label>' +
    '<p class="small">Shared with the family.</p>' +
    '<div class="btns"><button class="btn pri big" data-saveitem="' + (x ? x.id : '') + '" data-owner="' + esc(owner) + '">' + (x ? 'Save' : 'Add it') + '</button>' + (x ? '<button class="btn" data-delitem="' + x.id + '">Remove</button>' : '') + '<button class="btn" data-act="sheetclose">Cancel</button></div>');
}
function itemPeek() {
  var el = $('it-u'); if (!el) return;
  var u = cleanLink(el.value), p = $('it-peek'); if (!u) { p.innerHTML = ''; return; }
  if (u !== el.value) el.value = u;
  var seq = ++peekSeq; p.innerHTML = '<span>Looking it up…</span>';
  fetch(SYNC_URL + '/peek', { method: 'POST', body: JSON.stringify({ code: S.cfg.code, url: u }) }).then(function (r) { return r.json(); }).then(function (j) {
    if (seq !== peekSeq || !$('it-peek')) return;
    peekRes = j;
    if (j.u && /amazon\./.test(j.u) && !/amazon\./.test(u)) { var cu = cleanLink(j.u); if (/\/dp\//.test(cu)) $('it-u').value = cu; }
    var n = $('it-n'); if (j.t && n && !n.value) n.value = j.t;
    var pe = $('it-p'); if (j.p && pe && !pe.value) pe.value = j.p;
    $('it-peek').innerHTML = (j.i ? '<img src="' + esc(j.i) + '" alt="" referrerpolicy="no-referrer">' : '') + '<span>' + (j.t ? 'Found it.' : 'The store wouldn’t say what it is. Type a short name.') + '</span>';
  })['catch'](function () { if (seq === peekSeq && $('it-peek')) $('it-peek').innerHTML = '<span>Couldn’t look it up. Type a short name.</span>'; });
}
function itemSave(id, owner) {
  var u = cleanLink($('it-u').value), n = ($('it-n').value || '').trim().slice(0, 140), x = ($('it-x').value || '').trim().slice(0, 160);
  var pr = parseFloat(String($('it-p').value || '').replace(/[^0-9.]/g, '')); pr = pr > 0 && pr < 100000 ? Math.round(pr * 100) / 100 : 0;
  if (!u && !n) { toast('Paste a link or type what it is'); return; }
  var old = id ? val('w:' + id) : null, pic = peekRes && peekRes.i && u ? peekRes.i : '';
  if (old && old.u === u && !pic) pic = old.i || '';
  put('w:' + (id || uid()), { o: owner, n: n, u: u, i: pic, x: x, p: pr, a: old ? old.a : me() }, true);
  closeSheet(); renderLists(); toast(id ? 'Saved' : 'Added to ' + (owner === me() ? 'your list' : owner + '’s list'));
}

/* home: a live Balderdash round, and the connect nudge */
function renderHomeLive() {
  var c = $('homelive'); if (!c) return;
  var r = bdCur();
  c.innerHTML = r && r.st !== 'end' ? '<div class="live"><span style="font-size:28px">🃏</span><div class="grow"><b>Balderdash is on</b><span class="note">' + esc(r.h) + ' is reading. Jump in.</span></div><button class="btn pri" data-game="bd">Join</button></div>' : '';
  var f = $('homefam');
  if (f) f.innerHTML = connected() ? '' : '<div class="box"><h3>👪 Connect this phone</h3><p class="note">Type the family code once to see everyone’s Christmas lists, add photos and play the games together.</p><div class="btns"><button class="btn pri" data-act="family">Connect</button></div></div>';
}

/* ====================================================================
   Trip app engine: one app, any trip. Everything about a trip is one
   settings file (trip.json); this page only draws it.
   BOOT (set in the page) says where the trip comes from:
     {sample:1}  a made-up sample beside this page (./trip.json); sharing is pretend and stays on this phone
     {preview:1} the draft a trip leader just built on this phone (start/ page)
     {live:1,id} a real trip kept by the service (worker.js); people join with their own code
   ==================================================================== */
var BUILD = 'ta-v8';
var ACT = {};                                  /* what a tap does: every button carries data-act="name" */
var T = null;                                  /* the trip */
var LIVE = !!BOOT.live, SAMPLE = !!BOOT.sample, PREVIEW = !!BOOT.preview;
var DRAFT = BOOT.hol ? 'ta.hdraft' : 'ta.draft', ANSWERS = BOOT.hol ? 'ta.hanswers' : 'ta.answers';   /* a trip's first draft and a gathering's are kept apart */
var TKEY = LIVE ? String(BOOT.id) : PREVIEW ? (BOOT.hol ? 'gather' : 'preview') : 'sample-' + (location.pathname.replace(/\/(index\.html)?$/, '').split('/').pop() || 'x');
var API = LIVE ? (BOOT.api || '.') : '';        /* the trip's own address on the service: ./sync, ./album/… */
function $(id) { return document.getElementById(id); }
function A(p) { return /^(https:|data:|blob:)/.test(p) ? p : '../../' + p; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function enc(s) { return encodeURIComponent(s); }
function safeUrl(u) { u = String(u || ''); return /^https:\/\/[^\s<>"'`]+$/.test(u) && u.length < 700 ? u : ''; }
var mem = {};
function get(k, d) { if (k in mem) return mem[k]; try { var v = localStorage.getItem('ta.' + TKEY + '.' + k); if (v != null) return (mem[k] = JSON.parse(v)); } catch (e) {} return d; }
function set(k, v) { mem[k] = v; try { localStorage.setItem('ta.' + TKEY + '.' + k, JSON.stringify(v)); } catch (e) {} }
function del(k) { delete mem[k]; try { localStorage.removeItem('ta.' + TKEY + '.' + k); } catch (e) {} }
function uid() { return (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(-12); }
function hash(s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h; }
function seeded(seed) { var s = seed % 233280; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
function ico(n, c) { return '<svg class="ic' + (c ? ' ' + c : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + n + '"/></svg>'; }
function tile(n) { return A('img/tiles/' + n + '.webp'); }
function draw(el, h) { if (typeof el === 'string') el = $(el); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } }
function safely(f) { try { return f(); } catch (e) { ERRS.n++; ERRS.last = String(e && e.message || e).slice(0, 160); try { console.error(e); } catch (x) {} } }
var ERRS = { n: 0, last: '' };
function standalone() { return window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
function smsHref(body) { return 'sms:' + (isIOS() ? '&' : '?') + 'body=' + enc(body); }   /* a text message, already written; the person picks who gets it */
function isIOS() { var u = navigator.userAgent || ''; return /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && 'ontouchend' in document); }

/* ---------- time. A sample or a preview can pretend it is any day of the trip (the "Jump to" chips). ---------- */
var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateOf(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function addDays(s, n) { var d = dateOf(s); d.setDate(d.getDate() + n); return ymd(d); }
function now() { var j = LIVE ? null : get('jump', null); if (!j) return new Date(); var d = dateOf(j.d); d.setHours(0, j.m || 0, 0, 0); return d; }
function today() { return ymd(now()); }
function nowMin() { var d = now(); return d.getHours() * 60 + d.getMinutes(); }
function mins(t) {            /* "4:00 PM", "~9:15 am", "16:30", "Noon" -> minutes after midnight, or -1 */
  t = String(t || '').toLowerCase();
  if (/noon/.test(t)) return 720; if (/midnight/.test(t)) return 0;
  var m = /(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?m?/.exec(t); if (!m) return -1;
  var h = +m[1], mm = +(m[2] || 0); if (m[3] === 'p' && h < 12) h += 12; else if (m[3] === 'a' && h === 12) h = 0; else if (!m[3] && h >= 1 && h <= 6) h += 12;   /* "2:30" on a trip means the afternoon */
  return h > 23 || mm > 59 ? -1 : h * 60 + mm;
}
function dayLabel(s, long) { var d = dateOf(s); return (long ? WDL : WD)[d.getDay()] + ', ' + MO[d.getMonth()] + ' ' + d.getDate(); }
function tripDays() { var a = [], d = T.dates[0], n = 0; while (d <= T.dates[1] && n++ < 40) { a.push(d); d = addDays(d, 1); } return a; }
function phase() { var t = today(); return t < T.dates[0] ? 'before' : t > T.dates[1] ? 'after' : 'during'; }
function sleeps() { return Math.round((dateOf(T.dates[0]) - dateOf(today())) / 86400000); }
function dayNo() { return Math.round((dateOf(today()) - dateOf(T.dates[0])) / 86400000) + 1; }
function ago(t) { var m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hr ago' : Math.round(m / 1440) + ' d ago'; }

/* ---------- people. Everyone gets their own version; the trip leader can change the plan; "home" follows from afar. ---------- */
function person(n) { for (var i = 0; i < T.people.length; i++) if (T.people[i].n === n) return T.people[i]; return null; }
function me() { return S.cfg ? S.cfg.who : ''; }
function myRole() { var p = person(me()); return p ? p.r || 'crew' : S.cfg && S.cfg.role || 'crew'; }
function isLead() { return myRole() === 'lead'; }               /* a trip can have several trip leaders; each can do everything a leader can */
function leads() { return T.people.filter(function (p) { return p.r === 'lead'; }); }
function aLeader(cap) { var L = leads(); return L.length === 1 ? shown(L[0].n) : cap ? 'A trip leader' : 'a trip leader'; }   /* "Jo", or "a trip leader" when there are several */
function isKidMe() { return myRole() === 'kid'; }
function isHome() { return myRole() === 'home'; }
function canType() { return !isKidMe(); }                        /* a child's version takes taps, never words, photos or alerts (the service refuses them too) */
var KEEP_DAYS = 56;                              /* a trip deletes itself this long after its last day (the same number is in worker.js) */
function lastDayText() { var d = dateOf(addDays(T.dates[1], KEEP_DAYS)); return MO[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); }
function GA() { return !!T && T.kind === 'gather'; }              /* One Holiday: a family's gathering at somebody's house */
function atHouse() { return T.kind === 'house' || GA(); }
function siteUrl(p) { return '../../' + (p || ''); }              /* the front page, the privacy page, the questions: two folders up from any trip */
function shown(n) { var p = person(n); return p && p.as || n; }
function travelers() { return T.people.filter(function (p) { return p.r !== 'home'; }); }
function kids() { return T.people.filter(function (p) { return p.r === 'kid'; }); }

/* ---------- maps ---------- */
function mapPref() { return get('map', isIOS() ? 'apple' : 'google'); }
function mapQ(p) { return typeof p === 'string' ? p : (p.q || (p.n + (p.a ? ', ' + p.a : T.town ? ', ' + T.town : ''))); }
function place(p) { var q = mapQ(p); return mapPref() === 'google' ? 'https://www.google.com/maps/search/?api=1&query=' + enc(q) : 'https://maps.apple.com/?q=' + enc(q); }
function dirTo(p) { var q = mapQ(p); return mapPref() === 'google' ? 'https://www.google.com/maps/dir/?api=1&destination=' + enc(q) : 'https://maps.apple.com/?daddr=' + enc(q); }
/* Where "home" is. The street address is never in the trip file: the leader keeps it behind the codes (x:home). */
function homePlace() { var x = val('x:home'), h = T.home || {}; return { n: h.n || 'Home base', a: (x && x.a) || h.a || T.town || '' }; }

/* ---------- messages ---------- */
var toastT;
function toast(t) { var el = $('toast'); el.textContent = t; el.className = 'toast on'; clearTimeout(toastT); toastT = setTimeout(function () { el.className = 'toast'; }, Math.min(6000, 2200 + String(t).length * 28)); }
function toastDo(t, label, fn) {
  var el = $('toast'), b = document.createElement('button');
  el.textContent = t; b.textContent = label; b.onclick = function () { el.className = 'toast'; clearTimeout(toastT); fn(); }; el.appendChild(b);
  el.className = 'toast on act'; clearTimeout(toastT); toastT = setTimeout(function () { el.className = 'toast'; }, 7000);
}

/* ---------- sheets (slide up; a close button; the page holds still) ---------- */
function lockPage(on) { document.documentElement.classList[on ? 'add' : 'remove']('locked'); }
var FOC = [];
function focIn(el, key) { if (FOC.length && FOC[FOC.length - 1].k === key) return; FOC.push({ k: key, el: document.activeElement }); try { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); } catch (e) {} }
function focOut(key) { for (var i = FOC.length - 1; i >= 0; i--) if (FOC[i].k === key) { var was = FOC[i].el; FOC.splice(i, 1); if (was && was.focus && document.contains(was) && was !== document.body) { try { was.focus({ preventScroll: true }); } catch (e) {} } return; } }
function openSheet(h, form) {
  var c = $('sheet-c');
  c.innerHTML = '<button class="shx" data-act="sheetclose" aria-label="Close">' + ico('x') + '</button>' + h; c._h = null;
  $('sheet').className = 'sheet on'; $('sheet')._form = !!form; c.scrollTop = 0; lockPage(true);
  var t = c.querySelector('h2'); c.setAttribute('aria-label', t ? t.textContent : 'Details'); focIn(c, 'sheet');
}
function closeSheet() { $('sheet').className = 'sheet'; $('sheet-c').innerHTML = ''; SHEET = ''; if (!overlayUp()) lockPage(false); focOut('sheet'); }
function sheetOpen() { return $('sheet').className.indexOf('on') > 0; }
function overlayUp() { var dk = $('deck'); return sheetOpen() || !!$('splat') || !!(dk && dk.className.indexOf('on') > 0) || $('hol').className.indexOf('on') > 0 || $('kidz').className.indexOf('on') > 0 || $('viewer').className.indexOf('on') > 0; }
var SHEET = '';                                 /* which sheet is up, so shared changes can redraw it */

/* ---------- themes (themes.js): each trip type has a painting and colours taken from it ---------- */
function applyTheme() {
  var th = T.theme || {}, k = THEMES[th.key] ? th.key : 'beach', c = THEMES[k], r = document.documentElement.style, n = !!c.night;
  r.setProperty('--page', c.page); r.setProperty('--deep', c.deep); r.setProperty('--accent', c.accent); r.setProperty('--gold', c.gold); r.setProperty('--tint', c.tint); r.setProperty('--line', c.line);
  r.setProperty('--onp', n ? '#fff5dc' : c.deep); r.setProperty('--onp2', n ? '#c9d2ee' : '#5d6b78');
  document.documentElement.classList[n ? 'add' : 'remove']('night');
  var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', c.deep);
  $('hero').src = A(th.hero || 'img/themes/' + k + '.jpg');
  var ti = $('ttli');
  if (th.title) { ti.addEventListener('load', function () { if (ti.naturalWidth) $('ttl').classList.add('pic'); }); ti.src = A(th.title); }
  if (GA() && $('sco')) cotApply();
  document.title = T.name;
}

/* ---------- tabs and the header ---------- */
var TAB = 'today', TITLES = { today: '', plan: 'The Plan', eat: 'Eat', fun: 'Fun', info: 'Info' }, TAB_ALIAS = {};                 /* One Holiday has its own (holtabs.js) */
function showTab(t, keepScroll) {
  t = TAB_ALIAS[t] || t;
  if (!(t in TITLES)) t = 'today';
  TAB = t;
  Array.prototype.forEach.call(document.querySelectorAll('nav.tabs button'), function (b) { var on = b.getAttribute('data-tab') === t; b.className = on ? 'on' : ''; if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  Array.prototype.forEach.call(document.querySelectorAll('.pane'), function (p) { p.className = 'pane' + (p.id === 'p-' + t ? ' on' : ''); });
  $('top').classList[t === 'today' ? 'remove' : 'add']('slim');
  $('ttt').textContent = t === 'today' ? T.name : TITLES[t];
  render();
  if (!keepScroll) window.scrollTo(0, 0);
  set('tab', t);
  try { history.replaceState(null, '', '#' + t); } catch (e) {}
}
var RENDER = { today: function () { renderToday(); }, plan: function () { renderPlan(); }, eat: function () { renderEat(); }, fun: function () { renderFun(); }, info: function () { renderInfo(); } };
function render() {
  safely(function () {
    (RENDER[TAB] || RENDER.today)();
    renderWho(); renderRibbon(); if (GA()) holDots();
  });
}
function renderHeader() {
  $('ttt').textContent = TAB === 'today' ? T.name : TITLES[TAB];
  $('tag').textContent = T.tagline || '';
  var a = dateOf(T.dates[0]), b = dateOf(T.dates[1]);
  $('when').innerHTML = esc(T.where || '') + '<br>' + MO[a.getMonth()] + ' ' + a.getDate() + ' – ' + (a.getMonth() === b.getMonth() ? '' : MO[b.getMonth()] + ' ') + b.getDate() + ', ' + b.getFullYear();
}
function renderWho() {
  var b = $('whobtn'), w = me();
  if (w) { b.innerHTML = (S.err ? ico('warn') : waitingCount() ? ico('wait') : ico('people')) + '<span>' + esc(shown(w)) + '</span>'; b.setAttribute('aria-label', shown(w) + '. Change who this phone is, or sharing'); }
  else { b.innerHTML = ico('people') + '<span>' + (LIVE ? 'Join' : 'Who are you?') + '</span>'; b.setAttribute('aria-label', 'Say who you are'); }
}
function renderRibbon() {
  var r = $('ribbon'), h = '';
  if (SAMPLE) h = '<span>' + (GA() ? 'A sample. The Winslows are made up.' : 'Sample trip. The Calloways are made up.') + '</span><a href="' + siteUrl(GA() ? 'gather/' : 'start/') + '">Make yours</a>';
  else if (PREVIEW) h = '<span>Your first draft. It lives on this phone only.</span><a href="' + siteUrl(GA() ? 'gather/' : 'start/') + '">Change answers</a>';
  if (!h) { r.hidden = true; return; }
  r.hidden = false; draw(r, h);
}
/* a section that folds: a header button and its block */
function fold(id, title, art, body, small, open) {
  var o = open || FOLD[id];
  return '<button class="sec" data-fold="' + id + '" aria-expanded="' + (o ? 'true' : 'false') + '">' + (art ? '<img src="' + tile(art) + '" alt="">' : '') + '<span>' + esc(title) + '</span>' + (small ? '<small>' + small + '</small>' : '') + ico('chev', 'chev') + '</button>' +
    '<div class="secb' + (o ? '' : ' folded') + '" id="fb-' + id + '">' + body + '</div>';
}
var FOLD = {};
function lockCard(what) {
  return '<div class="card lockc">' + ico('lock', 'big') + '<div><b>' + esc(what) + '</b><div class="small">' + (LIVE ? 'Join with your own code to see this. It came in a text from your trip leader.' : 'Say who you are to try this.') + '</div><div class="btns"><button class="btn pri" data-act="family">' + (LIVE ? 'Enter my code' : 'Who are you?') + '</button></div></div></div>';
}

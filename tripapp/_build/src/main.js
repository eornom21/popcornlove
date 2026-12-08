/* ====================================================================
   Start-up, taps, pictures that fail, and the offline copy.
   ==================================================================== */
function bootMsg(t, btn) { var b = $('boot'); b.hidden = false; $('boott').innerHTML = t + (btn || ''); }
function start() {
  ensureIds(); applyTheme(); renderHeader();
  $('boot').hidden = true; $('top').hidden = false; $('main').hidden = false; $('tabs').hidden = false;
  var h = (location.hash || '').replace('#', ''), t = h in TITLES ? h : get('tab', 'today');
  showTab(t);
  pkReset();
  if (GA()) { safely(cotInit); safely(snowStart); }
  if (LIVE && connected()) { syncNow(); albRefresh(); }
  if (SAMPLE && !me() && !get('asked', 0)) { set('asked', 1); setTimeout(function () { if (!overlayUp()) ACT.family(); }, 900); }
}
function seedDemo() {            /* a sample starts with a little pretend family activity, so it feels lived in */
  if (get('seeded', 0) || !T.demo) return;
  var now = Date.now();
  T.demo.forEach(function (e, i) { S.map[e[0]] = [e[1], now - (e[2] || 0) * 60000, i + 1]; });
  set('sync', S.map); set('seeded', 1);
  if (SAMPLE && GA() && get('jump', undefined) === undefined) set('jump', { d: T.days[0].d, m: 15 * 60 + 10 });
  else if (SAMPLE && T.days.length > 2 && get('jump', undefined) === undefined) set('jump', { d: T.days[2].d, m: 10 * 60 + 20 });   /* a sample opens mid-trip, where there is the most to see */
}
function boot() {
  $('bootm').src = A(BOOT.hol ? 'img/pk/snowman.webp' : 'img/mascot.webp');
  if (SAMPLE) {
    var ed = get('edit', null);
    fetch('trip.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { T = ed && ed.id === j.id && (ed.rev || 0) > (j.rev || 0) ? ed : j; seedDemo(); start(); })['catch'](function () { if (ed) { T = ed; start(); } else bootMsg('This sample didn’t load. Check the signal and try again.'); });
    return;
  }
  if (PREVIEW) {
    var d = null; try { d = JSON.parse(localStorage.getItem(DRAFT)); } catch (e) {}
    if (!d || !d.days) { bootMsg('No draft on this phone yet.', '<br><a class="btn pri" href="' + siteUrl(BOOT.hol ? 'gather/' : 'start/') + '">Answer the questions</a>'); return; }
    T = d;
    var lead = T.people.filter(function (p) { return p.r === 'lead'; })[0];
    if (!S.cfg && lead) { S.cfg = { who: lead.n }; set('cfg', S.cfg); }
    seedDemo(); start(); return;
  }
  /* a live trip */
  if (BOOT.over) { tripOver(); return; }
  var hash = (location.hash || '').replace(/^#/, ''), code = /^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/.test(hash) && !(hash in TITLES) ? hash : '';
  if (code) { try { history.replaceState(null, '', location.pathname); } catch (e) {} }   /* the code never stays in the address bar */
  var cached = get('trip', null);
  if (code && (!S.cfg || normCode(code) !== S.cfg.code)) {
    bootMsg('Opening your trip…');
    joinWith(code, function (e) { if (!e) { start(); toast('Welcome, ' + shown(me())); } else if (e === 'over') tripOver(); else if (cached && S.cfg) { T = cached; start(); } else welcome(e); });
    return;
  }
  if (S.cfg && cached) { T = cached; start(); tripRefresh(); return; }
  if (get('kidcode', '')) { bootMsg('Opening your trip…'); ACT.kidtry(); return; }
  welcome('');
}
function welcome(err) {          /* a phone with no code yet: the trip's name and painting, and a place to type the code */
  fetch(API + '/public').then(function (r) { return r.json(); }).then(function (p) {
    if (p && p.name) { T = { name: p.name, short: p.short, theme: p.theme || {}, dates: ['2000-01-01', '2000-01-01'], people: [], days: [] }; applyTheme(); $('top').hidden = false; $('ttt').textContent = p.name; renderWho(); }
    if (err === 'parent') bootMsg(KID_WAIT, '<br><button class="btn pri" data-act="kidtry">Try again</button>');
    else bootMsg(err === 'code' ? 'That link’s code didn’t match. Type the code from your trip leader.' : 'This trip is private. Open the link your trip leader texted you, or type your code.', '<br><button class="btn pri" data-act="family">Enter my code</button>');
    $('boot').style.top = $('top').hidden ? '0' : $('top').offsetHeight + 'px';
  })['catch'](function () { bootMsg('Couldn’t reach this trip. Check the signal and try again.'); });
}
var KID_WAIT = 'Almost there! Your parent or guardian has to say OK first, on their own phone. Go ask them.';
ACT.kidtry = function () { var c = get('kidcode', ''); if (!c) { welcome(''); return; } joinWith(c, function (e) { if (!e) { start(); toast('Welcome, ' + shown(me())); if (isKidMe()) kzOpen(me()); } else if (e === 'over') tripOver(); else if (e === 'code') { del('kidcode'); welcome('code'); } else { welcome(e); if (e === 'parent') toast('Not yet. Ask a grown-up to say OK'); } }); };

/* ---------- taps ---------- */
document.addEventListener('click', function (e) {
  var el = e.target.closest ? e.target.closest('[data-act],[data-fold],nav.tabs button') : null;
  if (!el) { if (e.target === $('sheet') && !$('sheet')._form) closeSheet(); return; }
  if (el.hasAttribute('data-act')) { var f = ACT[el.getAttribute('data-act')]; if (f) { if (el.tagName !== 'A') e.preventDefault(); safely(function () { f(el, e); }); } return; }
  if (el.hasAttribute('data-fold')) { var id = el.getAttribute('data-fold'), was = !!FOLD[id]; FOLD = {}; if (!was) FOLD[id] = 1; render(); if (!was) { var b = document.querySelector('button.sec[data-fold="' + id + '"]'); if (b && b.getBoundingClientRect().top < 0) b.scrollIntoView({ block: 'start' }); } return; }
  if (el.hasAttribute('data-tab')) showTab(el.getAttribute('data-tab'));
});
document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if ($('splat')) ACT.sbwipe(); else if ($('viewer').className.indexOf('on') > 0) ACT.viewclose(); else if (sheetOpen()) closeSheet(); else if ($('hol').className.indexOf('on') > 0) holClose(); else if ($('kidz').className.indexOf('on') > 0) ACT.kidclose(); });
$('pickphoto').addEventListener('change', function () { albAdd(this.files); this.value = ''; });
$('pickone').addEventListener('change', function () { if (this.files && this.files[0]) huPhoto(this.files[0]); this.value = ''; });

/* ---------- a picture that fails is hidden and asked for again, up to four times ---------- */
document.addEventListener('error', function (e) {
  var im = e.target; if (!im || im.tagName !== 'IMG') return;
  var src = im.getAttribute('src') || ''; if (!/\/(img|fonts)\//.test(src) || /^blob:/.test(src)) return;
  var n = +(im.getAttribute('data-try') || 0); im.classList.add('picbad');
  if (n >= 4) return;
  im.setAttribute('data-try', n + 1);
  setTimeout(function () { im.src = src.replace(/[?&]r=\d+/, '') + (src.indexOf('?') < 0 ? '?' : '&') + 'r=' + Date.now(); }, 800 * (n + 1));
}, true);
document.addEventListener('load', function (e) { var im = e.target; if (im && im.tagName === 'IMG') im.classList.remove('picbad'); }, true);

/* ---------- the offline copy. A new version never takes over by itself: the page says "go" once it is quiet. ---------- */
var SW = { reg: null, born: Date.now() };
function swTick() {
  if (!SW.reg || !SW.reg.waiting) return;
  var busy = Array.prototype.some.call(document.images, function (i) { return !i.complete; });
  if ((Date.now() - SW.born > 6000 && !busy && !overlayUp()) || Date.now() - SW.born > 45000) { try { SW.reg.waiting.postMessage({ t: 'go' }); } catch (e) {} }
}
/* Everything this trip draws with, so it can all be kept for a day with no signal: the painting, the title, the tiles, the visitors, the fonts. */
function swWarm() {
  var c = navigator.serviceWorker && navigator.serviceWorker.controller, mark = BUILD + '|' + (T && T.theme ? T.theme.key : '');
  if (!c || !T || !navigator.onLine || get('warm', '') === mark) return;
  var u = {}, th = T.theme || {}, tl = { home: 1, compass: 1, picnic: 1, postcard: 1, camera: 1, photos: 1, pack: 1, sun: 1, map: 1, cal: 1, medal: 1, icecream: 1, bingo: 1, gift: 1, radio: 1, jobs: 1 };
  function add(p) { try { u[new URL(A(p), location.href).href] = 1; } catch (e) {} }
  (T.days || []).forEach(function (d) { if (d.art) tl[d.art] = 1; }); (T.lists || []).concat(T.info || []).forEach(function (x) { if (x.art) tl[x.art] = 1; });
  ['fonts/kaushan.woff2', 'fonts/figtree.woff2', 'img/mascot.webp', th.hero || 'img/themes/' + (THEMES[th.key] ? th.key : 'beach') + '.jpg'].forEach(add);
  if (th.title) add(th.title);
  if (GA()) { ['tree.webp', 'room.jpg', 'orns.webp', 'scanner.jpg', 'sleigh.webp', 'snowball.webp', 'splat.webp', 'cot/off.jpg', 'cot/lit.jpg', 'cot/lit-win.webp', 'cot/lit-lamp.webp', 'cot/lit-tree.webp', 'notes/cork.jpg', 'notes/garland.webp'].concat(['sb', 'deck', 'notes', 'nn', 'char', 'draw', 'emoji', 'triv'].map(function (g) { return 'g/' + g + '.webp'; }), MB_P.map(function (p) { return 'notes/' + p.f + '.webp'; }), ['a', 'b', 'c', 'p-nutcracker', 'p-snowglobe', 'p-tabletree', 'p-lantern'].map(function (p) { return 'shelf/' + p + '.webp'; })).forEach(function (p) { add('img/hol/' + p); }); add('fonts/caveat.woff2'); }
  (th.pk && th.pk.length ? th.pk : ['case']).forEach(function (p) { add('img/pk/' + p + '.webp'); });
  Object.keys(tl).forEach(function (t) { add('img/tiles/' + t + '.webp'); });
  ['manifest.webmanifest', 'icon-180.png', 'icon-192.png'].concat(SAMPLE ? ['trip.json'] : []).forEach(function (f) { try { u[new URL(f, location.href.split('#')[0]).href] = 1; } catch (e) {} });
  try { c.postMessage({ t: 'warm', urls: Object.keys(u) }); set('warm', mark); } catch (e) {}
}
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.)/.test(location.hostname))) {
  navigator.serviceWorker.register('sw.js').then(function (r) { SW.reg = r; setInterval(swTick, 3000); setTimeout(swWarm, 4000); })['catch'](function () {});
  navigator.serviceWorker.addEventListener('controllerchange', function () { if (navigator.serviceWorker.controller) { try { navigator.serviceWorker.controller.postMessage({ t: 'tidy' }); } catch (e) {} setTimeout(swWarm, 1500); } });
}
function checkUpdate(say) {
  if (!window.fetch) return;
  fetch('sw.js', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
    var m = /VERSION = 'ta-v(\d+)'/.exec(t), mine = +BUILD.replace('ta-v', '');
    if (m && +m[1] > mine) { if (overlayUp() && !say) return; if (say) toast('Getting the new version…'); setTimeout(function () { location.reload(); }, say ? 700 : 0); }
    else if (say) toast('You have the latest version');
  })['catch'](function () { if (say) toast('Couldn’t check. Try again with a signal'); });
}
setInterval(function () { if (!document.hidden) checkUpdate(false); }, 30 * 60000);
boot();

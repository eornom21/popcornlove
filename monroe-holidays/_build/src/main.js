/* ====================================================================
   Taps, startup and updates.
   ==================================================================== */
document.addEventListener('click', function (e) {
  var t = e.target, el;
  function at(a) { return (el = t.closest && t.closest('[' + a + ']')) ? el.getAttribute(a) : null; }
  var v;
  if ((v = at('data-tab')) !== null) { showTab(v); return; }
  if ((v = at('data-say')) !== null) { kzSay(v, el.getAttribute('data-sayt')); return; }
  if ((v = at('data-game')) !== null) { openGame(v); return; }
  if ((v = at('data-who')) !== null) { pickWho = v; var o = $('fam-other'); if (o) o.value = ''; Array.prototype.forEach.call(document.querySelectorAll('#fam-who .chip'), function (b) { b.className = 'chip' + (b.getAttribute('data-who') === v ? ' on' : ''); }); return; }
  if ((v = at('data-lv')) !== null) { if (v === '#lists') v = get('lvp', '') || me(); else if (v !== '#shop') set('lvp', v); LV = v; LF = 'all'; set('lv', v); renderLists(); return; }
  if ((v = at('data-lf')) !== null) { LF = v; renderLists(); return; }
  if ((v = at('data-rk')) !== null) { rkAct(v, el.getAttribute('data-v')); return; }
  if ((v = at('data-cot')) !== null) { cotTap(v); return; }
  if ((v = at('data-sb')) !== null) { if (sbThrow(v, el)) setTimeout(function () { if ($('sbpile')) sbSheet(); }, 700); return; }
  if ((v = at('data-orn')) !== null) { var tm = trMine(); TR.pick = +v; TR.at = tm ? { x: tm.x, y: tm.y } : null; TR.tag = -1; sfx.pop(); trRender(); return; }
  if ((v = at('data-nnwho')) !== null) { if (NN.st === 'scan') return; NN.who = v; $('nncard').innerHTML = ''; nnRender(); return; }
  if ((v = at('data-welwho')) !== null) { welAct('who', v); return; }
  if ((v = at('data-claim')) !== null) { claimIt(v); return; }
  if ((v = at('data-unclaim')) !== null) { put('c:' + v, null, true); renderLists(); return; }
  if ((v = at('data-edititem')) !== null) { itemSheet(v); return; }
  if ((v = at('data-saveitem')) !== null) { itemSave(v, el.getAttribute('data-owner')); return; }
  if ((v = at('data-delitem')) !== null) {
    var was = val('w:' + v), wk = 'w:' + v;
    put(wk, null, true); closeSheet(); renderLists();
    toastDo('Removed', 'Undo', function () { if (was) { put(wk, was, true); renderLists(); toast('Back on the list'); } });
    return;
  }
  if ((v = at('data-albv')) !== null) { albView(+v); return; }
  if ((v = at('data-albnav')) !== null) { var n = ALB.view + (+v); if (n >= 0 && n < ALB.items.length) albView(n); return; }
  if ((v = at('data-bdv')) !== null) { bdVote(v); return; }
  if ((v = at('data-ffdeck')) !== null) { ffStart(v); return; }
  if ((v = at('data-tvwho')) !== null) { TV = TV || {}; TV.who = v; tvMenu(); return; }
  if ((v = at('data-tvgo')) !== null) { tvStart(v); return; }
  if ((v = at('data-tva')) !== null) { tvAnswer(+v); return; }
  if ((v = at('data-chdeck')) !== null) { CH.deck = v; CH.words = shuffle(DECKS.filter(function (d) { return d.id === v; })[0].w); CH.n = 0; chCard(); return; }
  if ((v = at('data-dcol')) !== null) { DW.color = v; drawTools(); return; }
  if ((v = at('data-dsize')) !== null) { DW.size = +v; drawTools(); return; }
  if ((v = at('data-fdpot')) !== null) { FD.pot = FD.pot === v ? '' : v; $('fd-pots').innerHTML = fdPots(); return; }
  if ((v = at('data-fddel')) !== null) { fdDel(v); return; }
  if ((v = at('data-mbv')) !== null) { mbView(v); return; }
  if ((v = at('data-puk')) !== null) { puKind(v); return; }
  if ((v = at('data-mbk')) !== null) { mbPick(v); return; }
  if ((v = at('data-mbdel')) !== null) { mbDel(v); return; }
  if ((v = at('data-mb')) !== null) { if (v) mbOpen(v); else if (connected() && el.closest('#mbboard')) mbWrite(); return; }
  if ((v = at('data-act')) === null) {
    if (t === $('sheet')) closeSheet();
    return;
  }
  switch (v) {
    case 'family': famSheet(); break;
    case 'update': checkUpdate(true); break;
    case 'snow': snowToggle(); break;
    case 'joke': jokeGo(); break;
    case 'pk': pkTap(); break;
    case 'snd': SND.on = SND.on ? 0 : 1; set('snd', SND.on); if (!SND.on) humStop(); else sfx.chime(4); funHome(); toast(SND.on ? 'Sounds on' : 'Sounds off'); break;
    case 'pkon': PK.on = PK.on ? 0 : 1; set('pkon', PK.on); if (!PK.on) pkHide(); else PK.next = Date.now() + 4000; funHome(); toast(PK.on ? 'The peekers are back' : 'The peekers will stay away'); break;
    case 'kzans': case 'kznext': kzAct(v); break;
    case 'fondue': fdSheet(); break;
    case 'fdadd': fdAdd(); break;
    case 'mbwrite': mbWrite(); break;
    case 'puon': puTurnOn(); break;
    case 'puoff': puOff(); break;
    case 'putest': puTest(); break;
    case 'mbpost': mbPost(); break;
    case 'bigtext': set('big', get('big', 0) ? 0 : 1); document.documentElement.classList[get('big', 0) ? 'add' : 'remove']('bigtx'); funHome(); if (typeof fxSize === 'function') fxSize(); toast(get('big', 0) ? 'Larger text everywhere but inside the games' : 'Back to regular text'); break;
    case 'sbback': var sp = $('splat'); if (sp && !/(^| )wipe( |$)/.test(sp.className)) { sbThrow(el.getAttribute('data-v'), el); sbWipe(); } break;
    case 'sbwipe': sbWipe(); break;
    case 'trsave': trSave(); break;
    case 'trauto': trAuto(); break;
    case 'trpick': TR.pick = -1; TR.at = null; TR.change = true; trRender(); break;
    case 'trchange': TR.change = true; TR.pick = -1; TR.at = null; trRender(); break;
    case 'trmove': var tmv = trMine(); if (tmv) { TR.pick = tmv.k; TR.at = { x: tmv.x, y: tmv.y }; trRender(); } break;
    case 'nnagain': $('nncard').innerHTML = ''; nnIdle(); break;
    case 'connect': famConnect(); break;
    case 'disconnect': famDisconnect(); break;
    case 'syncnow': syncNow(function (ok) { famStatus(); toast(ok ? 'Up to date' : 'Couldn’t connect. Check the signal'); }); break;
    case 'sheetclose': closeSheet(); break;
    case 'welhere': case 'welback': case 'welskip': case 'weldone': case 'welnext': case 'welconnect': welAct(v); break;
    case 'instx': set('instx', 1); renderInstall(); break;
    case 'ff': ffGo(); break;
    case 'additem': itemSheet(''); break;
    case 'addphoto': $('pick').click(); break;
    case 'albrefresh': albRefresh(); toast('Checking for new photos'); break;
    case 'viewclose': viewClose(); break;
    case 'albshare': albShare(); break;
    case 'albdel': albDelete(); break;
    case 'albgo': ALB.paused = ''; renderPhotos(); albPump(); break;
    case 'layerclose': closeLayer(); break;
    case 'bdstart': bdPaper = null; bdStart(); break;
    case 'bdsend': bdSend(); break;
    case 'bdvote': bdSet('vote'); break;
    case 'bdreveal': bdSet('reveal'); break;
    case 'bdnew': bdNewGame(); break;
    case 'bdpaper': bdPaperStart(); break;
    case 'bdpshow': bdPaper.show = true; bdPaperRender(); break;
    case 'bdpnext': bdPaper.n++; bdPaper.show = false; bdPaperRender(); $('layer-b').scrollTop = 0; break;
    case 'bdphones': bdPaper = null; bdRender(); break;
    case 'ffmenu': ffMenu(); break;
    case 'ffquit': ffQuit(); break;
    case 'fflip': set('fflip', get('fflip', 0) ? 0 : 1); ffMenu(); toast(get('fflip', 0) ? 'Tilt flipped' : 'Tilt back to normal'); break;
    case 'tvnext': tvNext(); $('layer-b').scrollTop = 0; break;
    case 'tvmenu': tvMenu(); break;
    case 'drawopen': drawOpen(); break;
    case 'drawclose': drawClose(); break;
    case 'dclock': if (CLK.t) { stopClock(); $('dclock').textContent = '1:00'; $('dclock').className = 'dclock'; } else startClock(60, 'dclock', function () { toast('Time’s up!'); }); break;
    case 'dred': DW.red++; $('dred').textContent = DW.red; break;
    case 'dgreen': DW.green++; $('dgreen').textContent = DW.green; break;
    case 'dundo': DW.strokes.pop(); drawAll(); break;
    case 'dwin': drawWin(); break;
    case 'dagain': DW.red = DW.green = 0; DW.strokes = []; drawOpen(); break;
    case 'emagain': EM.order = null; EM.n = 0; EM.show = false; emShow(); break;
    case 'dclear': if (drawClear.arm) { DW.strokes = []; drawAll(); drawClear.arm = 0; } else { drawClear.arm = 1; toast('Tap Clear again to wipe the drawing'); setTimeout(function () { drawClear.arm = 0; }, 3000); } break;
    case 'wordcard': DW.n = 0; wordCard(); break;
    case 'wordnext': DW.n++; wordCard(); break;
    case 'chgo': startClock(60, 'chclock', function () { toast('Time’s up!'); }); break;
    case 'chnext': CH.n++; stopClock(); chCard(); break;
    case 'chmenu': stopClock(); chMenu(); break;
    case 'emshow': EM.show = true; emShow(); break;
    case 'emnext': EM.n++; EM.show = false; emShow(); break;
    case 'tcgo': case 'tcnew': case 'tcshow': case 'tcr': case 'tcg': case 'tcx': case 'tcskip': tcAct(v); break;
  }
});
function drawClear() {}
function viewClose() { $('viewer').className = 'viewer'; $('viewer').innerHTML = ''; ALB.view = -1; focOut('viewer'); }
/* the scoreboard card remembers whether it was left open (the Games tab is redrawn whenever scores arrive) */
document.addEventListener('toggle', function (e) { if (e.target && e.target.id === 'sbrd') SB_OPEN = e.target.open; }, true);
$('pick').addEventListener('change', function () { albAdd(this.files); this.value = ''; });
document.addEventListener('input', function (e) { if (e.target.id === 'bd-fake') bdDraft = e.target.value; });
document.addEventListener('change', function (e) { if (e.target.id === 'it-u') itemPeek(); if (e.target.id === 'lsort') { LS = e.target.value; set('ls', LS); renderLists(); } });
document.addEventListener('paste', function (e) { if (e.target.id === 'it-u') setTimeout(itemPeek, 60); });
document.addEventListener('focusout', function () { setTimeout(function () { if (onShared.wait && !typing()) onShared(); }, 300); });
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { if ($('splat')) sbWipe(); else if ($('viewer').className.indexOf('on') > 0) viewClose(); else if (sheetOpen()) closeSheet(); else if (isOn('draw')) drawClose(); else if (isOn('deck')) deckClose(); else if (isOn('fh')) ffQuit(); else if (GAME) closeLayer(); }
  if (FF.on && FF.phase === 'play') { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ffMark(true); if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ffMark(false); }
});

/* a tap on the dimmed page behind a sheet closes it, unless the sheet is a form someone may be filling in */
$('sheet').addEventListener('click', function (e) { if (e.target === this && !$('sheet-c').querySelector('input,textarea')) closeSheet(); });
/* Enter in the fondue idea box */
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'fd-n') { e.preventDefault(); fdAdd(); } });
/* Enter in the welcome's boxes */
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && (e.target.id === 'wel-code' || e.target.id === 'wel-other')) { e.preventDefault(); welAct(e.target.id === 'wel-code' ? 'welconnect' : 'welnext'); } });
/* swipe between photos */
(function () {
  var v = $('viewer'), x0 = 0, y0 = 0, on = false;
  v.addEventListener('touchstart', function (e) { if (e.touches.length === 1) { on = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } else on = false; }, { passive: true });
  v.addEventListener('touchend', function (e) {
    if (!on) return; on = false;
    var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) { var n = ALB.view + (dx < 0 ? 1 : -1); if (n >= 0 && n < ALB.items.length) albView(n); }
  }, { passive: true });
})();

/* ---------- start ---------- */
$('musics').innerHTML = PLAYLISTS.map(function (p) { return '<a class="music" target="_blank" rel="noopener" href="' + esc(p.url) + '"><div class="disc"></div><div><b>' + esc(p.name) + '</b><span>' + esc(p.sub) + '</span></div><span class="go">Open</span></a>'; }).join('');
renderTop(); renderSched(); renderInstall(); renderWho(); renderHomeLive(); funInit(); mbDot(); welStart();
if (location.hash === '#fort') setTimeout(ftGo, 400);   /* a tapped challenge opens the fight lobby (v51) */
showTab(/^#[a-z]+$/.test(location.hash) && TITLES[location.hash.slice(1)] ? location.hash.slice(1) : get('tab', 'home') || 'home');   /* a tapped notification opens the app at its tab */
puRender(); puWarm(); puRefresh();
setInterval(function () { renderTop(); }, 60000);
if (connected()) { syncNow(); albRefresh(); }

/* updates: open copies check for a newer build and reload when nothing is in progress */
/* ---------- pictures that fail, and the offline copy ----------
   Nate's iPhone, 12/5: tapping the cottage lit nothing, a "?" box sat on the front door, and no reindeer
   or snowman ever peeked in. Those are the five largest pictures the app fetches in its first seconds.
   A new version of the offline copy used to take over the moment it was ready, which on an iPhone cut
   off whatever was still arriving; the iPhone then keeps the failed picture (its "?" box) for as long as
   the app stays open, and nothing here ever asked again. Now: (1) any picture that fails is hidden and
   asked for again under a fresh address, (2) the new offline copy waits until this page has settled. */
var T0 = Date.now(), PICS = { ok: 0, again: 0, bad: {} }, SWR = null;
function picName(img) { return (img.getAttribute('src') || '').replace(/\?.*$/, '').replace(/^.*\/img\//, 'img/'); }
function picOurs(img) { var s = img && img.tagName === 'IMG' ? img.getAttribute('src') || '' : ''; return /(^|\/)(img|fonts)\//.test(s) && !/^https?:\/\//.test(s.replace(location.origin, '')) ? s : ''; }
function picAgain(img) {
  var s = picOurs(img); if (!s) return;
  var n = (+img.getAttribute('data-try') || 0) + 1, base = s.replace(/\?.*$/, '');
  img.classList.add('picbad');
  if (n > 4) { PICS.bad[picName(img)] = 1; return; }      /* left hidden; tried again when the app is next opened or back online */
  img.setAttribute('data-try', n); PICS.again++;
  setTimeout(function () { if (img.isConnected === false && n > 2) return; img.src = base + '?r=' + n + (Date.now() % 46656).toString(36); }, n === 1 ? 250 : n * 1200);
}
document.addEventListener('error', function (e) {
  var t = e.target;
  if (t && t.tagName === 'IMG' && !picOurs(t) && t.getAttribute('data-fb') && t.parentNode) { t.parentNode.innerHTML = ico('gift'); return; }   /* a store's picture that would not load */
  picAgain(t);
}, true);
/* "I'm getting this". The first one to reach the family's copy has it; this phone says so only once it knows. */
function claimIt(id) {
  var k = 'c:' + id;
  S.onRes[k] = function (r, e) {
    if (r === 'ok' || r === 'same') toast('Marked. Nobody else will double up');
    else if (r === 'taken') toast((e && e[0] && e[0].b ? e[0].b : 'Someone else') + ' is already getting that one');
    else if (r === 'hid') toast('Marked. This device has also been used by the person it’s for, so it won’t show who is getting it');
    if (TAB === 'lists' && !sheetOpen()) renderLists();
  };
  put(k, { b: me() }, true); renderLists();
  setTimeout(function () { if (S.onRes[k] && waiting(k)) toast('Marked on this phone. It will be shared when you’re back online'); }, 3000);
}
document.addEventListener('load', function (e) {
  var img = e.target; if (!img || img.tagName !== 'IMG' || !picOurs(img)) return;
  if (!img.naturalWidth) { picAgain(img); return; }
  if (img.classList.contains('picbad')) img.classList.remove('picbad');
  PICS.ok++; delete PICS.bad[picName(img)];
}, true);
function picRetryAll() {   /* back from the background, or back online: give every missing picture a new set of tries */
  Array.prototype.forEach.call(document.querySelectorAll('img.picbad'), function (img) { img.removeAttribute('data-try'); picAgain(img); });
}
window.addEventListener('online', function () { picRetryAll(); if (connected()) syncNow(); if (ALB.q.length && ALB.paused) { ALB.paused = ''; renderPhotos(); albPump(); } });
/* pictures that had already failed before this script was running (the header painting is asked for while the page is still being read) */
Array.prototype.forEach.call(document.images, function (i) { if (i.getAttribute('src') && i.complete && !i.naturalWidth) picAgain(i); });
function picsPending() { return Array.prototype.some.call(document.images, function (i) { return i.getAttribute('src') && !i.complete; }); }
function swSay(w, t) { try { if (w) w.postMessage({ t: t }); } catch (e) {} }
function swTick() {
  if (!SWR || document.hidden) return;
  var age = Date.now() - T0;
  /* a newer offline copy is waiting: let it take over once nothing is still arriving (or after 45 s regardless) */
  if (SWR.waiting && (age > 45000 || (age > 6000 && !picsPending() && (!overlayUp() || welOpen())))) swSay(SWR.waiting, 'go');   /* the welcome is not something to wait for */
  if (!SWR.waiting && !swTick.warm && age > 9000 && navigator.serviceWorker.controller && !picsPending()) { swTick.warm = 1; swSay(navigator.serviceWorker.controller, 'warm'); }
  if (!SWR.waiting && !swTick.tidy && age > 30000 && navigator.serviceWorker.controller) { swTick.tidy = 1; swSay(navigator.serviceWorker.controller, 'tidy'); }
}
function swVersion(cb) {   /* which offline copy is in charge of this page: 'mh-v20', or '' */
  var c = navigator.serviceWorker && navigator.serviceWorker.controller, done = false;
  function fin(v) { if (!done) { done = true; cb(v || ''); } }
  if (!c || !window.MessageChannel) return fin('');
  try { var ch = new MessageChannel(); ch.port1.onmessage = function (e) { fin(e.data); }; c.postMessage({ t: 'ver' }, [ch.port2]); } catch (e) { fin(''); }
  setTimeout(fin, 1500);
}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    try {
      navigator.serviceWorker.register('sw.js').then(function (reg) { SWR = reg; setInterval(swTick, 2500); })['catch'](function () {});
      navigator.serviceWorker.addEventListener('controllerchange', function () { swTick.warm = 0; swTick.tidy = 0; });
    } catch (e) {}
  });
}
var lastCheck = 0;
function checkUpdate(manual) {
  if (!manual && (Date.now() - lastCheck < 30000 || overlayUp() || ALB.q.length || typing())) return;
  lastCheck = Date.now();
  if (manual) toast('Checking…');
  /* sw.js carries the same version as the page and is a hundredth of its size */
  fetch('sw.js?b=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
    var m = /var VERSION = '(mh-v\d+)'/.exec(t);
    if (m && +m[1].slice(4) > +BUILD.slice(4) && (manual || !overlayUp())) { if (manual) toast('Updating…'); location.reload(); return; }
    if (manual) toast(m ? 'You have the newest version' : 'Couldn’t check. Try again with a signal');
  })['catch'](function () { if (manual) toast('Couldn’t check. Try again with a signal'); });
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) { checkUpdate(); picRetryAll(); } });
setInterval(function () { checkUpdate(); }, 5 * 60000);
function verShow() {
  var el = $('verline'), miss = Object.keys(PICS.bad).length; if (!el) return;
  el.textContent = 'Version ' + BUILD.replace('mh-v', '') + (miss ? ' · ' + miss + (miss === 1 ? ' picture hasn’t' : ' pictures haven’t') + ' arrived yet. The app keeps trying.' : '');
}
verShow(); setInterval(verShow, 10000);
window.addEventListener('error', function (e) { if (e && e.message) { ERRS.n++; ERRS.last = String(e.message).slice(0, 160); } });
function diagNow(cb) {
  swVersion(function (v) {
    var ua = navigator.userAgent || '', os = (/(iPhone|iPad|CPU) OS (\d+[_\d]*)/.exec(ua) || /Android (\d+[.\d]*)/.exec(ua) || /Mac OS X (\d+[_\d]*)/.exec(ua) || [])[0] || '';
    cb({ b: BUILD, sw: v, sa: standalone() ? 1 : 0, os: os.replace(/_/g, '.'), w: window.innerWidth + 'x' + window.innerHeight,
      pic: { ok: PICS.ok, again: PICS.again, bad: Object.keys(PICS.bad).slice(0, 12) }, cot: COT, pk: { on: PK.on ? 1 : 0, n: PK.st.n, miss: PK.miss || 0 },
      sync: { v: S.v1 ? 1 : 2, err: S.err, wait: waitingCount(), n: Object.keys(S.map).length }, con: connected() ? 1 : 0, rm: window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0, dk: DK.fire || '', err: ERRS.last, errs: ERRS.n, up: Math.round((Date.now() - T0) / 1000) });
  });
}
function diagSend(force) {
  if (!window.fetch || (!force && Date.now() - (diagSend.at || 0) < 600000)) return;
  diagNow(function (r) {
    var sig = JSON.stringify([r.b, r.sw, r.pic.bad, r.sync.v, r.sync.err, r.err, r.pk.n > 0, r.con, r.cot]);
    if (!force && sig === get('dgsig', '')) return;
    diagSend.at = Date.now();
    fetch(SYNC_URL + '/diag', { method: 'POST', body: JSON.stringify({ dev: devId(), who: me(), r: r }) }).then(function (x) { if (x.ok) set('dgsig', sig); })['catch'](function () {});
  });
}
setTimeout(diagSend, 25000); setInterval(diagSend, 120000);

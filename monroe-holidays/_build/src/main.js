/* ====================================================================
   Taps, startup and updates.
   ==================================================================== */
document.addEventListener('click', function (e) {
  var t = e.target, el;
  function at(a) { return (el = t.closest && t.closest('[' + a + ']')) ? el.getAttribute(a) : null; }
  var v;
  if ((v = at('data-tab')) !== null) { showTab(v); return; }
  if ((v = at('data-game')) !== null) { openGame(v); return; }
  if ((v = at('data-who')) !== null) { pickWho = v; var o = $('fam-other'); if (o) o.value = ''; Array.prototype.forEach.call(document.querySelectorAll('#fam-who .chip'), function (b) { b.className = 'chip' + (b.getAttribute('data-who') === v ? ' on' : ''); }); return; }
  if ((v = at('data-lv')) !== null) { LV = v; set('lv', v); renderLists(); return; }
  if ((v = at('data-claim')) !== null) { put('c:' + v, { b: me() }, true); renderLists(); toast('Marked. Nobody else will double up'); return; }
  if ((v = at('data-unclaim')) !== null) { put('c:' + v, null, true); renderLists(); return; }
  if ((v = at('data-edititem')) !== null) { itemSheet(v); return; }
  if ((v = at('data-saveitem')) !== null) { itemSave(v, el.getAttribute('data-owner')); return; }
  if ((v = at('data-delitem')) !== null) { put('w:' + v, null, true); closeSheet(); renderLists(); toast('Removed'); return; }
  if ((v = at('data-albv')) !== null) { albView(+v); return; }
  if ((v = at('data-albnav')) !== null) { var n = ALB.view + (+v); if (n >= 0 && n < ALB.items.length) albView(n); return; }
  if ((v = at('data-bdv')) !== null) { bdVote(v); return; }
  if ((v = at('data-ffdeck')) !== null) { ffStart(v); return; }
  if ((v = at('data-tvwho')) !== null) { TV = TV || {}; TV.who = v; tvMenu(); return; }
  if ((v = at('data-tvgo')) !== null) { tvStart(v); return; }
  if ((v = at('data-tva')) !== null) { tvAnswer(+v); return; }
  if ((v = at('data-chdeck')) !== null) { CH.deck = v; CH.words = shuffle(DECKS.filter(function (d) { return d.id === v; })[0].w); CH.n = 0; chCard(); return; }
  if ((v = at('data-dcol')) !== null) { DW.color = v; Array.prototype.forEach.call(document.querySelectorAll('[data-dcol]'), function (b) { b.className = b.className.replace(/ ?on/, '') + (b.getAttribute('data-dcol') === v ? ' on' : ''); }); return; }
  if ((v = at('data-dsize')) !== null) { DW.size = +v; if (DW.color === '#ffffff') DW.color = '#16241E'; return; }
  if ((v = at('data-act')) === null) {
    if (t === $('sheet')) closeSheet();
    return;
  }
  switch (v) {
    case 'family': famSheet(); break;
    case 'connect': famConnect(); break;
    case 'disconnect': famDisconnect(); break;
    case 'syncnow': syncNow(function (ok) { famStatus(); toast(ok ? 'Up to date' : 'Couldn’t reach it'); }); break;
    case 'sheetclose': closeSheet(); break;
    case 'instx': set('instx', 1); renderInstall(); break;
    case 'ff': ffGo(); break;
    case 'additem': itemSheet(''); break;
    case 'addphoto': $('pick').click(); break;
    case 'albrefresh': albRefresh(); toast('Checking for new photos'); break;
    case 'viewclose': $('viewer').className = 'viewer'; $('viewer').innerHTML = ''; ALB.view = -1; break;
    case 'albshare': albShare(); break;
    case 'albdel': albDelete(); break;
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
    case 'dclear': if (drawClear.arm) { DW.strokes = []; drawAll(); drawClear.arm = 0; } else { drawClear.arm = 1; toast('Tap Clear again to wipe the drawing'); setTimeout(function () { drawClear.arm = 0; }, 3000); } break;
    case 'wordcard': DW.n = 0; wordCard(); break;
    case 'wordnext': DW.n++; wordCard(); break;
    case 'chgo': startClock(60, 'chclock', function () { toast('Time’s up!'); }); break;
    case 'chnext': CH.n++; stopClock(); chCard(); break;
    case 'chmenu': stopClock(); chMenu(); break;
    case 'emshow': EM.show = true; emShow(); break;
    case 'emnext': EM.n++; EM.show = false; emShow(); break;
  }
});
function drawClear() {}
$('pick').addEventListener('change', function () { albAdd(this.files); this.value = ''; });
document.addEventListener('input', function (e) { if (e.target.id === 'bd-fake') bdDraft = e.target.value; });
document.addEventListener('change', function (e) { if (e.target.id === 'it-u') itemPeek(); });
document.addEventListener('paste', function (e) { if (e.target.id === 'it-u') setTimeout(itemPeek, 60); });
document.addEventListener('focusout', function () { setTimeout(function () { if (onShared.wait && !typing()) onShared(); }, 300); });
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { if ($('viewer').className.indexOf('on') > 0) { $('viewer').className = 'viewer'; } else if (sheetOpen()) closeSheet(); else if (GAME) closeLayer(); }
  if (FF.on && FF.phase === 'play') { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ffMark(true); if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ffMark(false); }
});

/* ---------- start ---------- */
knit();
$('music').href = PLAYLIST.url; $('musicname').textContent = PLAYLIST.name;
renderTop(); renderSched(); renderInstall(); renderWho(); renderHomeLive();
showTab(get('tab', 'home') || 'home');
setInterval(function () { renderTop(); }, 60000);
if (connected()) { syncNow(); albRefresh(); }

/* updates: open copies check for a newer build and reload when nothing is in progress */
if ('serviceWorker' in navigator) { window.addEventListener('load', function () { try { navigator.serviceWorker.register('sw.js'); } catch (e) {} }); }
var lastCheck = 0;
function checkUpdate() {
  if (Date.now() - lastCheck < 30000 || GAME || sheetOpen() || ALB.q.length || typing()) return;
  lastCheck = Date.now();
  fetch('index.html?b=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
    var m = /var BUILD = '(mh-v\d+)'/.exec(t);
    if (m && m[1] !== BUILD && !GAME && !sheetOpen()) location.reload();
  })['catch'](function () {});
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) checkUpdate(); });
setInterval(checkUpdate, 5 * 60000);

/* Temporary (Dec 4): report how this device is showing the app (full screen, or with the iPhone's
   browser bar), to find why the bar appears. Device readings only; no names. Remove once solved. */
function diagSend(tag) {
  try {
    var mm = function (q) { return !!(window.matchMedia && matchMedia('(display-mode: ' + q + ')').matches); };
    var pr = document.createElement('div');
    pr.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom) 0';
    document.body.appendChild(pr);
    var cs = getComputedStyle(pr), sat = cs.paddingTop, sab = cs.paddingBottom;
    document.body.removeChild(pr);
    var id = get('dgid', ''); if (!id) { id = Math.random().toString(36).slice(2, 8); set('dgid', id); }
    var o = { app: 'mh', id: id, tag: tag, b: BUILD, sa: navigator.standalone, dm: ['standalone', 'fullscreen', 'minimal-ui', 'browser'].filter(mm).join(','),
      href: location.href, ref: document.referrer, hl: history.length, sw: screen.width, sh: screen.height, iw: innerWidth, ih: innerHeight,
      vv: window.visualViewport ? Math.round(visualViewport.height) : null, sat: sat, sab: sab,
      ctl: !!(navigator.serviceWorker && navigator.serviceWorker.controller), con: connected() ? 1 : 0, ua: navigator.userAgent };
    fetch(SYNC_URL + '/diag', { method: 'POST', body: JSON.stringify(o) })['catch'](function () {});
  } catch (e) {}
}
setTimeout(function () { diagSend('start'); }, 2500);
setTimeout(function () { diagSend('later'); }, 9000);

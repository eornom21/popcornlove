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
  if ((v = at('data-lf')) !== null) { LF = v; renderLists(); return; }
  if ((v = at('data-rk')) !== null) { rkAct(v, el.getAttribute('data-v')); return; }
  if ((v = at('data-cot')) !== null) { cotTap(v); return; }
  if ((v = at('data-sb')) !== null) { if (sbThrow(v, el)) setTimeout(function () { if ($('sbpile')) sbSheet(); }, 700); return; }
  if ((v = at('data-orn')) !== null) { var tm = trMine(); TR.pick = +v; TR.at = tm ? { x: tm.x, y: tm.y } : null; TR.tag = -1; sfx.pop(); trRender(); return; }
  if ((v = at('data-nnwho')) !== null) { if (NN.st === 'scan') return; NN.who = v; $('nncard').innerHTML = ''; nnRender(); return; }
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
    case 'update': checkUpdate(true); break;
    case 'snow': snowToggle(); break;
    case 'joke': jokeGo(); break;
    case 'pk': pkTap(); break;
    case 'snd': SND.on = SND.on ? 0 : 1; set('snd', SND.on); if (!SND.on) humStop(); else sfx.chime(4); funHome(); toast(SND.on ? 'Sounds on' : 'Sounds off'); break;
    case 'pkon': PK.on = PK.on ? 0 : 1; set('pkon', PK.on); if (!PK.on) pkHide(); else PK.next = Date.now() + 4000; funHome(); toast(PK.on ? 'The peekers are back' : 'The peekers will stay away'); break;
    case 'sbback': var sp = $('splat'); if (sp && !/(^| )wipe( |$)/.test(sp.className)) { sbThrow(el.getAttribute('data-v'), el); sbWipe(); } break;
    case 'sbwipe': sbWipe(); break;
    case 'trsave': trSave(); break;
    case 'trpick': TR.pick = -1; TR.at = null; TR.change = true; trRender(); break;
    case 'trchange': TR.change = true; TR.pick = -1; TR.at = null; trRender(); break;
    case 'trmove': var tmv = trMine(); if (tmv) { TR.pick = tmv.k; TR.at = { x: tmv.x, y: tmv.y }; trRender(); } break;
    case 'nnagain': $('nncard').innerHTML = ''; nnIdle(); break;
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
document.addEventListener('change', function (e) { if (e.target.id === 'it-u') itemPeek(); if (e.target.id === 'lsort') { LS = e.target.value; set('ls', LS); renderLists(); } });
document.addEventListener('paste', function (e) { if (e.target.id === 'it-u') setTimeout(itemPeek, 60); });
document.addEventListener('focusout', function () { setTimeout(function () { if (onShared.wait && !typing()) onShared(); }, 300); });
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { if ($('splat')) sbWipe(); else if ($('viewer').className.indexOf('on') > 0) { $('viewer').className = 'viewer'; } else if (sheetOpen()) closeSheet(); else if (GAME) closeLayer(); }
  if (FF.on && FF.phase === 'play') { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ffMark(true); if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ffMark(false); }
});

/* ---------- start ---------- */
$('musics').innerHTML = PLAYLISTS.map(function (p) { return '<a class="music" target="_blank" rel="noopener" href="' + esc(p.url) + '"><div class="disc"></div><div><b>' + esc(p.name) + '</b><span>' + esc(p.sub) + '</span></div><span class="go">Open</span></a>'; }).join('');
renderTop(); renderSched(); renderInstall(); renderWho(); renderHomeLive(); funInit();
showTab(get('tab', 'home') || 'home');
setInterval(function () { renderTop(); }, 60000);
if (connected()) { syncNow(); albRefresh(); }

/* updates: open copies check for a newer build and reload when nothing is in progress */
if ('serviceWorker' in navigator) { window.addEventListener('load', function () { try { navigator.serviceWorker.register('sw.js'); } catch (e) {} }); }
var lastCheck = 0;
function checkUpdate(manual) {
  if (!manual && (Date.now() - lastCheck < 30000 || overlayUp() || ALB.q.length || typing())) return;
  lastCheck = Date.now();
  if (manual) toast('Checking…');
  fetch('index.html?b=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
    var m = /var BUILD = '(mh-v\d+)'/.exec(t);
    if (m && +m[1].slice(4) > +BUILD.slice(4) && (manual || !overlayUp())) { if (manual) toast('Updating…'); location.reload(); return; }
    if (manual) toast(m ? 'You have the newest version' : 'Couldn’t check. Try again with a signal');
  })['catch'](function () { if (manual) toast('Couldn’t check. Try again with a signal'); });
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) checkUpdate(); });
setInterval(function () { checkUpdate(); }, 5 * 60000);
$('verline').textContent = 'Version ' + BUILD.replace('mh-v', '');

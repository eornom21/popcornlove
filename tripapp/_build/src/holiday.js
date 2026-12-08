/* ====================================================================
   One Holiday: what a family's gathering has that a trip does not.
   Only the holiday page carries this file and holdata.js; the rest of the
   app calls into it behind GA() ("this trip is a gathering").

     the family tree     or:<who>:<yyyymmdd> = {k: ornament, x, y in thousandths}    one ornament a person a day
     wish lists          w:<id>  = {o: whose list, x: what, u: link, p: price, n: note, b: who added it}
     who is getting it   wc:<id> = {o, b}     the service never sends this to the person whose list it is,
                                              and sends a child no wish lists at all
     naughty or nice     nn:<who> = {b: percent nice, v: 0 naughty-ish, 1 nice, 2 gold star, r: which line}
   Party cards, "Where's Santa?" and the snow keep nothing.
   ==================================================================== */
var HOL = { id: '', back: '' };
var HRM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
function hpick(a) { return a[Math.floor(Math.random() * a.length)]; }
function hbuzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
var HOL_TITLE = { tree: 'The Family Tree', gifts: 'Wish lists', nn: 'Naughty or Nice', santa: 'Where’s Santa?', cards: 'Party games', snow: 'Snowball Fight', notes: 'The Note Board' };
function holOpen(id) {
  if (id === 'gifts' && isKidMe()) return;
  if (id === 'deck') { deckOpen(); return; }
  if (/^(tree|gifts|snow|notes)$/.test(id) && !connected()) { ACT.family(); return; }
  HOL.back = $('kidz').className.indexOf('on') > 0 ? KZ.who : ''; if (HOL.back) $('kidz').className = 'kidz';
  HOL.id = id; TR.pick = -1; TR.at = null; TR.tag = -1; TR.change = false; NN.st = 'idle'; CDK.k = ''; HOL.h = ''; NB.h = '';
  var el = $('hol'); el.innerHTML = '<div class="hl-bar"><h2>' + HOL_TITLE[id] + '</h2><button class="hl-x" data-act="holclose" aria-label="Close">' + ico('x') + '</button></div><div id="hl-b"></div>';
  el.className = 'hol on hl-' + id; el.setAttribute('aria-label', HOL_TITLE[id]); el.scrollTop = 0; lockPage(true); holDraw(); focIn(el, 'hol');
  if (connected() && !S.local) syncNow();
}
function holClose() {
  cdStop(); nnStop(); $('hol').className = 'hol'; $('hol').innerHTML = ''; HOL.id = ''; if (!overlayUp()) lockPage(false); focOut('hol');
  if (HOL.back) { var w = HOL.back; HOL.back = ''; kzOpen(w); } else render();
}
ACT.holclose = function () { holClose(); };
ACT.hol = function (el) { holOpen(el.getAttribute('data-hol')); };
function holBody(h) { var b = $('hl-b'); if (b && HOL.h !== h) { HOL.h = h; b.innerHTML = h; } }
function holDraw() { if (HOL.id === 'tree') trDraw(); else if (HOL.id === 'gifts') giDraw(); else if (HOL.id === 'nn') nnDraw(); else if (HOL.id === 'santa') saDraw(); else if (HOL.id === 'cards') cdDraw(); else if (HOL_X[HOL.id]) HOL_X[HOL.id](); }
function holShared() { if (HOL.id === 'tree' && TR.pick < 0) trDraw(); else if (HOL.id === 'gifts') giDraw(); else if (HOL.id === 'nn' && NN.st === 'idle') nnDraw(); else if (HOL_X[HOL.id]) HOL_X[HOL.id](); }

/* ---------- the family tree ---------- */
var TR = { pick: -1, at: null, tag: -1, t: 0, change: false };
function trDay() { return today().replace(/-/g, ''); }
function trAll() { var a = []; each('or:', function (k, v, t) { var p = k.split(':'); if (v && v.k != null && p.length === 3) a.push({ who: p[1], day: p[2], k: v.k | 0, x: +v.x || 0, y: +v.y || 0, t: t }); }); a.sort(function (p, q) { return p.t - q.t || (p.who < q.who ? -1 : 1); }); return a; }
function trMine() { var v = connected() ? val('or:' + me() + ':' + trDay()) : null; return v && v.k != null ? v : null; }
function trOn(x, y) { var mx = Math.floor(x * 40), my = Math.floor(y * 55); if (mx < 0 || mx > 39 || my < 0 || my > 44) return false; var i = my * 40 + mx; return !!((parseInt(HD.mask.charAt(i >> 2), 16) >> (3 - (i & 3))) & 1); }
function trStar() { var n = now(); return n.getMonth() === 11 && n.getDate() >= 24; }
function ornBg(k) { return 'background-position:' + ((k % 4) * 33.3333).toFixed(3) + '% ' + (Math.floor(k / 4) * 33.3333).toFixed(3) + '%'; }
function trBox(mini) {
  var all = connected() ? trAll() : [], h = '<span class="ft-box"' + (mini ? '' : ' id="ft-box" data-act="trtap"') + '><img class="ft-t" src="' + A('img/hol/tree.webp') + '" alt="" draggable="false">';
  all.forEach(function (o, i) { if (!mini && TR.at && o.who === me() && o.day === trDay()) return; h += '<i class="orn' + (!mini && i === TR.tag ? ' swing' : '') + '" style="left:' + o.x / 10 + '%;top:' + o.y / 10 + '%;' + ornBg(o.k) + '"></i>'; });
  if (trStar()) h += '<i class="orn topper" style="left:49.6%;top:1.2%;' + ornBg(6) + '"></i>';
  if (!mini && TR.at && TR.pick >= 0) h += '<i class="orn pend" style="left:' + TR.at.x / 10 + '%;top:' + TR.at.y / 10 + '%;' + ornBg(TR.pick) + '"></i>';
  var o = !mini && all[TR.tag]; if (o) h += '<span class="otag' + (o.x < 260 ? ' l' : o.x > 740 ? ' r' : '') + '" style="left:' + o.x / 10 + '%;top:' + o.y / 10 + '%"><b>' + esc(shown(o.who)) + '</b>' + esc(MO[+o.day.slice(4, 6) - 1] + ' ' + +o.day.slice(6)) + ' · ' + esc(HD.orns[o.k] || 'Ornament') + '</span>';
  return h + '</span>';
}
function trDraw() {
  var mine = trMine(), all = trAll(), by = {}, h = '<div class="ft-room" id="ft-room">' + trBox(false) + '</div>';
  if (TR.pick >= 0 && TR.at) h += '<p class="hl-say">Like it there? Tap another branch to move it.</p><div class="btns"><button class="btn gold big" data-act="trsave">Hang it here</button><button class="btn" data-act="trauto">Try another spot</button><button class="btn" data-act="trback">Pick a different one</button></div>';
  else if (TR.pick >= 0) h += '<p class="hl-say">Now tap a branch on the tree.</p><div class="btns"><button class="btn gold" data-act="trauto">Pick a spot for me</button><button class="btn" data-act="trback">Pick a different one</button></div>';
  else if (mine && !TR.change) h += '<p class="hl-say">Your ' + esc((HD.orns[mine.k] || 'ornament').toLowerCase()) + ' is up for today. Come back tomorrow to hang another.</p><div class="btns"><button class="btn" data-act="trchange">Swap it or move it</button></div>';
  else h += '<p class="hl-say">' + (mine ? 'Pick again for today.' : 'Pick today’s ornament, then tap where it goes.') + '</p><div class="chips ft-tray">' + HD.orns.map(function (n, i) { return '<button class="ft-o" data-act="trpick" data-k="' + i + '" aria-label="' + esc(n) + '"><i class="orn" style="' + ornBg(i) + '"></i></button>'; }).join('') + '</div>';
  all.forEach(function (o) { by[o.who] = (by[o.who] || 0) + 1; });
  h += '<p class="hl-small">' + (all.length ? all.length + (all.length === 1 ? ' ornament' : ' ornaments') + ' so far: ' + Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).map(function (n) { return esc(shown(n)) + ' ' + by[n]; }).join(', ') + '. Tap one to see who hung it.' : 'Nobody has hung one yet. Be the first.') + (trStar() ? '' : ' The star goes on top on Christmas Eve.') + '</p>';
  holBody(h);
}
ACT.trpick = function (el) { TR.pick = +el.getAttribute('data-k'); TR.at = null; TR.tag = -1; trDraw(); $('hol').scrollTop = 0; };
ACT.trback = function () { TR.pick = -1; TR.at = null; trDraw(); };
ACT.trchange = function () { TR.change = true; trDraw(); };
ACT.trtap = function (el, e) {
  var r = $('ft-box').getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  if (TR.pick >= 0) { if (!trOn(x, y)) { toast('Tap a branch of the tree'); return; } TR.at = { x: Math.round(x * 1000), y: Math.round(y * 1000) }; trDraw(); return; }
  var all = trAll(), best = -1, bd = .075; all.forEach(function (o, i) { var d = Math.sqrt(Math.pow(o.x / 1000 - x, 2) + Math.pow((o.y / 1000 - y) * r.height / r.width, 2)); if (d < bd) { bd = d; best = i; } });
  clearTimeout(TR.t); TR.tag = best; trDraw(); if (best >= 0) TR.t = setTimeout(function () { TR.tag = -1; if (HOL.id === 'tree') trDraw(); }, 2800);
};
ACT.trauto = function () {           /* a spot on a branch, well away from the others: for a keyboard, or a small child */
  var all = trAll(), best = null, bd = -1, i;
  for (i = 0; i < 80; i++) { var x = .1 + Math.random() * .8, y = .08 + Math.random() * .72, m = 9; if (!trOn(x, y)) continue; all.forEach(function (o) { m = Math.min(m, Math.sqrt(Math.pow(o.x / 1000 - x, 2) + Math.pow(o.y / 1000 - y, 2))); }); if (m > bd) { bd = m; best = { x: Math.round(x * 1000), y: Math.round(y * 1000) }; } }
  if (best) { TR.at = best; trDraw(); }
};
ACT.trsave = function () { if (!connected() || TR.pick < 0 || !TR.at) return; var k = TR.pick; put('or:' + me() + ':' + trDay(), { k: k, x: TR.at.x, y: TR.at.y }, true); TR.pick = -1; TR.at = null; TR.change = false; trDraw(); hbuzz(20); toast('Your ' + HD.orns[k].toLowerCase() + ' is on the tree'); };

/* ---------- wish lists ---------- */
var GI = { who: '', edit: '' };
function giAll() { var a = []; each('w:', function (k, v, t) { if (v && v.x && v.o) a.push({ id: k.slice(2), o: v.o, x: String(v.x), u: safeUrl(v.u), p: v.p || '', n: v.n || '', b: v.b || '', t: t }); }); a.sort(function (p, q) { return p.t - q.t || (p.id < q.id ? -1 : 1); }); return a; }
function giMay(o) { var p = person(o); return o === me() || !!(p && p.r === 'kid' && !isKidMe()); }
function giClaim(it) { if (it.o === me()) return ''; var v = val('wc:' + it.id); return v && v.b || ''; }          /* never shown on the person's own list, whoever holds the phone */
function giMine() { return giAll().filter(function (it) { return giClaim(it) === me(); }); }
function giRow(it, o) {
  var by = giClaim(it), w = me(), b = '';
  if (it.o !== w) b = !by ? '<button class="btn dark" data-act="giget" data-id="' + esc(it.id) + '">' + ico('gift') + 'I’m getting this</button>' : by === w ? '<button class="btn gold" data-act="gidrop" data-id="' + esc(it.id) + '">' + ico('check') + 'You’re getting it. Undo?</button>' : '<span class="gi-by">' + ico('check', 'sm') + esc(shown(by)) + ' has this one</span>';
  if (it.u) b += '<a class="btn line" href="' + esc(it.u) + '" target="_blank" rel="noopener">' + ico('open') + 'See it</a>';
  if (giMay(it.o)) b += '<button class="btn line" data-act="giedit" data-id="' + esc(it.id) + '" aria-label="Change ' + esc(it.x) + '">' + ico('pencil') + '</button>';
  return '<div class="card gi-it' + (by && by !== w ? ' gi-gone' : '') + '"><b>' + esc(it.x) + '</b>' + (it.p ? ' <span class="small">' + esc(it.p) + '</span>' : '') + (o ? '<div class="small">For ' + esc(shown(it.o)) + '</div>' : '') + (it.n ? '<p class="small" style="margin:4px 0 0">' + esc(it.n) + '</p>' : '') + (b ? '<div class="btns">' + b + '</div>' : '') + '</div>';
}
function giDraw() {
  var w = me(), all = giAll(), got = giMine(), who = GI.who || w, h = '<div class="chips">', cnt = {};
  all.forEach(function (it) { cnt[it.o] = (cnt[it.o] || 0) + 1; });
  h += [w].concat(T.people.map(function (p) { return p.n; }).filter(function (n) { return n !== w; })).map(function (n) { return '<button class="chip' + (who === n ? ' on' : '') + '" data-act="giwho" data-who="' + esc(n) + '">' + (n === w ? 'My list' : esc(shown(n))) + (cnt[n] ? ' <small>' + cnt[n] + '</small>' : '') + '</button>'; }).join('') + '<button class="chip' + (who === '#' ? ' on' : '') + '" data-act="giwho" data-who="#">' + ico('gift', 'sm') + 'I’m getting <small>' + got.length + '</small></button></div>';
  if (who === '#') h += got.length ? '<p class="hl-small">Only you and the others giving can see this. The people these are for can’t.</p>' + got.map(function (it) { return giRow(it, 1); }).join('') : '<div class="card empty"><p>Nothing yet. Open someone’s list and tap <b>I’m getting this</b>.</p></div>';
  else {
    var L = all.filter(function (it) { return it.o === who; }), kid = (person(who) || {}).r === 'kid';
    h += '<p class="hl-small">' + (who === w ? 'Everyone else sees this list. You won’t see who is getting what.' : kid ? 'Any grown-up can add to ' + esc(shown(who)) + '’s list. Kids’ phones don’t show wish lists at all.' : 'When you take one, everyone but ' + esc(shown(who)) + ' sees it’s taken.') + '</p>';
    h += L.map(function (it) { return giRow(it); }).join('') || '<div class="card empty"><img src="' + tile('gift') + '" alt=""><p>' + (who === w ? 'What would you love this year?' : esc(shown(who)) + (kid ? ' has nothing here yet. Add what you know they want.' : ' hasn’t added anything yet.')) + '</p></div>';
    if (giMay(who)) h += '<div class="btns"><button class="btn gold big wide" data-act="giadd">' + ico('plus') + (who === w ? 'Add something' : 'Add something for ' + esc(shown(who))) + '</button></div>';
  }
  var y = $('hol').scrollTop; holBody(h); $('hol').scrollTop = y;
}
ACT.giwho = function (el) { GI.who = el.getAttribute('data-who'); giDraw(); $('hol').scrollTop = 0; };
function giSheet(it) {
  GI.edit = it ? it.id : '';
  openSheet('<h2>' + (it ? 'Change it' : 'Add to ' + ((GI.who || me()) === me() ? 'my list' : esc(shown(GI.who)) + '’s list')) + '</h2><label class="field"><span>What is it?</span><input id="gi-x" type="text" maxlength="100" value="' + esc(it ? it.x : '') + '" placeholder="Wool socks"></label>' +
    '<label class="field"><span>Link <span class="small">(optional)</span></span><input id="gi-u" type="url" inputmode="url" maxlength="600" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(it ? it.u : '') + '" placeholder="https://"></label>' +
    '<div style="display:flex;gap:10px"><label class="field" style="flex:1"><span>About how much</span><input id="gi-p" type="text" maxlength="20" value="' + esc(it ? it.p : '') + '" placeholder="$20"></label><label class="field" style="flex:2"><span>Size, color, anything</span><input id="gi-n" type="text" maxlength="160" value="' + esc(it ? it.n : '') + '"></label></div>' +
    '<div class="btns"><button class="btn pri big" style="flex:1" data-act="gisave">' + (it ? 'Save' : 'Add it') + '</button>' + (it ? '<button class="btn line big" data-act="gidel">' + ico('trash') + 'Remove</button>' : '') + '</div>', true);
}
ACT.giadd = function () { giSheet(null); };
ACT.giedit = function (el) { var id = el.getAttribute('data-id'); giAll().forEach(function (it) { if (it.id === id) giSheet(it); }); };
ACT.gisave = function () {
  var g = function (i) { return ($(i).value || '').replace(/\s+/g, ' ').trim(); }, x = g('gi-x'), u = g('gi-u'), old = GI.edit ? val('w:' + GI.edit) : null;
  if (!x) { toast('Say what it is'); return; }
  if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u; u = u.replace(/^http:/i, 'https:');
  if (u && !safeUrl(u)) { toast('That link doesn’t look right. Try copying it again'); return; }
  var o = { o: old ? old.o : GI.who && GI.who !== '#' ? GI.who : me(), x: x, b: old && old.b || me() }; if (u) o.u = u; if (g('gi-p')) o.p = g('gi-p'); if (g('gi-n')) o.n = g('gi-n');
  put('w:' + (GI.edit || uid()), o, true); closeSheet(); giDraw(); toast(old ? 'Saved' : 'Added');
};
ACT.gidel = function () { var k = 'w:' + GI.edit, v = val(k); closeSheet(); if (!v) return; put(k, null, true); giDraw(); toastDo('Removed', 'Undo', function () { put(k, v, true); giDraw(); }); };
ACT.giget = function (el) { var id = el.getAttribute('data-id'), it = val('w:' + id); if (!it) return; put('wc:' + id, { o: it.o, b: me() }, true); giDraw(); toast('It’s yours to give. ' + shown(it.o) + ' won’t see'); };
ACT.gidrop = function (el) { var id = el.getAttribute('data-id'), it = val('w:' + id); put('wc:' + id, { o: it ? it.o : '', b: '' }, true); giDraw(); toast('Let go. Anyone can take it'); };

/* ---------- naughty or nice: hold a thumb on the glass for three seconds ---------- */
var NN = { st: 'idle', t0: 0, raf: 0, guest: 0, n: -1, x: -1 };
function nnWho() { return NN.guest || !connected() ? 'A mystery guest' : shown(me()); }
function nnDraw() {
  var fp = '', i, a = []; for (i = 0; i < 7; i++) fp += '<ellipse cx="50" cy="' + (54 + i * 1.5) + '" rx="' + (6 + i * 5.6) + '" ry="' + (8 + i * 6.2) + '"/>';
  each('nn:', function (k, v) { if (v && v.b != null) a.push([k.slice(3), Math.max(0, Math.min(100, Math.round(+v.b)))]); }); a.sort(function (p, q) { return q[1] - p[1]; });
  holBody('<div class="chips">' + (connected() ? '<button class="chip' + (NN.guest ? '' : ' on') + '" data-act="nnwho" data-g="">' + esc(shown(me())) + '</button>' : '') + '<button class="chip' + (NN.guest || !connected() ? ' on' : '') + '" data-act="nnwho" data-g="1">Someone else</button></div><p class="nn-say" id="nn-say" role="status" aria-live="polite">Hold your thumb on the glass.</p>' +
    '<div class="nn" id="nn"><img class="nn-p" src="' + A('img/hol/scanner.jpg') + '" alt="" draggable="false"><i class="nn-n" id="nn-l" style="left:23.91%"></i><i class="nn-cap" style="left:23.91%"></i><i class="nn-n" id="nn-r" style="left:75.97%"></i><i class="nn-cap" style="left:75.97%"></i><i class="nn-lamp a" style="left:41%"></i><i class="nn-lamp b" style="left:49.89%"></i><i class="nn-lamp c" style="left:58.77%"></i>' +
    '<button class="nn-pad" id="nn-pad" aria-label="The scanner glass. Press and hold for three seconds"><svg class="nn-fp" viewBox="0 0 100 100" aria-hidden="true">' + fp + '</svg><i class="nn-beam"></i></button><div class="nn-card" id="nn-card"></div></div>' +
    (a.length ? '<div class="card"><b>Santa’s list so far</b><table class="rows">' + a.map(function (x) { return '<tr><td>' + esc(shown(x[0])) + '</td><td>' + x[1] + '% nice</td></tr>'; }).join('') + '</table></div>' : ''));
  var pad = $('nn-pad'); if (pad && !pad._on) {
    pad._on = 1; pad.addEventListener('pointerdown', nnDown); pad.addEventListener('pointerup', nnUp); pad.addEventListener('pointercancel', nnUp); pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    pad.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); nnDown(e); } }); pad.addEventListener('keyup', nnUp);
  }
}
ACT.nnwho = function (el) { NN.guest = el.getAttribute('data-g') ? 1 : 0; NN.st = 'idle'; HOL.h = ''; nnDraw(); };
function nnSay(t) { var e = $('nn-say'); if (e) e.textContent = t; }
function nnNeedle(l, r) { if (!$('nn-l')) return; $('nn-l').style.transform = 'rotate(' + l + 'deg)'; $('nn-r').style.transform = 'rotate(' + r + 'deg)'; }
function nnDown(e) { if (NN.st !== 'idle') return; e.preventDefault(); try { if (e.pointerId != null) $('nn-pad').setPointerCapture(e.pointerId); } catch (x) {} NN.st = 'scan'; NN.t0 = performance.now(); $('nn').className = 'nn scan'; nnSay('Scanning. Keep holding…'); NN.raf = requestAnimationFrame(nnStep); }
function nnStep(t) {
  if (NN.st !== 'scan' || HOL.id !== 'nn') return;
  var p = Math.min(1, (t - NN.t0) / 3000); $('nn').className = 'nn scan' + (p > .33 ? ' l1' : '') + (p > .66 ? ' l2' : '') + (p >= 1 ? ' l3' : '');
  nnNeedle(-62 + p * 70 + Math.sin(t / 55) * 16 * (.4 + p), -58 + p * 95 + Math.sin(t / 43 + 1) * 22 * (.4 + p));
  if (p >= 1) nnDone(); else NN.raf = requestAnimationFrame(nnStep);
}
function nnUp() { if (NN.st !== 'scan') return; NN.st = 'idle'; cancelAnimationFrame(NN.raf); $('nn').className = 'nn'; nnNeedle(-62, -58); nnSay('Too quick. Hold still until all three lights come on.'); }
function nnStop() { NN.st = 'idle'; cancelAnimationFrame(NN.raf); }
function nnDone() {
  var kid = !NN.guest && isKidMe(), roll = Math.random(), v, p, r;
  if (!kid && !(NN.guest && kids().length) && roll < .28) { v = 0; p = 51 + Math.floor(Math.random() * 17); do { r = Math.floor(Math.random() * HD.naughty.length); } while (r === NN.x); NN.x = r; }     /* a child is always nice, and "someone else" may be a child */
  else { v = roll > .9 ? 2 : 1; p = v === 2 ? 100 : 84 + Math.floor(Math.random() * 16); do { r = Math.floor(Math.random() * HD.nice.length); } while (r === NN.n); NN.n = r; }
  NN.st = 'done'; hbuzz([40, 60, 40]); nnSay('Checking it twice…'); nnNeedle(-70 + (p - 50) * 2.7, 10);
  if (connected() && !NN.guest) put('nn:' + me(), { b: p, v: v, r: r });
  setTimeout(function () {
    if (HOL.id !== 'nn' || NN.st !== 'done') return;
    $('nn-card').innerHTML = '<div class="tk"><p class="tk-h">North Pole Records</p><h4>' + esc(nnWho()) + '</h4><div class="tk-s ' + (v === 2 ? 'gold' : v ? 'nice' : 'ish') + '">' + (v === 2 ? 'Gold star' : v ? 'Nice' : 'Naughty-ish') + '</div><p><b>' + p + '%</b> nice' + (v ? '' : '. Still on the list, barely.') + '</p><p><span>On file:</span> ' + esc(v ? HD.nice[r] : HD.naughty[r]) + '</p>' + (v ? '' : '<p><span>The way back:</span> ' + esc(hpick(HD.fix)) + '</p>') + '<div class="btns"><button class="btn gold" data-act="nnagain">Scan again</button><button class="btn" data-act="holclose">Done</button></div></div>';
    $('nn').className = 'nn l1 l2 l3 card2'; nnSay(v ? 'The elves have spoken.' : 'Uh oh. The elves have notes.');
  }, HRM ? 300 : 1100);
}
ACT.nnagain = function () { NN.st = 'idle'; HOL.h = ''; nnDraw(); };

/* ---------- where's Santa: he is wherever it has just turned midnight on Christmas morning ---------- */
function saState() {
  var d = now(), y = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(), t = d.getTime(), st = HD.santa.map(function (s) { return { n: s[0], t: Date.UTC(y, 11, 25) - s[1] * 3600e3 }; }).sort(function (a, b) { return a.t - b.t; }), done = st.filter(function (x) { return x.t <= t; });
  return { t: t, st: st, done: done, ph: t < st[0].t ? 'before' : t < st[st.length - 1].t + 3600e3 ? 'flying' : 'home' };
}
function saLine() { var s = saState(); return s.ph === 'before' ? 'He takes off in ' + Math.max(1, Math.ceil((s.st[0].t - s.t) / 864e5)) + (Math.ceil((s.st[0].t - s.t) / 864e5) <= 1 ? ' day' : ' days') : s.ph === 'flying' ? 'Over ' + s.done[s.done.length - 1].n + ' right now' : 'Back at the North Pole'; }
function saTime(t) { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function saDraw() {
  var s = saState(), h = '<img class="sa-sl' + (s.ph === 'flying' && !HRM ? ' fly' : '') + '" src="' + A('img/hol/sleigh.webp') + '" alt="">', z = function (n) { return ('0' + n).slice(-2); };
  if (s.ph === 'before') { var ms = s.st[0].t - s.t; h += '<p class="hl-say">Santa takes off from the North Pole in</p><div class="sa-cd"><div><b>' + Math.floor(ms / 864e5) + '</b>days</div><div><b>' + z(Math.floor(ms / 36e5) % 24) + '</b>hours</div><div><b>' + z(Math.floor(ms / 6e4) % 60) + '</b>min</div><div><b>' + z(Math.floor(ms / 1e3) % 60) + '</b>sec</div></div><p class="hl-small">That is Christmas Eve at ' + saTime(s.st[0].t) + ' our time. He starts in the Pacific, where Christmas comes first.</p>'; }
  else if (s.ph === 'flying') { var i = s.done.length, nx = s.st[i]; h += '<p class="hl-say">Santa is over <b>' + esc(s.done[i - 1].n) + '</b> right now.</p>' + (nx ? '<p class="hl-small">Next: ' + esc(nx.n) + ', at ' + saTime(nx.t) + ' our time.</p>' : '') + '<p class="hl-small">' + (now().getDate() === 24 ? 'He gets to your house around midnight. You have to be asleep!' : 'He’s already been to your house. Go look!') + '</p><div class="card"><b>So far tonight</b><p class="small" style="margin:6px 0 0">' + s.done.map(function (x) { return esc(x.n); }).reverse().join(' · ') + '</p></div>'; }
  else h += '<p class="hl-say">Santa is back at the North Pole.</p><p class="hl-small">Every stop done. Merry Christmas!</p>';
  holBody(h);
}
setInterval(function () { if (HOL.id === 'santa' && !document.hidden) safely(saDraw); }, 1000);

/* ---------- party cards: one phone, the whole room ---------- */
var CDK = { k: '', o: [], i: 0, show: false, t: 0, end: 0, pick: -1, score: 0, ch: [] };
var CD = { act: ['🎭', 'Charades', 'Act it out. No talking.'], draw: ['✏️', 'Draw it', 'Paper and pencil. No letters.'], emoji: ['🤔', 'Guess the emoji', 'A Christmas movie or song.'], triv: ['🎓', 'Christmas trivia', 'Ten questions, out loud.'] };
function cdShuffle(n) { var a = [], i, j, t; for (i = 0; i < n; i++) a.push(i); for (i = n - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function cdDraw() {
  var k = CDK.k, h, id = CDK.o[CDK.i];
  if (!k) h = '<p class="hl-small">One phone, the whole room.</p>' + '<div class="cdg">' + Object.keys(CD).map(function (x) { return '<button class="hg cd-m" data-act="cdgo" data-k="' + x + '"><img src="' + A('img/hol/g/' + (x === 'act' ? 'char' : x) + '.webp') + '" alt=""><span><b>' + CD[x][1] + '</b><small>' + CD[x][2] + '</small></span></button>'; }).join('') + '</div>';
  else if (CDK.i >= CDK.o.length) h = '<div class="card cd-c"><p class="cd-w">' + (k === 'triv' ? CDK.score + ' out of ' + CDK.o.length + '!' : 'That’s the whole deck!') + '</p></div><div class="btns"><button class="btn gold big" data-act="cdgo" data-k="' + k + '">Again</button><button class="btn big" data-act="cdmenu">Another game</button></div>';
  else if (k === 'triv') { var q = HD.trivia[id]; h = '<p class="hl-small">Question ' + (CDK.i + 1) + ' of ' + CDK.o.length + '</p><div class="card cd-c"><p class="cd-q">' + esc(q.q) + '</p>' + CDK.ch.map(function (c) { var st = CDK.pick < 0 ? '' : c === 0 ? ' yes' : c === CDK.pick ? ' no' : ''; return '<button class="btn wide cd-a' + st + '" data-act="cdans" data-c="' + c + '">' + (st === ' yes' ? '✓ ' : st === ' no' ? '✗ ' : '') + esc(q.a[c]) + '</button>'; }).join('') + '</div><div class="btns">' + (CDK.pick >= 0 ? '<button class="btn gold big" data-act="cdnext">Next</button>' : '') + '<button class="btn" data-act="cdmenu">Another game</button></div>'; }
  else if (k === 'emoji') h = '<div class="card cd-c"><p class="cd-em">' + HD.emoji[id][0] + '</p>' + (CDK.show ? '<p class="cd-w">' + esc(HD.emoji[id][1]) + '</p>' : '') + '</div><div class="btns">' + (CDK.show ? '<button class="btn gold big" data-act="cdnext">Next</button>' : '<button class="btn gold big" data-act="cdshow">Show the answer</button>') + '<button class="btn" data-act="cdmenu">Another game</button></div>';
  else h = '<p class="hl-small">' + (k === 'act' ? 'Hand the phone to whoever is acting.' : 'Hand the phone to whoever is drawing.') + ' A minute each.</p><div class="card cd-c">' + (CDK.show ? '<p class="cd-w">' + esc(HD[k][id]) + '</p><p class="cd-t" id="cd-t">1:00</p>' : '<p class="cd-q">Everyone else, look away!</p>') + '</div><div class="btns">' + (CDK.show ? '<button class="btn gold big" data-act="cdnext">Next person</button>' : '<button class="btn gold big" data-act="cdshow">Show my word</button>') + '<button class="btn" data-act="cdmenu">Another game</button></div>';
  holBody(h);
}
function cdCh() { CDK.pick = -1; CDK.ch = CDK.k === 'triv' && CDK.o.length > CDK.i ? cdShuffle(HD.trivia[CDK.o[CDK.i]].a.length) : []; }
ACT.cdgo = function (el) { var k = el.getAttribute('data-k'); cdStop(); CDK.k = k; CDK.i = 0; CDK.show = false; CDK.score = 0; CDK.o = cdShuffle((k === 'triv' ? HD.trivia : HD[k]).length).slice(0, k === 'triv' ? 10 : 99); cdCh(); cdDraw(); };
ACT.cdmenu = function () { cdStop(); CDK.k = ''; cdDraw(); };
ACT.cdshow = function () { CDK.show = true; cdDraw(); if (CDK.k === 'act' || CDK.k === 'draw') { cdStop(); CDK.end = Date.now() + 60000; CDK.t = setInterval(function () { var s = Math.max(0, Math.ceil((CDK.end - Date.now()) / 1000)), e = $('cd-t'); if (!e) { cdStop(); return; } e.textContent = s ? (s === 60 ? '1:00' : '0:' + ('0' + s).slice(-2)) : 'Time!'; if (!s) { cdStop(); hbuzz([80, 60, 80]); } }, 250); } };
ACT.cdnext = function () { cdStop(); CDK.i++; CDK.show = false; cdCh(); cdDraw(); };
ACT.cdans = function (el) { if (CDK.pick >= 0) return; CDK.pick = +el.getAttribute('data-c'); if (CDK.pick === 0) CDK.score++; cdDraw(); };
function cdStop() { clearInterval(CDK.t); CDK.t = 0; }

/* ---------- where it all shows: Today, Fun, the kids' pages ---------- */
function holTodayHtml() {
  var n = connected() ? trAll().length : 0, mine = trMine();
  return '<button class="ft-card" data-act="hol" data-hol="tree"><span class="ft-art"><span class="ft-room mini">' + trBox(true) + '</span></span><span class="ft-tx"><b>The Family Tree</b><span>' + (n ? n + (n === 1 ? ' ornament' : ' ornaments') + ' so far. ' + (mine ? 'Yours is up for today.' : 'Yours isn’t up yet today.') : 'One tree for all of us. Hang an ornament a day.') + '</span><em>' + (mine ? 'See the tree' : 'Hang today’s ornament') + '</em></span></button>' + hgTiles(['snow', 'deck']);
}
function holTiles() {
  var br = listOf('bring'), d = br ? listDone(br, me()) : null, open = br ? listItems(br, me()).filter(function (it) { return !it.to; }).length : 0, g = giAll().length, tl = [];
  if (!isKidMe()) tl.push(['hol', 'gift', 'Wish lists', g ? g + (g === 1 ? ' wish' : ' wishes') : 'Start yours', 'gifts']);
  if (br && !isHome()) tl.push(['goto', 'picnic', 'Who’s bringing what', open ? open + ' still open' : 'All covered', 'info', 'l-bring']);
  tl.push(['hol', 'jobs', 'The note board', connected() ? nbLine() : 'Pin one up', 'notes'], ['chat', 'postcard', 'Family chat', chatLine()], ['goto', 'photos', 'The album', ALB.items.length ? ALB.items.length + ' photos' : isHome() || isKidMe() ? 'See the photos' : 'Add the first photo', 'fun', 'album'], ['goto', 'camera', 'Photo hunt', isHome() ? 'Send them a dare' : huntLine(), 'fun', 'hunt']);
  if (!isHome()) tl.push(['home', 'home', 'Directions', homePlace().n]);
  if (now().getMonth() === 11 && now().getDate() <= 25) tl.push(['hol', 'map', 'Where’s Santa?', saLine(), 'santa']);
  if (kids().length) tl.push(['mykid', 'sun', 'For the kids', kids().map(function (p) { return p.n; }).slice(0, 3).join(', ')]);
  return tl;
}
function holKidHtml() { return '<div class="kz-big">Christmas fun</div>' + hgTiles(['deck', 'snow', 'notes', 'nn']) + '<div class="tiles">' + [['tree', 'gift', 'Hang an ornament'], ['santa', 'map', 'Where’s Santa?']].map(function (t) { return '<button class="tile" data-act="hol" data-hol="' + t[0] + '"><img src="' + tile(t[1]) + '" alt=""><span>' + t[2] + '</span></button>'; }).join('') + '</div>'; }

/* ---------- let it snow: the button in the corner of the header ---------- */
var SN = { cv: null, f: [], raf: 0, on: get('snow', HRM ? 0 : 1) };
function snowStart() {
  var b = $('snowb'); if (!b) { b = document.createElement('button'); b.id = 'snowb'; b.className = 'snowb'; b.setAttribute('data-act', 'snow'); b.innerHTML = '<span aria-hidden="true">❄</span>'; $('top').appendChild(b); }
  b.setAttribute('aria-label', SN.on ? 'Stop the snow' : 'Let it snow'); b.setAttribute('aria-pressed', SN.on ? 'true' : 'false');
  if (!SN.cv) { SN.cv = document.createElement('canvas'); SN.cv.id = 'snow'; SN.cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(SN.cv); }
  if (SN.on && !SN.raf) { SN.last = 0; SN.raf = requestAnimationFrame(snowStep); } SN.cv.style.display = SN.on ? 'block' : 'none';
}
function snowStep(t) {
  SN.raf = 0; if (!SN.on) return;
  if (document.hidden || overlayUp()) { SN.cv.style.display = 'none'; setTimeout(function () { if (SN.on && !SN.raf) SN.raf = requestAnimationFrame(snowStep); }, 700); return; }
  if (SN.last && t - SN.last < 30) { SN.raf = requestAnimationFrame(snowStep); return; }       /* 30 a second is plenty */
  var c = SN.cv, w = innerWidth, h = innerHeight, x = c.getContext('2d'), dt = SN.last ? Math.min(3, (t - SN.last) / 16.7) : 1, i, f; SN.last = t; c.style.display = 'block';
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; SN.f = []; }
  while (SN.f.length < Math.min(70, w * h / 7000)) SN.f.push({ x: Math.random() * w, y: Math.random() * h, s: 1 + Math.random() * 2.6, v: .4 + Math.random() * 1, p: Math.random() * 6, a: .35 + Math.random() * .5 });
  x.clearRect(0, 0, w, h);
  for (i = 0; i < SN.f.length; i++) { f = SN.f[i]; f.y += f.v * dt; f.p += .02 * dt; f.x += Math.sin(f.p) * .4 * dt; if (f.y > h - 50) { f.y = -6; f.x = Math.random() * w; } x.globalAlpha = f.a; x.fillStyle = '#eaf2ff'; x.beginPath(); x.arc(f.x, f.y, f.s, 0, 6.3); x.fill(); }
  SN.raf = requestAnimationFrame(snowStep);
}
ACT.snow = function () { SN.on = SN.on ? 0 : 1; set('snow', SN.on); snowStart(); };

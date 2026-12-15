/* ====================================================================
   Deck the Wall: decorate a real-looking fireplace wall by dragging
   decorations onto it, then save the picture to the family album.
   Pictures made in Higgsfield (img/deck/). Positions are fractions of
   the wall picture, so a design looks the same on a phone or the iPad.
   ==================================================================== */
var DECK_WALLS = [
  { id: 'white', name: 'White bookcases', src: 'img/deck/bg-white.jpg', fire: [.484, .64, .07, .1], live: ['img/deck/fire-white.webp', .3958, .5185, .1875, .2593] },
  { id: 'stone', name: 'Stone farmhouse', src: 'img/deck/bg-stone.jpg', fire: [.49, .56, .07, .1], live: ['img/deck/fire-stone.webp', .3906, .4296, .201, .2778] }
];
/* id, name, group, default width (share of the wall's width), glows in cozy mode */
var DECK_ITEMS = [
  ['stocking-red', 'Red velvet stocking', 'Stockings', .065], ['stocking-plaid', 'Plaid stocking', 'Stockings', .065], ['stocking-knit', 'Knit stocking', 'Stockings', .065], ['stocking-green', 'Green velvet stocking', 'Stockings', .065],
  ['garland', 'Mantel garland with lights', 'Greenery', .4, 1], ['swag', 'Shelf swag', 'Greenery', .14], ['wreath', 'Wreath', 'Greenery', .13], ['holly', 'Holly', 'Greenery', .06], ['mistletoe', 'Mistletoe', 'Greenery', .05], ['poinsettia', 'Poinsettia', 'Greenery', .08],
  ['tree', 'Christmas tree', 'Tree and gifts', .22, 1], ['tabletree', 'Tabletop tree', 'Tree and gifts', .07, 1], ['presents', 'Presents', 'Tree and gifts', .13], ['sled', 'Wooden sled', 'Tree and gifts', .12], ['blanket', 'Blanket basket', 'Tree and gifts', .09], ['birch', 'Birch logs', 'Tree and gifts', .09],
  ['bow-red', 'Red bow', 'Bows and lights', .06], ['bow-gold', 'Gold bow', 'Bows and lights', .06], ['lights', 'String lights', 'Bows and lights', .3, 1], ['star', 'Marquee star', 'Bows and lights', .08, 1], ['bells', 'Jingle bells', 'Bows and lights', .05], ['ornaments', 'Ornament cluster', 'Bows and lights', .06],
  ['candlesticks', 'Brass candlesticks', 'On the mantel', .05, 1], ['lantern', 'Lantern', 'On the mantel', .05, 1], ['doughbowl', 'Candle bowl', 'On the mantel', .1, 1], ['nutcracker', 'Nutcracker', 'On the mantel', .045], ['santa', 'Santa figure', 'On the mantel', .05], ['reindeer', 'Birch reindeer', 'On the mantel', .07], ['village', 'Village house', 'On the mantel', .06, 1], ['snowglobe', 'Snow globe', 'On the mantel', .045], ['teddy', 'Teddy bear', 'On the mantel', .06], ['cardinal', 'Cardinal', 'On the mantel', .05],
  ['cookies', 'Cookies for Santa', 'Treats', .07], ['cocoa', 'Hot cocoa', 'Treats', .07], ['candycanes', 'Candy cane jar', 'Treats', .045], ['gingerbread', 'Gingerbread house', 'Treats', .08],
  /* signs (v34, Nate: "signs you can put up with xmas sayings... and be sure there is one that says Say Shalom"). The lettering is in the picture: read it before adding one. */
  ['sign-deck', 'Deck the Halls', 'Signs', .15], ['sign-jingle', 'Jingle Bells', 'Signs', .14], ['sign-snow', 'Let It Snow', 'Signs', .14], ['sign-merry', 'Merry & Bright', 'Signs', .14], ['sign-joy', 'Joy to the World', 'Signs', .1], ['sign-falala', 'Fa La La La La', 'Signs', .2], ['sign-hoho', 'Ho Ho Ho', 'Signs', .05], ['sign-santa', 'Santa Stop Here', 'Signs', .15], ['sign-believe', 'Believe', 'Signs', .14], ['sign-shalom', 'Say Shalom', 'Signs', .14],
  /* furniture (v39, Nate: "cozy side chairs and little side tables... whatever you think would be fun") */
  ['chair-plaid', 'Plaid wingback chair', 'Furniture', .19], ['chair-cream', 'Cozy cream chair', 'Furniture', .18], ['chair-leather', 'Leather club chair', 'Furniture', .19], ['rocker', 'Rocking chair', 'Furniture', .17],
  ['table-round', 'Round side table', 'Furniture', .1], ['table-lamp', 'Side table with lamp', 'Furniture', .1, 1], ['floorlamp', 'Floor lamp', 'Furniture', .085, 1], ['pouf', 'Knit pouf', 'Furniture', .1], ['blankets', 'Blanket basket', 'Furniture', .1], ['dogbed', 'Sleepy pup', 'Furniture', .16]
];
/* v49: the same room does two jobs. DK.m says which: 'deck' (the fireplace wall) or 'snow' (Build a Snowman, snow.js).
   A mode names its pictures' folder, its scenes and things, where a phone keeps its design, and its words. */
var DK_MODES = {
  deck: { key: 'deck', dir: 'img/deck/', title: 'Deck the Wall', group: 'Stockings', wallBtn: 'Wall', cozy: true,
    hint: 'Tap a decoration below to add it, then drag it into place. When it looks just right, tap Finish.', turn: 'Turn your phone sideways for a bigger wall',
    empty: 'Add some decorations first', fresh: 'A fresh wall. Have fun!', clear: 'Fresh wall', clearAsk: 'Tap Start over again to take everything down',
    finTitle: 'Sign your wall', finAlt: 'Your finished wall', finLabel: 'Words along the bottom', keep: 'Keep decorating', keepThis: 'Keep decorating this one', again: 'Start a new wall', file: 'deck-the-wall.jpg' }
};
DK_MODES.deck.walls = DECK_WALLS; DK_MODES.deck.items = DECK_ITEMS;
var DK = { m: 'deck', wall: 'white', items: [], sel: -1, drag: null, cozy: false, group: 'Stockings', imgs: {}, open: false, sig: null, v: { z: 0, px: 0, py: 0, ori: '' }, fin: false };
function dkM() { return DK_MODES[DK.m] || DK_MODES.deck; }
function dkItem(id) { var L = dkM().items; for (var i = 0; i < L.length; i++) if (L[i][0] === id) return L[i]; return null; }
function dkLoad() { var M = dkM(), s = get(M.key, null); DK.wall = M.walls[0].id; DK.items = []; DK.cozy = false; DK.sig = null; DK.group = M.group; if (s && s.items) { DK.wall = s.wall || M.walls[0].id; DK.items = s.items.filter(function (x) { return dkItem(x.id); }); DK.cozy = !!s.cozy; DK.sig = typeof s.sig === 'string' ? s.sig : null; } }
function dkSave() { set(dkM().key, { wall: DK.wall, items: DK.items, cozy: DK.cozy, sig: DK.sig }); }
function dkWall() { var L = dkM().walls; for (var i = 0; i < L.length; i++) if (L[i].id === DK.wall) return L[i]; return L[0]; }
function deckOpen(mode) {
  DK.m = DK_MODES[mode] ? mode : 'deck'; var M = dkM();
  dkLoad(); DK.open = true; DK.sel = -1; DK.fin = false; DK.v = { z: 0, px: 0, py: 0, ori: '' };
  var d = $('deck');
  d.innerHTML = '<div class="dkbar"><button class="dkx" data-act="deckclose" aria-label="Close">' + ico('x') + '</button><b>' + M.title + '</b><span class="grow"></span>' +
    '<button class="dkb" data-act="dkwall">' + ico('wall') + M.wallBtn + '</button>' + (M.cozy ? '<button class="dkb' + (DK.cozy ? ' on' : '') + '" data-act="dkcozy" aria-pressed="' + !!DK.cozy + '">' + ico('candle') + 'Cozy lights</button>' : '') + '<button class="dkb" data-act="dkclear">Start over</button><button class="dkb gold" data-act="dkfinish">' + ico('check') + 'Finish</button></div>' +
    '<div class="dkstage" id="dkstage"><div class="dkroom" id="dkroom"><img class="dkbg" id="dkbg" alt="" draggable="false"><div class="dkdim"></div><img class="dklive" id="dklive" alt="" draggable="false"><div class="dkfire" id="dkfire"></div><div id="dkitems"></div>' + (M.snow ? '<div class="sn-fall"></div>' : '') + '</div>' +
    '<div class="dkhint" id="dkhint">' + M.hint + '</div><div class="dkturn">' + M.turn + '</div>' + (M.snow ? '<div class="sn-roll" id="snroll"></div>' : '') +
    '<div class="dkzoom" role="group" aria-label="Zoom"><button data-act="dkzin" aria-label="Zoom in">' + ico('plus') + '</button><button data-act="dkzout" aria-label="Zoom out">' + ico('minus') + '</button><button data-act="dkzfit" aria-label="Show the whole wall">' + ico('fit') + '</button></div></div>' +
    '<div class="dkedit" id="dkedit"></div>' +
    '<div class="dktray"><div class="dkgroups" id="dkgroups"></div><div class="dkpick" id="dkpick"></div></div><div class="dkfin" id="dkfin" role="dialog" aria-modal="true" aria-label="' + M.finTitle + '"></div>';
  d.className = 'deck on' + (M.snow ? ' sn' : ''); focIn(d, 'deck');
  $('dkbg').onload = dkLayout; $('dkbg').src = dkWall().src;
  /* v38: the wall is fitted again whenever its space changes (turning the iPad, the edit bar opening). It used to be
     measured only on a window resize, which an iPad sends before it has finished turning, so the wall kept its old
     size: cut off on the right, or running behind the decorations tray. */
  if (!DK.ro && window.ResizeObserver) DK.ro = new ResizeObserver(function () { if (DK.open) dkLayout(); });
  if (DK.ro) DK.ro.observe($('dkstage'));
  dkGroups(); dkRender();
}
function deckClose() { if (window.snRollEnd) snRollEnd(false); DK.open = false; DK.fin = false; if (DK.ro) DK.ro.disconnect(); $('deck').className = 'deck'; $('deck').innerHTML = ''; focOut('deck'); }
function dkGroups() {
  var M = dkM(), gs = []; M.items.forEach(function (x) { if (gs.indexOf(x[2]) < 0) gs.push(x[2]); });
  $('dkgroups').innerHTML = gs.map(function (g) { return '<button class="dkg' + (g === DK.group ? ' on' : '') + '" data-dkg="' + esc(g) + '">' + esc(g) + '</button>'; }).join('');
  $('dkpick').innerHTML = (M.pickHead ? M.pickHead(DK.group) : '') + M.items.filter(function (x) { return x[2] === DK.group && !x[5]; }).map(function (x) {
    return '<button class="dkp" data-dkadd="' + x[0] + '" aria-label="Add ' + esc(x[1]) + '"><img src="' + M.dir + 't/' + x[0] + '.webp" alt="" draggable="false"><span>' + esc(x[1]) + '</span></button>';
  }).join('');
}
/* The wall: fitted inside the stage, then zoomed (v38). Zoom 1 is the whole wall; held upright, it opens zoomed in on
   the fireplace so it fills more of the screen. Drag the empty wall to look around, pinch it to zoom, or use the
   buttons on the right; the last of them shows the whole wall again. Decorations are placed in shares of the wall,
   so zooming never moves them. */
function dkFit() { var st = $('dkstage'), im = $('dkbg'); if (!st || !im || !im.naturalWidth) return null; var W = st.clientWidth, H = st.clientHeight, r = im.naturalWidth / im.naturalHeight, w = W, h = W / r; if (h > H) { h = H; w = H * r; } return { W: W, H: H, w: w, h: h }; }
function dkZ0(f) { return f.H > f.W * 1.05 ? Math.min(1.7, Math.max(1, f.H * 0.8 / f.h)) : 1; }
function dkPlace() {
  var f = dkFit(), rm = $('dkroom'); if (!f || !rm) return;
  var ori = f.W >= f.H ? 'l' : 'p', v = DK.v;
  if (!v.z || v.ori !== ori) { v.z = dkZ0(f); v.px = 0; v.py = 0; v.ori = ori; }
  var w = f.w * v.z, h = f.h * v.z, l = (f.W - w) / 2 + v.px, t = (f.H - h) / 2 + v.py;
  if (w > f.W) l = Math.min(0, Math.max(f.W - w, l)); else l = (f.W - w) / 2;
  if (h > f.H) t = Math.min(0, Math.max(f.H - h, t)); else t = (f.H - h) / 2;
  v.px = l - (f.W - w) / 2; v.py = t - (f.H - h) / 2;
  rm.style.width = w + 'px'; rm.style.height = h + 'px'; rm.style.left = l + 'px'; rm.style.top = t + 'px';
  var zo = document.querySelector('[data-act="dkzout"]'), zf = document.querySelector('[data-act="dkzfit"]'), zi = document.querySelector('[data-act="dkzin"]');
  if (zo) { zo.disabled = v.z <= 1.001; zf.disabled = v.z <= 1.001; zi.disabled = v.z >= 2.999; }
}
function dkZoom(nz) { var v = DK.v, oz = v.z || 1; nz = Math.max(1, Math.min(3, nz)); v.px = v.px * nz / oz; v.py = v.py * nz / oz; v.z = nz; dkPlace(); }
function dkLayout() {
  var rm = $('dkroom'); if (!rm || !$('dkbg').naturalWidth) return;
  dkPlace();
  rm.className = 'dkroom' + (DK.cozy ? ' cozy' : '') + (dkWall().dim ? ' sn-dim' : '');
  /* the burning fire: a looping picture cut from the same video the wall picture is a frame of, laid over the firebox */
  var lv = dkWall().live, le = $('dklive');
  if (le && !lv) { le.removeAttribute('src'); le.style.width = '0'; }
  if (le && lv) { if (!le.dkw) { le.dkw = 1; le.addEventListener('load', function () { DK.fire = 'ok ' + le.naturalWidth + 'x' + le.naturalHeight; }); le.addEventListener('error', function () { DK.fire = 'failed'; }); } if (le.getAttribute('src') !== lv[0]) { DK.fire = 'loading'; le.src = lv[0]; } le.style.left = lv[1] * 100 + '%'; le.style.top = lv[2] * 100 + '%'; le.style.width = lv[3] * 100 + '%'; le.style.height = lv[4] * 100 + '%'; }
  var f = dkWall().fire, fe = $('dkfire'); if (f && fe) { fe.style.left = (f[0] - f[2]) * 100 + '%'; fe.style.top = (f[1] - f[3]) * 100 + '%'; fe.style.width = f[2] * 200 + '%'; fe.style.height = f[3] * 200 + '%'; }
}
window.addEventListener('resize', function () { if (DK.open) dkLayout(); });
window.addEventListener('orientationchange', function () { [60, 300, 800].forEach(function (ms) { setTimeout(function () { if (DK.open) dkLayout(); }, ms); }); });
function dkStyle(x) { return 'left:' + (x.x * 100) + '%;top:' + (x.y * 100) + '%;width:' + (x.w * 100) + '%;transform:translate(-50%,-50%)' + (x.r ? ' rotate(' + x.r + 'deg)' : '') + ' scaleX(' + (x.f ? -1 : 1) + ')'; }
function dkRender() {
  var rm = $('dkroom'), box = $('dkitems'); if (!rm || !box) return;
  box.innerHTML = DK.items.map(function (x, i) {
    var it = dkItem(x.id), glow = (DK.cozy || dkWall().dim) && it[4];
    return '<img class="dki' + (i === DK.sel ? ' sel' : '') + (glow ? ' glow' : '') + '" data-dki="' + i + '" src="' + dkM().dir + x.id + '.webp" alt="" draggable="false" style="' + dkStyle(x) + '">';
  }).join('');
  $('dkhint').style.display = DK.items.length ? 'none' : 'block';
  dkEditBar();
}
function dkEditBar() {
  var e = $('dkedit'), x = DK.items[DK.sel]; if (!e) return;
  if (!x) { e.className = 'dkedit'; e.innerHTML = ''; return; }
  e.className = 'dkedit on';
  /* v52: Remove and Done come first and the bar wraps, so nothing is off the edge of a phone; one line says how to move it */
  e.innerHTML = '<div class="dke-top"><span class="dkn">' + esc(dkItem(x.id)[1]) + '</span><span class="dke-how">Drag to move it, pinch to resize</span><button class="dkb" data-act="dkdel">' + ico('trash') + 'Remove</button><button class="dkb gold" data-act="dkdone">' + ico('check') + 'Done</button></div><label class="dks">Size <input type="range" id="dksize" min="' + (dkM().snow ? 1 : 2) + '" max="70" step=".5" value="' + (x.w * 100).toFixed(1) + '"></label>' +
    (dkM().snow ? '<label class="dks">Tilt <input type="range" id="dktilt" min="-180" max="180" step="1" value="' + (x.r || 0) + '"></label>' : '') +
    '<button class="dkb" data-act="dkflip">' + ico('flip') + 'Flip</button><button class="dkb" data-act="dkfront">' + ico('up') + 'Front</button><button class="dkb" data-act="dkback">' + ico('down') + 'Back</button><button class="dkb" data-act="dkcopy">' + ico('copy') + 'Copy</button>';
}
function dkAdd(id) {
  var it = dkItem(id); if (!it) return;
  if (dkM().add && dkM().add(it)) return;
  /* a new decoration lands in the middle of what is on the screen (the wall may be zoomed in), staggered a little so a
     second stocking doesn't land on the first */
  var st = $('dkstage'), rm = $('dkroom'), cx = .5, cy = .45;
  if (st && rm && rm.clientWidth) { cx = (st.clientWidth / 2 - rm.offsetLeft) / rm.clientWidth; cy = (st.clientHeight * .45 - rm.offsetTop) / rm.clientHeight; }
  var n = DK.items.filter(function (x) { return x.id === id; }).length;
  DK.items.push({ id: id, x: Math.max(.05, Math.min(.95, cx + n * .04)), y: Math.max(.05, Math.min(.95, cy + (n % 3) * .03)), w: it[3], f: false });
  DK.sel = DK.items.length - 1; dkSave(); dkRender(); dkTip();
}
function dkTip() {}   /* the how-to now lives in the edit bar itself (v52), where a message can't cover Remove */
function dkSel(i) { DK.sel = i; dkRender(); }
/* v52: picking a piece only moves the dashed box and opens the edit bar. Redrawing every piece here took away the very
   picture under the finger, and an iPhone then never says that finger lifted: every later touch looked like a second
   finger (a pinch), so nothing could be dragged again. */
function dkMark() {
  var els = document.querySelectorAll('#dkitems .dki');
  for (var k = 0; k < els.length; k++) els[k].classList.toggle('sel', +els[k].getAttribute('data-dki') === DK.sel);
  dkEditBar();
}
/* touch: one finger on a decoration moves it, two resize it; one finger on the empty wall looks around (a tap there
   lets go of the picked decoration), two zoom the wall */
var DKP = {};
function dkDist() { var ids = Object.keys(DKP), a = DKP[ids[0]], b = DKP[ids[1]]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
function dkDown(e) {
  var rm = $('dkroom'); if (!rm) return;
  e.preventDefault();
  /* a first finger starts afresh: any finger the browser never said had lifted is forgotten (v52) */
  if (e.isPrimary !== false && !DKP[e.pointerId] && Object.keys(DKP).length) { if (DK.drag && (DK.drag.m === 'move' || DK.drag.m === 'size')) dkSave(); DKP = {}; DK.drag = null; }
  DKP[e.pointerId] = { x: e.clientX, y: e.clientY };
  var ids = Object.keys(DKP), t = e.target.closest && e.target.closest('[data-dki]');
  if (ids.length === 1) {
    if (t) { var i = +t.getAttribute('data-dki'), x = DK.items[i]; if (DK.sel !== i) { DK.sel = i; dkMark(); } DK.drag = { m: 'move', i: i, sx: e.clientX, sy: e.clientY, ox: x.x, oy: x.y }; }
    else DK.drag = { m: 'pan', sx: e.clientX, sy: e.clientY, opx: DK.v.px, opy: DK.v.py, moved: false };
  } else if (ids.length === 2 && DK.drag) {
    if (DK.drag.m === 'move' || DK.drag.m === 'size') DK.drag = { m: 'size', i: DK.drag.i, d0: dkDist(), ow: DK.items[DK.drag.i].w };
    else DK.drag = { m: 'zoom', d0: dkDist(), oz: DK.v.z };
  }
  try { rm.setPointerCapture(e.pointerId); } catch (err) {}
}
function dkMove(e) {
  if (!DK.drag || !DKP[e.pointerId]) return;
  e.preventDefault();
  DKP[e.pointerId] = { x: e.clientX, y: e.clientY };
  var rm = $('dkroom'), d = DK.drag, nIds = Object.keys(DKP).length; if (!rm) return;
  if (d.m === 'pan') { var dx = e.clientX - d.sx, dy = e.clientY - d.sy; if (Math.abs(dx) + Math.abs(dy) > 6) d.moved = true; DK.v.px = d.opx + dx; DK.v.py = d.opy + dy; dkPlace(); return; }
  if (d.m === 'zoom') { if (nIds >= 2) dkZoom(d.oz * dkDist() / d.d0); return; }
  var x = DK.items[d.i]; if (!x) return;
  if (d.m === 'size') { if (nIds >= 2) x.w = Math.max(.02, Math.min(.7, d.ow * dkDist() / d.d0)); }
  else { x.x = Math.max(0, Math.min(1, d.ox + (e.clientX - d.sx) / rm.clientWidth)); x.y = Math.max(0, Math.min(1, d.oy + (e.clientY - d.sy) / rm.clientHeight)); }
  var el = document.querySelector('[data-dki="' + d.i + '"]'); if (el) el.setAttribute('style', dkStyle(x));
  var s = $('dksize'); if (s) s.value = (x.w * 100).toFixed(1);
}
function dkUp(e) {
  if (!DKP[e.pointerId]) return;
  delete DKP[e.pointerId];
  var d = DK.drag, left = Object.keys(DKP).length;
  if (!d) return;
  if (!left) { if (d.m === 'pan' && !d.moved && DK.sel >= 0) { DK.sel = -1; dkRender(); } if (d.m === 'move' || d.m === 'size') dkSave(); DK.drag = null; }
  else if (d.m === 'size' || d.m === 'zoom') { if (d.m === 'size') dkSave(); DK.drag = null; }   /* one finger lifted from a pinch: stop, so nothing jumps */
}
document.addEventListener('pointerdown', function (e) { if (DK.open && !DK.fin && !DK.roll && e.target.closest && e.target.closest('#dkroom')) dkDown(e); });
document.addEventListener('pointermove', function (e) { if (DK.open) dkMove(e); }, { passive: false });
['pointerup', 'pointercancel'].forEach(function (t) { document.addEventListener(t, function (e) { if (DK.open) dkUp(e); }); });
/* and when the screen has no fingers on it at all, nothing is still held (v52) */
['touchend', 'touchcancel'].forEach(function (t) { window.addEventListener(t, function (e) {
  if (!DK.open || (e.touches && e.touches.length) || !Object.keys(DKP).length) return;
  var d = DK.drag; DKP = {}; DK.drag = null; if (d && (d.m === 'move' || d.m === 'size')) dkSave();
}, true); });
document.addEventListener('input', function (e) {
  if (e.target.id === 'dksig') { DK.sig = e.target.value.replace(/\s+/g, ' ').slice(0, 44); dkFinChips(); clearTimeout(dkPrev.t); dkPrev.t = setTimeout(dkPrev, 350); clearTimeout(dkSave.t); dkSave.t = setTimeout(dkSave, 600); return; }
  if (e.target.id !== 'dksize' && e.target.id !== 'dktilt') return;
  var x = DK.items[DK.sel]; if (!x) return; if (e.target.id === 'dktilt') x.r = Math.abs(+e.target.value) < 4 ? 0 : +e.target.value; else x.w = +e.target.value / 100;
  var el = document.querySelector('[data-dki="' + DK.sel + '"]'); if (el) el.setAttribute('style', dkStyle(x));
  clearTimeout(dkSave.t); dkSave.t = setTimeout(dkSave, 400);
});
function dkAct(a) {
  var i = DK.sel, x = DK.items[i];
  if (a === 'dkzin') { dkZoom((DK.v.z || 1) * 1.35); return; }
  if (a === 'dkzout') { dkZoom((DK.v.z || 1) / 1.35); return; }
  if (a === 'dkzfit') { dkZoom(1); return; }
  if (a === 'dkfinish') { dkFinOpen(); return; }
  if (a === 'dkfinx') { dkFinClose(); return; }
  if (a === 'dkfinsave') { dkSaveAlbum(); return; }
  if (a === 'dknew') { DK.items = []; DK.sel = -1; dkSave(); dkFinClose(); dkRender(); toast(dkM().fresh); return; }
  if (a === 'dkexit') { deckClose(); return; }
  if (a === 'dkflip' && x) { x.f = !x.f; }
  else if (a === 'dkfront' && x) { DK.items.splice(i, 1); DK.items.push(x); DK.sel = DK.items.length - 1; }
  else if (a === 'dkback' && x) { DK.items.splice(i, 1); DK.items.unshift(x); DK.sel = 0; }
  else if (a === 'dkcopy' && x) { DK.items.push({ id: x.id, x: Math.min(1, x.x + .05), y: x.y, w: x.w, f: x.f, r: x.r || 0 }); DK.sel = DK.items.length - 1; }
  else if (a === 'dkdel' && x) { DK.items.splice(i, 1); DK.sel = -1; }
  else if (a === 'dkdone') { DK.sel = -1; }
  else if (a === 'dkcozy') { DK.cozy = !DK.cozy; var b = document.querySelector('[data-act="dkcozy"]'); if (b) b.className = 'dkb' + (DK.cozy ? ' on' : ''); $('dkroom').className = 'dkroom' + (DK.cozy ? ' cozy' : ''); }
  else if (a === 'dkwall') { var WL = dkM().walls, k = 0; WL.forEach(function (w, n) { if (w.id === DK.wall) k = n; }); DK.wall = WL[(k + 1) % WL.length].id; $('dkbg').src = dkWall().src; toast(dkWall().name); dkSave(); dkLayout(); dkRender(); return; }
  else if (a === 'dkclear') { if (dkAct.arm) { DK.items = []; DK.sel = -1; dkAct.arm = 0; toast(dkM().clear); } else { dkAct.arm = 1; setTimeout(function () { dkAct.arm = 0; }, 3000); toast(dkM().clearAsk); return; } }
  dkSave(); dkRender();
}
/* Finish (v38, Nate: "have it say Merry Xmas from Charlie… to sort of sign it before they upload to album"): a look at
   the finished picture with a line of words painted along the bottom, then Save to the family album, then make
   another or keep going. The words start as "Merry Christmas from <name>" and can be changed or left off. */
function dkSigDefault() { return dkSigOpts()[0]; }
function dkSigText() { return (DK.sig === null ? dkSigDefault() : DK.sig).trim(); }
function dkSigOpts() { var w = me(); if (dkM().sigs) return dkM().sigs(w); return w ? ['Merry Christmas from ' + w, 'Happy Holidays from ' + w, 'Love, ' + w, ''] : ['Merry Christmas!', 'Happy Holidays!', '']; }
function dkFinChips() {
  var c = $('dkfinc'); if (!c) return; var cur = dkSigText();
  c.innerHTML = dkSigOpts().map(function (o) { return '<button class="chip' + (o === cur ? ' on' : '') + '" data-dksig="' + esc(o) + '" aria-pressed="' + (o === cur) + '">' + esc(o || 'No words') + '</button>'; }).join('');
}
function dkFinOpen() {
  if (!DK.items.length) { toast(dkM().empty); return; }
  DK.sel = -1; dkRender(); DK.fin = true;
  var f = $('dkfin');
  f.innerHTML = '<div class="dkfin-c"><button class="dkfin-x" data-act="dkfinx" aria-label="Back">' + ico('x') + '</button><h2>' + dkM().finTitle + '</h2>' +
    '<div class="dkfin-p"><img id="dkprev" alt="' + dkM().finAlt + '"><span id="dkprevw">Painting your picture…</span></div>' +
    '<label class="field"><span>' + dkM().finLabel + '</span><input id="dksig" type="text" maxlength="44" autocomplete="off" enterkeyhint="done" value="' + esc(dkSigText()) + '" placeholder="Leave empty for no words"></label>' +
    '<div class="chips dkfin-chips" id="dkfinc" role="group" aria-label="Quick picks"></div>' +
    '<div class="btns" id="dkfinb"><button class="btn pri big" data-act="dkfinsave">' + ico('camera') + (connected() ? 'Save to the family album' : 'Save the picture') + '</button><button class="btn" data-act="dkfinx">' + dkM().keep + '</button></div></div>';
  f.className = 'dkfin on'; dkFinChips(); dkPrev();
  setTimeout(function () { var b = f.querySelector('[data-act="dkfinsave"]'); if (b) b.focus(); }, 50);
}
function dkFinClose() { DK.fin = false; var f = $('dkfin'); if (f) { f.className = 'dkfin'; f.innerHTML = ''; } }
function dkPrev() {
  var im = $('dkprev'); if (!im) return;
  var n = (dkPrev.n || 0) + 1; dkPrev.n = n;
  dkCompose(1000).then(function (c) { if (dkPrev.n !== n || !$('dkprev')) return; $('dkprev').src = c.toDataURL('image/jpeg', .82); var w = $('dkprevw'); if (w) w.style.display = 'none'; })['catch'](function () {});
}
/* draw the finished wall into one picture */
function dkLoadImg(src) {
  if (DK.imgs[src]) return Promise.resolve(DK.imgs[src]);
  return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { DK.imgs[src] = im; ok(im); }; im.onerror = no; im.src = src; });
}
function dkFont(px) { var f = px + 'px "Berkshire Swash"'; try { return document.fonts && document.fonts.load ? document.fonts.load(f).then(function () { return f; }, function () { return f; }) : Promise.resolve(f); } catch (e) { return Promise.resolve(f); } }
function dkCompose(maxW) {
  var wall = dkWall(), sig = dkSigText();
  var M = dkM(), tint = wall.dim ? document.createElement('canvas') : null;
  return Promise.all([dkLoadImg(wall.src)].concat(DK.items.map(function (x) { return dkLoadImg(M.dir + x.id + '.webp'); }))).then(function (ims) {
    var bg = ims[0], W = Math.min(maxW || 1920, bg.naturalWidth), H = Math.round(W * bg.naturalHeight / bg.naturalWidth), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = H;
    if (DK.cozy && 'filter' in g) g.filter = 'brightness(.62) saturate(1.1)';
    g.drawImage(bg, 0, 0, W, H); g.filter = 'none';
    DK.items.forEach(function (x, n) {
      var im = ims[n + 1], w = x.w * W, h = w * im.naturalHeight / im.naturalWidth, it = dkItem(x.id);
      g.save(); g.translate(x.x * W, x.y * H); if (x.r) g.rotate(x.r * Math.PI / 180); if (x.f) g.scale(-1, 1);
      if (M.snow) {
        /* a soft shadow under everything; in the evening scene, things that don't glow are cooled to match the light
           (painted through a spare canvas, because an iPhone's canvas has no filters) */
        g.shadowColor = it[4] && wall.dim ? 'rgba(255,200,110,.8)' : 'rgba(10,25,70,.38)'; g.shadowBlur = it[4] && wall.dim ? w * .14 : W * .006; g.shadowOffsetY = it[4] && wall.dim ? 0 : W * .003;
        if (tint && !it[4]) {
          var tw = Math.max(1, Math.round(w)), th = Math.max(1, Math.round(h)), tg; tint.width = tw; tint.height = th; tg = tint.getContext('2d');
          tg.drawImage(im, 0, 0, tw, th); tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(22,34,92,.3)'; tg.fillRect(0, 0, tw, th);
          g.drawImage(tint, -w / 2, -h / 2, w, h); g.restore(); return;
        }
      }
      if (DK.cozy) { if (it[4]) { g.shadowColor = 'rgba(255,190,90,.9)'; g.shadowBlur = w * .12; } else if ('filter' in g) g.filter = 'brightness(.72)'; }
      g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
    });
    if (!sig) return c;
    var px = Math.round(W * (M.sigPx || .046));
    return dkFont(px).then(function (font) {
      g.font = font + ', Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      var tw = Math.min(g.measureText(sig).width, W * .86), bh = px * 1.6, bw = tw + px * 1.6, bx = (W - bw) / 2, by = H - bh - H * .035, r = bh / 2;
      g.fillStyle = 'rgba(24,16,12,.62)';
      g.beginPath(); g.moveTo(bx + r, by); g.lineTo(bx + bw - r, by); g.arc(bx + bw - r, by + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(bx + r, by + bh); g.arc(bx + r, by + r, r, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fill();
      g.lineWidth = Math.max(1, px * .05); g.strokeStyle = 'rgba(232,197,110,.7)'; g.stroke();
      g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = px * .15; g.fillStyle = '#F6DC8E';
      g.fillText(sig, W / 2, by + bh / 2 + px * .04, W * .86);
      return c;
    });
  });
}
function dkSaveAlbum() {
  if (!DK.items.length) { toast(dkM().empty); return; }
  var b0 = document.querySelector('[data-act="dkfinsave"]'); if (b0) { b0.disabled = true; b0.lastChild.textContent = 'Saving…'; }
  function done(ok, msg) {
    var b = $('dkfinb'); if (!b) { toast(msg); return; }
    if (!ok) { if (b0) { b0.disabled = false; b0.lastChild.textContent = connected() ? 'Save to the family album' : 'Save the picture'; } toast(msg); return; }
    b.innerHTML = '<p class="dkfin-ok">' + ico('check') + esc(msg) + '</p><button class="btn pri big" data-act="dknew">' + ico('plus') + dkM().again + '</button><button class="btn" data-act="dkfinx">' + dkM().keepThis + '</button><button class="btn" data-act="dkexit">All done</button>';
  }
  dkCompose().then(function (c) {
    c.toBlob(function (b) {
      if (!b) { done(false, 'Couldn’t make the picture'); return; }
      var file = new File([b], dkM().file, { type: 'image/jpeg' });
      if (connected()) albAdd([file], function (ok) { done(true, ok ? 'It’s in the family album!' : 'Saved. It will reach the family album when there’s signal (it’s waiting on the Photos tab).'); });
      else if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).then(function () { done(true, 'Saved!'); }, function () { done(false, 'Not saved'); });
      else { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); done(true, 'Saved to this device'); }
    }, 'image/jpeg', .88);
  })['catch'](function () { done(false, 'Couldn’t make the picture. Check the signal and try again'); });
}
document.addEventListener('click', function (e) {
  if (!DK.open) return;
  var t = e.target, el;
  if ((el = t.closest('[data-dksig]'))) { DK.sig = el.getAttribute('data-dksig'); var inp = $('dksig'); if (inp) inp.value = DK.sig; dkFinChips(); dkPrev(); dkSave(); return; }
  if ((el = t.closest('[data-dkg]'))) { DK.group = el.getAttribute('data-dkg'); dkGroups(); return; }
  if ((el = t.closest('[data-dkadd]'))) { dkAdd(el.getAttribute('data-dkadd')); return; }
  if ((el = t.closest('[data-act]'))) {
    var a = el.getAttribute('data-act');
    if (a === 'deckclose') { deckClose(); e.stopPropagation(); }
    else if (a === 'dksave') dkFinOpen();
    else if (/^sn/.test(a) && window.snAct) { snAct(a); e.stopPropagation(); }
    else if (/^dk/.test(a)) { dkAct(a); e.stopPropagation(); }
  }
}, true);
document.addEventListener('keydown', function (e) {
  if (!DK.open || !DK.fin) return;
  if (e.key === 'Escape') { dkFinClose(); e.stopImmediatePropagation(); e.preventDefault(); }
  else if (e.key === 'Enter' && e.target && e.target.id === 'dksig') { e.preventDefault(); e.target.blur(); }
}, true);
